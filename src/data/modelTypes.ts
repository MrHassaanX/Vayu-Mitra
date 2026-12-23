export type InputKey = 'PT08.S1(CO)' | 'PT08.S2(NMHC)' | 'PT08.S3(NOx)' | 'PT08.S4(NO2)' | 'PT08.S5(O3)' | 'T' | 'RH' | 'AH'
export type ModelTarget = 'co' | 'no2' | 'nox' | 'nmhc' | 'benzene'
export type Pattern = 'Low' | 'Moderate' | 'High'
export type Split = 'train' | 'validation' | 'test'

export type SensorValues = Record<InputKey, number | null>
export type Concentrations = Record<ModelTarget, number | null>

export interface SensorReading {
  hour: number
  values: SensorValues
}

export interface RecordHour extends SensorReading {
  index: number
  timestamp: string
  measured: Concentrations
  label: Pattern
  split: Split
}

interface Scaler {
  features: string[]
  mean: number[]
  scale: number[]
}

export interface RidgeParameters extends Scaler {
  powers: number[][]
  coefficients: number[]
  intercept: number
}

export interface ClassifierParameters extends Scaler {
  logFeatures: string[]
  median: number[]
  coefficients: number[][]
  intercept: number[]
  classes: Pattern[]
}

export interface RegressionMetrics {
  count: number
  recentCount: number
  mae: number
  rmse: number
  r2: number
}

export interface ModelParameters {
  version: 2
  sklearn: string
  classifier: ClassifierParameters
  regression: Record<ModelTarget, {
    unit: string
    origin: 'uploaded' | 'supplemental'
    coverage: [string, string] | null
    evaluation: [number, number]
    basic: RidgeParameters
    recent: RidgeParameters | null
  }>
  ranges: Record<InputKey, [number, number]>
  metrics: {
    classification: { count: number; accuracy: number; macroF1: number; evaluation: [number, number] }
    regression: Record<ModelTarget, RegressionMetrics>
  }
}

type MissingNumber = number | null
export type ArchiveRow = [
  timestamp: string,
  coSensor: MissingNumber, nmhcSensor: MissingNumber, noxSensor: MissingNumber, no2Sensor: MissingNumber, ozoneSensor: MissingNumber,
  temperature: MissingNumber, relativeHumidity: MissingNumber, absoluteHumidity: MissingNumber,
  co: MissingNumber, no2: MissingNumber, nox: MissingNumber, nmhc: MissingNumber, benzene: MissingNumber,
  pattern: Pattern, split: Split,
]

export interface ModelArchive {
  version: 2
  features: InputKey[]
  targets: ModelTarget[]
  rows: ArchiveRow[]
}

export interface Prediction {
  classification: { label: Pattern; probabilities: Record<Pattern, number> } | null
  regression: Record<ModelTarget, { value: number; method: 'sensor-only' | 'previous-hour' } | null>
  missing: InputKey[]
  outsideRange: InputKey[]
}
