import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react'
import type { ModelTarget, Prediction, RecordHour } from '../data/modelTypes'
import { ImpactArt } from './ImpactArt'
import '../styles/impact.css'

const focus = {
  Low: [
    'A low pattern can still include pollutants you cannot smell.',
    'A low hour tells us little about nutrients already lost from the soil.',
    'A low hour can follow weeks of nitrogen buildup in a watershed.',
    'Even on a low hour, habitat quality depends on past exposure.',
  ],
  Moderate: [
    'On a walk, distance from traffic can change what you breathe.',
    'For soil, the key question is how often nitrogen returns in rain.',
    'Rain can carry accumulated nitrogen from the land into streams.',
    'For plants, sunlight and the chemical mix matter alongside the pattern.',
  ],
  High: [
    'For this high pattern, choose a route away from exhaust and keep exertion light.',
    'Repeated high nitrogen oxide levels could add to acid deposition over time.',
    'If nitrogen inputs persist, downstream waters can become nutrient-rich.',
    'Repeated exposure to ozone can affect the plants animals depend on.',
  ],
}

export function ImpactCard({ prediction, hours }: { prediction: Prediction; hours: RecordHour[] }) {
  const [index, setIndex] = useState(0)
  const co = prediction.regression.co?.value
  const no2 = prediction.regression.no2?.value
  const carbon = co != null && (co >= 35 || no2 == null)
  const both = carbon && no2 != null && no2 >= 200
  const pattern = prediction.classification?.label
  const slides = [
    { name:'People', title:carbon?'From a breath to the bloodstream':'What enters your lungs?',
      target:carbon?'co':'no2', symbol:carbon?'CO':'NO₂', unit:carbon?'mg/m³':'µg/m³',
      body:carbon?'Carbon monoxide reduces the oxygen your blood can carry. That can put extra strain on the heart during exercise.'+(both?' NO₂ may also irritate the airways.':''):
        'High nitrogen dioxide exposure can irritate airways and trigger coughing or wheezing. People with asthma are especially sensitive.',
      limit:carbon&&co>=35||no2!=null&&no2>=200?'At least one estimate reaches WHO one-hour guidance. Reduce exertion and seek cleaner air.':'One hour cannot predict symptoms or establish that outdoor air is safe.',
      url:carbon?'co-pollution/basic-information-about-carbon-monoxide-co-outdoor-air-pollution':'no2-pollution/basic-information-about-no2' },
    { name:'Land', title:'What rain carries into soil', target:'nox',symbol:'NOₓ',unit:'ppb',
      body:'Nitrogen oxides react with oxygen and water in the air to form nitric acid. Over time, acidic rain can wash nutrients out of sensitive soils, leaving tree roots with less to absorb.',
      limit:'Rainfall and the soil’s ability to neutralize acid determine the local effect. Neither is measured here.',url:'acidrain/effects-acid-rain' },
    { name:'Water', title:'How air reaches a river', target:'nox',symbol:'NOₓ',unit:'ppb',
      body:'Nitrogen compounds can settle onto water or wash in from land. Excess nitrogen can fuel algal blooms. As microbes break down dead algae, they use up oxygen that fish need.',
      limit:'The estimate is for air. Confirming a bloom requires water measurements such as nutrients and dissolved oxygen.',url:'nutrientpollution/effects-environment' },
    { name:'Wildlife', title:'When a leaf feeds a habitat',target:'no2',symbol:'NO₂',unit:'µg/m³',
      body:'In sunlight, nitrogen oxides and volatile organic compounds can form ground-level ozone. Ozone can slow plant growth, changing the food and shelter available to birds and other animals.',
      limit:'NO₂ is one nitrogen oxide. This model cannot tell us the ozone dose a plant received or how wildlife responded.',url:'ground-level-ozone-pollution/ecosystem-effects-ozone-pollution' },
  ] as const
  const slide = slides[index]
  const target: ModelTarget = slide.target
  const value = prediction.regression[target]?.value
  const comparison = useMemo(()=>{
    if(value==null)return null
    let lower=0, total=0
    for(const hour of hours){
      const measured=hour.measured[target]
      if(measured==null)continue
      total++
      if(measured<value)lower++
    }
    return total ? lower/total : null
  },[hours,target,value])
  const rank = comparison==null?'':comparison>=.9?'Top 10%':comparison>=.75?'Upper quarter':comparison<=.1?'Bottom 10%':comparison<=.25?'Lower quarter':'Middle half'
  function move(step:number){ setIndex(i=>(i+step+slides.length)%slides.length) }

  return <section className="content-section panel impact-card" data-pattern={pattern} aria-labelledby="impact-title" aria-roledescription="carousel"
    onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1)}}}>
    <header>
      <h2 id="impact-title">Beyond the air</h2>
      <div className="impact-topics" role="group" aria-label="Explore effects">
        {slides.map((item,i)=><button type="button" key={item.name} aria-pressed={i===index} onClick={()=>setIndex(i)}>{item.name}</button>)}
      </div>
    </header>
    <div className="impact-body">
      <div className="impact-art"><ImpactArt slide={index} pattern={pattern}/>
        <span>Prediction · {pattern??'Unclassified'}</span>
      </div>
      <div className="impact-copy">
        <div aria-live="polite" aria-atomic="true">
          <div className="impact-value">Predicted {slide.symbol} {value==null?'unavailable':value.toFixed(2)+' '+slide.unit}
            {rank&&<span>{rank} of archived readings</span>}
          </div>
          <h3>{slide.title}</h3>
          <p>{pattern&&<strong>{focus[pattern][index]} </strong>}{slide.body}</p>
          <p>{prediction.outsideRange.length>0?'Some inputs are outside training ranges. ':''}{slide.limit}</p>
        </div>
        <footer>
          <a className="text-link" href={'https://www.epa.gov/'+slide.url} target="_blank" rel="noreferrer">EPA · Learn more <ArrowUpRight size={14}/></a>
          <button type="button" className="icon-button" aria-label="Previous impact" onClick={()=>move(-1)}><ArrowLeft size={16}/></button>
          <span className="micro">0{index+1} / 04</span>
          <button type="button" className="icon-button" aria-label="Next impact" onClick={()=>move(1)}><ArrowRight size={16}/></button>
        </footer>
      </div>
    </div>
  </section>
}
