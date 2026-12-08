# Network Diagnostic Tool

A local web dashboard and FastAPI service for live DNS, HTTP(S), TLS, TCP port, network reachability, and passive security checks. Results are collected at request time and held only in browser memory for the current session. This phase does not use MySQL or any other database.

## Features

- DNS A, AAAA, MX, NS, TXT, CNAME, SOA, DNSKEY, DMARC, and PTR (for IP address targets); DNS health findings include SPF, DMARC, nameserver, and DNSSEC indicators.
- HTTP and HTTPS status, response time, safe response headers, content type, final URL, and redirect detection.
- TLS handshake, negotiated version and cipher, certificate subject/issuer, validity dates, remaining days, and hostname verification through Python's verified TLS context.
- TCP connection checks for a caller-selected port with bounded timeouts and common service labels.
- Network name resolution, TCP reachability latency, local backend host details, and best-effort ping/traceroute output.
- Passive security findings for TLS, certificate, HTTPS, HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, visible cookie flags, SPF, DMARC, and DNSKEY presence.
- Responsive dark dashboard with live API requests, loading/error states, JSON results, and temporary session scan list.
- Interactive API documentation at `/docs`.

## Technology

Python 3.10+, FastAPI, Pydantic, Uvicorn, dnspython, Python standard networking libraries, React, Vite, and Lucide icons.

## Project layout

```text
network-diagnostic-tool/
├── app/
│   ├── __init__.py             # API package
│   └── main.py                 # REST API and request validation
├── frontend/
│   ├── src/App.jsx             # Dashboard and diagnostic views
│   ├── src/services/api.js     # Central API client
│   ├── src/styles.css          # Responsive dark dashboard styles
│   └── package.json
├── tests/test_api.py           # API route and validation tests
├── dns_resolver.py             # Host resolution
├── dns_records.py              # DNS record queries
├── dns_health.py               # DNS configuration findings
├── http_checker.py             # HTTP/HTTPS checks
├── tls.py                      # Verified TLS handshake and certificate
├── tcp.py                      # TCP port connection test
├── network.py                  # Local network information
├── security.py                 # Passive security analysis
├── main.py                     # Existing CLI, retained
├── requirements.txt
└── .env.example
```

## Windows PowerShell setup

Run from the repository root. Python 3.10 or newer and Node.js 18 or newer are required.

### Backend

```powershell
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The API listens on `http://127.0.0.1:8000`. Open `http://127.0.0.1:8000/docs` for Swagger or `http://127.0.0.1:8000/health` for its health response.

### Frontend

Open a second PowerShell window in the repository root:

```powershell
Set-Location .\frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://127.0.0.1:5173`. The frontend defaults to the local API at `http://127.0.0.1:8000`. Set `VITE_API_BASE_URL` in `frontend/.env` to change it. Backend `CORS_ORIGINS` must include the frontend origin; `.env.example` allows both localhost and 127.0.0.1 on port 5173.

### Build the frontend

```powershell
Set-Location .\frontend
npm run build
```

Vite writes the production bundle to `frontend/dist`.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Exact browser origins allowed by the API |
| `LOG_LEVEL` | `INFO` | Python application log level |
| `VITE_API_BASE_URL` | `http://127.0.0.1:8000` | API origin used by the Vite frontend |

## API endpoints

All diagnostic POST bodies use `{"target":"example.com","timeout":5}`. Timeouts are bounded from 0.5 to 10 seconds; TCP additionally requires an integer `port` from 1 to 65535. Targets are normalized hostnames or IP-like host labels, not arbitrary URLs or paths.

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | API name, version, docs, and health paths |
| GET | `/health` | Liveness response |
| GET | `/api/v1/diagnostics` | Available diagnostic list; pass `?target=example.com` for a full report |
| POST | `/api/v1/diagnostics` | Full live report (DNS, TCP, HTTP(S), TLS, security, network) |
| POST | `/api/v1/dns` | Resolution, records, and DNS health |
| POST | `/api/v1/http` | HTTP and HTTPS probes |
| POST | `/api/v1/tls` | TLS and certificate analysis |
| POST | `/api/v1/security` | Passive web and DNS security findings |
| POST | `/api/v1/tcp` | Target and selected TCP port (`port` required) |
| POST | `/api/v1/network` | Resolution, TCP reachability, ping/traceroute best effort, local host info |
| GET | `/api/v1/network/local` | Local backend host information only |

Example PowerShell request:

```powershell
$body = @{ target = 'example.com'; timeout = 4 } | ConvertTo-Json
Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/v1/dns' -Method Post -ContentType 'application/json' -Body $body
```

TCP example:

```powershell
$body = @{ target = 'example.com'; port = 443; timeout = 3 } | ConvertTo-Json
Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/v1/tcp' -Method Post -ContentType 'application/json' -Body $body
```

## Tests

From the repository root with the virtual environment active:

```powershell
python -m pytest -q
```

The route tests mock external network dependencies to keep API contract and validation checks deterministic. A live diagnostic request against a reachable public target can be run in Swagger or with `Invoke-RestMethod`.

## Screenshots

No screenshots are checked in yet. Run the frontend and capture the dashboard at `http://127.0.0.1:5173` to add one here.

## Limitations and future work

- Ping and traceroute availability depends on OS tools, privileges, and network policy. The API returns tool output or an unsupported/error message when they cannot run. Packet-loss estimates are not currently parsed into a normalized field.
- DNSKEY presence is a DNSSEC indicator, not full DNSSEC chain validation. Resolver behavior and network policy can affect DNS answers.
- Local network details describe the backend machine, not the browser device. TCP connect timing is an application-level reachability measure, not ICMP latency.
- DNS, TLS, HTTP, and TCP behavior depends on the host running the backend. Keep the API bound to loopback or behind suitable access controls; do not expose arbitrary-target diagnostics publicly without access control, rate limits, target policy, and operational monitoring.
- The dashboard scan list is in-memory client state and disappears on reload. Authentication, MySQL, persistent history, exports/PDF reports, packet-loss parsing, and comprehensive DNSSEC validation remain future work.

## License

No license file is currently included. Add the repository's chosen license before redistributing the project.
