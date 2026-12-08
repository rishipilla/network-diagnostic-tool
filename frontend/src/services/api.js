const base = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')

export async function runDiagnostic(tool, target) {
  const route = { overview: '/api/v1/diagnostics', dns: '/api/v1/dns', http: '/api/v1/http', tls: '/api/v1/tls', tcp: '/api/v1/tcp', network: '/api/v1/network', security: '/api/v1/security' }[tool]
  const payload = tool === 'tcp' ? { target, port: 443, timeout: 4 } : { target, timeout: 5 }
  const response = await fetch(`${base}${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : `Request failed (${response.status})`)
  return data
}
