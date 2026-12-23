import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, FlaskConical, RotateCcw } from 'lucide-react'
import { SectionHeading } from '../components/Section'
import { adjacentHour, inputLabels, makeScenario, MODEL_INPUTS, MODEL_TARGETS, PATTERNS, predictReading, targetLabels } from '../data/modelInference'
import type { InputKey, ModelParameters, Prediction, RecordHour, SensorReading } from '../data/modelTypes'
import { useMedia, useReducedMotion } from '../hooks/useMedia'
import { formatMeasurement, modelDate } from '../data/archive'
import { ScenarioTrace } from '../components/ScenarioTrace'
import { AtmosphereStory } from '../components/AtmosphereStory'

type PredictionListener = (prediction: Prediction) => void
type FormValues = Record<InputKey, string>

function fieldsFor(reading: SensorReading): FormValues {
  return Object.fromEntries(MODEL_INPUTS.map((key) => [key, reading.values[key]?.toString() ?? ''])) as FormValues
}

function percent(probability: number) {
  return new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 }).format(probability)
}

function suitableExamples(hours: RecordHour[], ranges: ModelParameters['ranges']) {
  const examples = PATTERNS.flatMap((label) => {
    const matching = hours.flatMap((reading, index) =>
      reading.split === 'test' && reading.label === label && MODEL_INPUTS.every((key) => reading.values[key] !== null)
        && reading.measured.co !== null && reading.measured.no2 !== null && reading.measured.nox !== null ? [index] : [],
    )
    const typical = matching.filter((index) => MODEL_INPUTS.every((key) => {
      const [low, high] = ranges[key]
      const value = hours[index].values[key]
      return value !== null && value >= low && value <= high
    }))
    const pool = typical.length ? typical : matching
    return pool.length ? [{ label, index: pool[Math.floor(pool.length / 2)] }] : []
  })
  return examples
}

