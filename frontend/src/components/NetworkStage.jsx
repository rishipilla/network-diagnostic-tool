import { useEffect, useMemo, useState } from 'react'
import { Globe2, Orbit, Pause, Play, Radio, RotateCcw, Route } from 'lucide-react'
import DottedEarth from './DottedEarth'

const MAX_VISIBLE_HOPS = 12

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(query.matches)
    update()
    query.addEventListener?.('change', update)
    return () => query.removeEventListener?.('change', update)
  }, [])
  return reduced
}

export default function NetworkStage({ hops = [], running = false, target }) {
  const reducedMotion = usePrefersReducedMotion()
  const [autoRotate, setAutoRotate] = useState(true)
  const [resetKey, setResetKey] = useState(0)
  const [selectedHop, setSelectedHop] = useState(null)
  const points = useMemo(() => hops.slice(0, MAX_VISIBLE_HOPS).map((hop, index, visible) => {
    const position = visible.length < 2 ? .5 : index / (visible.length - 1)
    return {
      ...hop,
      x: 120 + Math.sin((position * .82 + .08) * Math.PI) * 47 + Math.sin(index * 1.6) * 8,
      y: 55 + position * 118,
    }
  }), [hops])
  const routePath = points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ')
  const currentHop = hops.find(hop => hop.hop === selectedHop)
  function resetView() {
    setResetKey(value => value + 1)
    setAutoRotate(true)
    setSelectedHop(null)
  }

  function selectHop(hop) {
    setSelectedHop(hop.hop)
    setAutoRotate(false)
  }

  return <section className={`network-stage panel-glass ${running ? 'stage-scanning' : ''}`}>
    <div className="stage-heading">
      <div><span className="section-kicker"><Orbit size={12}/> GLOBAL NETWORK VIEW</span><h2>Network topology</h2></div>
      <div className="stage-tools">
        <span className="illustrative-tag"><i/>{points.length ? 'OBSERVED ROUTE · NOT GEOLOCATED' : 'ILLUSTRATIVE · NO LIVE TRAFFIC'}</span>
        <button className="stage-control" type="button" onClick={() => setAutoRotate(value => !value)} aria-label={autoRotate ? 'Pause globe rotation' : 'Resume globe rotation'} title={autoRotate ? 'Pause rotation' : 'Resume rotation'}>
          {autoRotate && !reducedMotion ? <Pause size={12}/> : <Play size={12}/>}
        </button>
        <button className="stage-control" type="button" onClick={resetView} aria-label="Reset globe view" title="Reset view"><RotateCcw size={12}/></button>
      </div>
    </div>
    <div className="globe-scene">
      <div className="space-halo"/><div className="space-stars star-a"/><div className="space-stars star-b"/>
      <div className="globe-orbit orbit-one"/><div className="globe-orbit orbit-two"/>
      <DottedEarth key={resetKey} autoRotate={autoRotate} reducedMotion={reducedMotion}/>
      <svg className="globe-route-overlay" viewBox="0 0 240 240" role="group" aria-label="Observed traceroute hop sequence. Positions are schematic, not geographic.">
        <defs>
          <linearGradient id="routeStroke" x1="0" x2="1"><stop stopColor="#2e7cff"/><stop offset="1" stopColor="#44f0ef"/></linearGradient>
        </defs>
        {points.length > 0 && <g className="observed-route">
          {points.length > 1 && <path d={routePath} fill="none" stroke="url(#routeStroke)" strokeWidth="1.6" strokeDasharray="4 4"/>}
          {points.map(point => <g
            key={point.hop}
            className={`route-node ${point.timedOut ? 'node-timeout' : ''} ${selectedHop === point.hop ? 'route-node-selected' : ''}`}
            role="button"
            tabIndex="0"
            aria-label={`Select hop ${point.hop}: ${point.address || (point.timedOut ? 'timeout' : point.hostname || 'address unavailable')}`}
            aria-pressed={selectedHop === point.hop}
            onPointerDown={event => event.stopPropagation()}
            onClick={event => { event.stopPropagation(); selectHop(point) }}
            onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectHop(point) } }}
          >
            <circle cx={point.x} cy={point.y} r="8" className="route-pulse"/><circle cx={point.x} cy={point.y} r="3.3"/>
            <text x={point.x + 9} y={point.y - 7}>{point.hop}</text>
            <title>{`Hop ${point.hop}: ${point.address || (point.timedOut ? 'Timeout' : point.hostname || 'Address unavailable')}. Diagrammatic position.`}</title>
          </g>)}
        </g>}
      </svg>
      <div className="globe-caption"><span className="globe-caption-icon"><Globe2 size={14}/></span><div><b>{currentHop ? `Selected hop ${currentHop.hop}` : points.length ? `${points.length} route hops shown` : 'Abstract sphere · not a live map'}</b><small>{currentHop ? `${currentHop.address || currentHop.hostname || (currentHop.timedOut ? 'Timed out' : 'No address reported')} · ${currentHop.responseTime == null ? currentHop.timedOut ? 'No response' : currentHop.subMillisecondCount ? 'Under 1 ms' : 'No timing reported' : `${currentHop.responseTime.toFixed(2)} ms`}` : points.length ? `Tap a hop to inspect it. Positions show sequence only for ${target || 'the target'}; no coordinates are available.` : 'The API returns no geographic locations or global traffic data.'}</small></div></div>
      {running && <div className="scan-sweep"/>}
      <div className="globe-side-readout readout-top"><span className="readout-dot"/><span>{autoRotate && !reducedMotion ? 'ROTATION' : 'VISUALIZATION'}</span><b>{points.length ? currentHop ? `HOP ${currentHop.hop}` : 'ROUTE SEQUENCE' : 'TOPOLOGY MODE'}</b></div>
      <div className="globe-side-readout readout-bottom"><Radio size={13}/><span>Target</span><b>{target || 'Awaiting scan'}</b></div>
    </div>
    {points.length > 0 && <div className="stage-route-summary"><Route size={14}/><span>{points.length < hops.length ? `Showing ${points.length} of ${hops.length} returned hops. ` : ''}Select a node to inspect its returned address and timing. Node positions are diagrammatic and not geographic.</span></div>}
  </section>
}
