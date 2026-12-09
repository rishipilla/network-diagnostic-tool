import { useMemo } from 'react'
import { Activity, AlertTriangle, Check, Clock3, Copy, Gauge, Radio, Route, Signal, Wifi, X } from 'lucide-react'
import { getNetworkPayload, parsePing, parseTraceroute } from '../utils/diagnostics'

export function PingResults({ data, target, onCopy }) {
  const network = getNetworkPayload(data)
  const ping = useMemo(() => parsePing(network?.ping), [network?.ping])
  if (!network) return <Unavailable title="Ping data unavailable" detail="The API response did not include network diagnostic data."/>

  const cards = [
    ['Packets sent', ping?.sent, 'PACKETS'], ['Packets received', ping?.received, 'PACKETS'],
    ['Packet loss', ping?.lossPercent == null ? null : `${ping.lossPercent}%`, 'ACTUAL PING OUTPUT'],
    ['Minimum RTT', ping?.min == null ? null : `${ping.min} ms`, 'PING'],
    ['Average RTT', ping?.average == null ? null : `${ping.average} ms`, 'PING'],
    ['Maximum RTT', ping?.max == null ? null : `${ping.max} ms`, 'PING'],
  ]
  const successRate = ping?.sent > 0 && ping?.received != null ? Math.min(100, Math.max(0, ping.received / ping.sent * 100)) : null

  return <div className="diagnostic-stack">
    <section className="result-overview panel-glass"><div className="result-overview-mark"><Activity size={19}/></div><div className="result-overview-copy"><span className="section-kicker">ICMP ECHO TEST</span><h2>{target || network.target || 'Target unavailable'}</h2><p>{ping?.available ? 'Measurements parsed from the backend ping response.' : 'No packet measurements could be parsed from the returned output.'}</p></div><span className={`result-state ${ping?.available && ping.received > 0 ? 'state-good' : ping?.available ? 'state-warn' : 'state-neutral'}`}><i/>{ping?.available ? ping.received > 0 ? 'RESPONDED' : 'NO REPLIES' : ping?.supported === false ? 'UNAVAILABLE' : 'NO MEASUREMENT'}</span></section>

    {ping?.available ? <>
      <section className="ping-stat-grid">{cards.map(([title, value, note], index) => <article className="metric-card panel-glass" key={title} style={{ '--entry-index': index }}><div className="metric-head"><span>{title}</span><Clock3 size={14}/></div><strong>{value ?? '—'}</strong><small>{note}</small></article>)}</section>
      <section className="network-result-grid">
        <LatencyChart samples={ping.times}/>
        <section className="panel-glass packet-panel"><div className="panel-heading-row"><div><span className="section-kicker">DELIVERY</span><h3>Packet outcome</h3></div><Signal size={16} className="muted-icon"/></div>
          {successRate !== null ? <div className="packet-outcome"><div className="packet-ring" style={{ '--packet-success': `${successRate}%` }}><div><strong>{Math.round(successRate)}%</strong><small>received</small></div></div><div className="packet-legend"><span><i className="legend-received"/>Received <b>{ping.received}</b></span><span><i className="legend-loss"/>Lost <b>{Math.max(0, ping.sent - ping.received)}</b></span><small>Derived from backend packet counts.</small></div></div> : <div className="empty-inline">Packet counts were not included in this response.</div>}
        </section>
      </section>
      <details className="raw-output panel-glass"><summary>Returned ping output <span>Raw backend detail</span></summary><pre>{ping.output || 'No output returned.'}</pre></details>
    </> : <Unavailable title={ping?.supported === false ? 'Ping is unavailable on this backend' : 'Ping measurements unavailable'} detail={ping?.output || 'The API did not return parseable packet counts or response times. No values have been estimated.'}/ >}
    {network.latency_ms != null && <div className="observed-note"><Wifi size={14}/> TCP/443 connection latency reported separately by the backend: <b>{network.latency_ms} ms</b>.</div>}
  </div>
}

