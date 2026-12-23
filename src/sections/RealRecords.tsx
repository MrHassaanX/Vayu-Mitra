import { useMemo, useState } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, Download, Search } from 'lucide-react'
import { DetailDialog } from '../components/DetailDialog'
import { EmptyState, SectionHeading } from '../components/Section'
import { formatMeasurement, modelDate } from '../data/archive'
import { inputLabels, MODEL_INPUTS, MODEL_TARGETS, PATTERNS, targetLabels } from '../data/modelInference'
import type { ModelParameters, ModelTarget, Pattern, RecordHour } from '../data/modelTypes'

const PAGE_SIZE = 8
const csvCell = (value: string | number | null) => '"' + String(value ?? '').replaceAll('"', '""') + '"'

function exportRecords(rows: RecordHour[], bundle: ModelParameters) {
  const header = ['Local timestamp', 'Archived pattern', 'Notebook split', ...MODEL_TARGETS.map((key) => targetLabels[key] + ' (' + bundle.regression[key].unit + ')'), ...MODEL_INPUTS]
  const data = rows.map((row) => [row.timestamp, row.label, row.split, ...MODEL_TARGETS.map((key) => row.measured[key]), ...MODEL_INPUTS.map((key) => row.values[key])])
  const blob = new Blob(['\ufeff' + [header, ...data].map((row) => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'vayumitra-archived-measurements.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function RealRecords({ bundle, hours, onUseHour }: { bundle: ModelParameters; hours: RecordHour[]; onUseHour: (index: number) => void }) {
  const [target, setTarget] = useState<ModelTarget>('no2')
  const [label, setLabel] = useState<Pattern | ''>('')
  const [search, setSearch] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [withReading, setWithReading] = useState(false)
  const [sort, setSort] = useState<'newest' | 'oldest' | 'highest' | 'lowest'>('newest')
  const [page, setPage] = useState(0)
  const [detail, setDetail] = useState<RecordHour | null>(null)
  const term = search.trim().toLowerCase()
  const records = useMemo(() => {
    const filtered = hours.filter((item) =>
      (!label || item.label === label) && (!from || item.timestamp.slice(0, 10) >= from)
      && (!to || item.timestamp.slice(0, 10) <= to) && (!withReading || item.measured[target] !== null)
      && (!term || item.timestamp.toLowerCase().replace('t', ' ').includes(term) || String(item.measured[target] ?? '').includes(term)),
    )
    if (sort === 'oldest') return filtered
    if (sort === 'newest') return filtered.reverse()
    return filtered.sort((first, second) => {
      const a = first.measured[target]
      const b = second.measured[target]
      if (a === null) return b === null ? 0 : 1
      if (b === null) return -1
      return sort === 'highest' ? b - a : a - b
    })
  }, [from, hours, label, sort, target, term, to, withReading])

  const pages = Math.max(1, Math.ceil(records.length / PAGE_SIZE))
  const active = Math.min(page, pages - 1)
  const visible = records.slice(active * PAGE_SIZE, (active + 1) * PAGE_SIZE)
  const unit = bundle.regression[target].unit

  function change<T>(setter: (value: T) => void, value: T) {
    setter(value)
    setPage(0)
  }

  return (
    <section className="content-section" id="observations" aria-labelledby="records-title">
      <SectionHeading id="records-title" label="05 / Source records" title="Inspect any reading" copy="Search the supplied archive, inspect original inputs and reference values, or export the filtered rows." action={<button type="button" className="button button-quiet" disabled={!records.length} onClick={() => exportRecords(records, bundle)}><Download size={16} /> Export CSV</button>} />
      <div className="panel records-panel">
        <div className="records-controls">
          <label className="search-field"><Search size={16} /><span className="sr-only">Search records</span><input type="search" value={search} placeholder="Search timestamp or value" onChange={(event) => change(setSearch, event.target.value)} /></label>
          <label className="field-label"><span>Pollutant</span><select value={target} onChange={(event) => change(setTarget, event.target.value as ModelTarget)}>{MODEL_TARGETS.map((key) => <option key={key} value={key}>{targetLabels[key]}</option>)}</select></label>
          <label className="field-label"><span>Pattern</span><select value={label} onChange={(event) => change(setLabel, event.target.value as Pattern | '')}><option value="">All patterns</option>{PATTERNS.map((key) => <option key={key}>{key}</option>)}</select></label>
          <label className="field-label"><span>Sort</span><select value={sort} onChange={(event) => change(setSort, event.target.value as typeof sort)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="highest">Highest value first</option><option value="lowest">Lowest value first</option></select></label>
          <label className="field-label"><span>From</span><input type="date" value={from} onChange={(event) => change(setFrom, event.target.value)} /></label>
          <label className="field-label"><span>To</span><input type="date" value={to} onChange={(event) => change(setTo, event.target.value)} /></label>
          <label className="records-missing"><input type="checkbox" checked={withReading} onChange={(event) => change(setWithReading, event.target.checked)} /> Measured values only</label>
        </div>
        {visible.length ? <table className="records-table"><thead><tr><th scope="col">Recorded local time</th><th scope="col">{targetLabels[target]} · {unit}</th><th scope="col">Pattern</th><th scope="col"><span className="sr-only">Details</span></th></tr></thead><tbody>
          {visible.map((item) => <tr key={item.timestamp}>
            <th scope="row">{modelDate(item.timestamp)}</th><td>{formatMeasurement(item.measured[target])}</td><td><span className={'pattern-tag ' + item.label.toLowerCase()}>{item.label}</span></td>
            <td><button className="icon-button" type="button" aria-label={'Inspect ' + modelDate(item.timestamp)} onClick={() => setDetail(item)}><ArrowUpRight size={15} /></button></td>
          </tr>)}
        </tbody></table> : <EmptyState title="No matching measurements">Adjust your filters to see more rows.</EmptyState>}
        <div className="records-pagination">
          <span aria-live="polite">{records.length.toLocaleString('en')} matching hours</span>
          <div><button className="icon-button" type="button" aria-label="Previous records page" disabled={active === 0} onClick={() => setPage(active - 1)}><ChevronLeft size={16} /></button><span>{active + 1} / {pages}</span><button className="icon-button" type="button" aria-label="Next records page" disabled={active + 1 === pages} onClick={() => setPage(active + 1)}><ChevronRight size={16} /></button></div>
        </div>
      </div>
      {detail && (
        <DetailDialog label="Archived measurement" title={modelDate(detail.timestamp)} onClose={() => setDetail(null)}>
          <p>Pattern <strong>{detail.label}</strong> · Notebook split <strong>{detail.split}</strong></p>
          <a className="button button-primary" href="#lab" onClick={() => { onUseHour(detail.index); setDetail(null) }}>Use this hour in Predict <ArrowUpRight size={15} /></a>
          <h3>Reference concentrations</h3>
          <dl className="detail-facts">{MODEL_TARGETS.map((key) => <div key={key}><dt>{targetLabels[key]}</dt><dd>{formatMeasurement(detail.measured[key])} {detail.measured[key] !== null && bundle.regression[key].unit}</dd></div>)}</dl>
          <h3>Sensor and weather inputs</h3>
          <dl className="detail-facts">{MODEL_INPUTS.map((key) => <div key={key}><dt>{inputLabels[key]}</dt><dd>{formatMeasurement(detail.values[key])}</dd></div>)}</dl>
        </DetailDialog>
      )}
    </section>
  )
}
