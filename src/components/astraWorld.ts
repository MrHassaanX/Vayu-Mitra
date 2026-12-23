import * as T from 'three'
import { addTrees } from './astraTrees'
import { addCity } from './astraCity'
import { parkPlant } from './astraPlant'
import { parkBird } from './astraBird'
import type { AstraConditions } from '../data/astraConditions'

const moods: Record<string,[string,string,number]> = {
 clear:['#1675be','#ffedcb',.009], watch:['#567790','#f6bf98',.017],
 heat:['#3687ae','#ffd28a',.012], haze:['#807e79','#f4c59a',.029],
 compound:['#87676b','#ffac72',.034], uncertain:['#596f86','#dce5e6',.014],
}
const noise = `
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float n(vec2 p){
 vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float clouds(vec2 p){
 return .5*n(p)+.25*n(p*2.1)+.125*n(p*4.3)+.065*n(p*9.)+.035*n(p*18.);
}
vec3 stars(vec2 uv,float scale,float amount){
 vec2 cell=floor(uv*scale);
 vec3 h=fract(vec3(cell.xyx)*vec3(.1031,.11369,.13787));
 h+=dot(h,h.yzx+19.19);
 h=fract((h.xxy+h.yzz)*h.zyx);
 vec2 delta=(fract(uv*scale)-.14-.72*h.xy)/max(scale*fwidth(uv),.0001);
 float r=dot(delta,delta);
 vec3 tint=mix(vec3(.48,.73,1.),vec3(1.,.86,.65),h.x);
 return tint*step(1.-amount,h.z)*(.14+.86*h.y*h.y)*(exp(-r*1.7)+.06*exp(-r*.09));
}`
function landscape(s:T.Scene, theme:string, night:boolean) {
 const [top,horizon,density]=moods[theme]
 const fog=new T.Color(night?'#485474':horizon)
 s.fog=new T.FogExp2(fog,density)
 const uniforms={time:{value:0}, sky:{value:new T.Color()}, horizon:{value:fog}, dark:{value:0}, clarity:{value:0},veil:{value:0}}
 const vertexShader=`varying vec3 v; void main(){vec4 w=modelMatrix*vec4(position,1.);v=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`
 function surface(geometry:T.BufferGeometry,code:string){
  const mesh=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,vertexShader,side:T.DoubleSide,fragmentShader:`
  varying vec3 v; uniform float time,dark,clarity,veil; uniform vec3 sky,horizon;
  ${noise}
  void main(){
   vec3 d=normalize(v-cameraPosition);
   vec3 sun=normalize(vec3(.63,.31,-1.));
   ${code}
   float layer=exp(-abs(d.y)*2.4)*(.68+.42*clouds(d.xz*6.+vec2(time*.022,d.y*16.)));
   c=mix(c,horizon,veil*layer);
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
  }`}))
  s.add(mesh)
  return mesh
 }
 const dome=surface(new T.SphereGeometry(290,36,20),`
 float a=length(d-sun);
 vec3 c=mix(horizon,sky,smoothstep(-.05,.58,d.y));
 vec2 p=d.xz/max(.06,d.y)*1.15+time*.006;
 float f=clouds(p);
 c=mix(c,mix(horizon*.63,vec3(1.1),smoothstep(.51,.74,f))*(1.-dark*.91),smoothstep(.48,.6,f)*smoothstep(.0,.2,d.y));
 if(dark>.5){
   vec2 uv=d.xz/(1.+max(0.,d.y));
   float dust=clouds(uv*13.)*.74+clouds(uv*67.)*.26;
   float axis=dot(d,normalize(vec3(.04,.63,.78)))+.13*(dust-.5);
   float band=exp(-axis*axis*39.)*smoothstep(.31,.74,dust);
   float lane=smoothstep(.006,.05,abs(axis+.2*(dust-.48)));
   float above=smoothstep(.02,.47,d.y);
   vec3 galaxy=mix(vec3(.12,.24,.54),vec3(.66,.36,.33),dust*dust)*band*(.23+.77*lane);
   vec3 points=stars(uv,52.,.10)+.42*stars(uv,139.,.13)+(.05+.65*band)*stars(uv,360.,.18);
   c=mix(horizon,sky,smoothstep(-.07,.85,d.y));
   c+=above*(clarity*points+clarity*clarity*galaxy)*smoothstep(.0,.15+veil,d.y);
   c+=vec3(.34,.14,.043)*(1.-clarity)*exp(-max(0.,d.y)*3.5);
 }else{
   c+=vec3(1.,.69,.32)*(.32*exp(-a*5.)+.55*exp(-a*21.)+2.*(1.-smoothstep(.032,.035,a)));
 }
 `)
 const river=surface(new T.PlaneGeometry(240,240),`
 vec2 p=v.xz*vec2(1.,5.);
 float wave=n(p+time*.65)*.6+n(p*2.-time*.4)*.4;
 vec3 c=mix(sky*.52,horizon,clamp(.16+wave*.53+d.y,0.,1.));
 float glint=pow(max(0.,dot(normalize(d.xz),normalize(sun.xz))),28.);
 c+=mix(vec3(1.,.82,.54),vec3(.34,.46,.72),dark)*glint*(.13+step(.68,wave)*2.);
 `)
 river.rotation.x=-Math.PI/2
 river.position.set(40,-.78,-55)
 const mist=s.fog
 return (t:number,camera:T.Camera,mode:number,conditions:AstraConditions)=>{
  const dark=night||mode>0
  const compare=mode>0&&mode<4
  const clarity=compare?[0,1,.23,.025][mode]:conditions.clarity
  const veil=compare?[0,0,.05,.59][mode]:conditions.veil
  uniforms.veil.value=veil
  uniforms.time.value=t
  uniforms.dark.value=Number(dark)
  uniforms.clarity.value=clarity
  uniforms.sky.value.set(dark?mode===1?'#03081a':'#09152f':top).lerp(new T.Color(dark?'#504056':'#9a8270'),veil)
  fog.set(dark?mode===1?'#263960':'#404b71':horizon).lerp(new T.Color(dark?'#d08a58':'#bf8751'),veil)
  mist.color.copy(fog)
  mist.density=compare?[0,.007,.007,.032][mode]:conditions.density
  dome.position.copy(camera.position)
 }
}