export function TracerouteResults({ data, target, onCopy }) {
  const network = getNetworkPayload(data)
  const trace = network?.traceroute
  const hops = useMemo(() => parseTraceroute(trace), [trace])
  if (!network) return <Unavailable title="Traceroute data unavailable" detail="The API response did not include network diagnostic data."/>
  return <div className="diagnostic-stack">
    <section className="result-overview panel-glass"><div className="result-overview-mark"><Route size={19}/></div><div className="result-overview-copy"><span className="section-kicker">HOP-BY-HOP ROUTE</span><h2>{target || network.target || 'Target unavailable'}</h2><p>Hop positions reflect response order only. The backend does not return geolocation.</p></div><span className={`result-state ${hops.length ? 'state-good' : trace?.supported === false ? 'state-neutral' : 'state-warn'}`}><i/>{hops.length ? `${hops.length} HOPS RETURNED` : trace?.supported === false ? 'UNAVAILABLE' : 'NO HOPS PARSED'}</span></section>
    {hops.length ? <section className="panel-glass route-panel"><div className="panel-heading-row"><div><span className="section-kicker">OBSERVED SEQUENCE</span><h3>Route trace</h3></div><span className="count-pill">{hops.length} HOPS</span></div><div className="route-timeline">{hops.map((hop, index) => <details className={`hop-row ${hop.timedOut ? 'hop-timeout' : hop.responseTime != null && hop.responseTime > 100 ? 'hop-slow' : ''}`} key={`${hop.hop}-${index}`} open={index === 0}>
      <summary><span className="hop-track"><i className="hop-node">{hop.timedOut ? <X size={11}/> : hop.hop}</i>{index < hops.length - 1 && <i className="hop-connector"/>}</span><span className="hop-id">HOP {String(hop.hop).padStart(2, '0')}</span><span className="hop-host">{hop.hostname || (hop.timedOut ? 'Request timed out' : 'Host not reported')}{hop.address && hop.hostname !== hop.address && <small>{hop.address}</small>}</span><span className="hop-latency">{hop.responseTime == null ? hop.timedOut ? 'TIMEOUT' : hop.subMillisecondCount ? '<1 ms' : '—' : `${hop.responseTime.toFixed(2)} ms`}</span></summary>
      <div className="hop-details"><span>{hop.timedOut ? 'No response was returned for this hop.' : `${hop.times.length + hop.subMillisecondCount} probe response${hop.times.length + hop.subMillisecondCount === 1 ? '' : 's'} found in the backend output.`}</span>{hop.address && <button className="mini-action" onClick={() => onCopy(hop.address)}><Copy size={12}/>Copy address</button>}{hop.times.length > 0 && <code>Numeric probe times: {hop.times.map(t => `${t} ms`).join(' · ')}{hop.subMillisecondCount > 0 ? `; ${hop.subMillisecondCount} reported \u003c1 ms` : ''}</code>}{hop.times.length === 0 && hop.subMillisecondCount > 0 && <code>{hop.subMillisecondCount} probes reported &lt;1 ms.</code>}</div>
    </details>)}</div><div className="route-footnote"><i/>Each row was parsed from the traceroute output; missing hops are not filled in.</div></section> : <section className="panel-glass unavailable-panel"><AlertTriangle size={18}/><div><b>{trace?.supported === false ? 'Traceroute command unavailable' : 'No hop rows returned'}</b><span>{trace?.output || 'No traceroute output was available to display.'}</span></div></section>}
  </div>
}

