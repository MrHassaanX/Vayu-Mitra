import { useMemo, useState } from 'react'
import { ArrowUpRight, ChartNoAxesCombined } from 'lucide-react'
import type { EChartsCoreOption } from 'echarts/core'
import { LazyChart } from '../components/LazyChart'
import { SectionHeading } from '../components/Section'
import { archiveEstimate, isEvaluationHour, MODEL_TARGETS, targetLabels } from '../data/modelInference'
import { chartColors, evaluationPeriod, formatMeasurement, modelDate } from '../data/archive'
import type { ModelParameters, ModelTarget, RecordHour } from '../data/modelTypes'
import { useMedia, useReducedMotion } from '../hooks/useMedia'

export function ArchiveExplorer({ bundle, hours, onUseHour }: { bundle: ModelParameters; hours: RecordHour[]; onUseHour: (index: number) => void }) {
  const [target, setTarget] = useState<ModelTarget>('no2')
  const [scope, setScope] = useState<'evaluation' | 'archive'>('evaluation')
  const [span, setSpan] = useState(24)
  const [index, setIndex] = useState(() => Math.round(bundle.regression.no2.evaluation.reduce((sum, value) => sum + value, 0) / 2))
  const compact = useMedia('(max-width: 600px)')
  const reduced = useReducedMotion()
  const [minimum, maximum] = scope === 'evaluation' ? bundle.regression[target].evaluation : [0, hours.length - 1]
  const position = Math.min(Math.max(index, minimum), maximum)
  const selected = hours[position]
  const unit = bundle.regression[target].unit
  const actual = selected.measured[target]
  const estimated = archiveEstimate(bundle, hours, position, target)
  const valid = isEvaluationHour(bundle, target, position)

  const chart = useMemo<EChartsCoreOption>(() => {
    const size = Math.min(span + 1, maximum - minimum + 1)
    const first = Math.min(Math.max(position - Math.floor(size / 2), minimum), maximum - size + 1)
    const window = hours.slice(first, first + size)
    const forecast = window.map((record) => archiveEstimate(bundle, hours, record.index, target))
    return {
      useUTC: true, animation: !reduced, animationDuration: 420, animationDurationUpdate: 460, animationEasingUpdate: 'cubicOut',
      color: [chartColors.measured, chartColors.estimate],
      textStyle: { color: chartColors.secondary, fontFamily: 'IBM Plex Mono, monospace' },
      aria: { enabled: true },
      tooltip: { trigger: 'axis', confine: true, backgroundColor: chartColors.tooltip, borderWidth: 0,
        textStyle: { color: '#fff', fontSize: 12 }, valueFormatter: (value: number | string | null) => typeof value === 'number' ? value.toFixed(2) + ' ' + unit : 'Unavailable' },
      legend: { top: 4, left: 8, textStyle: { color: chartColors.secondary, fontSize: compact ? 10 : 11 } },
      grid: { top: 54, left: compact ? 41 : 57, right: 20, bottom: 33 },
      xAxis: { type: 'category', data: window.map((record) => modelDate(record.timestamp)), boundaryGap: false,
        axisLabel: { fontSize: 10, hideOverlap: true, interval: span === 168 ? 23 : compact ? 4 : 1, formatter: (value: string) => span === 24 ? value.slice(-5) : value.split(',')[0] },
        axisTick: { show: false }, axisLine: { lineStyle: { color: chartColors.grid } } },
      yAxis: { type: 'value', min: 0, name: unit, nameTextStyle: { color: chartColors.secondary }, splitLine: { lineStyle: { color: chartColors.grid } }, axisLabel: { fontSize: 10 } },
      series: [
        { type: 'line', name: 'Measured', showSymbol: false, lineStyle: { width: 2.1 }, data: window.map((record) => record.measured[target]) },
        { type: 'line', name: 'Held-out estimate', symbolSize: 0, lineStyle: { width: 2, type: 'dashed' }, data: forecast.map((value, offset) => position === first + offset && value !== null ? { value, symbolSize: 10, symbol: 'circle' } : value) },
      ],
    }
  }, [bundle, compact, hours, minimum, maximum, position, reduced, span, target, unit])

  function selectTarget(key: ModelTarget) {
    const [first, last] = bundle.regression[key].evaluation
    setTarget(key)
    setIndex(Math.round((first + last) / 2))
  }

  return (
    <section className="content-section" id="forecast" aria-labelledby="archive-title">
      <SectionHeading id="archive-title" label="02 / Historical evidence" title="Explore the archive" copy="Compare reference-analyzer measurements with predictions on each pollutant’s held-out dates." />
      <div className="panel archive-panel">
        <div className="panel-heading"><div><ChartNoAxesCombined size={18} /><h3>{targetLabels[target]} concentration</h3></div><span className="micro">{scope === 'evaluation' ? 'Chronological evaluation' : 'Full campaign'}</span></div>
        <div className="archive-toolbar">
          <label className="field-label"><span>Pollutant</span><select value={target} onChange={(event) => selectTarget(event.target.value as ModelTarget)}>
            {MODEL_TARGETS.map((key) => <option key={key} value={key}>{targetLabels[key]}</option>)}
          </select></label>
          <label className="field-label"><span>Period</span><select value={scope} onChange={(event) => setScope(event.target.value as typeof scope)}>
            <option value="evaluation">Held-out period</option><option value="archive">Full recorded archive</option>
          </select></label>
          <div className="segmented" role="group" aria-label="Chart range">{[24, 168].map((value) => <button key={value} type="button" aria-pressed={span === value} onClick={() => setSpan(value)}>{value === 24 ? '24 h' : '7 days'}</button>)}</div>
        </div>
        <div className="archive-timeline">
          <label className="field-label"><span>Selected hour <strong>{modelDate(selected.timestamp)}</strong></span><input type="range" min={minimum} max={maximum} value={position} aria-label="Selected archive hour" aria-valuetext={modelDate(selected.timestamp)} onChange={(event) => setIndex(Number(event.target.value))} /></label>
          <a href="#lab" className="text-link" onClick={() => onUseHour(position)}>Use hour in Predict <ArrowUpRight size={14} /></a>
        </div>
        <LazyChart option={chart} label={targetLabels[target] + ' measured and held-out estimated concentrations'} className="replay-chart" />
        <div className="lab-replay-stats">
          <span>Measured <strong>{formatMeasurement(actual)} {actual !== null && unit}</strong></span>
          <span>Estimated <strong>{formatMeasurement(estimated)} {estimated !== null && unit}</strong></span>
          <span>Absolute error <strong>{actual !== null && estimated !== null ? formatMeasurement(Math.abs(actual - estimated)) + ' ' + unit : '—'}</strong></span>
        </div>
        <p className="lab-replay-source">{valid ? 'Evaluation dates' : 'Selected hour is outside evaluation dates'} · {evaluationPeriod(bundle, hours, target)} · Recorded local time. Gaps indicate unavailable values.</p>
      </div>
    </section>
  )
}
