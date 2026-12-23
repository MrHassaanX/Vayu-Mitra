import { useMemo, useState } from 'react'
import { ArrowUpRight, FlaskConical } from 'lucide-react'
import { SectionHeading } from '../components/Section'
import { archiveEstimate, MODEL_TARGETS, targetLabels } from '../data/modelInference'
import { evaluationPeriod, formatMeasurement, modelDate } from '../data/archive'
import type { ModelParameters, ModelTarget, RecordHour } from '../data/modelTypes'

export function TrainedPerformance({ bundle, hours, onUseHour }: { bundle: ModelParameters; hours: RecordHour[]; onUseHour: (index: number) => void }) {
  const [target, setTarget] = useState<ModelTarget>('nmhc')
  const evaluation = bundle.metrics.classification
  const largest = useMemo(() => {
    const [start, end] = bundle.regression[target].evaluation
    return hours.slice(start, end + 1).flatMap((record) => {
      const measured = record.measured[target]
      const estimated = measured === null ? null : archiveEstimate(bundle, hours, record.index, target)
      return measured !== null && estimated !== null ? [{ record, measured, estimated, error: Math.abs(measured - estimated) }] : []
    }).sort((first, second) => second.error - first.error).slice(0, 3)
  }, [bundle, hours, target])
  return (
    <section id="model" className="content-section" aria-labelledby="model-title">
      <SectionHeading id="model-title" label="04 / Model checks" title="Where the models hold up" copy="Chronological test scores for the uploaded models and the two models fitted from the archive." />
      <div className="panel trained-performance">
        <div className="panel-heading"><div><FlaskConical size={17} /><h3>Held-out evaluation</h3></div><span className="micro">{evaluation.count.toLocaleString('en')} hours</span></div>
        <dl className="trained-class-metrics">
          <div><dt>Pattern accuracy</dt><dd>{(evaluation.accuracy * 100).toFixed(1)}<small>%</small></dd></div>
          <div><dt>Pattern macro-F1</dt><dd>{(evaluation.macroF1 * 100).toFixed(1)}<small>%</small></dd></div>
        </dl>
        <div className="trained-metric-table">
          <table>
            <thead><tr><th scope="col">Pollutant</th><th scope="col">MAE</th><th scope="col">RMSE</th><th scope="col">R²</th><th scope="col">Scored hours</th><th scope="col">Evaluation dates</th></tr></thead>
            <tbody>
              {MODEL_TARGETS.map((target) => {
                const metrics = bundle.metrics.regression[target]
                return <tr key={target}><th scope="row">{targetLabels[target]} <small>{bundle.regression[target].unit}</small></th><td>{metrics.mae.toFixed(2)}</td><td>{metrics.rmse.toFixed(2)}</td><td>{metrics.r2.toFixed(3)}</td><td>{metrics.count.toLocaleString('en')}</td><td>{evaluationPeriod(bundle, hours, target)}</td></tr>
              })}
            </tbody>
          </table>
        </div>
        <p className="lab-replay-source">CO, NO₂, and NOₓ can use the previous-hour models. NMHC and benzene use sensor-only models. Benzene excludes S2 because it closely mirrors the reference values in this archive.</p>
      </div>
      <div className="panel residual-panel" id="anomalies">
        <div className="panel-heading"><div><h3>Largest held-out errors</h3></div><label className="field-label"><span className="sr-only">Error review pollutant</span><select value={target} onChange={(event) => setTarget(event.target.value as ModelTarget)}>{MODEL_TARGETS.map((key) => <option key={key} value={key}>{targetLabels[key]}</option>)}</select></label></div>
        <ul>{largest.map(({ record, measured, estimated, error }) => (
          <li key={record.timestamp}>
            <a href="#lab" className="text-link" onClick={() => onUseHour(record.index)}>{modelDate(record.timestamp)} <ArrowUpRight size={14} /></a>
            <span>Measured {formatMeasurement(measured)} · estimated {formatMeasurement(estimated)}</span>
            <strong>{formatMeasurement(error)} {bundle.regression[target].unit} error</strong>
          </li>
        ))}</ul>
        <p className="lab-replay-source">Rows are ranked by measured-versus-estimated error for review.</p>
      </div>
    </section>
  )
}
