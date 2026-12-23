import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Aperture, Globe2, Grid2X2, Minus, Plus, RotateCcw } from 'lucide-react'
import { useMedia } from '../hooks/useMedia'
import type { GlobeMode, GlobeProps } from '../scene/GlobeScene'
import type { Pattern } from '../data/modelTypes'

const GlobeScene = lazy(() => import('../scene/GlobeScene'))

class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

function StaticGlobe({ loading }: { loading?: boolean }) {
  return (
    <div className={'static-scene' + (loading ? ' scene-loading' : '')}>
      <div className="static-orbit" />
      <div className="static-globe" />
      <span className="sr-only" role="status">{loading ? 'Loading globe' : 'Static globe preview. Interactive 3D is unavailable.'}</span>
    </div>
  )
}

export function GlobeStage({ reducedMotion, pattern }: { reducedMotion: boolean; pattern?: Pattern }) {
  const accent = pattern ? { Low: '#66ddb3', Moderate: '#ffcd79', High: '#ff8673' }[pattern] : '#adc4ae'
  const stage = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<GlobeMode>('atmosphere')
  const [zoom, setZoom] = useState<GlobeProps['zoom']>({ action: 'reset', sequence: 0 })
  const [visible, setVisible] = useState(false)
  const [started, setStarted] = useState(false)
  const [ready, setReady] = useState(false)
  const [hovering, setHovering] = useState(false)
  const onReady = useCallback(() => setReady(true), [])
  const compact = useMedia('(max-width: 800px)')

  useEffect(() => {
    if (!stage.current) return
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting)
      if (entry.isIntersecting) setStarted(true)
    }, { rootMargin: '100px' })
    observer.observe(stage.current)
    return () => observer.disconnect()
  }, [])

  const sceneControls = (
    <>
      <div className="globe-tools glass-crystal" role="group" aria-label="Globe camera">
        <button className="icon-button" type="button" aria-label="Zoom globe in" onClick={() => setZoom((current) => ({ action: 'in', sequence: current.sequence + 1 }))}><Plus size={16} /></button>
        <button className="icon-button" type="button" aria-label="Zoom globe out" onClick={() => setZoom((current) => ({ action: 'out', sequence: current.sequence + 1 }))}><Minus size={16} /></button>
        <button className="icon-button" type="button" aria-label="Reset globe view" onClick={() => setZoom((current) => ({ action: 'reset', sequence: current.sequence + 1 }))}><RotateCcw size={14} /></button>
      </div>
      <div className="globe-switch segmented" role="group" aria-label="Globe layer">
        <button aria-pressed={mode === 'atmosphere'} type="button" onClick={() => setMode('atmosphere')}><Globe2 size={13} /> Natural</button>
        <button aria-pressed={mode === 'grid'} type="button" onClick={() => setMode('grid')}><Grid2X2 size={13} /> Grid</button>
      </div>
    </>
  )

  return (
    <div className="globe-stage" ref={stage} data-hero-visual onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovering(true) }} onPointerLeave={() => setHovering(false)}>
      <div className="scene-key"><span style={{ background: accent, color: '#142f2c' }}><Aperture size={15} /></span><div><strong>{pattern ? 'Prediction · ' + pattern : 'Earth imagery'}</strong><small className="micro">NASA Blue Marble</small></div></div>
      <SceneBoundary fallback={<><StaticGlobe /><span className="globe-fallback micro">Static preview</span></>}>
        <Suspense fallback={<StaticGlobe loading />}>
          {!ready && <StaticGlobe loading />}
          {started && <GlobeScene accent={accent} mode={mode} compact={compact} reducedMotion={reducedMotion} running={visible} pauseRotation={hovering} zoom={zoom} onReady={onReady} />}
          {ready && sceneControls}
        </Suspense>
      </SceneBoundary>
      {ready && <div className="globe-caption micro"><span />{compact ? 'Swipe to rotate' : 'Drag to rotate'}</div>}
    </div>
  )
}
