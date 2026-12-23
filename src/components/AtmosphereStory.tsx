import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Footprints, Pause, Play, RotateCcw, Compass, Stars } from 'lucide-react'
import { useReducedMotion } from '../hooks/useMedia'
import { DetailDialog } from './DetailDialog'
import { astraScript } from '../data/astraScript'
import { walkingBreath } from './astraBreath'
import { AstraPortrait } from './AstraPortrait'
import type { Prediction, SensorReading } from '../data/modelTypes'
import '../styles/atmosphere-story.css'

type Props = { reading: SensorReading; prediction: Prediction }
const stops = ['The walk','Breathing','Park life','Precautions','Over time']
const seconds = 10
const duration = stops.length*seconds
const skies = [
  ['Dark sky','The Milky Way comes into view','Under clear, moonless skies far from bright lights, faint stars and the dusty band of the Milky Way can become visible.'],
  ['City lights','Clear air, fewer stars','Keep the air clear and turn up the city lights. Light scattered in the atmosphere brightens the sky, hiding fainter stars.'],
  ['City haze','A glow above the skyline','Add haze to the same city lights. Particles can scatter more light back toward you and dim the stars behind them.'],
]

export function AtmosphereStory(props: Props) {
  const [open,setOpen] = useState(false)
  return <>
    <button className="button button-quiet atmosphere-launch" type="button" aria-haspopup="dialog" onClick={()=>setOpen(true)}>
      <Footprints size={18}/> Walk through this prediction <ArrowRight size={16}/>
    </button>
    {open && <DetailDialog label="Astra  /  3D walk" title="Walk through this prediction" onClose={()=>setOpen(false)}>
      <Walk {...props}/>
    </DetailDialog>}
  </>
}

