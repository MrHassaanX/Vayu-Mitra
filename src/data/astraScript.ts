import { scenarioGuidance } from './scenarioGuidance'
import { astraConditions } from './astraConditions'
import type { Prediction, SensorReading } from './modelTypes'

const nitrogen = {label:'EPA · NO₂',href:'https://www.epa.gov/no2-pollution/basic-information-about-no2'}
const carbon = {label:'EPA · CO',href:'https://www.epa.gov/co-pollution/basic-information-about-carbon-monoxide-co-outdoor-air-pollution'}
const nws = {label:'NWS · Heat',href:'https://www.weather.gov/safety/heat-index'}
const air = {label:'AirNow · Local AQI',href:'https://www.airnow.gov/aqi/aqi-basics/'}
const plants = {label:'EPA · Plants',href:'https://www.epa.gov/ground-level-ozone-pollution/ecosystem-effects-ozone-pollution'}
const daily = {label:'WHO · 24-hour NO₂',href:'https://www.ncbi.nlm.nih.gov/books/NBK574591/table/ch3.tab21/'}
const mask = {label:'CDC · Masks',href:'https://www.cdc.gov/niosh/ppe/php/community-respirators-masks/types-of-respirators-and-masks.html'}
const who = {label:'WHO · Air guidelines',href:'https://cdn.who.int/media/docs/default-source/environmental-health-impact/who_compendium_air_pollution_01042022_eo_final.pdf#page=5'}

const haze={label:'EPA · Visibility',href:'https://www.epa.gov/visibility/basic-information-about-visibility'}

export function astraScript(reading:SensorReading,prediction:Prediction) {
 const scene=astraConditions(reading,prediction)
 const r=scenarioGuidance(reading,prediction)
 const co=r.flags.includes('CO'),no2=r.flags.includes('NO₂')
 const heat=r.hotBeyondRange||(r.heatLevel??0)>=2
 const label=prediction.classification?.label
 const missing=r.missing.length>0
 const {T:t,RH:rh}=reading.values
 const humid=rh!==null&&rh>=75
 const weather=[t===null?'Temperature missing':t+'°C',rh===null?'humidity missing':rh+'% humidity'].join(' · ')
 const feel=t===null?'How warm is the walk?':heat?'Heat builds with effort':t<5?'A cold start':t<16?'A cool walk':t>=26&&humid?'Warm and muggy':t>=26?'A warm walk':'A mild start'
 const heatText=r.heat!==null?'In shade it may feel like '+((r.heat-32)/1.8).toFixed(1)+'°C. Direct sun can feel hotter.':
   r.hotBeyondRange?'Above the heat index screen’s range.':t===null||rh===null?'Both values are needed to check heat stress.':
   t<16?'Wind could make the path feel colder. This model has no wind reading.':humid?'It may feel damp under the trees. A breeze could make the walk feel cooler.':'Expect a milder feel in the shade. Direct sun can make the open path feel warmer.'
 const gases='CO '+(r.co===null?'unavailable':r.co.toFixed(2)+' mg/m³')+' · NO₂ '+(r.no2===null?'unavailable':r.no2.toFixed(1)+' µg/m³')
 const risk=no2?'Elevated NO₂ can trigger coughing or wheezing, especially with asthma.':co?'High CO can reduce oxygen delivery without a warning smell. Exercise can increase risk for people with heart disease.':
  missing?'Missing '+r.missing.join(' and ')+' estimates limit the comparison. A quiet breath cannot confirm clean air.':
  'Both estimates fall below WHO one-hour guidance. Breathing may sound steady or grow louder as you pick up speed.'
 const nox=prediction.regression.nox?.value
 const gasAdvice=co?'Move to cleaner air and avoid exertion. CO is invisible and can strain the heart.':
  no2?'Skip hard exercise near traffic. Take a shorter route away from exhaust, especially with asthma.':
  missing||!label?'Some results are missing. Keep the walk easy and check local particle readings.':
  label==='High'?'Choose a quieter route away from traffic. Ease off and move to cleaner air if coughing starts.':
  label==='Moderate'?'Choose a park path away from idling cars. Slow down if breathing becomes uncomfortable.':
  'Enjoy an easy park walk. Even fresh-feeling air can contain invisible pollutants.'
 const advice=gasAdvice+
  (heat?' Keep cool and postpone strenuous activity.':r.heatLevel===1?' Rest in shade and drink water.':'')
 const leaf=label==='Low'&&!no2?'Leaves use sunlight to produce sugars. A low pattern alone cannot tell us how much ozone the plant absorbed.':
  no2||label==='High'?'Sunlight can drive ozone formation from NOₓ and volatile compounds. Ozone can slow leaf growth and reduce wildlife habitat.':
  'Leaves provide food and shelter for wildlife. Ground-level ozone can slow photosynthesis in sensitive plants.'
 const caution='These gases alone do not indicate an N95. It filters particles, not CO or NO₂. Particle levels are unknown.'
 const hypothetical=r.no2===null?'Without an NO₂ estimate, we cannot compare sustained exposure.':
  'If NO₂ stayed at '+r.no2.toFixed(2)+' µg/m³ for 24 hours, the daily mean would be '+(r.no2>25?'above':r.no2<25?'below':'at')+' WHO’s 25 µg/m³ reference.'
 const later=no2?'Repeated exposure to elevated NO₂ may contribute to asthma and greater susceptibility to respiratory infections.':
  co?'Continuing to exercise in elevated CO can strain the heart, particularly for people with heart disease.':
  heat?'Longer activity in the heat can increase heat stress. Plan cooling breaks and check heat alerts.':
  r.no2!==null&&r.no2>25?'Repeated exposure to elevated NO₂ can increase asthma risk.':'One hour cannot establish long-term risk. Check daily readings before making this your regular route.'
 return {scene,chapters:[
  {title:feel,body:weather+'. '+heatText,detail:scene.name+' illustration. '+(heat||r.heatLevel===1?r.heatAdvice:scene.view),links:[nws,haze]},
  {title:no2?'Listen for a wheeze':co?'An invisible risk':'Breathing at walking pace',body:gases+'. '+risk,
   detail:(co&&no2?'CO can reduce oxygen delivery. ':'')+'The optional breath sound illustrates walking effort. Symptoms cannot be predicted from this reading.',links:[nitrogen,carbon,who]},
  {title:label==='High'?'How ozone stresses plants':label==='Moderate'?'What leaves absorb':'Inside the leaves',body:leaf,
   detail:(nox==null?'NOₓ unavailable.':'Estimated NOₓ '+nox.toFixed(1)+' ppb.')+' Ozone and actual plant damage are unknown.',links:[plants,{label:'EPA · Wildlife',href:'https://www.epa.gov/one-health/air'}]},
  {title:co||no2?'Reduce exposure first':heat?'Choose a cooler route':'Your walking plan',body:advice,
   detail:caution,links:[mask,air]},
  {title:'If this lasted all day',body:hypothetical,
   detail:(prediction.outsideRange.length?'Some inputs exceed training ranges. ':'')+later+' This is a hypothetical, not a forecast.',links:[co&&!no2?carbon:nitrogen,daily]}
 ]}
}
