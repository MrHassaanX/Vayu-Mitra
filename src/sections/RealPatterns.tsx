import { useMemo, useState } from 'react'
import { SectionHeading } from '../components/Section'
import { formatMeasurement, median, patternColors } from '../data/archive'
import { MODEL_TARGETS, PATTERNS, targetLabels } from '../data/modelInference'
import type { ModelParameters, Pattern, RecordHour } from '../data/modelTypes'

export function RealPatterns({ hours, bundle }: { hours: RecordHour[]; bundle: ModelParameters }) {
  const [pattern, setPattern] = useState<Pattern>('Moderate')
  const groups = useMemo(() => Object.fromEntries(PATTERNS.map((label) => [label, hours.filter((entry) => entry.label === label)])) as Record<Pattern, RecordHour[]>, [hours])
  const profile = useMemo(() => MODEL_TARGETS.map((target) => {
    const values = groups[pattern].flatMap((entry) => entry.measured[target] === null ? [] : [entry.measured[target]])
    return { target, value: median(values), count: values.length }
  }), [groups, pattern])
  return (
    <section className="content-section" id="patterns" aria-labelledby="patterns-title">
      <SectionHeading id="patterns-title" label="03 / Observed patterns" title="What the groups contain" copy="Compare the team’s archived cluster labels and the measured concentrations inside each group." />
      <div id="air-quality" className="panel pattern-panel">
        <div className="pattern-distribution">
          <h3>Distribution of recorded labels</h3>
          <div className="pattern-strip" aria-hidden="true">{PATTERNS.map((label) => <span key={label} style={{ flex: groups[label].length, background: patternColors[label] }} />)}</div>
          <div className="pattern-choices" role="group" aria-label="Pollution pattern">
            {PATTERNS.map((label) => (
              <button type="button" key={label} aria-pressed={pattern === label} onClick={() => setPattern(label)}>
                <span className="pattern-dot" style={{ background: patternColors[label] }} /><strong>{label}</strong>
                <span>{groups[label].length.toLocaleString('en')} hours</span><b>{(groups[label].length / hours.length * 100).toFixed(1)}%</b>
              </button>
            ))}
          </div>
          <p className="section-note">The archived labels come from the team’s clustering workflow. The labels describe groups within this archive.</p>
        </div>
        <div className="pattern-profile">
          <h3>{pattern} pattern profile</h3>
          <p className="section-note">Median reference measurements. Missing observations are omitted separately for each pollutant.</p>
          <dl>{profile.map(({ target, value, count }) => (
            <div key={target}><dt>{targetLabels[target]}</dt><dd><strong>{formatMeasurement(value)} <small>{bundle.regression[target].unit}</small></strong><span>{count.toLocaleString('en')} readings</span></dd></div>
          ))}</dl>
        </div>
      </div>
    </section>
  )
}
