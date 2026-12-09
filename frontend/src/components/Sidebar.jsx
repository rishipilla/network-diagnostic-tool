import { Activity, ChevronLeft, ChevronRight, CircleHelp, Compass, FileSearch, Gauge, Globe2, History, LockKeyhole, Network, Radar, Route, Settings2, ShieldCheck, TerminalSquare, X } from 'lucide-react'
import { getApiBase } from '../services/api'

export const navigation = [
  { id: 'overview', label: 'Operations overview', icon: Compass, group: 'MONITOR' },
  { id: 'dns', label: 'DNS diagnostics', icon: Globe2, group: 'MONITOR' },
  { id: 'ping', label: 'Ping diagnostics', icon: Activity, group: 'MONITOR' },
  { id: 'traceroute', label: 'Traceroute', icon: Route, group: 'MONITOR' },
  { id: 'health', label: 'Network health', icon: Gauge, group: 'MONITOR' },
  { id: 'history', label: 'Scan history', icon: History, group: 'WORKSPACE' },
  { id: 'settings', label: 'Settings', icon: Settings2, group: 'WORKSPACE' },
  { id: 'http', label: 'HTTP checker', icon: FileSearch, group: 'TOOLS' },
  { id: 'tls', label: 'SSL / TLS', icon: LockKeyhole, group: 'TOOLS' },
  { id: 'tcp', label: 'TCP port test', icon: TerminalSquare, group: 'TOOLS' },
  { id: 'security', label: 'Security analysis', icon: ShieldCheck, group: 'TOOLS' },
  { id: 'network', label: 'Network diagnostics', icon: Network, group: 'TOOLS' },
]

export default function Sidebar({ active, onNavigate, collapsed, onToggle, mobileOpen, onClose }) {
  const groups = [...new Set(navigation.map(item => item.group))]
  return <>
    {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={onClose} />}
    <aside className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''} ${mobileOpen ? 'sidebar-mobile-open' : ''}`}>
      <div className="brand-row">
        <div className="brand-mark"><Radar size={20} strokeWidth={1.8} /></div>
        {!collapsed && <div className="brand-copy"><strong>NETSCOPE</strong><span>NETWORK OPERATIONS</span></div>}
        <button className="mobile-close" onClick={onClose} aria-label="Close sidebar"><X size={17}/></button>
      </div>

      <div className="workspace-select"><span className="workspace-avatar">N</span>{!collapsed && <><span><b>Network workspace</b><small>Local diagnostics</small></span><ChevronRight size={14}/></>}</div>

      <nav className="side-nav" aria-label="Main navigation">
        {groups.map(group => <div className="nav-group" key={group}>
          {!collapsed && <div className="nav-group-label">{group}</div>}
          {navigation.filter(item => item.group === group).map(({ id, label, icon: Icon }) => <button
            key={id} className={`side-link ${active === id ? 'side-link-active' : ''}`}
            onClick={() => { onNavigate(id); onClose() }} title={collapsed ? label : undefined}
            aria-current={active === id ? 'page' : undefined}>
            <Icon size={17} strokeWidth={1.8}/>{!collapsed && <span>{label}</span>}
            {active === id && <i className="side-active-mark"/>}
          </button>)}
        </div>)}
      </nav>

      <div className="sidebar-footer">
        <a className="side-link docs-link" href={`${getApiBase()}/docs`} target="_blank" rel="noreferrer" title={collapsed ? 'API documentation' : undefined}>
          <CircleHelp size={17}/>{!collapsed && <span>API documentation</span>}<span className="external-mark">↗</span>
        </a>
        <button className="collapse-toggle" onClick={onToggle} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {collapsed ? <ChevronRight size={16}/> : <><ChevronLeft size={16}/><span>Collapse sidebar</span></>}
        </button>
      </div>
    </aside>
  </>
}
