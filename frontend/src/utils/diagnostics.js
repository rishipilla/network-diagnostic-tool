const number = value => Number.isFinite(Number(value)) ? Number(value) : null

export function getNetworkPayload(data) {
  return data?.network ?? (data?.ping || data?.traceroute || data?.resolution ? data : null)
}

export function getDnsPayload(data) {
  return data?.dns ?? (data?.records || data?.resolution ? data : null)
}

function parsePingOutput(raw, packetLoss) {
  const output = raw || ''
  const sentWindows = output.match(/Sent\s*=\s*(\d+)/i)
  const receivedWindows = output.match(/Received\s*=\s*(\d+)/i)
  const sentUnix = output.match(/(\d+)\s+packets? transmitted/i)
  const receivedUnix = output.match(/(\d+)\s+(?:packets? )?received/i)
  const sent = number(sentWindows?.[1] ?? sentUnix?.[1])
  const received = number(receivedWindows?.[1] ?? receivedUnix?.[1])

  let loss = number(packetLoss)
  if (loss === null) {
    const windowsLoss = output.match(/\((\d+(?:\.\d+)?)%\s*loss\)/i)
    const unixLoss = output.match(/(\d+(?:\.\d+)?)%\s*packet loss/i)
    loss = number(windowsLoss?.[1] ?? unixLoss?.[1])
  }

  // `time<1ms` is an upper bound, not a measured value of 1 ms.
  const times = [...output.matchAll(/time\s*=\s*(\d+(?:\.\d+)?)\s*ms/gi)].map(m => number(m[1])).filter(v => v !== null)
  const windowsStats = output.match(/Minimum\s*=\s*(\d+(?:\.\d+)?)\s*ms.*?Maximum\s*=\s*(\d+(?:\.\d+)?)\s*ms.*?Average\s*=\s*(\d+(?:\.\d+)?)\s*ms/is)
  const unixStats = output.match(/(?:rtt|round-trip).*?=\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/i)

  return {
    sent,
    received,
    lossPercent: loss,
    times,
    min: number(windowsStats?.[1] ?? unixStats?.[1]),
    average: number(windowsStats?.[3] ?? unixStats?.[2]),
    max: number(windowsStats?.[2] ?? unixStats?.[3]),
  }
}

export function parsePing(ping) {
  if (!ping || typeof ping !== 'object') return null
  const parsed = parsePingOutput(ping.output, ping.packet_loss_percent)
  const hasEvidence = parsed.sent !== null || parsed.received !== null || parsed.lossPercent !== null || parsed.times.length > 0
  return { ...ping, ...parsed, available: ping.supported !== false && hasEvidence }
}

export function parseTraceroute(traceroute) {
  if (!traceroute || typeof traceroute !== 'object' || typeof traceroute.output !== 'string') return []
  return traceroute.output.split(/\r?\n/).flatMap(line => {
    const match = line.match(/^\s*(\d+)\s+(.+)$/)
    if (!match) return []
    const detail = match[2].trim()
    const timeMatches = [...detail.matchAll(/(<\s*)?(\d+(?:\.\d+)?)\s*ms/gi)]
    const times = timeMatches.filter(match => !match[1]).map(match => number(match[2])).filter(v => v !== null)
    const subMillisecondCount = timeMatches.filter(match => match[1]).length
    const addressMatch = detail.match(/\[([\da-f:.]+)\]|\(([\da-f:.]+)\)|\b((?:\d{1,3}\.){3}\d{1,3})\b/i)
    let address = addressMatch?.[1] ?? addressMatch?.[2] ?? addressMatch?.[3] ?? null
    if (!address) {
      const ipv6Match = detail.match(/(?<![\w.])(?:[0-9a-f]{0,4}:){2,}[0-9a-f]{0,4}(?![\w.])/i)
      if (ipv6Match) {
        try { new URL(`http://[${ipv6Match[0]}]`); address = ipv6Match[0] } catch { /* not a valid IPv6 literal */ }
      }
    }
    const stars = (detail.match(/\*/g) || []).length
    const label = detail.replace(/\[[^\]]+\]|\([^)]*\)|(?:<\s*)?\d+(?:\.\d+)?\s*ms/gi, '').replace(/\*/g, '').trim()
    const timedOut = !address && times.length === 0 && (stars > 0 || /timed out|timeout/i.test(detail))
    return [{ hop: Number(match[1]), address, hostname: label || address || null, times, subMillisecondCount, responseTime: times.length ? times.reduce((a, b) => a + b, 0) / times.length : null, timedOut, raw: line.trim() }]
  })
}

export function getSecurityPayload(data) {
  const security = data?.security ?? data?.findings
  return security?.findings ? security : null
}

export function getApiError(error) {
  return error instanceof Error ? error.message : 'The diagnostic request failed.'
}

export function summarizeDiagnostic(item) {
  const target = item?.target || 'Unknown target'
  const network = getNetworkPayload(item?.data)
  const dns = getDnsPayload(item?.data)
  const ping = parsePing(network?.ping)
  const hops = parseTraceroute(network?.traceroute)
  const lines = [`Network Diagnostic Tool report`, `Target: ${target}`, `Tool: ${item?.toolLabel || item?.tool || 'Diagnostic'}`, `Time: ${item?.time || 'Unavailable'}`]
  if (dns) {
    const resolution = dns.resolution || {}
    lines.push(`IPv4: ${(resolution.ipv4 || []).join(', ') || 'None returned'}`)
    lines.push(`IPv6: ${(resolution.ipv6 || []).join(', ') || 'None returned'}`)
    lines.push(`DNS query time: ${dns.resolution_time_ms ?? 'Unavailable'} ms`)
  }
  if (network?.reachable !== undefined) lines.push(`Target reachable over TCP/443: ${network.reachable ? 'Yes' : 'No'}`)
  if (ping?.available) lines.push(`Ping: ${ping.received ?? 'Unavailable'} received; ${ping.lossPercent ?? 'Unavailable'}% packet loss; average ${ping.average ?? 'Unavailable'} ms`)
  if (hops.length) lines.push(`Traceroute hops returned: ${hops.length}`)
  return lines.join('\n')
}

export function sessionLatency(runs) {
  const samples = runs.flatMap(run => {
    const value = number(getNetworkPayload(run.data)?.latency_ms)
    return run.ok && value !== null ? [value] : []
  })
  return samples.length ? samples.reduce((total, value) => total + value, 0) / samples.length : null
}
