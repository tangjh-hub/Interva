import * as T from 'three'
export const palette=['#ffe5ae','#7df5f1','#9dc0ff','#ff99be','#c0a5ff','#9affd0','#ffd496','#87dcff','#e7b2ff','#93baff','#ffa49a','#a5f7ec','#e8d3a5']
export function sky(canvas,items,view){
 let seed=37
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const V=T.Vector3,normal=()=>rand()+rand()+rand()+rand()-2
 const centers=palette.map((_,i)=>{
  const a=i*2.4,r=i?i<5?86:158:0
  return new V(Math.cos(a)*r,Math.sin(a)*r*.89,normal()*88)
 })
 const times=items.filter(r=>r.added).map(r=>r.added)
 const early=Math.min(...times),late=Math.max(...times)
 const layout=items.map((r,i)=>{
  const angle=i*2.39996,radius=items.length<40?65+(i%4)*13:185*Math.sqrt((i+1)/items.length)
  if(view===1&&r.added)return new V(early===late?0:340*((r.added-early)/(late-early)-.5),Math.sin(angle)*110,Math.cos(angle)*85)
  if(view===2||view===1)return new V((r.kind===0?-1:r.kind===1?0:1)*140+Math.sin(angle)*22,Math.cos(angle)*135,Math.sin(angle)*98)
  const offset=centers[r.cluster].clone().multiplyScalar(.5)
  return offset.add(new V(Math.cos(angle)*radius,Math.sin(angle)*radius,Math.sin(angle*3)*70))
 })
 const positions=items.map(({cluster:c,kind,t,s},i)=>{
  if(items[i].local)return layout[i]
  if(!kind)return view===1?new V(-196,(c-6)*22,0):centers[c].clone()
  const a=(t??i)*2.4+(s||0)*.057
  const d=20+(s||0)*2.7+rand()*10
  if(view===1)return new V(((t??11)-5.5)*31+normal()*8,(c-6)*22+normal()*7,((s??i)-6)*10)
  if(view===2)return centers[1+(t??i)%12].clone().add(new V(normal()*37,normal()*35,normal()*55))
  return centers[c].clone().add(new V(Math.cos(a)*d+normal()*7,Math.sin(a)*d+normal()*7,normal()*32))
 })
 const vertices=[],colors=[],sizes=[]
 function star(v,color,size){
  vertices.push(...v.toArray());colors.push(...new T.Color(color).convertLinearToSRGB().toArray());sizes.push(size)
 }
 positions.forEach((v,i)=>star(v,palette[items[i].cluster],items[i].kind?i<14?4:1+rand()**3*2:7))
 // Atmospheric particles are not hit targets.
 for(let i=0;i<(items.length<80?3800:31000);i++){
  const z=rand()*2-1,a=rand()*6.283,r=216*(.99+normal()*.042),q=Math.sqrt(1-z*z)
  const v=new V(Math.cos(a)*q,Math.sin(a)*q,z).multiplyScalar(r)
  if(i%4===0&&items.length>80)v.copy(positions[Math.floor(rand()*items.length)]).add(new V(normal()*23,normal()*21,normal()*22))
  if(i%7===0)v.multiplyScalar(rand()*4)
  if(i%5===1&&items.length>80){
   const point=positions[Math.floor(rand()*items.length)]
   v.copy(point).multiplyScalar(rand()**1.6).add(new V(normal()*17,normal()*16,normal()*18))
  }
  star(v,i%3?'#c6defb':'#fff1e8',.28+rand()**4*.93)
 }
 const emphasis=new T.BufferAttribute(new Float32Array(sizes.length).fill(1),1)
 let prev=-2
 function focus(id){
  if(prev===id)return
  prev=id
  emphasis.array.fill(id<0?1:.19)
  if(id>=0){
   emphasis.array[id]=1
   items[id].links.forEach(i=>emphasis.array[i]=.86)
  }
  emphasis.needsUpdate=true
 }
 const camera=new T.PerspectiveCamera(45,1,1,3000),scene=new T.Scene()
 const geometry=new T.BufferGeometry()
 for(const [key,data,count] of [['position',vertices,3],['tint',colors,3],['radius',sizes,1]])geometry.setAttribute(key,new T.Float32BufferAttribute(data,count))
 geometry.setAttribute('emphasis',emphasis)
 const uniforms={ratio:{value:1},light:{value:0},height:{value:600}}
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`
 attribute float emphasis;attribute vec3 tint;attribute float radius;
 varying vec3 col;varying float power;
 uniform float ratio,height,light;
 void main(){
 vec4 p=modelViewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*p;
 float scale=clamp(height/max(1.,-p.z),.3,3.8);
 gl_PointSize=ratio*max(3.,min(112.,radius*scale*9.));
 power=(gl_VertexID>=${items.length}?1.-.25*light:1.)*emphasis*min(1.,radius*.89)*smoothstep(3.,35.,-p.z);
 col=tint;
 }`,
 fragmentShader:`
 varying vec3 col;varying float power;uniform float light;
 void main(){
 vec2 uv=gl_PointCoord-.5;
 float d=length(uv)*2.;
 float core=1.-smoothstep(.04,.19,d);
 float glow=exp(-5.8*d)*(1.-smoothstep(.65,1.,d));
 vec3 tint=mix(col,col*.65-vec3(.19,.17,.07),light);
 gl_FragColor=vec4(mix(tint,vec3(1.),core*(1.-light)),power*(core+glow*.86));
 }`})
 scene.add(new T.Points(geometry,mat))
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true})
 const renderer=gl?new T.WebGLRenderer({canvas,context:gl,alpha:true}):null
 const ctx=gl?null:canvas.getContext('2d')
 const projected=positions.map(()=>new V())
 function size(w,h,dpr){
  camera.aspect=w/h;camera.updateProjectionMatrix()
  uniforms.ratio.value=dpr;uniforms.height.value=Math.min(w,h)
  if(renderer){renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)}
  else{canvas.width=w*dpr;canvas.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0)}
 }
 function render(w,h,light,target,rotation,dist){
  camera.quaternion.copy(rotation)
  camera.position.set(0,0,dist).applyQuaternion(rotation).add(target)
  camera.updateMatrixWorld()
  uniforms.light.value=+light
  mat.blending=light?T.NormalBlending:T.AdditiveBlending
  renderer?.render(scene,camera)
  ctx?.clearRect(0,0,w,h)
  projected.forEach((v,i)=>{
   v.copy(positions[i]).project(camera)
   v.x=(v.x+1)*w/2;v.y=(1-v.y)*h/2
   if(ctx&&v.z<1&&v.z>0){ctx.fillStyle=light?'#3468ad':palette[items[i].cluster];ctx.beginPath();ctx.arc(v.x,v.y,sizes[i]*.85,0,7);ctx.fill()}
  })
 }
 return {focus,positions,projected,size,render,engine:gl?'WebGL2':'Canvas',dispose(){geometry.dispose();mat.dispose();renderer?.dispose();renderer?.forceContextLoss()}}
}