export function createWalk(canvas:HTMLCanvasElement, theme:string,hour:number) {
 const gl=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(60,1,.04,330)
 const night=hour<6||hour>=19
 const sky=landscape(scene,theme,night)
 const bird=parkBird(scene)
 let seed=375
 const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 const sun=new T.DirectionalLight(night?0xb2caff:0xffe1ae,night?.75:2.2)
 sun.position.set(28,36,-54)
 sun.target.position.set(0,0,-30)
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-44,right:44,top:39,bottom:-39,near:.1,far:120})
 sun.shadow.mapSize.set(2048,2048)
 sun.shadow.normalBias=.017
 sun.shadow.bias=-.00015
 sun.shadow.radius=2
 gl.shadowMap.enabled=true
 gl.shadowMap.type=T.PCFShadowMap
 gl.shadowMap.autoUpdate=false
 gl.shadowMap.needsUpdate=true
 const ambient=new T.HemisphereLight()
 scene.add(sun,sun.target,ambient)
 addCity(scene,random)
 addTrees(scene,random)
 const breeze=parkPlant(scene,random)
 const detailLight=new T.PointLight(0xffecb5,0,2.2)
 detailLight.position.set(-2.1,1.75,-34.7)
 scene.add(detailLight)
 const cube=new T.BoxGeometry()
 const parts:Array<[number,number,number,number,number,number,string,number]>=[]
 function box(x:number,y:number,z:number,w:number,h:number,l:number,color:string,angle=0){parts.push([x,y,z,w,h,l,color,angle])}
 box(-54,-.56,-39,114,1,105,'#748f43')
 box(95,-.55,-40,76,1,180,'#727579')
 box(0,-.55,-126,230,1,58,'#727579')
 box(10,-.56,-8,16,1,42,'#688743')
 box(2.79,-.5,-59,.42,1,63,'#ada997')
 const tile=document.createElement('canvas')
 tile.width=tile.height=1024
 const ctx=tile.getContext('2d')!
 ctx.fillStyle='#80776a'
 ctx.fillRect(0,0,1024,1024)
 for(let j=0;j<16;j++)for(let i=-1;i<8;i++){
  ctx.fillStyle='hsl(38 19% '+(64+random()*10)+'%)'
  ctx.fillRect(i*128+j%2*64,j*64,127,63)
 }
 for(let i=0;i<105000;i++){
  ctx.fillStyle=random()<.5?'#fff2':'#33261522'
  ctx.fillRect(random()*1024,random()*1024,2,2)
 }
 const tex=new T.CanvasTexture(tile)
 tex.colorSpace=T.SRGBColorSpace
 tex.wrapT=T.RepeatWrapping
 tex.repeat.y=20
 tex.anisotropy=4
 const path=new T.Mesh(new T.PlaneGeometry(4.6,92),new T.MeshLambertMaterial({map:tex}))
 path.rotation.x=-Math.PI/2
 path.position.z=-37
 path.receiveShadow=true
 scene.add(path)
 const iron='#28383a',wood='#aa6236'
 const bulb=new T.BoxGeometry(.3,.055,.18)
 const light=new T.MeshBasicMaterial({color:night?0xffeda4:0xfff9df})
 for(const side of [-1,1])box(side*2.35,0,-37,.14,.12,92,'#e6d9c8')
 for(let z=-29;z>=-88;z-=2)box(2.65,.51,z,.07,1.08,.07,iron)
 for(const y of [.24,.54,.84,1.04])box(2.65,y,-59,.07,y>1?.08:.024,60,y>1?wood:iron)
 for(let z=-6;z>-80;z-=12){
  box(-2.23,1.9,z,.095,3.8,.095,iron)
  box(-2.23,.24,z,.21,.48,.21,iron)
  box(-1.85,3.8,z,.85,.09,.14,iron)
  box(-1.53,3.72,z,.36,.09,.26,iron)
  const lamp=new T.Mesh(bulb,light)
  lamp.position.set(-1.53,3.655,z)
  scene.add(lamp)
  if(night)scene.add(new T.PointLight(0xffc679,9,7).translateX(-1.53).translateY(3.5).translateZ(z))
  for(let k=0;k<5;k++)box(-1.96+k*.096,.46,z-4,.083,.07,2,wood)
  for(let k=0;k<3;k++)box(-2,.63+k*.13,z-4,.07,.1,2,wood)
  for(const dz of [-.74,.74]){
   box(-1.77,.22,z-4+dz,.42,.44,.06,iron)
   box(-2.04,.64,z-4+dz,.06,.62,.06,iron)
  }
 }
 // Cable-stayed crossing beyond the promenade
 box(17,3,-78,108,.63,3,'#626778')
 for(const x of [-32,-18,-5])box(x,1.4,-78,.8,3,2.6,'#888b8d')
 for(const x of [14,50]){
  box(x,10,-78,.86,24,1,'#ece1ca')
  for(let i=-7;i<=7;i++)if(i){
   const dx=i*2.1, dy=18-Math.abs(i)*.9
   box(x+dx/2,3+dy/2,-77.6,.066,Math.hypot(dx,dy),.066,'#eee7d9',Math.atan2(dx,dy))
  }
 }
 const props=new T.InstancedMesh(cube,new T.MeshLambertMaterial(),parts.length)
 const obj=new T.Object3D()
 parts.forEach(([x,y,z,w,h,l,color,a],i)=>{
  obj.position.set(x,y,z);obj.rotation.z=a;obj.scale.set(w,h,l);obj.updateMatrix()
  props.setMatrixAt(i,obj.matrix);props.setColorAt(i,new T.Color(color))
 })
 props.castShadow=props.receiveShadow=true
 scene.add(props)
 // A commuter train passes the overlook as the camera clears the trees.
 const train=new T.Group()
 const carriage=new T.MeshLambertMaterial({color:0xf6ead0})
 const glazing=new T.MeshBasicMaterial({color:night?0xffda87:0x254459})
 const stripe=new T.MeshLambertMaterial({color:0xc73e24})
 function part(parent:T.Group,mat:T.Material,x:number,y:number,z:number,w:number,h:number,l:number){
  const piece=new T.Mesh(cube,mat)
  piece.position.set(x,y,z)
  piece.scale.set(w,h,l)
  parent.add(piece)
  return piece
 }
 for(let car=0;car<4;car++){
  const x=car*6.4
  part(train,carriage,x,4.22,-77.55,6.22,1.65,1.36)
  part(train,stripe,x,3.8,-76.85,6.22,.18,.05)
  for(let i=0;i<6;i++)part(train,glazing,x-2.5+i,4.46,-76.85,.84,.66,.05)
 }
 const boat=new T.Group()
 part(boat,glazing,0,0,0,1,.47,3.8)
 part(boat,carriage,0,2,0,.048,4,.048)
 const sail=new T.BufferGeometry()
 sail.setAttribute('position',new T.Float32BufferAttribute([0,.4,-1.7,0,3.9,0,0,.4,0,0,.4,.1,0,3.4,.1,0,.4,1.35],3))
 sail.computeVertexNormals()
 boat.add(new T.Mesh(sail,new T.MeshLambertMaterial({color:0xffecd2,side:T.DoubleSide})))
 scene.add(train,boat)
 const leaves=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshLambertMaterial(),260)
 const falling=Array.from({length:leaves.count},(_,i)=>{
  leaves.setColorAt(i,new T.Color(['#ffc864','#adbe38','#da752d'][i%3]))
  return [random()*12,random()*8,-random()*72,random()*6]
 })
 leaves.frustumCulled=false
 scene.add(leaves)
 let scale=1
 let slowFrames=0
 let lastFrame=0
 const resize=()=>{
  const w=canvas.clientWidth,h=canvas.clientHeight
  gl.setPixelRatio(scale*Math.min(1.75,devicePixelRatio,Math.sqrt(1500000/(w*h))))
  gl.setSize(w,h,false)
  camera.aspect=w/h
  camera.fov=camera.aspect<1?74:60
  camera.updateProjectionMatrix()
 }
 resize()
 const observer=new ResizeObserver(resize)
 observer.observe(canvas)
 return {
  render(shot:number,u:number,t:number,yaw:number,pitch:number,mode:number,conditions:AstraConditions,hot:boolean){
   const now=performance.now()
   if(now-lastFrame>55)slowFrames++
   else slowFrames=Math.max(0,slowFrames-1)
   if(slowFrames>=5 && scale>.65){scale*=.8;resize();slowFrames=0}
   lastFrame=now
   if(!mode&&shot===4)mode=4
   const pan=u*u*(3-2*u)
   const d=shot===0?1+u*13:30+u*10
   camera.position.set(.3*Math.sin(d*.15)+.026*Math.sin(d*4),1.62+.021*Math.sin(d*8),-d)
   camera.rotation.set(.2-.19*pan+pitch,.05-.13*pan+yaw,0,'YXZ')
   if(shot===1)camera.rotation.set(.11+.009*Math.sin(t*1.57)+pitch,-1.27+.54*pan+yaw,0,'YXZ')
   if(shot===2){
    camera.position.set(-2.16-.14*pan,1.19-.05*pan,-34.47-.07*pan)
    camera.rotation.set(-.19+pitch,.91-.2*pan+yaw,0,'YXZ')
   }
   if(shot===3){
    camera.position.set(.85-.55*pan,1.49-.33*pan,-42-u*2.3)
    camera.rotation.set(-.09+pitch,.66-.49*pan+yaw,0,'YXZ')
   }
   if(mode){
    camera.position.set(0,mode===4?3+pan*10:1.62,-58)
    camera.rotation.set((mode===4?.17+.42*pan:.52)+pitch,-1.15+yaw,0,'YXZ')
   }
   detailLight.intensity=shot===2&&!mode?(night?.74:1.6):0
   breeze(t)
   bird(shot===2&&!mode,t,night||hot,hot&&!night)
   const dark=night||mode>0
   sun.color.setHex(dark?0xb2caff:0xffe1ae)
   sun.intensity=dark?.48:2.85*(1-conditions.veil)
   ambient.color.setHex(dark?0x899ee8:0xcdeaff)
   ambient.groundColor.setHex(dark?0x564561:0xffd5ac)
   ambient.intensity=dark?.75:1.38
   sky(t,camera,mode,conditions)
   train.position.x=71-((t+7)*4.6)%126
   boat.position.set(24,-.56+.055*Math.sin(t*2),-27-t*.84)
   boat.rotation.z=.065*Math.sin(t*1.55)
   falling.forEach(([x,y,z,a],i)=>{
    obj.position.set(6-(x+t*.72)%12,8-(y+t*.51)%8,z+.48*Math.sin(a+t))
    obj.rotation.set(a+t*2,a+t,a+Math.sin(t*3))
    obj.scale.set(.046,.006,.019);obj.updateMatrix();leaves.setMatrixAt(i,obj.matrix)
   })
   leaves.instanceMatrix.needsUpdate=true
   gl.render(scene,camera)
  },
  dispose(){
   observer.disconnect()
   scene.traverse(o=>{
    if(o instanceof T.Mesh||o instanceof T.Points||o instanceof T.Line){
     o.geometry.dispose()
     for(const m of [o.material].flat()){m.map?.dispose();m.dispose()}
     if(o instanceof T.InstancedMesh)o.dispose()
    }
   })
   sun.shadow.dispose()
   gl.dispose()
  }
 }
}
