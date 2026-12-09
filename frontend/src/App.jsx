import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, AlertTriangle, Check, ChevronRight, Gauge, Globe2, Menu, Radio, RotateCw, ScanLine, ShieldCheck, Wifi, X } from 'lucide-react'
import Sidebar, { navigation } from './components/Sidebar'
import TopNavigation from './components/TopNavigation'
import DiagnosticControls from './components/DiagnosticControls'
import DiagnosticLoader from './components/DiagnosticLoader'
import NetworkStage from './components/NetworkStage'
import DNSResults from './components/DNSResults'
import { NetworkHealthResults, PingResults, TracerouteResults } from './components/NetworkResults'
import ProtocolResults from './components/ProtocolResults'
import ResultToolbar from './components/ResultToolbar'
import { HistoryView, SettingsView } from './components/WorkspaceViews'
import { checkApiHealth, getApiBase, runDiagnostic } from './services/api'
import { getApiError, getNetworkPayload, parseTraceroute, sessionLatency, summarizeDiagnostic } from './utils/diagnostics'
import './styles.css'

const pageTitles = Object.fromEntries(navigation.map(item => [item.id, item.label]))
const toolLabels = { overview: 'Full diagnostic', dns: 'DNS lookup', ping: 'Ping test', traceroute: 'Traceroute', health: 'Network health', network: 'Network diagnostics', http: 'HTTP checker', tls: 'SSL / TLS', tcp: 'TCP port test', security: 'Security analysis' }

function StatCard({ icon: Icon, label, value, detail, tone = 'cyan' }) {
  return <article className={`stat-card panel-glass stat-${tone}`}><div className="stat-card-top"><span>{label}</span><span className="stat-icon"><Icon size={16}/></span></div><strong>{value}</strong><small>{detail}</small><i className="stat-sheen"/></article>
}

function Overview({ metrics, runs, target, setActive, lastRun, result, busy }) {
  const health = metrics.reachable === true ? 'Reachable' : metrics.reachable === false ? 'Unreachable' : 'Awaiting scan'
  const healthTone = metrics.reachable === true ? 'green' : metrics.reachable === false ? 'red' : 'violet'
  return <>
    <section className="welcome-strip"><div><span className="section-kicker"><Activity size={12}/> LIVE OPERATIONS</span><h1>Network command center</h1><p>Run targeted diagnostics and inspect only measurements returned by the API.</p></div><div className="welcome-target"><span>ACTIVE TARGET</span><b>{target || result?.target || 'No target selected'}</b><i className={result ? 'target-pulse target-has-result' : 'target-pulse'}/></div></section>
    <section className="stat-grid">
      <StatCard icon={ScanLine} label="Diagnostics this session" value={metrics.total} detail="Browser session total" tone="cyan"/>
      <StatCard icon={Check} label="API responses" value={metrics.completed} detail="Completed requests" tone="green"/>
      <StatCard icon={AlertTriangle} label="Request errors" value={metrics.failed} detail="Transport or API errors" tone="amber"/>
      <StatCard icon={Activity} label="Mean TCP connect" value={metrics.latencies.length ? `${sessionLatency(runs)?.toFixed(1)} ms` : '—'} detail={metrics.latencies.length ? `${metrics.latencies.length} actual measurement${metrics.latencies.length === 1 ? '' : 's'} · port 443` : 'No measurement returned'} tone="blue"/>
      <StatCard icon={Gauge} label="TCP/443 connectivity" value={health} detail={metrics.reachable == null ? 'Not reported yet' : 'Backend-reported status'} tone={healthTone}/>
    </section>
    <div className="dashboard-grid">
      <NetworkStage hops={result ? parseTraceroute(getNetworkPayload(result)?.traceroute) : []} target={target || result?.target} running={busy}/>
      <section className="quick-actions panel-glass"><div className="panel-heading-row"><div><span className="section-kicker">DIAGNOSTIC WORKBENCH</span><h2>Quick checks</h2></div><span className="live-label"><i/> LIVE</span></div><div className="quick-action-list">{[
        ['dns', 'DNS records', 'Resolve records and health checks', Globe2],
        ['ping', 'Ping target', 'Packet loss and measured response', Activity],
        ['traceroute', 'Trace route', 'Inspect returned network hops', Radio],
        ['health', 'Security posture', 'Review passive security findings', ShieldCheck],
      ].map(([id, title, description, Icon]) => <button className="quick-action" key={id} onClick={() => setActive(id)}><span className="quick-icon"><Icon size={17}/></span><span><b>{title}</b><small>{description}</small></span><ChevronRight size={15}/></button>)}</div><div className="quick-note"><Wifi size={13}/> No global traffic data is exposed by this backend.</div></section>
    </div>
    {result && <section className="overview-latest panel-glass"><div><span className="section-kicker">LATEST OBSERVED RESULT</span><h3>{toolLabels[result.tool] || result.toolLabel} · {result.target}</h3><p>{result.ok ? 'API response received' : result.error}</p></div><button className="text-link" onClick={() => setActive(result.tool)}>{result.ok ? 'Open result' : 'View error'}<ChevronRight size={14}/></button></section>}
    <HistoryPreview runs={runs} setActive={setActive}/>
    <div className="overview-freshness">{lastRun ? `Last request ${new Date(lastRun).toLocaleString()}` : 'No diagnostic requests yet'}<span>·</span> Results remain in this browser session only.</div>
  </>
}

