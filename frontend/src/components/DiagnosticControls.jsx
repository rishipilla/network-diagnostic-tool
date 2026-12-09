import { ArrowRight, ChevronDown, Globe2, Play, Search } from 'lucide-react'

const choices = [
  ['overview', 'Full diagnostic'], ['dns', 'DNS lookup'], ['ping', 'Ping test'],
  ['traceroute', 'Traceroute'], ['health', 'Network health'], ['network', 'Network diagnostics'],
  ['http', 'HTTP checker'], ['tls', 'SSL / TLS'], ['tcp', 'TCP port check'], ['security', 'Security analysis'],
]

export default function DiagnosticControls({ target, setTarget, active, setActive, onSubmit, busy }) {
  return <form className="command-bar" onSubmit={onSubmit}>
    <div className="command-label"><span className="command-orb"><Search size={16}/></span><div><strong>Run a diagnostic</strong><small>Probe a hostname or IP address</small></div></div>
    <label className="command-target"><Globe2 size={16}/><input value={target} onChange={event => setTarget(event.target.value)} placeholder="Enter a target, e.g. example.com" aria-label="Target hostname or IP" autoCapitalize="none" autoCorrect="off"/><span className="target-hint">HOST / IP</span></label>
    <label className="command-select"><select aria-label="Diagnostic type" value={active} onChange={event => setActive(event.target.value)}>{choices.map(([id, name]) => <option value={id} key={id}>{name}</option>)}</select><ChevronDown size={14}/></label>
    <button className="execute-button" disabled={!target.trim() || busy} type="submit"><span>{busy ? <span className="button-spinner"/> : <Play size={14} fill="currentColor"/>}</span><b>{busy ? 'Running' : 'Run scan'}</b><ArrowRight size={14}/></button>
  </form>
}