export function NetworkHealthResults({ data, search = '' }) {
  const source = data?.security ?? data?.findings ?? data?.security
  const findings = Array.isArray(source?.findings) ? source.findings : []
  const visibleFindings = findings.filter(finding => !search || `${finding.check || ''} ${finding.value || ''} ${finding.status || ''} ${finding.explanation || ''} ${finding.message || ''} ${finding.recommendation || ''}`.toLowerCase().includes(search.toLowerCase()))
  const network = getNetworkPayload(data)
  const severity = { ERROR: 'critical', CRITICAL: 'critical', WARNING: 'warning', PASS: 'healthy', INFO: 'info' }
  const counts = findings.reduce((acc, finding) => { const bucket = severity[String(finding.status).toUpperCase()] || 'info'; acc[bucket] += 1; return acc }, { critical: 0, warning: 0, healthy: 0, info: 0 })
  const healthText = network?.reachable === true ? 'TCP/443 reachable' : network?.reachable === false ? 'TCP/443 unavailable' : findings.length ? 'Checks completed' : 'Health status unavailable'
  const healthTone = network?.reachable === true ? 'state-good' : network?.reachable === false || counts.critical ? 'state-danger' : findings.length ? 'state-warn' : 'state-neutral'
  const groups = [['CRITICAL', 'critical'], ['WARNING', 'warning'], ['HEALTHY', 'healthy'], ['INFORMATION', 'info']]
  return <div className="diagnostic-stack">
    <section className="result-overview panel-glass"><div className="result-overview-mark"><Gauge size={19}/></div><div className="result-overview-copy"><span className="section-kicker">NETWORK HEALTH</span><h2>{healthText}</h2><p>Severity reflects the statuses returned by the backend. No numeric score or root cause is inferred.</p></div><span className={`result-state ${healthTone}`}><i/>{healthText.toUpperCase()}</span></section>
    {network && <div className="health-reachability panel-glass"><Wifi size={15}/><span>TCP/443 connectivity</span><b>{network.reachable === true ? 'Reachable' : network.reachable === false ? 'Unreachable' : 'Not reported'}</b>{network.latency_ms != null && <small>{network.latency_ms} ms connection time</small>}</div>}
    <section className="severity-grid">{groups.map(([label, key]) => <article className={`severity-card severity-${key} panel-glass`} key={key}><span>{label}</span><strong>{source?.summary?.[key === 'healthy' ? 'pass' : key === 'warning' ? 'warning' : key === 'info' ? 'info' : 'error'] ?? counts[key]}</strong><small>backend findings</small></article>)}</section>
    <section className="panel-glass findings-panel"><div className="panel-heading-row"><div><span className="section-kicker">OBSERVATIONS</span><h3>Returned findings & recommendations</h3></div><span className="count-pill">{findings.length} CHECKS</span></div>
      {visibleFindings.length ? <div className="finding-list">{visibleFindings.map((finding, index) => { const key = severity[String(finding.status).toUpperCase()] || 'info'; return <article className="finding-row" key={`${finding.check}-${index}`}><span className={`finding-marker finding-${key}`}>{key === 'healthy' ? <Check size={12}/> : <i/>}</span><div className="finding-copy"><b>{finding.check || 'Diagnostic finding'}<small>{finding.value ?? 'Value not returned'}</small></b><span>{finding.explanation || finding.message || 'No explanation was returned.'}</span>{finding.recommendation && <em>Recommendation: {finding.recommendation}</em>}</div><span className={`severity-label severity-text-${key}`}>{finding.status || 'INFO'}</span></article> })}</div> : <div className="empty-inline">{findings.length ? 'No findings match the current search.' : 'The API did not return security findings for this response.'}</div>}
    </section>
  </div>
}

function LatencyChart({ samples }) {
  const values = samples.filter(Number.isFinite)
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const range = Math.max(max - min, max * .16, 1)
  const points = values.map((value, index) => ({ x: values.length === 1 ? 50 : 8 + index / (values.length - 1) * 84, y: 88 - (value - min) / range * 62, value }))
  const path = points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ')
  return <section className="panel-glass latency-panel"><div className="panel-heading-row"><div><span className="section-kicker">MEASURED PING SAMPLES</span><h3>Latency response</h3></div><span className="chart-unit">ms</span></div>
    {points.length ? <><div className="latency-chart"><svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`${points.length} ping response time samples`}><defs><linearGradient id="latencyFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#20d8e8" stopOpacity=".24"/><stop offset="1" stopColor="#20d8e8" stopOpacity="0"/></linearGradient></defs><path className="chart-gridline" d="M4 25H96M4 55H96M4 85H96"/><path d={points.length > 1 ? `${path} L 92 92 L 8 92 Z` : ''} fill="url(#latencyFill)"/><path d={path} fill="none" stroke="#31d7e8" strokeWidth="1.6" vectorEffect="non-scaling-stroke" className="latency-path"/>{points.map((point, index) => <g key={`${point.x}-${index}`}><circle cx={point.x} cy={point.y} r="2.4" className="latency-point"><title>{`${point.value} ms`}</title></circle></g>)}</svg></div><div className="chart-axis"><span>Sample 1</span><span>{points.length} actual sample{points.length === 1 ? '' : 's'}</span></div><p className="chart-caption">Only numeric response times present in the ping output are plotted.</p></> : <div className="chart-empty"><Activity size={20}/><span>No individual numeric response times were returned.</span></div>}
  </section>
}

function Unavailable({ title, detail }) {
  return <section className="panel-glass unavailable-panel"><AlertTriangle size={18}/><div><b>{title}</b><span>{detail}</span></div></section>
}
