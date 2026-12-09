import { Bell, Menu, Radio, ShieldCheck } from 'lucide-react'

export default function TopNavigation({ title, apiState, lastRun, onMenu }) {
  const statusText = { checking: 'Checking API', online: 'API connected', offline: 'API unavailable' }[apiState]
  return <header className="top-navigation">
    <button className="mobile-menu-button" onClick={onMenu} aria-label="Open navigation"><Menu size={19}/></button>
    <div className="top-title"><span className="top-overline">NETWORK OPERATIONS CENTER</span><strong>{title}</strong></div>
    <div className="top-actions">
      <div className={`backend-state backend-${apiState}`}><span className="status-orb"/><span>{statusText}</span></div>
      {lastRun && <div className="last-run"><span>LAST SCAN</span><b>{new Date(lastRun).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</b></div>}
      <div className="top-icon-badge" title="Diagnostic API"><Radio size={16}/></div>
      <div className="profile-mark" aria-label="Network Diagnostic Tool"><ShieldCheck size={17}/></div>
    </div>
  </header>
}
