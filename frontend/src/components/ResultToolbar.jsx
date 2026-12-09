import { Copy, Download, RotateCw, Search, Trash2 } from 'lucide-react'

export default function ResultToolbar({ search, setSearch, onCopy, onDownload, onRerun, onClear, disabled }) {
  return <div className="result-toolbar panel-glass">
    <label className="output-search"><Search size={14}/><input placeholder="Search this response" value={search} onChange={event => setSearch(event.target.value)} aria-label="Search diagnostic output"/></label>
    <div className="toolbar-actions"><button onClick={onCopy} disabled={disabled}><Copy size={14}/><span>Copy summary</span></button><button onClick={onDownload} disabled={disabled}><Download size={14}/><span>Download</span></button><button onClick={onRerun} disabled={disabled}><RotateCw size={14}/><span>Run again</span></button><button className="toolbar-clear" onClick={onClear} disabled={disabled}><Trash2 size={14}/><span>Clear</span></button></div>
  </div>
}