function Walk({reading,prediction}:Props) {
  const [smoke,setSmoke]=useState(false)
  const {theme,chapters,scene,heat} = useMemo(()=>astraScript(reading,prediction,smoke),[reading,prediction,smoke])
  const reduced = useReducedMotion()
  const [playing,play] = useState(!reduced)
  const [status,setStatus] = useState('Building the riverside…')
  const [time,setTime] = useState(0)
  const [mode,setMode] = useState(0)
  const slide = Math.min(stops.length-1,Math.floor(time/seconds))
  const [sound,setSound] = useState(false)
  const audio = useRef<ReturnType<typeof walkingBreath> | null>(null)
  function silence(){
    audio.current?.()
    audio.current=null
    setSound(false)
  }
  useEffect(()=>()=>audio.current?.(),[])
  useEffect(()=>{if(slide!==1||mode)silence()},[slide,mode])
  const chapter = mode===5 ? {title:scene.name,body:scene.reason+' '+scene.view,
    detail:'Illustrative sky only. Clouds, particles and light pollution are unmeasured. Humidity can intensify particle haze.',
    links:[{label:'EPA · Visibility',href:'https://www.epa.gov/visibility/basic-information-about-visibility'}]} : mode ? {title:skies[mode-1][1],body:skies[mode-1][2],
    detail:'Illustrative comparison. The prediction does not measure sky brightness, airborne particles or cloud cover.',
    links:[{label:'DarkSky · Light pollution',href:'https://darksky.org/resources/what-is-light-pollution/'}]} : chapters[slide]
  const canvas = useRef<HTMLCanvasElement>(null)
  const motion = useRef({t:0,playing:!reduced,yaw:0,pitch:0,dirty:true,x:0,y:0,mode:0,resume:false})
  const conditions=useRef({scene,heat})
  useEffect(()=>{
    conditions.current={scene,heat}
    motion.current.dirty=true
  },[scene,heat])
  function skyView(next:number){
    const m=motion.current
    if(!m.mode)m.resume=m.playing
    if(!m.mode||!next)seek(m.t)
    m.mode=next
    m.dirty=true
    toggle(!next&&m.resume)
    setMode(next)
  }
  function seek(t:number) {
    Object.assign(motion.current,{t,yaw:0,pitch:0,dirty:true})
    setTime(t)
  }
  function toggle(active:boolean) {
    if(!active)silence()
    motion.current.playing=active
    play(active)
  }
  useEffect(()=>{
    let done=false, frame=0
    const el=canvas.current!
    const m=motion.current
    let world:ReturnType<typeof import('./astraWorld').createWalk> | undefined
    const resize=new ResizeObserver(()=>{m.dirty=true})
    resize.observe(el)
    const fallback=()=>{
      cancelAnimationFrame(frame)
      toggle(false)
      setStatus('3D unavailable on this device. Use the arrows to explore your report.')
    }
    el.addEventListener('webglcontextlost',fallback)
    import('./astraWorld').then(({createWalk})=>{
      if(done)return
      world=createWalk(el,theme,reading.hour)
      let last=performance.now()
      function tick(now:number) {
        if(done)return
        const dt=Math.max(0,Math.min(.15,(now-last)/1000))
        last=now
        if(m.playing || m.dirty){
          if(m.playing){
            m.t=Math.min(duration,m.t+dt)
            if(m.t===duration)toggle(false)
            setTime(Math.floor(m.t*10)/10)
          }
          const shot=Math.min(stops.length-1,Math.floor(m.t/seconds))
          world!.render(shot,m.t/seconds-shot,m.t,m.yaw,m.pitch,m.mode,conditions.current.scene,conditions.current.heat)
          m.dirty=false
        }
        frame=requestAnimationFrame(tick)
      }
      tick(last)
      setStatus('')
    }).catch(e=>{if(!done){console.error(e);fallback()}})
    return ()=>{done=true;cancelAnimationFrame(frame);resize.disconnect();el.removeEventListener('webglcontextlost',fallback);world?.dispose()}
  },[theme,reading.hour])
  return <div className="atmosphere-story">
    <div className="astra-view">
      <canvas ref={canvas} aria-label="Illustrative riverside walk. Drag to look around."
        onPointerDown={e=>{
          e.currentTarget.setPointerCapture(e.pointerId)
          Object.assign(motion.current,{x:e.clientX,y:e.clientY})
        }}
        onPointerMove={e=>{
          if(!e.currentTarget.hasPointerCapture(e.pointerId))return
          const m=motion.current
          m.yaw=Math.max(-1.6,Math.min(1.6,m.yaw+(e.clientX-m.x)*.005))
          m.pitch=Math.max(-.55,Math.min(.8,m.pitch+(e.clientY-m.y)*.004))
          Object.assign(m,{x:e.clientX,y:e.clientY,dirty:true})
        }}/>
      {status && <span role="status">{status}</span>}
      {!mode&&slide===3&&<AstraPortrait smoke={smoke}/>}
      {!status && <button type="button" className="astra-night" onClick={()=>skyView(mode?0:5)}>
        {mode?<ArrowLeft size={16}/>:<Stars size={16}/>}{mode?'Back to walk':'Night sky'}
      </button>}
      <div className="astra-hud"><span>{mode&&mode!==5?'Moonless night':(mode||slide===4?'Night':String(reading.hour).padStart(2,'0')+':00')+' · '+scene.name+' illustration'}</span>
        {!status && <button type="button" onClick={()=>seek(motion.current.t)} aria-label="Recenter camera"><Compass size={16}/> Drag to look</button>}
      </div>
    </div>
    <div className="astra-panel">
      {mode ? <nav className="astra-skies" aria-label="Night sky comparison">
        <button type="button" aria-pressed={mode===5} onClick={()=>skyView(5)}>My sky</button>
        {skies.map(([name],i)=><button key={name} type="button" aria-pressed={mode===i+1} onClick={()=>skyView(i+1)}>{name}</button>)}
      </nav> : <nav aria-label="Walk controls">
        <button type="button" aria-label={playing?'Pause walk':time===duration?'Replay walk':'Play walk'} disabled={!!status}
          onClick={()=>{if(time===duration)seek(0);toggle(!playing)}}>
          {playing?<Pause size={17}/>:time===duration?<RotateCcw size={17}/>:<Play size={17}/>}
        </button>
        <input type="range" aria-label="Walk position" min={0} max={duration} step={.1} value={time}
          onChange={e=>{toggle(false);seek(Number(e.target.value))}}/>
        <span>0{slide+1} / 0{stops.length}</span>
        <button type="button" aria-label="Previous slide" disabled={!slide} onClick={()=>seek((slide-1)*seconds)}><ArrowLeft size={18}/></button>
        <button type="button" aria-label="Next slide" disabled={slide===stops.length-1} onClick={()=>seek((slide+1)*seconds)}><ArrowRight size={18}/></button>
      </nav>}
      <div className="astra-copy" key={slide+'-'+mode} aria-live="polite">
        <div><span>{mode?'Night sky comparison':stops[slide]}</span><h3>{chapter.title}</h3>
          {(!mode||mode===5)&&<label className="astra-smoke"><input type="checkbox" checked={smoke} onChange={e=>{toggle(false);setSmoke(e.target.checked)}}/> Simulate wildfire smoke</label>}
          {!mode&&slide===1&&typeof AudioContext!=='undefined'&&<button className="astra-audio" type="button" aria-pressed={sound} onClick={()=>{
            if(sound)silence()
            else {audio.current=walkingBreath();setSound(true)}
          }}>{sound?'Stop breathing audio':'Hear walking breaths'}</button>}
        </div>
        <div><p>{chapter.body}</p><p>{chapter.detail}</p>
          {chapter.links.map(link=><a key={link.href} href={link.href} target="_blank" rel="noreferrer" onFocus={()=>toggle(false)}>{link.label} ↗</a>)}
        </div>
      </div>
    </div>
  </div>
}
