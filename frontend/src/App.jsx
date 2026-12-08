import { useMemo, useState } from 'react'
import { Activity, ArrowUpRight, Check, ChevronRight, CircleHelp, Clock3, Command, Compass, FileSearch, Globe2, LockKeyhole, Menu, Network, Play, Radar, RefreshCw, Search, ShieldCheck, TerminalSquare, Wifi, X } from 'lucide-react'
import { runDiagnostic } from './services/api'

const tools = [
  { id: 'overview', label: 'Overview', icon: Compass }, { id: 'dns', label: 'DNS Lookup', icon: Globe2 },
  { id: 'http', label: 'HTTP Checker', icon: FileSearch }, { id: 'tls', label: 'SSL / TLS', icon: LockKeyhole },
  { id: 'tcp', label: 'TCP Port Check', icon: TerminalSquare }, { id: 'network', label: 'Network Path', icon: Network },
  { id: 'security', label: 'Security Analysis', icon: ShieldCheck },
]
const label = Object.fromEntries(tools.map(t => [t.id, t.label]))
const pretty = v => typeof v === 'object' && v !== null ? JSON.stringify(v, null, 2) : String(v ?? '—')

function Stat({ icon: Icon, title, value, caption, tone = '' }) { return <article className="stat"><div className="stat-top"><span>{title}</span><span className={`stat-icon ${tone}`}><Icon size={17}/></span></div><strong>{value}</strong><small>{caption}</small></article> }
function Result({ data }) {
  const entries = useMemo(() => Object.entries(data || {}), [data])
  return <div className="result-grid">{entries.map(([key, value]) => <section className="result-card" key={key}><div className="result-title"><span className="dot"/>{key.replaceAll('_', ' ')}</div><pre>{pretty(value)}</pre></section>)}</div>
}

