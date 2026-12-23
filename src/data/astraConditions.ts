import type { Prediction, SensorReading } from './modelTypes'

// Art direction for an illustrative walk. These bands are not AQI or visibility thresholds.
export function astraConditions(reading:SensorReading,prediction:Prediction,smoke=false){
 const label=prediction.classification?.label
 const rh=reading.values.RH
 const no2=prediction.regression.no2?.value
 const humid=rh!==null&&rh>=75
 const saturated=rh!==null&&rh>=90
 const unknown=!label||no2==null||rh===null
 const base=label==='High'?2:label==='Moderate'?1:0
 const level=smoke?4:unknown?1:Math.min(4,Math.max(base,no2>=200?2:0)+Number(humid)+Number(saturated))
 const name=smoke?'Smoke scenario':unknown?'Partial data':['Clear view','Light haze','City smog','Thick haze','Dense smog'][level]
 const view=unknown&&!smoke?'A neutral sky stands in for missing inputs.':[
  'A bright horizon and crisp edges in daylight. At night, faint stars stand out above the city.',
  'A thin veil softens distant rooftops. The faintest stars fade into the city glow.',
  'A pale layer hangs between buildings. After dark, brighter stars still show above the glow.',
  'The far bank fades into haze. Scattered city light washes out most of the night sky.',
  'A dense veil hides distant towers. The night sky reflects a broad amber glow with few visible stars.'
 ][level]
 const reason=smoke?'Wildfire smoke added manually.':unknown?'Missing pattern, NO₂ or humidity.':
  label+' pattern · '+rh+'% RH · NO₂ '+no2.toFixed(1)+' µg/m³.'
 const night=reading.hour<6||reading.hour>=19
 return {level,name,view,reason,night,smoke,unknown,
  density:[.006,.011,.018,.026,.038][level],
  clarity:[.84,.5,.23,.085,.018][level],
  veil:[.01,.09,.25,.47,.68][level]}
}
export type AstraConditions=ReturnType<typeof astraConditions>
