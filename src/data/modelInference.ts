import type { ArchiveRow, InputKey, ModelParameters, ModelTarget, Pattern, Prediction, RecordHour, RidgeParameters, SensorReading, SensorValues } from './modelTypes'

export const MODEL_INPUTS: InputKey[] = ['PT08.S1(CO)', 'PT08.S2(NMHC)', 'PT08.S3(NOx)', 'PT08.S4(NO2)', 'PT08.S5(O3)', 'T', 'RH', 'AH']
export const MODEL_TARGETS: ModelTarget[] = ['co', 'no2', 'nox', 'nmhc', 'benzene']
export const PATTERNS: Pattern[] = ['Low', 'Moderate', 'High']

export const targetLabels: Record<ModelTarget, string> = { co: 'CO', no2: 'NO₂', nox: 'NOₓ', nmhc: 'NMHC', benzene: 'Benzene' }

export const inputLabels: Record<InputKey, string> = {
  'PT08.S1(CO)': 'CO sensor (S1)',
  'PT08.S2(NMHC)': 'NMHC sensor (S2)',
  'PT08.S3(NOx)': 'NOₓ sensor (S3)',
  'PT08.S4(NO2)': 'NO₂ sensor (S4)',
  'PT08.S5(O3)': 'O₃ sensor (S5)',
  T: 'Temperature (°C)',
  RH: 'Relative humidity (%)',
  AH: 'Absolute humidity',
}

export function decodeHour(row: ArchiveRow, index: number): RecordHour {
  const [timestamp, coSensor, nmhcSensor, noxSensor, no2Sensor, ozoneSensor, T, RH, AH, co, no2, nox, nmhc, benzene, label, split] = row
  return {
    index,
    timestamp,
    hour: Number(timestamp.slice(11, 13)),
    values: { 'PT08.S1(CO)': coSensor, 'PT08.S2(NMHC)': nmhcSensor, 'PT08.S3(NOx)': noxSensor, 'PT08.S4(NO2)': no2Sensor, 'PT08.S5(O3)': ozoneSensor, T, RH, AH },
    measured: { co, no2, nox, nmhc, benzene },
    label,
    split,
  }
}

export function adjacentHour(current: RecordHour, previous: RecordHour | undefined) {
  // The source has clock times without an offset. Use UTC only to compare wall-clock values.
  if (previous && Date.parse(current.timestamp + 'Z') - Date.parse(previous.timestamp + 'Z') === 3_600_000) return previous
}

function dot(values: number[], coefficients: number[]) {
  return values.reduce((sum, value, index) => sum + value * coefficients[index], 0)
}

function ridge(model: RidgeParameters, features: Record<string, number | null | undefined>) {
  const values = model.features.map((key) => features[key])
  if (!values.every((value): value is number => typeof value === 'number' && Number.isFinite(value))) return null
  const scaled = values.map((value, index) => (value - model.mean[index]) / model.scale[index])
  const expanded = model.powers.map((powers) => powers.reduce(
    (product, power, index) => power === 0 ? product : product * scaled[index] ** power,
    1,
  ))
  const result = dot(expanded, model.coefficients) + model.intercept
  return Number.isFinite(result) ? Math.max(0, result) : null
}

export function predictReading(bundle: ModelParameters, reading: SensorReading, previous?: RecordHour): Prediction {
  const angle = reading.hour * (2 * Math.PI / 24)
  const features: Record<string, number | null> = {
    ...reading.values,
    HourSin: Math.sin(angle),
    HourCos: Math.cos(angle),
    SensorMissing: Number(reading.values['PT08.S1(CO)'] === null),
  }
  const model = bundle.classifier
  const transformed = model.features.map((key, index) => {
    const value = features[key]
    const prepared = value === null ? model.median[index] : model.logFeatures.includes(key) ? Math.log1p(value) : value
    return (prepared - model.mean[index]) / model.scale[index]
  })
  const logits = model.coefficients.map((coefficients, index) => dot(transformed, coefficients) + model.intercept[index])
  const peak = Math.max(...logits)
  const scores = logits.map((value) => Math.exp(value - peak))
  const total = scores.reduce((sum, value) => sum + value, 0)
  const classification = Number.isFinite(peak) && total > 0 ? {
    label: model.classes[logits.indexOf(peak)],
    probabilities: Object.fromEntries(model.classes.map((label, index) => [label, scores[index] / total])) as Record<Pattern, number>,
  } : null

  const recent: Record<string, number | null> = { ...features }
  if (previous) {
    for (const field of MODEL_INPUTS) {
      const currentValue = reading.values[field]
      const previousValue = previous.values[field]
      recent[field + '_change'] = currentValue !== null && previousValue !== null ? currentValue - previousValue : null
    }
  }

  const regression = Object.fromEntries(MODEL_TARGETS.map((target) => {
    const models = bundle.regression[target]
    const withHistory = previous && models.recent ? ridge(models.recent, { ...recent, Previous: previous.measured[target] }) : null
    if (withHistory !== null) return [target, { value: withHistory, method: 'previous-hour' }]
    const basic = ridge(models.basic, features)
    return [target, basic === null ? null : { value: basic, method: 'sensor-only' }]
  })) as Prediction['regression']

  const missing = MODEL_INPUTS.filter((key) => reading.values[key] === null)
  const outsideRange = MODEL_INPUTS.filter((key) => {
    const value = reading.values[key]
    const [low, high] = bundle.ranges[key]
    return value !== null && (value < low || value > high)
  })

  return { classification, regression, missing, outsideRange }
}

export function isEvaluationHour(bundle: ModelParameters, target: ModelTarget, index: number) {
  const [first, last] = bundle.regression[target].evaluation
  return index >= first && index <= last
}

export function archiveEstimate(bundle: ModelParameters, hours: RecordHour[], index: number, target: ModelTarget) {
  if (!isEvaluationHour(bundle, target, index)) return null
  const entry = hours[index]
  return predictReading(bundle, entry, adjacentHour(entry, hours[index - 1])).regression[target]?.value ?? null
}

export function makeScenario(values: Record<InputKey, string>, hour: string): SensorReading | null {
  const clockHour = Number(hour)
  if (hour.trim() === '' || !Number.isInteger(clockHour) || clockHour < 0 || clockHour > 23) return null
  const parsed = {} as SensorValues
  for (const key of MODEL_INPUTS) {
    const text = values[key].trim()
    if (!text) {
      parsed[key] = null
      continue
    }
    const value = Number(text)
    if (!Number.isFinite(value) || (key !== 'T' && value < 0) || (key === 'RH' && value > 100)) return null
    parsed[key] = value
  }
  if (MODEL_INPUTS.every((key) => parsed[key] === null)) return null
  return { hour: clockHour, values: parsed }
}