export default function App() {
  const [active, setActive] = useState('overview'), [target, setTarget] = useState(''), [busy, setBusy] = useState(false), [result, setResult] = useState(null), [error, setError] = useState(''), [history, setHistory] = useState([]), [mobileOpen, setMobileOpen] = useState(false)
  const current = tools.find(t => t.id === active)
  async function scan(event) {
    event?.preventDefault(); if (!target.trim() || busy) return
    setBusy(true); setError(''); setResult(null)
    try { const data = await runDiagnostic(active, target.trim()); setResult(data); setHistory(items => [{ target: target.trim(), tool: active, at: new Date().toLocaleTimeString(), ok: true }, ...items].slice(0, 8)) }
    catch (e) { setError(e.message); setHistory(items => [{ target: target.trim(), tool: active, at: new Date().toLocaleTimeString(), ok: false }, ...items].slice(0, 8)) }
    finally { setBusy(false) }
  }
  function choose(id) { setActive(id); setResult(null); setError(''); setMobileOpen(false) }
  const side = <><div className="brand"><div className="brand-mark"><Radar size={21}/></div><div><b>NetScope</b><small>NETWORK INTELLIGENCE</small></div></div><div className="nav-label">WORKSPACE</div><nav>{tools.map(({ id, label: name, icon: Icon }) => <button className={`nav-item ${active === id ? 'selected' : ''}`} onClick={() => choose(id)} key={id}><Icon size={18}/><span>{name}</span>{active === id && <ChevronRight size={15} className="nav-chevron"/>}</button>)}</nav><div className="sidebar-bottom"><div className="system-pill"><span className="live-dot"/><div><b>System operational</b><small>API ready for diagnostics</small></div></div><button className="nav-item help"><CircleHelp size={17}/>Documentation <ArrowUpRight size={14}/></button></div></>
  return <div className="app-shell">
    <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>{side}</aside>{mobileOpen && <button className="scrim" onClick={() => setMobileOpen(false)} aria-label="Close menu"/>}
    <main className="main-area"><header className="topbar"><button className="mobile-menu icon-button" onClick={() => setMobileOpen(true)}><Menu size={19}/></button><div className="breadcrumb"><span>Workspace</span><ChevronRight size={14}/><b>{current?.label}</b></div><div className="top-right"><span className="api-status"><i/> API connected</span><span className="top-divider"/><div className="avatar">ND</div></div></header>
    <div className="content"><div className="page-heading"><div><div className="eyebrow"><Activity size={14}/> LIVE NETWORK MONITORING</div><h1>{active === 'overview' ? 'Network overview' : current?.label}</h1><p>Run real time diagnostics and understand your network health.</p></div><button className="icon-button refresh" title="Clear results" onClick={() => { setResult(null); setError('') }}><RefreshCw size={17}/></button></div>
      <form className="scan-panel" onSubmit={scan}><div className="scan-copy"><div className="scan-symbol"><Search size={19}/></div><div><b>Start a diagnostic scan</b><small>Enter a domain or hostname to inspect</small></div></div><div className="scan-controls"><label className="target-input"><Globe2 size={17}/><input aria-label="Target domain" placeholder="example.com" value={target} onChange={e => setTarget(e.target.value)}/><span className="input-hint">DOMAIN / IP</span></label><select aria-label="Diagnostic type" value={active} onChange={e => choose(e.target.value)}><option value="overview">Full diagnostics</option>{tools.filter(t => t.id !== 'overview').map(t => <option value={t.id} key={t.id}>{t.label}</option>)}</select><button className="run-button" disabled={!target.trim() || busy}><span>{busy ? <RefreshCw size={16} className="spin"/> : <Play size={15} fill="currentColor"/>}</span>{busy ? 'Scanning…' : 'Run scan'}</button></div></form>
      <div className="section-heading"><div><h2>At a glance</h2><p>Current workspace activity</p></div><span className="updated"><Clock3 size={14}/> Updated just now</span></div>
      <div className="stats-grid"><Stat icon={Radar} title="Scans this session" value={history.length} caption="Temporary session activity" tone="blue"/><Stat icon={Globe2} title="Target" value={target || '—'} caption="Enter a host to begin" tone="cyan"/><Stat icon={ShieldCheck} title="Latest result" value={result ? 'Complete' : error ? 'Needs attention' : 'Waiting'} caption={result ? 'Live diagnostic response' : 'No scan results yet'} tone={error ? 'red' : 'green'}/><Stat icon={Wifi} title="API status" value="Connected" caption="Ready to run checks" tone="green"/></div>
      <div className="workspace-grid"><section className="panel tools-panel"><div className="panel-heading"><div><h2>Diagnostic tools</h2><p>Choose a check to focus your scan</p></div><span className="count-chip">06 TOOLS</span></div><div className="tool-grid">{tools.filter(t => t.id !== 'overview').map(({ id, label: name, icon: Icon }) => <button className={`tool-tile ${active === id ? 'tool-active' : ''}`} onClick={() => choose(id)} key={id}><span className="tile-icon"><Icon size={19}/></span><span className="tile-copy"><b>{name}</b><small>{({ dns: 'Records & DNS health', http: 'Status, headers & redirects', tls: 'Certificate & protocol', tcp: 'Check a specific port', network: 'Reachability & route', security: 'Passive security checks' })[id]}</small></span><ChevronRight size={16} className="tile-arrow"/></button>)}</div></section>
      <section className="panel history-panel"><div className="panel-heading"><div><h2>Recent scans</h2><p>Current browser session</p></div><span className="history-count">{history.length.toString().padStart(2, '0')}</span></div>{history.length ? <div className="history-list">{history.map((item, i) => <button className="history-row" key={`${item.at}-${i}`} onClick={() => { setTarget(item.target); choose(item.tool) }}><span className={`history-icon ${item.ok ? 'success' : 'failed'}`}>{item.ok ? <Check size={15}/> : <X size={15}/>}</span><span className="history-main"><b>{item.target}</b><small>{label[item.tool]}</small></span><time>{item.at}</time></button>)}</div> : <div className="empty-history"><div className="empty-icon"><Command size={20}/></div><b>No scans yet</b><span>Your recent diagnostic runs will appear here.</span></div>}</section></div>
      {(busy || error || result) && <section className="panel output-panel"><div className="panel-heading"><div><h2>Scan results</h2><p>{busy ? `Running ${current?.label.toLowerCase()} against ${target}…` : `Live response for ${target}`}</p></div>{result && <span className="result-badge"><i/> COMPLETED</span>}</div>{busy ? <div className="loading-state"><span className="loader"/><span>Collecting diagnostic data…</span></div> : error ? <div className="error-state"><ShieldCheck size={18}/><div><b>Scan could not be completed</b><span>{error}</span></div></div> : <Result data={result}/>}</section>}
      <footer><span><span className="live-dot"/> All checks run live through your diagnostic API</span><span>NetScope <b>·</b> v1.0</span></footer>
    </div></main>
  </div>
}
