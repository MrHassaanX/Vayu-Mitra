import type { ModelParameters, ModelTarget, Pattern, RecordHour } from './modelTypes'

const clock = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' })
const calendar = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const measurement = new Intl.NumberFormat('en', { maximumFractionDigits: 2 })

export const modelDate = (timestamp: string) => clock.format(new Date(timestamp + 'Z'))
export const modelDay = (timestamp: string) => calendar.format(new Date(timestamp + 'Z'))
export const formatMeasurement = (value: number | null) => value === null ? '—' : measurement.format(value)

export const patternColors: Record<Pattern, string> = { Low: '#1e7162', Moderate: '#875b25', High: '#a53f50' }
export const chartColors = { measured: '#21594e', estimate: '#a0442b', secondary: '#4f5b55', grid: '#d4dad2', tooltip: '#192923' }

export function evaluationPeriod(bundle: ModelParameters, hours: RecordHour[], target: ModelTarget) {
  const [first, last] = bundle.regression[target].evaluation
  return modelDay(hours[first].timestamp) + ' – ' + modelDay(hours[last].timestamp)
}

export function median(values: number[]) {
  if (!values.length) return null
  const sorted = [...values].sort((first, second) => first - second)
  const center = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[center] : (sorted[center - 1] + sorted[center]) / 2
}
