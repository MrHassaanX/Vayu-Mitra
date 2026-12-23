import * as T from 'three'

export function parkBird(scene:T.Scene){
 const bird=new T.Group()
 const perch=new T.Group()
 scene.add(perch)
 perch.add(bird)
 perch.position.set(-2.57,.93,-34.99)
 perch.rotation.y=.9
 const ball=new T.SphereGeometry(1,20,14)
 const branch=new T.CylinderGeometry(.006,.012,.82,8)
 const wood=new T.MeshLambertMaterial({color:0x67432c})
 const twig=new T.Mesh(branch,wood)
 twig.rotation.z=-1.42
 twig.position.set(-.13,-.021,0)
 perch.add(twig)
 function part(parent:T.Group,color:number,x:number,y:number,z:number,w:number,h:number,d:number){
  const piece=new T.Mesh(ball,new T.MeshStandardMaterial({color,roughness:.76}))
  piece.position.set(x,y,z);piece.scale.set(w,h,d)
  piece.castShadow=piece.receiveShadow=true
  parent.add(piece)
  return piece
 }
 const ink=0x162633
 part(bird,0xe5a257,0,.085,0,.082,.064,.055).rotation.z=.45
 part(bird,0xffead3,.012,.064,.008,.065,.042,.045)
 part(bird,ink,-.091,.064,0,.089,.014,.025).rotation.z=.31
 for(const side of [-1,1]){
  part(bird,0x38516b,-.03,.099,side*.039,.077,.037,.019).rotation.z=.39
  for(let i=0;i<4;i++)part(bird,0x587994,-.059+i*.014,.087+i*.005,side*.055,.031,.004,.004).rotation.z=.62
  part(bird,ink,.018*side,.031,0,.004,.032,.004)
 }
 const head=new T.Group()
 bird.add(head);head.position.set(.052,.146,0)
 part(head,ink,0,0,0,.051,.045,.046)
 part(head,0xffdfaa,.011,-.018,.024,.039,.019,.025)
 part(head,0xf8edd2,.021,.007,.039,.012,.012,.006)
 const eye=part(head,0x090d10,.022,.007,.043,.009,.009,.005)
 part(head,0xffffff,.025,.01,.048,.0025,.0025,.002)
 const beak=new T.Mesh(new T.ConeGeometry(.012,.044,9),wood)
 beak.position.set(.064,-.004,0);beak.rotation.z=-Math.PI/2;head.add(beak)
 const jaw=beak.clone()
 head.add(jaw)
 return (active:boolean,t:number,rest:boolean,hot:boolean)=>{
  perch.visible=active
  if(!active)return
  const jump=rest?0:Math.max(0,Math.sin(t*2.4))**8
  bird.position.x=rest?0:.085*Math.cos(t*2.4)*.5
  bird.position.y=.15*bird.position.x+.045*jump
  head.rotation.z=rest?-.18:.18*Math.sin(t*3)-.29*jump
  head.rotation.y=.26*Math.sin(t*1.8)
  eye.scale.y=rest&&!hot?.001:.009
  jaw.rotation.z=-Math.PI/2-(hot?.34+.18*Math.sin(11*t):0)
  jaw.position.y=-.005-(hot?.01:0)
 }
}
