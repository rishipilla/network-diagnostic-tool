from fastapi.testclient import TestClient
from contextlib import nullcontext

from app import main
import dns_records


client = TestClient(main.app)


def stub_diagnostics(monkeypatch):
    monkeypatch.setattr(main, "resolve_domain", lambda host: {"ipv4": ["203.0.113.10"], "ipv6": []})
    monkeypatch.setattr(main, "get_dns_records", lambda host, timeout=3: {"A": ["203.0.113.10"], "TXT": [], "DMARC": [], "DNSKEY": []})
    monkeypatch.setattr(main, "analyze_dns_health", lambda host, timeout=3: {"findings": [], "summary": {"pass": 0, "warning": 0, "info": 0}})
    monkeypatch.setattr(main, "check_port", lambda ip, port, timeout=2: {"status": "OPEN", "time": 1.2})
    monkeypatch.setattr(main, "check_http", lambda host, secure=False, timeout=5: {
        "status": 200, "reason": "OK", "time": 2.4, "headers": {}, "redirected": False,
        "final_url": f"{'https' if secure else 'http'}://{host}", "content_type": "text/html", "cookies": [],
    })
    monkeypatch.setattr(main, "check_tls", lambda host, timeout=5: {
        "version": "TLSv1.3", "secure": True, "handshake_time_ms": 3.1,
        "certificate": {"valid": True, "days_remaining": 90, "subject": {}, "issuer": {}},
    })
    monkeypatch.setattr(main, "get_network_info", lambda: {"hostname": "test-host", "local_ip": "192.0.2.2", "system": "Test"})
    monkeypatch.setattr(main.subprocess, "run", lambda *args, **kwargs: type("Completed", (), {"returncode": 0, "stdout": "ok", "stderr": ""})())


def test_root_health_and_openapi():
    assert client.get("/").status_code == 200
    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/openapi.json").status_code == 200
    catalog = client.get("/api/v1/diagnostics")
    assert catalog.status_code == 200
    assert {item["id"] for item in catalog.json()} == {"dns", "http", "tls", "security", "tcp", "network"}


def test_dns_endpoint(monkeypatch):
    stub_diagnostics(monkeypatch)
    response = client.post("/api/v1/dns", json={"target": "Example.com"})
    assert response.status_code == 200
    assert response.json()["target"] == "example.com"
    assert "health" in response.json()


def test_http_tls_security_endpoints(monkeypatch):
    stub_diagnostics(monkeypatch)
    assert client.post("/api/v1/http", json={"target": "example.com"}).json()["https"]["status"] == 200
    assert client.post("/api/v1/tls", json={"target": "example.com"}).json()["tls"]["version"] == "TLSv1.3"
    security = client.post("/api/v1/security", json={"target": "example.com"}).json()["findings"]
    assert security["findings"]
    assert all({"check", "status", "value", "explanation", "recommendation"} <= finding.keys() for finding in security["findings"])


def test_tcp_validates_port_and_returns_test_result(monkeypatch):
    stub_diagnostics(monkeypatch)
    response = client.post("/api/v1/tcp", json={"target": "example.com", "port": 443, "timeout": 1})
    assert response.status_code == 200
    assert response.json()["result"]["status"] == "OPEN"
    assert client.post("/api/v1/tcp", json={"target": "example.com", "port": 70000}).status_code == 422


def test_network_and_diagnostics_routes(monkeypatch):
    stub_diagnostics(monkeypatch)
    assert client.post("/api/v1/network", json={"target": "example.com", "timeout": 1}).status_code == 200
    assert client.get("/api/v1/diagnostics", params={"target": "example.com", "timeout": 1}).status_code == 200


def test_invalid_hosts_and_timeout_are_rejected():
    assert client.post("/api/v1/dns", json={"target": "example.com/path"}).status_code == 422
    assert client.post("/api/v1/http", json={"target": "bad host"}).status_code == 422
    assert client.post("/api/v1/tls", json={"target": "example.com", "timeout": 99}).status_code == 422


def test_unresolvable_tcp_target_returns_validation_error(monkeypatch):
    monkeypatch.setattr(main, "resolve_domain", lambda host: {"ipv4": [], "ipv6": []})
    response = client.post("/api/v1/tcp", json={"target": "unresolved.example", "port": 443})
    assert response.status_code == 422
    assert "did not resolve" in response.json()["detail"]


def test_port_timeout_is_forwarded_to_live_check(monkeypatch):
    seen = {}
    monkeypatch.setattr(main, "resolve_domain", lambda host: {"ipv4": ["198.51.100.4"], "ipv6": []})
    def fake_check(ip, port, timeout=2):
        seen.update(ip=ip, port=port, timeout=timeout)
        return {"status": "FILTERED", "time": None}
    monkeypatch.setattr(main, "check_port", fake_check)
    response = client.post("/api/v1/tcp", json={"target": "example.com", "port": 8443, "timeout": 1.5})
    assert response.status_code == 200
    assert seen == {"ip": "198.51.100.4", "port": 8443, "timeout": 1.5}
    assert response.json()["result"]["status"] == "FILTERED"


def test_dns_record_helper_collects_all_requested_types(monkeypatch):
    def fake_resolve(name, record_type, lifetime):
        return [type("Record", (), {"__str__": lambda self: record_type})()]
    monkeypatch.setattr(dns_records.dns.resolver, "resolve", fake_resolve)
    records = dns_records.get_dns_records("example.com", timeout=1)
    assert records["A"] == ["A"]
    assert records["CNAME"] == ["CNAME"]
    assert records["DNSKEY"] == ["DNSKEY"]
    assert records["DMARC"] == ["TXT"]


def test_network_parses_packet_loss_when_ping_reports_it(monkeypatch):
    monkeypatch.setattr(main, "resolve_domain", lambda host: {"ipv4": ["192.0.2.10"], "ipv6": []})
    monkeypatch.setattr(main.socket, "create_connection", lambda *args, **kwargs: nullcontext())
    monkeypatch.setattr(main, "get_network_info", lambda: {})
    monkeypatch.setattr(main.subprocess, "run", lambda *args, **kwargs: type("Completed", (), {
        "returncode": 0, "stdout": "1 packets transmitted, 1 received, 0% packet loss", "stderr": ""
    })())
    result = main._network("example.com", 1)
    assert result["ping"]["packet_loss_percent"] == 0
