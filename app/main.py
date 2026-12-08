from __future__ import annotations

import re
from concurrent.futures import ThreadPoolExecutor
from typing import Any
from urllib.parse import urlsplit

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

# Existing diagnostic modules remain in the repository root.
from dns_resolver import resolve_domain
from dns_records import get_dns_records
from dns_health import analyze_dns_health
from tcp import check_port
from http_checker import check_http
from tls import check_tls
from network import get_network_info
from security import analyze_security

app = FastAPI(
    title="Network Diagnostic Tool API",
    description="REST API for DNS, TCP, HTTP(S), TLS, security and local network diagnostics.",
    version="1.0.0",
)

import os
origins = [
    item.strip()
    for item in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    ).split(",")
    if item.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)

DOMAIN_RE = re.compile(
    r"^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)(?:\.(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?))*\.?$"
)

class TargetRequest(BaseModel):
    target: str = Field(..., min_length=1, max_length=253, examples=["example.com"])

    @field_validator("target")
    @classmethod
    def normalize_target(cls, value: str) -> str:
        value = value.strip()
        parsed = urlsplit(value if "://" in value else f"//{value}")
        host = parsed.hostname or ""
        if not DOMAIN_RE.fullmatch(host):
            raise ValueError("Enter a valid hostname or domain, without a path.")
        return host.rstrip(".").lower()


class PortRequest(TargetRequest):
    port: int = Field(..., ge=1, le=65535)
    timeout: float = Field(default=3.0, ge=0.5, le=10.0)


def run_full_diagnostics(target: str) -> dict[str, Any]:
    """Run existing checks without coupling the API to the interactive CLI."""
    dns = resolve_domain(target)
    records = get_dns_records(target)
    dns_health = analyze_dns_health(target)

    ipv4 = dns.get("ipv4", [])
    tcp_results = {}
    if ipv4:
        for port, label in {80: "HTTP", 443: "HTTPS", 22: "SSH", 53: "DNS"}.items():
            tcp_results[label] = check_port(ipv4[0], port)

    http_result = check_http(target, secure=False)
    https_result = check_http(target, secure=True)
    tls_result = check_tls(target)
    security_result = analyze_security(tls_result, https_result)

    return {
        "target": target,
        "dns": {"resolution": dns, "records": records, "health": dns_health},
        "tcp": tcp_results,
        "http": {"http": http_result, "https": https_result},
        "tls": tls_result,
        "security": security_result,
        "local_network": get_network_info(),
    }


@app.get("/")
def root():
    return {
        "name": "Network Diagnostic Tool API",
        "version": app.version,
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/api/v1/diagnostics")
def full_diagnostics(payload: TargetRequest):
    try:
        return run_full_diagnostics(payload.target)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Diagnostic failed: {type(exc).__name__}") from exc


@app.post("/api/v1/dns")
def dns_diagnostics(payload: TargetRequest):
    target = payload.target
    return {
        "target": target,
        "resolution": resolve_domain(target),
        "records": get_dns_records(target),
        "health": analyze_dns_health(target),
    }


@app.post("/api/v1/http")
def http_diagnostics(payload: TargetRequest):
    target = payload.target
    return {
        "target": target,
        "http": check_http(target, secure=False),
        "https": check_http(target, secure=True),
    }


@app.post("/api/v1/tls")
def tls_diagnostics(payload: TargetRequest):
    return {"target": payload.target, "tls": check_tls(payload.target)}


@app.post("/api/v1/security")
def security_diagnostics(payload: TargetRequest):
    tls_result = check_tls(payload.target)
    https_result = check_http(payload.target, secure=True)
    return {
        "target": payload.target,
        "findings": analyze_security(tls_result, https_result),
        "tls": tls_result,
        "https": https_result,
    }


@app.post("/api/v1/tcp")
def tcp_diagnostics(payload: PortRequest):
    import socket
    try:
        addresses = resolve_domain(payload.target).get("ipv4", [])
        if not addresses:
            raise HTTPException(status_code=422, detail="Target did not resolve to an IPv4 address.")
        result = check_port(addresses[0], payload.port, timeout=payload.timeout)
        return {
            "target": payload.target,
            "ip": addresses[0],
            "port": payload.port,
            "result": result,
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"TCP check failed: {type(exc).__name__}") from exc


@app.get("/api/v1/network")
def local_network():
    return get_network_info()
