import { useEffect, useRef, useState } from 'react'
import { init, use, type EChartsCoreOption, type EChartsType } from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { AriaComponent, GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { EmptyState } from '../components/Section'

use([LineChart, AriaComponent, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer])

export default function EChart({ option, label }: { option: EChartsCoreOption; label: string }) {
  const container = useRef<HTMLDivElement>(null)
  const chart = useRef<EChartsType>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    const node = container.current
    if (!node) return
    let instance: EChartsType
    try {
      instance = init(node, undefined, { renderer: 'canvas', devicePixelRatio: Math.min(window.devicePixelRatio, 2) })
    } catch {
      setError(true)
      return
    }
    chart.current = instance
    const resize = new ResizeObserver(() => instance.resize())
    resize.observe(node)
    return () => {
      resize.disconnect()
      instance.dispose()
      chart.current = null
    }
  }, [])

  useEffect(() => {
    try {
      chart.current?.setOption(option, { replaceMerge: ['series'] })
    } catch {
      setError(true)
    }
  }, [option])

  if (error) return <EmptyState title="Chart unavailable">The underlying readings are available in Records.</EmptyState>
  return <div className="chart-canvas" ref={container} role="img" aria-label={label} />
}
