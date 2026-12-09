const base = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')

export function getApiBase() {
  return base
}

export async function checkApiHealth() {
  const response = await fetch(`${base}/health`, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`API health check failed (${response.status})`)
  return response.json()
}

export async function runDiagnostic(tool, target) {
  const route = {
    overview: '/api/v1/diagnostics', dns: '/api/v1/dns', http: '/api/v1/http',
    tls: '/api/v1/tls', tcp: '/api/v1/tcp', network: '/api/v1/network',
    ping: '/api/v1/network', traceroute: '/api/v1/network',
    health: '/api/v1/security', security: '/api/v1/security',
  }[tool]
  if (!route) throw new Error('Choose a supported diagnostic.')

  const payload = tool === 'tcp'
    ? { target, port: 443, timeout: 4 }
    : { target, timeout: 5 }
  let response
  try {
    response = await fetch(`${base}${route}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new Error('Could not reach the diagnostic API. Check that the backend is running and the API URL is correct.')
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const detail = typeof data.detail === 'string' ? data.detail : `Request failed (${response.status})`
    throw new Error(detail)
  }
  return data
}
