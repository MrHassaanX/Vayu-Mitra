import * as T from 'three'

// Folded leaf blades with branching veins painted once into a shared texture.
export function parkPlant(scene:T.Scene,random:()=>number){
 const paper=document.createElement('canvas')
 paper.width=256;paper.height=512
 const ctx=paper.getContext('2d')!
 const wash=ctx.createLinearGradient(0,0,256,0)
 ;['#62872e','#9abb43','#c7de53','#7f9e34','#456622'].forEach((color,i)=>wash.addColorStop(i/4,color))
 ctx.fillStyle=wash
 ctx.fillRect(0,0,256,512)
 ctx.strokeStyle='#edffa873'
 for(const side of [-1,1]){
  for(let i=0;i<15;i++){
   const y=i*35+15
   ctx.lineWidth=1.5
   ctx.beginPath();ctx.moveTo(128,y);ctx.quadraticCurveTo(128+side*72,y-51,128+side*128,y-118);ctx.stroke()
   for(let j=1;j<=7;j++){
    ctx.lineWidth=.65
    const x=128+side*j*15
    ctx.beginPath();ctx.moveTo(x,y-j*13);ctx.lineTo(x+side*14,y-j*13-34);ctx.stroke()
   }
  }
 }
 ctx.fillStyle='#edfc99';ctx.fillRect(126,0,4,512)
 for(let i=0;i<10000;i++){
  ctx.fillStyle=random()<.5?'#1d512325':'#f8ffc325'
  ctx.fillRect(random()*256,random()*512,2,2)
 }
 const tex=new T.CanvasTexture(paper)
 tex.colorSpace=T.SRGBColorSpace
 const blade=new T.PlaneGeometry(1,1,12,32)
 const p=blade.attributes.position
 for(let i=0;i<p.count;i++){
  const t=p.getY(i)+.5,x=p.getX(i)
  const width=Math.sin(t*Math.PI)**.82
  p.setXYZ(i,x*width*.5,t,.095*width+.17*x*x*width+.09*t*t)
 }
 blade.computeVertexNormals()
 const foliage=new T.MeshStandardMaterial({map:tex,roughness:.56,side:T.DoubleSide,emissive:0x132006})
 const plant=new T.Group()
 plant.position.set(-2.85,0,-35)
 scene.add(plant)
 const stem=new T.Mesh(new T.CylinderGeometry(.005,.015,1.22,10),new T.MeshLambertMaterial({color:'#68833b'}))
 stem.position.y=.61
 plant.add(stem)
 for(let i=0;i<22;i++){
  const leaf=new T.Mesh(blade,foliage)
  leaf.castShadow=leaf.receiveShadow=true
  leaf.position.y=.32+.042*i
  leaf.rotation.set(.58+random()*.93,i*2.4,.1,'YXZ')
  leaf.scale.setScalar(.52-i*.012+random()*.085)
  plant.add(leaf)
 }
 const patch=new T.Group()
 scene.add(patch)
 for(let i=0;i<44;i++){
  const shrub=plant.clone()
  shrub.position.set(-3.2-random()*1.2,0,-32-random()*7)
  shrub.rotation.y=i*2.4
  shrub.scale.setScalar(.3+random()*.65)
  patch.add(shrub)
 }
 // Batch the surrounding bed, preserving the close-up plant for wind movement.
 for(const sample of [stem,plant.children[1] as T.Mesh]){
  const instances=new T.InstancedMesh(sample.geometry,sample.material,patch.children.length*(sample===stem?1:22))
  let index=0
  patch.updateMatrixWorld(true)
  patch.traverse(child=>{
   if(child instanceof T.Mesh&&child.geometry===sample.geometry)instances.setMatrixAt(index++,child.matrixWorld)
  })
  instances.receiveShadow=true
  scene.add(instances)
 }
 scene.remove(patch)
 return (t:number)=>{plant.rotation.z=.018*Math.sin(2*t);plant.rotation.x=.012*Math.sin(3.1*t)}
}
