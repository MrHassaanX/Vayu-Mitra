import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Footprints, Pause, Play, Compass, Stars } from 'lucide-react'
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
  const {chapters,scene} = useMemo(()=>astraScript(reading,prediction),[reading,prediction])
  const reduced = useReducedMotion()
  const [playing,play] = useState(!reduced)
  const [status,setStatus] = useState('Building the riverside…')
  const [time,setTime] = useState(0)
  const [preview,setPreview] = useState(false)
  const slide = Math.min(stops.length-1,Math.floor(time/seconds))
  const [sound,setSound] = useState(false)
  const audio = useRef<ReturnType<typeof walkingBreath> | null>(null)
  function silence(){
    audio.current?.()
    audio.current=null
    setSound(false)
  }
  useEffect(()=>()=>audio.current?.(),[])
  useEffect(()=>{if(slide!==1||preview)silence()},[slide,preview])
  const chapter = preview ? {title:scene.name,body:scene.reason+'. '+scene.view,
    detail:'Illustration only. The models do not measure particles, cloud cover or light pollution.',
    links:[{label:'EPA · Visibility',href:'https://www.epa.gov/visibility/basic-information-about-visibility'}]} : chapters[slide]
  const canvas = useRef<HTMLCanvasElement>(null)
  const motion = useRef({t:0,playing:!reduced,yaw:0,pitch:0,dirty:true,x:0,y:0,preview:false,skyTime:0})
  function skyView(next:boolean){
    const m=motion.current
    Object.assign(m,{preview:next,skyTime:m.t,yaw:0,pitch:0,dirty:true})
    setPreview(next)
  }
  function seek(t:number) {
    if(motion.current.preview)skyView(false)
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
      world=createWalk(el,scene,reading.hour)
      let last=performance.now()
      function tick(now:number) {
        if(done)return
        const dt=Math.max(0,Math.min(.15,(now-last)/1000))
        last=now
        if(m.playing || m.dirty){
          if(m.playing && m.preview) m.skyTime+=dt
          else if(m.playing){
            m.t=(m.t+dt)%duration
            setTime(Math.floor(m.t*10)/10)
          }
          const shot=Math.min(stops.length-1,Math.floor(m.t/seconds))
          world!.render(shot,m.t/seconds-shot,m.preview?m.skyTime:m.t,m.yaw,m.pitch,m.preview)
          m.dirty=false
        }
        frame=requestAnimationFrame(tick)
      }
      tick(last)
      setStatus('')
    }).catch(e=>{if(!done){console.error(e);fallback()}})
    return ()=>{done=true;cancelAnimationFrame(frame);resize.disconnect();el.removeEventListener('webglcontextlost',fallback);world?.dispose()}
  },[scene,reading.hour])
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
      {!preview&&slide===3&&<AstraPortrait/>}
      {!status && <button type="button" className="astra-night" onClick={()=>skyView(!preview)}>
        {preview?<ArrowLeft size={16}/>:<Stars size={16}/>}{preview?'Back to walk':'Night sky'}
      </button>}
      <div className="astra-hud"><span>{preview||slide===4?'Night':String(reading.hour).padStart(2,'0')+':00'} · {scene.label} · Illustration</span>
        {!status && <button type="button" onClick={()=>Object.assign(motion.current,{yaw:0,pitch:0,dirty:true})} aria-label="Recenter camera"><Compass size={16}/> Drag to look</button>}
      </div>
    </div>
    <div className="astra-panel">
      <nav aria-label="Walk controls">
        <button type="button" aria-label={playing?'Pause walk':'Play walk'} disabled={!!status}
          onClick={()=>toggle(!playing)}>
          {playing?<Pause size={17}/> :<Play size={17}/>}
        </button>
        <input type="range" aria-label="Walk position" min={0} max={duration} step={.1} value={time}
          onChange={e=>seek(Number(e.target.value))}/>
        <span>0{slide+1} / 0{stops.length}</span>
        <button type="button" aria-label="Previous slide" onClick={()=>seek(((slide+stops.length-1)%stops.length)*seconds)}><ArrowLeft size={18}/></button>
        <button type="button" aria-label="Next slide" onClick={()=>seek(((slide+1)%stops.length)*seconds)}><ArrowRight size={18}/></button>
      </nav>
      <div className="astra-copy" key={slide+'-'+preview} aria-live="polite">
        <div><span>{preview?'Predicted pattern · Night sky':stops[slide]}</span><h3>{chapter.title}</h3>
          {!preview&&slide===1&&typeof AudioContext!=='undefined'&&<button className="astra-audio" type="button" aria-pressed={sound} onClick={()=>{
            if(sound)silence()
            else {audio.current=walkingBreath();setSound(true)}
          }}>{sound?'Stop breathing audio':'Hear walking breaths'}</button>}
        </div>
        <div><p>{chapter.body}</p><p>{chapter.detail}</p>
          {chapter.links.map(link=><a key={link.href} href={link.href} target="_blank" rel="noreferrer">{link.label} ↗</a>)}
        </div>
      </div>
    </div>
  </div>
}
