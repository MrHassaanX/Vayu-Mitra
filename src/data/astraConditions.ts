import type { Prediction, SensorReading } from './modelTypes'

// Visual presets, not visibility estimates. Humidity and NO₂ vary the haze
// within each band without ever replacing the classifier's label.
const presets = {
  Low: {name:'Clear horizon',density:.005,clarity:1,veil:.015,sky:'#0a79c8',horizon:'#cdeef5',
    view:'Crisp rooftops in daylight give way to a star field and the Milky Way after dark.'},
  Moderate: {name:'Hazy horizon',density:.016,clarity:.22,veil:.34,sky:'#778f9c',horizon:'#efcc93',
    view:'A golden haze softens the skyline. Only a few bright stars remain above the city glow.'},
  High: {name:'Dense smog',density:.039,clarity:0,veil:.83,sky:'#837367',horizon:'#b59478',
    view:'A thick veil obscures the sun and far bank. At night the glow fills the sky and hides the stars.'},
  Unknown: {name:'No classification',density:.01,clarity:.12,veil:.2,sky:'#728896',horizon:'#bbc7c8',
    view:'The model returned no pattern. This neutral scene has no visibility interpretation.'},
}

export function astraConditions(reading:SensorReading,prediction:Prediction){
  const label=prediction.classification?.label ?? 'Unknown'
  const profile=presets[label]
  const rh=reading.values.RH
  const no2=prediction.regression.no2?.value
  const variation=label==='Unknown'?0:Math.max(0,((rh??60)-60)/40)*.6+Math.min(1,Math.max(0,no2??0)/200)*.4
  return {
    ...profile,label,
    density:profile.density*(1+.32*variation),
    clarity:profile.clarity*(1-.24*variation),
    veil:profile.veil+.10*variation,
    reason:[label+' pattern',rh===null?'Humidity missing':rh+'% RH',no2==null?'NO₂ unavailable':'NO₂ '+no2.toFixed(1)+' µg/m³'].join(' · '),
  }
}
export type AstraConditions=ReturnType<typeof astraConditions>