function HistoryPreview({ runs, setActive }) {
  const recent = runs.slice(0, 4)
  return <section className="panel-glass recent-panel"><div className="panel-heading-row"><div><span className="section-kicker">SESSION ACTIVITY</span><h2>Recent diagnostics</h2></div><button className="text-link" onClick={() => setActive('history')}>View history<ChevronRight size={14}/></button></div>
    {recent.length ? <div className="recent-list">{recent.map(run => <button key={run.id} className="recent-row" onClick={() => setActive(run.tool)}><span className={`recent-status ${run.ok ? 'recent-ok' : 'recent-error'}`}>{run.ok ? <Check size={12}/> : <X size={12}/>}</span><span className="recent-target"><b>{run.target}</b><small>{run.toolLabel}</small></span><span className="recent-result">{run.ok ? 'Response received' : 'Request failed'}</span><time>{new Date(run.time).toLocaleTimeString()}</time><ChevronRight size={14}/></button>)}</div> : <div className="empty-inline">Your diagnostic requests will appear here.</div>}
  </section>
}

function ResultContent({ active, data, target, onCopy, search }) {
  if (active === 'dns') return <DNSResults data={data} onCopy={onCopy} search={search}/>
  if (active === 'ping') return <PingResults data={data} target={target} onCopy={onCopy}/>
  if (active === 'traceroute') return <TracerouteResults data={data} target={target} onCopy={onCopy}/>
  if (active === 'health' || active === 'security') return <NetworkHealthResults data={data} search={search}/>
  if (active === 'http' || active === 'tls' || active === 'tcp') return <ProtocolResults type={active} data={data}/>
  if (active === 'network') return <div className="diagnostic-stack"><NetworkStage hops={parseTraceroute(getNetworkPayload(data)?.traceroute)} target={target}/><div className="network-result-grid"><PingResults data={data} target={target} onCopy={onCopy}/><TracerouteResults data={data} target={target} onCopy={onCopy}/></div><div className="network-meta panel-glass"><span><b>TCP/443 connect</b>{getNetworkPayload(data)?.latency_ms == null ? 'Not reported' : `${getNetworkPayload(data).latency_ms} ms`}</span><span><b>Reachability</b>{getNetworkPayload(data)?.reachable == null ? 'Not reported' : getNetworkPayload(data).reachable ? 'Reachable' : 'Unreachable'}</span></div></div>
  if (active === 'overview') return <div className="diagnostic-stack"><DNSResults data={data} onCopy={onCopy} search={search}/><div className="protocol-grid"><ProtocolResults type="http" data={data}/><ProtocolResults type="tls" data={data}/><ProtocolResults type="tcp" data={data}/></div><NetworkHealthResults data={data} search={search}/><div className="network-result-grid"><PingResults data={data} target={target} onCopy={onCopy}/><TracerouteResults data={data} target={target} onCopy={onCopy}/></div></div>
  return <div className="empty-inline">Select a diagnostic tool to inspect its response.</div>
}