function ModelOutputs({ bundle, reference, scenario, inputContext, recorded, reading }: {
  bundle: ModelParameters; reference: Prediction; scenario: Prediction; inputContext: boolean; recorded: RecordHour; reading: SensorReading
}) {
  return (
    <div className="lab-results" aria-live="polite">
      <div className="lab-results-head"><span className="micro">B / Scenario output</span><span className="lab-model-type">{inputContext ? 'Previous hour enabled' : 'Sensor input only'}</span></div>
      <div className="lab-class">
        <span>Predicted pollution pattern</span>
        <strong className={scenario.classification?.label.toLowerCase()}>{scenario.classification?.label ?? 'Unavailable'}</strong>
        <span>Baseline prediction <b>{reference.classification?.label ?? 'Unavailable'}</b></span>
      </div>
      {scenario.classification && <details className="prediction-disclosure"><summary>Pattern probabilities</summary>
        <div className="lab-probabilities" aria-label="Model class probabilities">
          {PATTERNS.map((label) => {
            const value = scenario.classification!.probabilities[label]
            const baseline = reference.classification?.probabilities[label]
            return (
              <div key={label}>
                <span>{label}</span>
                <span className="lab-probability-track" aria-hidden="true">
                  <span className={label.toLowerCase()} style={{ width: percent(value) }} />
                  {baseline !== undefined && <i style={{ left: percent(baseline) }} />}
                </span>
                {baseline !== undefined && <span className="sr-only">Baseline {percent(baseline)}. Scenario </span>}
                <strong>{percent(value)}</strong>
              </div>
            )
          })}
        </div>
      {reference.classification && <p className="lab-probability-key"><span /> Baseline probability marker</p>}
      </details>}
      <dl className="lab-estimates">
        {MODEL_TARGETS.map((target) => {
          const estimate = scenario.regression[target]
          const baseline = reference.regression[target]
          const delta = estimate && baseline ? estimate.value - baseline.value : null
          const deltaText = delta === null ? null : new Intl.NumberFormat('en', { signDisplay: 'exceptZero', maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(delta)
          return (
            <div key={target}>
              <dt>{targetLabels[target]} <small>{bundle.regression[target].unit}</small></dt>
              <dd><strong>{estimate?.value.toFixed(2) ?? '—'}</strong><span>{estimate?.method === 'previous-hour' ? 'Previous-hour model' : estimate ? 'Sensor-only model' : 'Missing inputs'}</span></dd>
              <span className="estimate-references">
                {recorded.measured[target] !== null && <span className="lab-baseline-number">A measured {formatMeasurement(recorded.measured[target])}</span>}
                {baseline && <span className="lab-baseline-number">A estimate {baseline.value.toFixed(2)} {deltaText !== null && <b aria-label={'Change from baseline ' + deltaText}>{deltaText}</b>}</span>}
              </span>
            </div>
          )
        })}
      </dl>
      <details className="prediction-disclosure"><summary>Compare with the baseline</summary><ScenarioTrace bundle={bundle} recorded={recorded} reading={reading} reference={reference} scenario={scenario} /></details>
      <p className="lab-output-note">CO, NO₂ and NOₓ come from the uploaded models. NMHC and benzene are separately fitted. Each estimate describes the entered hour.</p>
      <p className="lab-output-note"><strong>NMHC references span March–May 2004.</strong> Load an NMHC study hour to compare with a measured value.</p>
      {scenario.missing.length > 0 && <p className="lab-output-note">Missing fields include {scenario.missing.map((key) => inputLabels[key]).join(', ')}. The classifier imputes missing inputs it uses. Each concentration model requires its own sensor inputs.</p>}
      {scenario.outsideRange.length > 0 && (
        <p className="lab-domain"><strong>Outside common training values</strong> {scenario.outsideRange.map((key) => inputLabels[key]).join(', ')} fall outside the 1st–99th percentiles of the original training split.</p>
      )}
    </div>
  )
}

function ScenarioLab({ bundle, hours, requestedHour, onPrediction }: { bundle: ModelParameters; hours: RecordHour[]; requestedHour?: number; onPrediction: PredictionListener }) {
  const examples = useMemo(() => suitableExamples(hours, bundle.ranges), [hours, bundle.ranges])
  const start = requestedHour ?? examples.find((example) => example.label === 'Moderate')?.index ?? examples[0]?.index ?? 0
  const [nmhcStart, nmhcEnd] = bundle.regression.nmhc.evaluation
  const nmhcExample = useMemo(() => hours.slice(nmhcStart, nmhcEnd + 1).find((reading) => reading.measured.nmhc !== null && MODEL_INPUTS.every((key) => reading.values[key] !== null)), [hours, nmhcStart, nmhcEnd])
  const [index, setIndex] = useState(start)
  const reference = hours[index]
  const preceding = adjacentHour(reference, hours[index - 1])
  const [form, setForm] = useState(() => fieldsFor(hours[start]))
  const [hour, setHour] = useState(() => String(hours[start].hour))
  const [attachHistory, setAttachHistory] = useState(true)
  const [submitted, setSubmitted] = useState<{ reading: SensorReading; useHistory: boolean }>({ reading: hours[start], useHistory: true })
  const [error, setError] = useState('')
  const resultsAnchor = useRef<HTMLDivElement>(null)
  const compact = useMedia('(max-width: 800px)')
  const reducedMotion = useReducedMotion()
  const eligibleHistory = Boolean(preceding && Number(hour) === reference.hour)
  const previousScenario = submitted.useHistory && submitted.reading.hour === reference.hour ? preceding : undefined
  const referenceOutput = useMemo(() => predictReading(bundle, reference, preceding), [bundle, reference, preceding])
  const scenarioOutput = useMemo(() => predictReading(bundle, submitted.reading, previousScenario), [bundle, submitted, previousScenario])

  useEffect(() => onPrediction(scenarioOutput), [onPrediction, scenarioOutput])

  function loadHour(next: number) {
    const entry = hours[next]
    setIndex(next)
    setForm(fieldsFor(entry))
    setHour(String(entry.hour))
    setAttachHistory(true)
    setSubmitted({ reading: entry, useHistory: true })
    setError('')
  }

  function run(fields: FormValues, nextHour: string, withHistory: boolean) {
    const reading = makeScenario(fields, nextHour)
    if (!reading) {
      setError('Enter at least one valid measurement and a whole local hour from 0 to 23.')
      return
    }
    setSubmitted({ reading, useHistory: withHistory })
    setError('')
    if (compact) {
      resultsAnchor.current?.focus({ preventScroll: true })
      resultsAnchor.current?.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'instant' : 'smooth' })
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    run(form, hour, attachHistory && eligibleHistory)
  }

  function runExample(key: InputKey, value: string) {
    const fields = { ...fieldsFor(reference), [key]: value }
    setForm(fields)
    setHour(String(reference.hour))
    setAttachHistory(true)
    run(fields, String(reference.hour), Boolean(preceding))
  }
  const nmhcSignal = reference.values['PT08.S2(NMHC)']

  return (
    <>
      <div className="panel lab-board">
        <div className="lab-reference">
          <div><p className="micro">A / Archived baseline</p><strong>{modelDate(reference.timestamp)}</strong><span>Recorded pattern <b className={reference.label.toLowerCase()}>{reference.label}</b></span></div>
          <div className="lab-reference-actions">
            <div className="segmented" role="group" aria-label="Choose an archived baseline">
              {examples.map((example) => <button type="button" key={example.label} aria-pressed={example.index === index} onClick={() => loadHour(example.index)}>{example.label}</button>)}
            </div>
            {nmhcExample && <button className="button button-quiet lab-nmhc" type="button" onClick={() => loadHour(nmhcExample.index)}>Load NMHC study hour</button>}
            <button className="icon-button" type="button" aria-label="Previous baseline hour" disabled={index === 0} onClick={() => loadHour(index - 1)}><ChevronLeft size={16} /></button>
            <button className="icon-button" type="button" aria-label="Next baseline hour" disabled={index === hours.length - 1} onClick={() => loadHour(index + 1)}><ChevronRight size={16} /></button>
          </div>
        </div>
        <div className="lab-board-body">
          <form className="lab-form" onSubmit={submit}>
            <div className="lab-form-head"><div><p className="micro">B / Editable scenario</p><h3>Change the inputs</h3></div><button type="button" className="icon-button" aria-label="Reset scenario to baseline" onClick={() => loadHour(index)}><RotateCcw size={15} /></button></div>
            <div className="lab-inputs">
              {MODEL_INPUTS.map((key) => (
                <label key={key}><span>{inputLabels[key]}</span><input type="number" inputMode="decimal" step="any" min={key === 'T' ? undefined : 0} max={key === 'RH' ? 100 : undefined} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} placeholder="Missing" /></label>
              ))}
              <label><span>Local hour (0–23)</span><input type="number" inputMode="numeric" min={0} max={23} step={1} required value={hour} onChange={(event) => setHour(event.target.value)} /></label>
            </div>
            <label className="lab-history-switch"><input type="checkbox" checked={attachHistory && eligibleHistory} disabled={!eligibleHistory} onChange={(event) => setAttachHistory(event.target.checked)} /><span>Use the archived preceding hour</span></label>
            {error && <p className="lab-form-error" role="alert">{error}</p>}
            <div className="lab-submit">
              <button className="button button-primary" type="submit">Run scenario <ArrowRight size={15} /></button>
              <button className="button button-quiet" type="button" disabled={nmhcSignal === null} onClick={() => { if (nmhcSignal !== null) runExample('PT08.S2(NMHC)', (nmhcSignal * 1.1).toFixed(2)) }}>Test +10% NMHC sensor signal</button>
              <button className="text-link lab-dropout" type="button" disabled={reference.values['PT08.S1(CO)'] === null} onClick={() => runExample('PT08.S1(CO)', '')}>Simulate CO sensor dropout</button>
            </div>
            <AtmosphereStory reading={submitted.reading} prediction={scenarioOutput} />
            <p className="lab-form-note">S1–S5 are raw sensor signals. The output cards show estimated concentrations. The archive includes the O₃ sensor signal and has no reference ozone concentration.</p>
          </form>
          <div className="lab-results-anchor" tabIndex={-1} ref={resultsAnchor} aria-label="Scenario result">
            <ModelOutputs bundle={bundle} reference={referenceOutput} scenario={scenarioOutput} inputContext={Boolean(previousScenario)} recorded={reference} reading={submitted.reading} />
          </div>
        </div>
      </div>
    </>
  )
}

export function ModelLab({ bundle, hours, loading, onRetry, request, onPrediction }: {
  onPrediction: PredictionListener
  bundle?: ModelParameters; hours?: RecordHour[]; loading: boolean; onRetry: () => void; request: { index: number; revision: number } | null
}) {
  return (
    <section className="content-section model-lab" id="lab" aria-labelledby="lab-title">
      <SectionHeading id="lab-title" label="01 / Predict" title="Run a prediction" copy="Enter sensor and weather readings for an hour. Compare the pollution pattern and five concentration estimates against an archived baseline." />
      {bundle && hours ? <ScenarioLab onPrediction={onPrediction} key={request?.revision ?? 0} bundle={bundle} hours={hours} requestedHour={request?.index} /> : (
        <div className="panel lab-unavailable">
          <FlaskConical size={21} />
          <p role="status">{loading ? 'Loading trained models and archived measurements…' : 'Model assets could not be loaded.'}</p>
          {!loading && <button className="button button-quiet" type="button" onClick={onRetry}>Retry loading models</button>}
        </div>
      )}
    </section>
  )
}
