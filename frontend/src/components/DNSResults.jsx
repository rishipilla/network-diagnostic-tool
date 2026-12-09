import { useMemo, useState } from 'react'
import { Check, ChevronDown, Clipboard, Copy, Globe2, Search } from 'lucide-react'

const types = ['A', 'AAAA', 'MX', 'NS', 'TXT', 'CNAME', 'SOA', 'DNSKEY', 'DMARC', 'PTR']

function CopyButton({ value, onCopy, label = 'Copy' }) {
  return <button className="mini-action" type="button" title={label} onClick={() => onCopy(value)}><Copy size={13}/><span>{label}</span></button>
}

export default function DNSResults({ data, onCopy, search = '' }) {
  const [filter, setFilter] = useState('ALL')
  const [localSearch, setLocalSearch] = useState('')
  const dns = data?.dns ?? data ?? {}
  const resolution = dns.resolution || {}
  const records = dns.records || {}
  const findings = dns.health?.findings || []
  const query = `${search} ${localSearch}`.trim().toLowerCase()
  const available = useMemo(() => types.map(type => ({ type, values: Array.isArray(records[type]) ? records[type] : [] }))
    .filter(group => filter === 'ALL' || filter === group.type)
    .map(group => ({ ...group, values: query ? group.values.filter(value => String(value).toLowerCase().includes(query)) : group.values }))
    .filter(group => !query || group.values.length || group.type.toLowerCase().includes(query)), [records, filter, query])
  const ipv4 = resolution.ipv4 || []
  const ipv6 = resolution.ipv6 || []
  const resolved = ipv4.length + ipv6.length > 0

  return <div className="diagnostic-stack">
    <section className="result-overview panel-glass">
      <div className="result-overview-mark"><Globe2 size={19}/></div>
      <div className="result-overview-copy"><span className="section-kicker">DNS RESOLUTION</span><h2>{dns.target || data?.target || 'Target unavailable'}</h2><p>{dns.resolution_time_ms != null ? `Resolver completed in ${dns.resolution_time_ms} ms` : 'Resolver timing was not returned'}</p></div>
      <div className={`result-state ${resolved ? 'state-good' : 'state-warn'}`}><i/>{resolved ? 'RESOLVED' : 'NO ADDRESS RETURNED'}</div>
    </section>

    <section className="address-grid">
      <AddressCard title="IPv4 addresses" type="A" values={ipv4} onCopy={onCopy}/>
      <AddressCard title="IPv6 addresses" type="AAAA" values={ipv6} onCopy={onCopy}/>
    </section>

    <section className="panel-glass record-panel">
      <div className="panel-heading-row"><div><span className="section-kicker">AUTHORITATIVE DATA</span><h3>DNS record sets</h3></div><span className="count-pill">{Object.values(records).filter(Array.isArray).reduce((n, group) => n + group.length, 0)} RECORDS</span></div>
      <div className="record-toolbar">
        <div className="record-filters"><button className={filter === 'ALL' ? 'filter-chip filter-active' : 'filter-chip'} onClick={() => setFilter('ALL')}>All types</button>{types.filter(type => records[type]?.length).map(type => <button className={filter === type ? 'filter-chip filter-active' : 'filter-chip'} key={type} onClick={() => setFilter(filter === type ? 'ALL' : type)}>{type}<span>{records[type].length}</span></button>)}</div>
        <label className="record-search"><Search size={13}/><input placeholder="Filter records" value={localSearch} onChange={event => setLocalSearch(event.target.value)} aria-label="Filter DNS records"/></label>
      </div>
      <div className="record-groups">{available.map(({ type, values }) => <details className="record-group" key={type} open={['A', 'AAAA'].includes(type) && !query}>
        <summary><span className="record-type-badge">{type}</span><span className="record-summary-name">{type === 'DMARC' ? `_dmarc.${dns.target || data?.target || ''}` : dns.target || data?.target || 'Target'}</span><span className="record-count">{values.length} {values.length === 1 ? 'record' : 'records'}</span><ChevronDown className="record-chevron" size={15}/></summary>
        {values.length ? <div className="record-values">{values.map((value, index) => <div className="record-value" key={`${type}-${index}`}><code>{String(value)}</code><CopyButton value={String(value)} onCopy={onCopy}/></div>)}</div> : <div className="record-empty">No {type} records were returned.</div>}
      </details>)}
      {!available.length && <div className="empty-inline">No DNS records match that filter.</div>}</div>
    </section>

    <section className="panel-glass findings-panel">
      <div className="panel-heading-row"><div><span className="section-kicker">CONFIGURATION CHECKS</span><h3>DNS health findings</h3></div><div className="finding-totals"><span className="tone-pass">{dns.health?.summary?.pass ?? '—'} pass</span><span className="tone-warn">{dns.health?.summary?.warning ?? '—'} warnings</span></div></div>
      {findings.length ? <div className="finding-list">{findings.filter(item => !query || `${item.check} ${item.value} ${item.message}`.toLowerCase().includes(query)).map((finding, index) => <div className="finding-row" key={`${finding.check}-${index}`}><span className={`finding-marker finding-${String(finding.status).toLowerCase()}`}>{finding.status === 'PASS' ? <Check size={12}/> : <i/>}</span><div className="finding-copy"><b>{finding.check}</b><span>{finding.message || finding.explanation || 'Finding returned by DNS health analysis.'}</span></div><code className="finding-value">{finding.value ?? '—'}</code></div>)}</div> : <div className="empty-inline">No DNS health findings were returned.</div>}
    </section>
  </div>
}

function AddressCard({ title, type, values, onCopy }) {
  return <article className="address-card panel-glass"><div className="address-card-top"><div><span className="section-kicker">{type} RECORD</span><h3>{title}</h3></div><span className={values.length ? 'address-mark address-live' : 'address-mark'}>{values.length ? values.length : '—'}</span></div>
    {values.length ? <div className="address-values">{values.map((value, index) => <div className="address-value" key={`${type}-${index}`}><code>{value}</code><button className="icon-only" onClick={() => onCopy(value)} aria-label={`Copy ${type} address`}><Clipboard size={13}/></button></div>)}</div> : <div className="address-unavailable">No {type} address was returned</div>}
  </article>
}
