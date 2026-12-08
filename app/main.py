from __future__ import annotations

import logging
import os
import re
import socket
import subprocess
import time
from typing import Any
from urllib.parse import urlsplit

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator
from dotenv import load_dotenv

from dns_resolver import resolve_domain
from dns_records import get_dns_records
from dns_health import analyze_dns_health
from tcp import check_port
from http_checker import check_http
from tls import check_tls
from network import get_network_info
from security import analyze_security

load_dotenv()
logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("network_diagnostic_tool")

app = FastAPI(
    title="Network Diagnostic Tool API",
    description="Live DNS, HTTP(S), TLS, TCP, network and passive security diagnostics.",
    version="1.1.0",
)
origins = [
    item.strip()
    for item in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if item.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

DOMAIN_RE = re.compile(
    r"^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)(?:\.(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?))*\.?$"
)


class TargetRequest(BaseModel):
    target: str = Field(..., min_length=1, max_length=253, examples=["example.com"])
    timeout: float = Field(default=5.0, ge=0.5, le=10.0)

    @field_validator("target")
    @classmethod
    def normalize_target(cls, value: str) -> str:
        raw = value.strip()
        parsed = urlsplit(raw if "://" in raw else f"//{raw}")
        host = parsed.hostname or ""
        if parsed.path not in ("", "/") or parsed.query or parsed.fragment:
            raise ValueError("Enter a hostname or domain without a path or query.")
        if not DOMAIN_RE.fullmatch(host):
            raise ValueError("Enter a valid hostname or domain.")
        return host.rstrip(".").lower()


class PortRequest(TargetRequest):
    port: int = Field(..., ge=1, le=65535)


def _dns(target: str, timeout: float = 3.0) -> dict[str, Any]:
    started = time.perf_counter()
    resolution = resolve_domain(target)
    resolution_time = round((time.perf_counter() - started) * 1000, 2)
    return {
        "target": target,
        "resolution": resolution,
        "resolution_time_ms": resolution_time,
        "records": get_dns_records(target, timeout=timeout),
        "health": analyze_dns_health(target, timeout=timeout),
    }


def _tcp(target: str, port: int, timeout: float) -> dict[str, Any]:
    addresses = resolve_domain(target).get("ipv4", [])
    if not addresses:
        raise HTTPException(status_code=422, detail="Target did not resolve to an IPv4 address.")
    result = check_port(addresses[0], port, timeout=timeout)
    return {"target": target, "ip": addresses[0], "port": port, "service": {
        21: "FTP", 22: "SSH", 25: "SMTP", 53: "DNS", 80: "HTTP", 110: "POP3",
        143: "IMAP", 443: "HTTPS", 465: "SMTPS", 587: "SMTP submission", 993: "IMAPS",
        3306: "MySQL", 5432: "PostgreSQL", 8080: "HTTP alternate",
    }.get(port, "Unknown"), "result": result}


def _network(target: str, timeout: float) -> dict[str, Any]:
    resolution = resolve_domain(target)
    addresses = resolution.get("ipv4", []) + resolution.get("ipv6", [])
    result: dict[str, Any] = {
        "target": target,
        "resolution": resolution,
        "reachable": bool(addresses),
        "latency_ms": None,
        "ping": {"supported": False, "output": None},
        "traceroute": {"supported": False, "output": None},
        "local": get_network_info(),
    }
    if addresses:
        started = time.perf_counter()
        try:
            with socket.create_connection((addresses[0], 443), timeout=timeout):
                result["latency_ms"] = round((time.perf_counter() - started) * 1000, 2)
        except OSError as exc:
            result["reachable"] = False
            result["connection_error"] = str(exc)
    is_windows = os.name == "nt"
    ping_cmd = ["ping", "-n" if is_windows else "-c", "1", "-w" if is_windows else "-W", str(max(1, int(timeout * (1000 if is_windows else 1))),), target]
    traceroute_cmd = (["tracert", "-d", "-h", "5", "-w", str(int(timeout * 1000)), target]
                      if is_windows else ["traceroute", "-m", "5", "-w", str(timeout), target])
    for label, command in (("ping", ping_cmd), ("traceroute", traceroute_cmd)):
        try:
            completed = subprocess.run(command, capture_output=True, text=True, timeout=timeout * (2 if label == "ping" else 8), check=False)
            output = completed.stdout or completed.stderr
            parsed_loss = None
            if label == "ping":
                loss_match = re.search(r"(?i)(?:\((\d+(?:\.\d+)?)%\s*loss\)|(\d+(?:\.\d+)?)%\s*packet loss)", output)
                if loss_match:
                    parsed_loss = float(next(group for group in loss_match.groups() if group is not None))
            result[label] = {"supported": True, "success": completed.returncode == 0,
                             "packet_loss_percent": parsed_loss if label == "ping" else None,
                             "output": output[-4000:]}
        except (OSError, subprocess.TimeoutExpired) as exc:
            result[label] = {"supported": False, "output": str(exc)}
    return result


def _full(target: str, timeout: float) -> dict[str, Any]:
    dns = _dns(target, timeout)
    addresses = dns["resolution"].get("ipv4", [])
    ports = {str(port): _tcp(target, port, timeout) for port in (80, 443, 22, 53)} if addresses else {}
    http = {"http": check_http(target, secure=False, timeout=timeout),
            "https": check_http(target, secure=True, timeout=timeout)}
    tls = check_tls(target, timeout=timeout)
    security = analyze_security(tls, http["https"], dns_records=dns["records"])
    return {"target": target, "dns": dns, "tcp": ports, "http": http,
            "tls": tls, "security": security, "network": _network(target, timeout)}


@app.get("/")
def root() -> dict[str, str]:
    return {"name": "Network Diagnostic Tool API", "version": app.version, "docs": "/docs", "health": "/health"}


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/v1/diagnostics")
def diagnostics_get(target: str | None = Query(None, min_length=1, max_length=253), timeout: float = Query(5.0, ge=0.5, le=10.0)) -> dict[str, Any] | list[dict[str, str]]:
    if target is None:
        return [{"id": key, "name": name, "method": method, "path": path} for key, name, method, path in (
            ("dns", "DNS Lookup", "POST", "/api/v1/dns"),
            ("http", "HTTP Checker", "POST", "/api/v1/http"),
            ("tls", "SSL / TLS", "POST", "/api/v1/tls"),
            ("security", "Security Analysis", "POST", "/api/v1/security"),
            ("tcp", "TCP Port Check", "POST", "/api/v1/tcp"),
            ("network", "Network Diagnostics", "POST", "/api/v1/network"),
        )]
    host = target.strip()
    if not DOMAIN_RE.fullmatch(host):
        raise HTTPException(status_code=422, detail="Enter a valid hostname or domain.")
    return _full(host.rstrip(".").lower(), timeout)


@app.post("/api/v1/diagnostics")
def diagnostics_post(payload: TargetRequest) -> dict[str, Any]:
    return _full(payload.target, payload.timeout)


@app.post("/api/v1/dns")
def dns_diagnostics(payload: TargetRequest) -> dict[str, Any]:
    return _dns(payload.target, payload.timeout)


@app.post("/api/v1/http")
def http_diagnostics(payload: TargetRequest) -> dict[str, Any]:
    return {"target": payload.target,
            "http": check_http(payload.target, secure=False, timeout=payload.timeout),
            "https": check_http(payload.target, secure=True, timeout=payload.timeout)}


@app.post("/api/v1/tls")
def tls_diagnostics(payload: TargetRequest) -> dict[str, Any]:
    return {"target": payload.target, "tls": check_tls(payload.target, timeout=payload.timeout)}


@app.post("/api/v1/security")
def security_diagnostics(payload: TargetRequest) -> dict[str, Any]:
    tls = check_tls(payload.target, timeout=payload.timeout)
    https = check_http(payload.target, secure=True, timeout=payload.timeout)
    records = get_dns_records(payload.target, timeout=payload.timeout)
    return {"target": payload.target, "findings": analyze_security(tls, https, dns_records=records), "tls": tls, "https": https}


@app.post("/api/v1/tcp")
def tcp_diagnostics(payload: PortRequest) -> dict[str, Any]:
    return _tcp(payload.target, payload.port, payload.timeout)


@app.post("/api/v1/network")
def network_diagnostics(payload: TargetRequest) -> dict[str, Any]:
    return _network(payload.target, payload.timeout)


@app.get("/api/v1/network/local")
def local_network() -> dict[str, Any]:
    return get_network_info()


@app.exception_handler(Exception)
async def unexpected_error_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled diagnostic error for %s", request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Unexpected diagnostic error."})
