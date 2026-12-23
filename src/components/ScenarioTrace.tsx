import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { formatMeasurement } from '../data/archive'
import { inputLabels, MODEL_INPUTS, MODEL_TARGETS, targetLabels } from '../data/modelInference'
import type { ModelParameters, ModelTarget, Prediction, RecordHour, SensorReading } from '../data/modelTypes'
import { useReducedMotion } from '../hooks/useMedia'

function TraceNumber({ value, unit }: { value: number | null; unit: string }) {
  const reduced = useReducedMotion()
  const node = useRef<HTMLSpanElement>(null)
  const counter = useRef({ currentValue: value ?? 0 })
  const display = value === null ? '—' : formatMeasurement(value) + ' ' + unit
  useEffect(() => {
    const element = node.current
    if (!element || value === null) return
    if (reduced) {
      counter.current.currentValue = value
      element.textContent = formatMeasurement(value) + ' ' + unit
      return
    }
    const animation = gsap.to(counter.current, {
      currentValue: value, duration: .56, ease: 'power2.out',
      onUpdate: () => { element.textContent = formatMeasurement(counter.current.currentValue) + ' ' + unit },
    })
    return () => { animation.kill() }
  }, [reduced, unit, value])
  return <span><span className="sr-only">{display}</span><span aria-hidden="true" ref={node}>{display}</span></span>
}

export function ScenarioTrace({ bundle, recorded, reading, reference, scenario }: {
  bundle: ModelParameters; recorded: RecordHour; reading: SensorReading; reference: Prediction; scenario: Prediction
}) {
  const [target, setTarget] = useState<ModelTarget>('nmhc')
  const baseline = reference.regression[target]?.value ?? null
  const result = scenario.regression[target]?.value ?? null
  const measured = recorded.measured[target]
  const unit = bundle.regression[target].unit
  const max = Math.max(baseline ?? 0, result ?? 0, measured ?? 0, 0.01) * 1.14
  const position = (value: number) => (value / max * 100) + '%'
  const edits = MODEL_INPUTS.filter((field) => recorded.values[field] !== reading.values[field])
  const rows = [
    { key: 'measured', label: 'Recorded', value: measured },
    { key: 'baseline', label: 'Baseline estimate', value: baseline },
    { key: 'scenario', label: 'Scenario estimate', value: result },
  ]

  return (
    <div className="scenario-trace">
      <div className="trace-heading">
        <h4>Concentration trace</h4>
        <label className="field-label"><span className="sr-only">Trace pollutant</span><select value={target} onChange={(event) => setTarget(event.target.value as ModelTarget)}>
          {MODEL_TARGETS.map((key) => <option key={key} value={key}>{targetLabels[key]}</option>)}
        </select></label>
      </div>
      <dl className="trace-rows">
        {rows.map(({ key, label, value }) => (
          <div key={key} className={'trace-row trace-' + key}>
            <dt>{label}</dt>
            <dd><span className="trace-axis" aria-hidden="true">{value !== null && <span className="trace-fill" style={{ width: position(value) }} />}</span><TraceNumber key={target} value={value} unit={unit} /></dd>
          </div>
        ))}
      </dl>
      <p className="trace-edits">
        <strong>Input edits</strong>{' '}
        {edits.length || recorded.hour !== reading.hour ? [
          ...edits.map((key) => inputLabels[key] + ' ' + formatMeasurement(recorded.values[key]) + ' → ' + formatMeasurement(reading.values[key])),
          ...(recorded.hour !== reading.hour ? ['Local hour ' + recorded.hour + ' → ' + reading.hour] : []),
        ].join(' · ') : 'No sensor, weather, or hour edits.'}
      </p>
    </div>
  )
}