function CopyToast({ message, onDismiss }) {
  if (!message) return null
  return <button className="copy-toast" onClick={onDismiss}><Check size={14}/>{message}<X size={13}/></button>
}

export default function App() {
  const [active, setActive] = useState('overview')
  const [target, setTarget] = useState('')
  const [busy, setBusy] = useState(false)
  const [currentRun, setCurrentRun] = useState(null)
  const [error, setError] = useState('')
  const [runs, setRuns] = useState([])
  const [metrics, setMetrics] = useState({ total: 0, completed: 0, failed: 0, latencies: [], reachable: null })
  const [lastRun, setLastRun] = useState(null)
  const [apiState, setApiState] = useState('checking')
  const [search, setSearch] = useState('')
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [toast, setToast] = useState('')
  const pageTitle = pageTitles[active] || 'Network overview'
  const runTarget = currentRun?.target || target

  useEffect(() => {
    let mounted = true
    checkApiHealth().then(() => { if (mounted) setApiState('online') }).catch(() => { if (mounted) setApiState('offline') })
    return () => { mounted = false }
  }, [])

  const navigate = useCallback(id => {
    setActive(id)
    setSearch('')
    if (id !== 'history' && id !== 'settings' && id !== 'overview' && currentRun?.tool !== id) {
      setCurrentRun(null)
      setError('')
    }
  }, [currentRun])

  async function scan(event) {
    event?.preventDefault()
    const actualTarget = target.trim()
    if (!actualTarget || busy) return
    setBusy(true)
    setCurrentRun(null)
    setError('')
    setSearch('')
    const started = new Date().toISOString()
    const tool = active === 'history' || active === 'settings' ? 'overview' : active
    const baseRun = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, target: actualTarget, tool, toolLabel: toolLabels[tool], time: started }
    try {
      const data = await runDiagnostic(tool, actualTarget)
      const run = { ...baseRun, data, ok: true }
      setCurrentRun(run)
      setRuns(previous => [run, ...previous])
      setApiState('online')
      const network = getNetworkPayload(data)
      const latency = Number(network?.latency_ms)
      setMetrics(previous => ({
        ...previous, total: previous.total + 1, completed: previous.completed + 1,
        latencies: Number.isFinite(latency) ? [...previous.latencies, latency] : previous.latencies,
        reachable: typeof network?.reachable === 'boolean' ? network.reachable : previous.reachable,
      }))
      setLastRun(started)
    } catch (caught) {
      const message = getApiError(caught)
      const run = { ...baseRun, error: message, ok: false }
      setError(message)
      setCurrentRun(run)
      setRuns(previous => [run, ...previous])
      setApiState(message.startsWith('Could not reach') ? 'offline' : 'online')
      setMetrics(previous => ({ ...previous, total: previous.total + 1, failed: previous.failed + 1 }))
      setLastRun(started)
    } finally {
      setBusy(false)
    }
  }

  function clearCurrent() {
    setCurrentRun(null)
    setError('')
    setSearch('')
  }

  async function copyText(text, label = 'Copied') {
    if (text == null || text === '') return
    try {
      await navigator.clipboard.writeText(String(text))
      setToast(label)
      window.setTimeout(() => setToast(''), 2200)
    } catch {
      setToast('Clipboard permission unavailable')
      window.setTimeout(() => setToast(''), 3000)
    }
  }

  function copySummary() {
    if (currentRun?.ok) copyText(summarizeDiagnostic(currentRun), 'Summary copied')
  }

  function downloadReport() {
    if (!currentRun?.ok) return
    const blob = new Blob([JSON.stringify({ ...currentRun, generatedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `network-diagnostic-${currentRun.target.replace(/[^a-z0-9.-]/gi, '_')}-${currentRun.time.slice(0, 10)}.json`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  function openHistory(run) {
    setActive(run.tool)
    setTarget(run.target)
    setCurrentRun(run)
    setError(run.error || '')
    setSearch('')
  }

  const selectedResult = useMemo(() => currentRun?.ok ? currentRun.data : null, [currentRun])
  const outputVisible = Boolean(busy || error || currentRun)

  return <div className="noc-shell">
    <div className="ambient ambient-cyan"/><div className="ambient ambient-violet"/><div className="background-grid"/>
    <Sidebar active={active} onNavigate={navigate} collapsed={collapsed} onToggle={() => setCollapsed(value => !value)} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)}/>
    <main className={`main-shell ${collapsed ? 'main-collapsed' : ''}`}>
      <TopNavigation title={pageTitle} apiState={apiState} lastRun={lastRun} onMenu={() => setMobileOpen(true)}/>
      <div className="page-container">
        <div className="page-intro"><div><span className="page-eyebrow"><span className="eyebrow-line"/> NETSCOPE <ChevronRight size={12}/> {pageTitle.toUpperCase()}</span><div className="page-title-row"><h1>{active === 'overview' ? 'Global network operations' : pageTitle}</h1>{active === 'overview' && <span className="session-badge"><i/> SESSION MONITOR</span>}</div><p>{active === 'overview' ? 'Live diagnostic visibility for DNS, reachability, transport, and security checks.' : `Inspect actual ${pageTitle.toLowerCase()} data returned by the diagnostic backend.`}</p></div><button className="icon-button page-refresh" title="Recheck API health" onClick={() => { setApiState('checking'); checkApiHealth().then(() => setApiState('online')).catch(() => setApiState('offline')) }}><RotateCw size={15}/></button></div>

        {apiState === 'offline' && <div className="api-warning"><AlertTriangle size={15}/><span>FastAPI health check is unavailable. Diagnostics will show the API error if the backend cannot be reached.</span><a href={`${getApiBase()}/docs`} target="_blank" rel="noreferrer">Open API docs</a></div>}

        <DiagnosticControls target={target} setTarget={setTarget} active={active === 'history' || active === 'settings' ? 'overview' : active} setActive={navigate} onSubmit={scan} busy={busy}/>

        {active === 'overview' && <Overview metrics={metrics} runs={runs} target={target} setActive={navigate} lastRun={lastRun} result={currentRun?.ok ? currentRun.data : null} busy={busy}/>}
        {active === 'history' && <HistoryView runs={runs} onOpen={openHistory}/>}
        {active === 'settings' && <SettingsView apiState={apiState}/>}

        {outputVisible && active !== 'history' && active !== 'settings' && <section className="output-section" aria-live="polite">
          <div className="output-heading"><div><span className="section-kicker">DIAGNOSTIC OUTPUT</span><h2>{currentRun ? `${currentRun.toolLabel} · ${currentRun.target}` : `${toolLabels[active] || 'Diagnostic'} · ${target}`}</h2><p>{busy ? 'The API call is in progress. Measurements appear after the backend responds.' : error ? 'The request could not be completed.' : `Response received ${currentRun?.time ? `at ${new Date(currentRun.time).toLocaleTimeString()}` : ''}`}</p></div>{currentRun?.ok && <span className="result-state state-good"><i/> RESPONSE RECEIVED</span>}</div>
          {busy ? <DiagnosticLoader target={target} toolLabel={toolLabels[active] || 'Diagnostic'}/> : error ? <div className="error-panel panel-glass"><span className="error-icon"><AlertTriangle size={17}/></span><div><b>Diagnostic request failed</b><span>{error}</span></div><button onClick={scan}><RotateCw size={14}/>Retry</button></div> : currentRun?.ok && <>
            <ResultToolbar search={search} setSearch={setSearch} onCopy={copySummary} onDownload={downloadReport} onRerun={() => scan()} onClear={clearCurrent} disabled={!currentRun?.ok}/>
            {search && <p className="search-context">Search is applied to matching DNS records and findings. Protocol and route details remain unfiltered.</p>}
            <ResultContent active={active} data={selectedResult} target={currentRun.target} onCopy={copyText} search={search}/>
          </>}
        </section>}

        <footer className="app-footer"><span><i/> Live API data · no simulated measurements</span><span>NETSCOPE <b>·</b> Local session</span></footer>
      </div>
    </main>
    <CopyToast message={toast} onDismiss={() => setToast('')}/>
  </div>
}
