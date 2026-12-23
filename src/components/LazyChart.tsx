import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { EChartsCoreOption } from 'echarts/core'

const Chart = lazy(() => import('../charts/EChart'))

function ChartSkeleton() {
  return <div className="chart-skeleton" aria-hidden="true" />
}

export function LazyChart({ option, label, className = '' }: { option: EChartsCoreOption; label: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (!ref.current) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true)
        observer.disconnect()
      }
    }, { rootMargin: '250px' })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])

  return (
    <div className={'chart-slot ' + className} ref={ref}>
      {visible ? <Suspense fallback={<ChartSkeleton />}><Chart option={option} label={label} /></Suspense> : <ChartSkeleton />}
    </div>
  )
}
