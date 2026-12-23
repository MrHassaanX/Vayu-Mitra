import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Menu, X } from 'lucide-react'

const links = [
  { id: 'home', label: 'Overview' },
  { id: 'lab', label: 'Predict' },
  { id: 'forecast', label: 'Archive' },
  { id: 'patterns', label: 'Patterns' },
  { id: 'model', label: 'Model checks' },
  { id: 'observations', label: 'Records' },
]

export function Brand() {
  return (
    <a className="brand" href="#home" aria-label="VayuMitra home">
      <span className="brand-icon"><img src={import.meta.env.BASE_URL + 'vayu.svg'} width="32" height="32" alt="" /></span>
      <span>VAYUMITRA</span>
    </a>
  )
}

export default function Navigation({ modelsStatus }: { modelsStatus: 'loading' | 'ready' | 'error' }) {
  const [active, setActive] = useState('home')
  const [mobileOpen, setMobileOpen] = useState(false)
  const modeDetails = useRef<HTMLDetailsElement>(null)
  const activeLink = useRef('home')
  const modelsReady = modelsStatus === 'ready'
  const modelsDescription = {
    loading: 'Loading source records and fitted parameters',
    ready: 'Historical measurements and fitted pollutant models',
    error: 'The archive or model parameters could not be loaded',
  }[modelsStatus]

  useEffect(() => {
    let frame = 0
    function trackSection() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const limit = Math.min(window.innerHeight * .38, 260)
        const sections = links.flatMap(({ id }) => {
          const top = document.getElementById(id)?.getBoundingClientRect().top
          return top !== undefined && top < limit ? [{ id, top }] : []
        })
        const furthest = Math.max(...sections.map((item) => item.top))
        const visibleRow = sections.filter((item) => furthest - item.top < 2)
        const current = visibleRow.find((item) => item.id === activeLink.current) ?? visibleRow[0]
        activeLink.current = current?.id ?? 'home'
        setActive(activeLink.current)
      })
    }
    trackSection()
    window.addEventListener('scroll', trackSection, { passive: true })
    window.addEventListener('resize', trackSection)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', trackSection)
      window.removeEventListener('resize', trackSection)
    }
  }, [])

  useEffect(() => {
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !modeDetails.current?.contains(event.target)) {
        modeDetails.current?.removeAttribute('open')
      }
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (modeDetails.current?.open) {
          modeDetails.current.open = false
          modeDetails.current.querySelector('summary')?.focus()
        }
        setMobileOpen(false)
      }
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [])

  return (
    <header className="site-header">
      <div className="header-inner wrap">
        <Brand />
        <nav id="site-nav" aria-label="Main navigation" className={mobileOpen ? 'site-nav is-open' : 'site-nav'}>
          {links.filter(({ id }) => modelsReady || ['home', 'lab'].includes(id)).map(({ id, label }) => (
            <a href={'#' + id} key={id} aria-current={id === active ? 'location' : undefined} onClick={() => { activeLink.current = id; setActive(id); setMobileOpen(false) }}>{label}</a>
          ))}
        </nav>
        <div className="header-actions">
          <details className="mode-details" ref={modeDetails}>
            <summary className="mode-badge" aria-label="Archive status"><span className="status-dot" /><span>{modelsReady ? <>Archive<span className="mode-extra"> ready</span></> : modelsStatus === 'loading' ? 'Loading' : 'Unavailable'}</span><ChevronDown size={13} /></summary>
            <div className="mode-popover">
              <p className="micro">Data source</p>
              <p><strong>UCI Air Quality</strong><span>{modelsDescription}</span></p>
              <p><strong>Prediction type</strong><span>Same-hour concentration estimates</span></p>
            </div>
          </details>
          <button type="button" className="icon-button nav-toggle" aria-expanded={mobileOpen} aria-controls="site-nav" aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'} onClick={() => setMobileOpen(!mobileOpen)}>
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  )
}
