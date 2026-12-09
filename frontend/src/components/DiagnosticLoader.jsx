import { Activity, CircleDot, ScanLine } from 'lucide-react'

export default function DiagnosticLoader({ target, toolLabel }) {
  return <section className="execution-panel" aria-live="polite">
    <div className="execution-icon"><ScanLine size={21}/><i/></div>
    <div className="execution-copy"><div className="execution-title"><strong>{toolLabel} in progress</strong><span className="working-tag"><i/> ACTIVE REQUEST</span></div>
      <p>Request sent to <b>{target}</b>. The backend does not expose per-stage progress, so this indicator stays indeterminate until it responds.</p>
      <div className="indeterminate-track"><i/></div>
    </div>
    <div className="execution-wait"><Activity size={15}/><span><CircleDot size={8}/> Waiting for API response</span></div>
  </section>
}
