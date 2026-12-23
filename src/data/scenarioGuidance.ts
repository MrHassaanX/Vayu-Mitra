import type { Prediction, SensorReading } from './modelTypes'

export function heatIndexF(celsius: number, humidity: number) {
  const t = celsius * 1.8 + 32
  if (!Number.isFinite(t) || !Number.isFinite(humidity) || humidity < 0 || humidity > 100 || t < 80 || t > 110) return null
  const r = humidity
  const simple = (t + 61 + (t - 68) * 1.2 + r * .094) / 2
  const screened = (simple + t) / 2
  if (screened < 80) return screened
  let index = -42.379 + 2.04901523 * t + 10.14333127 * r - .22475541 * t * r
    - .00683783 * t ** 2 - .05481717 * r ** 2 + .00122874 * t ** 2 * r
    + .00085282 * t * r ** 2 - .00000199 * t ** 2 * r ** 2
  if (r < 13 && t <= 112) index -= (13 - r) / 4 * Math.sqrt((17 - Math.abs(t - 95)) / 17)
  if (r > 85 && t <= 87) index += (r - 85) / 10 * (87 - t) / 5
  return index
}

export function scenarioGuidance(reading: SensorReading, prediction: Prediction) {
  const temperature = reading.values.T
  const humidity = reading.values.RH
  const heat = temperature === null || humidity === null ? null : heatIndexF(temperature, humidity)
  const heatLevel = heat === null ? null : heat >= 125 ? 4 : heat >= 103 ? 3 : heat >= 90 ? 2 : heat >= 80 ? 1 : 0
  const hotBeyondRange = temperature !== null && temperature * 1.8 + 32 > 110
  const heatTitle = hotBeyondRange ? 'Very hot input' : heatLevel === null ? 'Heat index unavailable' :
    ['Below caution band', 'Caution', 'Extreme caution', 'Danger', 'Extreme danger'][heatLevel]
  const heatAdvice = hotBeyondRange ? 'Check local heat alerts and move strenuous activity to a cooler time or space.'
    : heatLevel === null ? temperature === null || humidity === null ? 'Enter temperature and relative humidity to screen for heat stress.' : 'The heat index screen applies to warm conditions. Check your local forecast for other weather hazards.'
      : ['Follow local weather alerts and allow for direct sun during outdoor activity.',
        'Take breaks in shade and drink water during prolonged outdoor activity.',
        'Shorten strenuous outdoor activity, take cooling breaks, and choose a cooler part of the day.',
        'Move strenuous activity to a cooler time or air-conditioned setting and follow local heat alerts.',
        'Avoid strenuous outdoor activity in the heat, seek an air-conditioned space, and follow local heat alerts.'][heatLevel]
  const co = prediction.regression.co?.value ?? null
  const no2 = prediction.regression.no2?.value ?? null
  const flags = [co !== null && co >= 35 ? 'CO' : '', no2 !== null && no2 >= 200 ? 'NO₂' : ''].filter(Boolean)
  const missing = [co === null ? 'CO' : '', no2 === null ? 'NO₂' : ''].filter(Boolean)
  const airTitle = flags.length ? flags.join(' and ') + ' at or above guidance' : missing.length ? 'Incomplete air comparison' : 'Both estimates below guidance'
  const airAdvice = flags.includes('CO')
    ? 'Verify current conditions with official monitoring. This outdoor model cannot assess an indoor CO alarm.'
    : flags.length ? 'Check official air readings. If local guidance indicates unhealthy air, shorten or postpone strenuous outdoor activity.'
      : missing.length ? 'Use an official local air-quality report to assess outdoor conditions.'
        : 'Check official air quality before outdoor exercise. Other pollutants and longer exposures can still matter.'
  const combined = flags.length && (hotBeyondRange || (heatLevel ?? 0) >= 2)
    ? 'Heat and pollution both warrant attention in this scenario. Consider a cooler indoor activity when local advisories confirm poor outdoor conditions.'
    : null
  return { heat, heatLevel, hotBeyondRange, heatTitle, heatAdvice, co, no2, flags, missing, airTitle, airAdvice, combined }
}
