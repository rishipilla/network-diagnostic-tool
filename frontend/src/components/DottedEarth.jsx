import { useEffect, useMemo, useRef } from 'react'

// Static world land mask used for globe shape only. Diagnostic nodes still come
// exclusively from API results and are shown as a separate schematic route.
const WIDTH = 180
const HEIGHT = 90
const LAND_MASK =
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/wf//gAAAAAAAAAAAAAAAAAAAAAAAD/h///wAAAAAAAAAAAAAAAA' +
  'AAAAAAAAAP///4AAAAAAAAAAAAAAAAAAAAAAAAAP///wAAAAAAAAD/4AAAAAAAAAAAAAAB///wAAAAAAAH///wAAAA' +
  'AAAAAPwA+Af//gAAAAAAD//////AAAAP//+AAA/wP//AAAP4AA////////8AAf/////AP4H/4AAA/8A+/////////4' +
  'A//////gD8D/A+AB+AP+/////////8Af/////wAYD+AAAD8A/+/////////wAP/////wGAD4AAAH4D///////////A' +
  'APwH///gH8AAAAAH4///////////4AAPAD///wH+AAAAGCx//////////BwAAAAA////n/AAAAHAD/////////8AwA' +
  'AAAAf/////wAAAbn///9//////8AgAAAAAP/////wAAAHf///5//////4AAAAAAAH/////4AAAB////h//////4AAA' +
  'AAAAD////8AAAAB////D//////wAAAAAAAD////+AAAAB//44H//////hAAAAAAAD////wAAAAfxvwAH//////DAAA' +
  'AAAAD////AAAAAfi3v/H/////+AAAAAAAAD///+AAAAAfATf/H/////EGAAAAAAAB///8AAAAAMGwP/H/////kMAAA' +
  'AAAAA///8AAAAAH+AA///////A4AAAAAAAAf//4AAAAAP/AA///////BAAAAAAAAAP//wAAAAAf//8///////gAAAA' +
  'AAAAAL/gQAAAAA///+/P/////AAAAAAAAAAF/AQAAAAB///+/j/////AAAAAAAAAAE+AAAAAAB////fwD///+AAAAA' +
  'AAAAAAeAAAAAAD////f+B///8gAAAAAAAAAAeAOAAAAD////v+A/z/AAAAAAAAAAAAPMBwAAAD////v8AfB+AAAAAA' +
  'AAAAAAD8AAAAAD////n4AeB+AgAAAAAAAAAAAPAAAAAD////3gAcAfAgAAAAAAAAAAADAAAAAD////4AAcAfAAAAAA' +
  'AAAAAAABBwAAAD/////gAMASAAAAAAAAAAAAAAX/AAAB/////gAIAQAYAAAAAAAAAAAAH/wAAA/////gACAAAAAAAA' +
  'AAAAAAAAH/4AAAMD///AAAAIGAAAAAAAAAAAAAH/8AAAAB//+AAAAkOAAAAAAAAAAAAAP/+AAAAB//4AAAAQeQAAAA' +
  'AAAAAAAAP//gAAAB//4AAAAYewAAAAAAAAAAAAP//4AAAB//wAAAAMOweAAAAAAAAAAAP//+AAAA//wAAAAEAAPAAA' +
  'AAAAAAAAP///AAAA//wAAAAA4AHgAAAAAAAAAAH///AAAA//wAAAAAAAAYAAAAAAAAAAH///AAAA//wAAAAAAAAAAA' +
  'AAAAAAAAD//+AAAA//wgAAAAABxAAAAAAAAAAAB//8AAAA//xgAAAAAHxAAAAAAAAAAAA//8AAAA//hgAAAAAP/gAA' +
  'AAAAAAAAAf/8AAAA//jAAAAAA//wAAAAAAAAAAAf/8AAAAf/DAAAAAD//4AAAAAAAAAAAf/wAAAAf/DAAAAAH//4AA' +
  'AAAAAAAAA//gAAAAf+AAAAAAH//8AAAAAAAAAAA//AAAAAP8AAAAAAH//8AAAAAAAAAAA/+AAAAAP8AAAAAAH//+AA' +
  'AAAAAAAAA/+AAAAAH4AAAAAAH//8AAAAAAAAAAA/8AAAAAHwAAAAAAHwf8AAAAAAAAAAA/4AAAAAAAAAAAAAAAH4AA' +
  'AAAAAAAAB/wAAAAAAAAAAAAAAAB4AEAAAAAAAAB/AAAAAAAAAAAAAAAAAAAGAAAAAAAAB8AAAAAAAAAAAAAAAAAAAA' +
  'AAAAAAAAB8AAAAAAAAAAAAAAAAAQAQAAAAAAAAB4AAAAAAAAAAAAAAAAAAAgAAAAAAAAB4AAAAAAAAAAAAAAAAAAAA' +
  'AAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAAA' +
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'

