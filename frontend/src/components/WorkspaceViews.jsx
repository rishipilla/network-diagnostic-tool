import { Activity, ArrowUpRight, CircleHelp, Clock3, History, Radio, Settings2, ShieldCheck, Wifi } from 'lucide-react'
import { getApiBase } from '../services/api'

export function HistoryView({ runs, onOpen }) {
  return <section className="panel-glass history-view"><div className="panel-heading-row"><div><span className="section-kicker">THIS BROWSER SESSION</span><h2>Diagnostic history</h2></div><span className="count-pill">{runs.length} RUNS</span></div>
    {runs.length ? <div className="history-table"><div className="history-table-head"><span>Target</span><span>Diagnostic</span><span>API result</span><span>Time</span><span/></div>{runs.map(run => <button className="history-table-row" key={run.id} onClick={() => onOpen(run)}><span><b>{run.target}</b><small>{run.id.slice(0, 8)}</small></span><span>{run.toolLabel}</span><span className={run.ok ? 'history-ok' : 'history-fail'}><i/>{run.ok ? 'Response received' : 'Request failed'}</span><time>{new Date(run.time).toLocaleString()}</time><ArrowUpRight size={14}/></button>)}</div> : <div className="empty-workspace"><History size={23}/><b>No scans in this session</b><span>Completed requests will appear here. History is held in memory and clears when the page reloads.</span></div>}
  </section>
}

export function SettingsView({ apiState }) {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  return <div className="settings-grid"><section className="panel-glass settings-card"><div className="settings-card-icon"><Radio size={18}/></div><span className="section-kicker">BACKEND CONNECTION</span><h3>Diagnostic API</h3><p>The dashboard sends live requests to the configured FastAPI service.</p><code className="settings-value">{getApiBase()}</code><div className={`settings-status settings-${apiState}`}><i/>{apiState === 'online' ? 'Health endpoint responded' : apiState === 'offline' ? 'Health endpoint unavailable' : 'Checking health endpoint'}</div></section>
    <section className="panel-glass settings-card"><div className="settings-card-icon"><Activity size={18}/></div><span className="section-kicker">ACCESSIBILITY</span><h3>Motion preference</h3><p>Dashboard transitions respect the operating system’s reduced-motion preference.</p><code className="settings-value">{reduced ? 'Reduced motion enabled' : 'Standard motion'}</code><div className="settings-status settings-neutral"><i/>Controlled by your OS/browser</div></section>
    <section className="panel-glass settings-card"><div className="settings-card-icon"><ShieldCheck size={18}/></div><span className="section-kicker">DATA HANDLING</span><h3>Session-only results</h3><p>Diagnostic history stays in browser memory. Results are not sent to a database or persisted after reload.</p><div className="settings-status settings-neutral"><i/>No account or database configured</div></section>
    <section className="panel-glass settings-card"><div className="settings-card-icon"><Wifi size={18}/></div><span className="section-kicker">LIVE MEASUREMENTS</span><h3>Backend-reported metrics</h3><p>Ping counts, loss, response times, and route hops are shown only when present in the API response.</p><div className="settings-status settings-neutral"><i/>Missing measurements stay unavailable</div></section>
  </div>
}

export function Freshness({ lastRun }) {
  return <span className="freshness"><Clock3 size={13}/>{lastRun ? `Last scan ${new Date(lastRun).toLocaleTimeString()}` : 'No diagnostic run yet'}</span>
}
