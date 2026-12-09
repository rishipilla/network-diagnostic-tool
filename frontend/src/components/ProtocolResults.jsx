import { ArrowDownRight, ArrowUpRight, Check, Clock3, LockKeyhole, Network, ShieldAlert } from 'lucide-react'

const fmt = value => value == null || value === '' ? 'Not reported' : String(value)

export default function ProtocolResults({ type, data }) {
  if (type === 'http') return <HttpResults data={data}/>
  if (type === 'tls') return <TlsResults data={data}/>
  if (type === 'tcp') return <TcpResults data={data}/>
  return null
}

function HttpResults({ data }) {
  const response = data?.http?.http ? data.http : data
  const protocols = [['HTTP', response?.http], ['HTTPS', response?.https]].filter(([, item]) => item)
  return <section className="panel-glass protocol-panel"><div className="panel-heading-row"><div><span className="section-kicker">WEB CONNECTIVITY</span><h3>HTTP response</h3></div><Network size={16} className="muted-icon"/></div>
    {protocols.length ? <div className="protocol-grid">{protocols.map(([name, item]) => <article className="protocol-card" key={name}><div className="protocol-card-head"><span className="protocol-name">{name}</span><span className={item.status != null && item.status < 400 ? 'protocol-code code-good' : 'protocol-code code-warn'}>{item.status == null ? 'NO STATUS' : `HTTP ${item.status}`}</span></div><div className="protocol-meta"><span><Clock3 size={13}/>{item.time == null ? 'Timing unavailable' : `${Number(item.time).toFixed(2)} ms`}</span><span>{item.reason || 'Response reason unavailable'}</span></div><div className="url-line"><code>{item.final_url || 'Final URL unavailable'}</code>{item.redirected && <span className="redirect-mark"><ArrowDownRight size={12}/> Redirected</span>}</div>
      {item.redirect_chain?.length > 0 && <details className="protocol-details"><summary>{item.redirect_chain.length} redirects</summary>{item.redirect_chain.map((hop, index) => <div key={`${hop.url}-${index}`}><ArrowUpRight size={12}/><code>{hop.status} · {hop.url}</code></div>)}</details>}
      {item.headers && Object.keys(item.headers).length > 0 && <details className="protocol-details"><summary>Response headers · {Object.keys(item.headers).length}</summary>{Object.entries(item.headers).map(([key, value]) => <div key={key}><b>{key}</b><code>{value}</code></div>)}</details>}
      {item.content_type && <small className="content-type">Content type: {item.content_type}</small>}
    </article>)}</div> : <EmptyProtocol text="No HTTP response data was returned."/>}
  </section>
}

function TlsResults({ data }) {
  const tls = data?.tls ?? data
  const cert = tls?.certificate || {}
  const dates = [cert.valid_from, cert.valid_until].filter(Boolean)
  return <section className="panel-glass protocol-panel"><div className="panel-heading-row"><div><span className="section-kicker">TRANSPORT ENCRYPTION</span><h3>TLS certificate</h3></div><LockKeyhole size={16} className="muted-icon"/></div>
    {tls?.version || cert.valid != null || tls?.error ? <><div className="tls-summary"><div className="tls-protocol"><span>NEGOTIATED PROTOCOL</span><strong>{tls.version || 'Unavailable'}</strong><small>{tls.cipher || 'Cipher suite not returned'}</small></div><span className={`result-state ${cert.valid ? 'state-good' : 'state-warn'}`}><i/>{cert.valid ? 'CERTIFICATE VALID' : 'VALIDITY NOT CONFIRMED'}</span></div>
      <div className="certificate-grid">{[['Subject', cert.subject?.commonName || cert.subject?.organizationName], ['Issuer', cert.issuer?.commonName || cert.issuer?.organizationName], ['Valid from', dates[0] ? new Date(dates[0]).toLocaleString() : null], ['Expires', dates[1] ? new Date(dates[1]).toLocaleString() : null], ['Days remaining', cert.days_remaining == null ? null : `${cert.days_remaining} days`], ['Handshake', tls.handshake_time_ms == null && tls.handshake_time == null ? null : `${tls.handshake_time_ms ?? tls.handshake_time} ms`]].map(([label, value]) => <div className="certificate-field" key={label}><span>{label}</span><b>{fmt(value)}</b></div>)}</div>
      {tls.error && <div className="inline-warning"><ShieldAlert size={14}/>{tls.error}</div>}
    </> : <EmptyProtocol text="No TLS certificate details were returned."/>}
  </section>
}

function TcpResults({ data }) {
  const portResults = data?.tcp?.result
    ? [data.tcp]
    : data?.result
      ? [data]
      : Object.values(data?.tcp || {}).filter(value => value && typeof value === 'object' && value.result)
  return <section className="panel-glass protocol-panel"><div className="panel-heading-row"><div><span className="section-kicker">SOCKET CONNECTIVITY</span><h3>TCP port test</h3></div><Network size={16} className="muted-icon"/></div>
    {portResults.length ? <div className="tcp-result-list">{portResults.map((portData, index) => { const result = portData.result; return <div className="tcp-test-result" key={`${portData.port || index}-${index}`}><div className={`tcp-state tcp-${String(result.status).toLowerCase().split('/')[0]}`}>{String(result.status || 'UNKNOWN').toUpperCase() === 'OPEN' ? <Check size={18}/> : <ShieldAlert size={18}/>}<span>{result.status || 'Unknown status'}</span></div><div className="tcp-detail-grid">{[['Target', portData.target], ['Resolved IP', portData.ip], ['Port', portData.port], ['Service', portData.service], ['Response time', result.response_time_ms ?? result.time]].map(([label, value]) => <div className="certificate-field" key={label}><span>{label}</span><b>{value == null ? 'Not reported' : label === 'Response time' ? `${Number(value).toFixed(2)} ms` : value}</b></div>)}</div></div> })}</div> : <EmptyProtocol text="No TCP connection result was returned."/>}
  </section>
}

function EmptyProtocol({ text }) { return <div className="empty-inline">{text}</div> }