function decodeMask() {
  try {
    const binary = atob(LAND_MASK)
    return Uint8Array.from(binary, char => char.charCodeAt(0))
  } catch {
    return new Uint8Array(0)
  }
}

function isLand(bytes, latitude, longitude) {
  if (!bytes.length) return false
  const row = Math.min(HEIGHT - 1, Math.max(0, Math.floor(((90 - latitude) / 180) * HEIGHT)))
  const col = Math.min(WIDTH - 1, Math.max(0, Math.floor(((longitude + 180) / 360) * WIDTH)))
  const bit = row * WIDTH + col
  return ((bytes[bit >> 3] >> (7 - (bit & 7))) & 1) === 1
}

function createLandPoints() {
  const bytes = decodeMask()
  const points = []
  const rings = 112
  for (let i = 1; i < rings; i++) {
    const latitude = Math.PI * (.5 - i / rings)
    const cosine = Math.cos(latitude)
    const count = Math.max(1, Math.round(220 * cosine))
    for (let j = 0; j < count; j++) {
      const longitude = -180 + (j / count) * 360
      const latitudeDegrees = latitude * 180 / Math.PI
      if (!isLand(bytes, latitudeDegrees, longitude)) continue
      const longitudeRadians = longitude * Math.PI / 180
      points.push({ x: cosine * Math.sin(longitudeRadians), y: Math.sin(latitude), z: cosine * Math.cos(longitudeRadians) })
    }
  }
  return points
}

export default function DottedEarth({ autoRotate, reducedMotion }) {
  const canvasRef = useRef(null)
  const state = useRef({ rotation: -.32, tilt: .3, dragging: false, x: 0, y: 0 })
  const drawRef = useRef(() => {})
  const landPoints = useMemo(createLandPoints, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return undefined
    let frame = 0
    let lastTime = performance.now()

    const draw = now => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const width = Math.max(1, Math.round(rect.width * dpr))
      const height = Math.max(1, Math.round(rect.height * dpr))
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height }
      context.clearRect(0, 0, width, height)
      const radius = Math.min(width, height) * .39
      const cx = width / 2
      const cy = height / 2

      const glow = context.createRadialGradient(cx, cy, radius * .84, cx, cy, radius * 1.2)
      glow.addColorStop(0, 'rgba(0,229,255,.2)')
      glow.addColorStop(.55, 'rgba(40,123,255,.08)')
      glow.addColorStop(1, 'rgba(5,9,18,0)')
      context.fillStyle = glow
      context.beginPath(); context.arc(cx, cy, radius * 1.2, 0, Math.PI * 2); context.fill()

      const ocean = context.createRadialGradient(cx - radius * .3, cy - radius * .44, radius * .06, cx + radius * .22, cy + radius * .22, radius * 1.25)
      ocean.addColorStop(0, '#15334d'); ocean.addColorStop(.7, '#0a1727'); ocean.addColorStop(1, '#050a13')
      context.fillStyle = ocean
      context.beginPath(); context.arc(cx, cy, radius, 0, Math.PI * 2); context.fill()

      const { rotation, tilt } = state.current
      const cosRotation = Math.cos(rotation), sinRotation = Math.sin(rotation)
      const cosTilt = Math.cos(tilt), sinTilt = Math.sin(tilt)
      for (const point of landPoints) {
        const x = point.x * cosRotation + point.z * sinRotation
        const z0 = -point.x * sinRotation + point.z * cosRotation
        const y = point.y * cosTilt - z0 * sinTilt
        const z = point.y * sinTilt + z0 * cosTilt
        if (z <= .02) continue
        const depth = Math.pow(z, .72)
        context.fillStyle = `rgba(87,220,235,${(.18 + depth * .68).toFixed(2)})`
        context.beginPath()
        context.arc(cx + x * radius, cy - y * radius, Math.max(.6, dpr * (.45 + z * .62)), 0, Math.PI * 2)
        context.fill()
      }

      context.strokeStyle = 'rgba(80,216,255,.24)'
      context.lineWidth = dpr
      context.beginPath(); context.arc(cx, cy, radius, 0, Math.PI * 2); context.stroke()
      // Projected parallels and meridians give the dots spherical depth.
      context.strokeStyle = 'rgba(67,202,232,.13)'
      context.lineWidth = Math.max(.5, dpr * .55)
      for (const ratio of [.34, .68]) {
        context.beginPath(); context.ellipse(cx, cy, radius * .99, radius * ratio, 0, 0, Math.PI * 2); context.stroke()
        context.beginPath(); context.ellipse(cx, cy, radius * ratio, radius * .99, 0, 0, Math.PI * 2); context.stroke()
      }
      lastTime = now
    }

    drawRef.current = draw
    const animate = now => {
      if (autoRotate && !reducedMotion && !state.current.dragging) {
        state.current.rotation -= Math.min((now - lastTime) / 1000, .05) * .18
      }
      draw(now)
      if (autoRotate && !reducedMotion) frame = requestAnimationFrame(animate)
    }
    draw(performance.now())
    if (autoRotate && !reducedMotion) frame = requestAnimationFrame(animate)
    const observer = new ResizeObserver(() => drawRef.current(performance.now()))
    observer.observe(canvas)
    return () => { cancelAnimationFrame(frame); observer.disconnect() }
  }, [autoRotate, landPoints, reducedMotion])

  function pointerDown(event) {
    if (event.button !== 0) return
    state.current.dragging = true
    state.current.x = event.clientX
    state.current.y = event.clientY
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function pointerMove(event) {
    if (!state.current.dragging) return
    const dx = event.clientX - state.current.x
    const dy = event.clientY - state.current.y
    state.current.x = event.clientX
    state.current.y = event.clientY
    state.current.rotation += dx * .0065
    state.current.tilt = Math.max(-.45, Math.min(.75, state.current.tilt + dy * .0045))
    drawRef.current(performance.now())
  }

  function pointerUp(event) {
    state.current.dragging = false
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    drawRef.current(performance.now())
  }

  function handleKeyDown(event) {
    const step = event.shiftKey ? .24 : .1
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    if (event.key === 'ArrowLeft') state.current.rotation -= step
    if (event.key === 'ArrowRight') state.current.rotation += step
    if (event.key === 'ArrowUp') state.current.tilt = Math.max(-.45, state.current.tilt - step)
    if (event.key === 'ArrowDown') state.current.tilt = Math.min(.75, state.current.tilt + step)
    drawRef.current(performance.now())
  }

  return <canvas ref={canvasRef} className="globe-canvas" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} onKeyDown={handleKeyDown} tabIndex={0} role="img" aria-label="Interactive dotted Earth. Drag or use arrow keys to rotate it; diagnostic route nodes are schematic and have no geographic coordinates." />
}
