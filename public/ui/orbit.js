// The camera transforms world coordinates, then perspective-divides into CSS pixels.
// SVG keeps text accessible. The canvas only carries the low-contrast particle field.
window.mountOrbit=function(host,{nodes,groups,edges,sources,categories,selected,view,choose}){
 const space=host.querySelector('#constellation'),svg=space.querySelector('svg'),canvas=space.querySelector('canvas')
 const ctx=canvas.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const palette=[['#8873f7','#40299d'],['#59baff','#2753c1'],['#ffcb83','#cf652e'],['#56e0cf','#087b86']]
 const initial=[[0,0,0],[-158,-85,67],[-53,138,-105],[68,-145,85],[157,61,110],[-173,72,-15],[159,-84,-60],[-235,-15,-82],[-85,-195,-85],[81,189,16],[-159,188,82],[212,-188,-20],[248,0,-51],[-247,145,-86]]
 const points=nodes.map((_,i)=>{
  if(!view)return initial[i]
  const g=groups[i],ids=nodes.map((_,k)=>k).filter(k=>groups[k]===g),n=ids.indexOf(i)
  if(view===2)return [(n-(ids.length-1)/2)*(g===1?92:125),[-185,-57,65,176][g],(n%2?1:-1)*55]
  if(i===0)return [0,-182,0]
  if(g===1)return [(i-3.5)*89,-87+((i-1)%2)*92,60*Math.sin(i)]
  return [((i-7)%4-1.5)*133+(i>=11?56:0),i>=11?185:88,(i%3-1)*72]
 })
 let yaw=0,pitch=0,zoom=1,panX=0,panY=0,W=0,H=0,scale=1,hover=-1,drag=null,raf=0,velocity=[0,0],seed=53
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 const stars=Array.from({length:2700},(_,i)=>{
  const r=30+random()**.85*433,t=r*.007+i%3*2.094+(random()-.5)*(.2+random()*.98)
  const x=Math.cos(t)*r,y=Math.sin(t)*r*.56
  return [x-y*.34,y+x*.34,(random()-.5)*300,random()**5*1.5+.35]
 })
 const G=(id,colors)=>'<radialGradient id="'+id+'" cx="32%" cy="23%" r="81%">'+colors.map((c,i)=>'<stop offset="'+[0,.22,.58,.87,1][i]+'" stop-color="'+c+'"/>').join('')+'</radialGradient>'
 svg.innerHTML='<defs>'+palette.map(([a,b],i)=>G('orb'+i,['#ffffff',a,a,b,a])).join('')+'</defs><g class="threads"></g><g class="bodies">'+nodes.map((name,i)=>{
  const c=palette[groups[i]][0]
  return '<g role="button" tabindex="0" aria-label="'+name+'" data-node="'+i+'" class="orb"><circle class="hit" r="20" fill="transparent"/><g class="ball"><circle r="1.85" fill="'+c+'" opacity=".11"/><circle r="1.28" fill="'+c+'" opacity=".19"/><circle r="1" fill="url(#orb'+groups[i]+')" stroke="white" stroke-width=".09"/><ellipse cx="-.29" cy="-.46" rx=".35" ry=".16" transform="rotate(-22)" fill="white" opacity=".59"/><circle class="aura" r="1.52" fill="none" stroke="'+c+'" stroke-width=".039"/><ellipse class="orbitRing" rx="2" ry=".51" transform="rotate(-28)" stroke-width=".047" fill="none" stroke="'+c+'"/></g><text text-anchor="middle">'+name+'</text></g>'
 }).join('')+'</g>'
 const bodies=svg.querySelector('.bodies'),els=[...svg.querySelectorAll('.orb')],lines=svg.querySelector('.threads')
 const wires=edges.map(([a,b])=>{
  const path=document.createElementNS(svg.namespaceURI,'path')
  path.setAttribute('fill','none');lines.append(path);return path
 })
 const clamp=(v,min,max)=>Math.max(min,Math.min(v,max))
 function request(){if(!raf)raf=requestAnimationFrame(draw)}
 function draw(){
  raf=0
  if(!space.isConnected||!W||!H)return
  if(!drag&&!reduce.matches&&Math.hypot(...velocity)>.001){
   yaw+=velocity[0];pitch+=velocity[1];velocity=velocity.map(v=>v*.87);request()
  }
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
  function project([x,y,z]){
   const depth=z*cy-x*sy,Z=y*sp+depth*cp,k=970/(970-Z)
   return [W/2+panX+(x*cy+z*sy)*scale*zoom*k,H/2+panY+(y*cp-depth*sp)*scale*zoom*k,Z,k]
  }
  ctx.clearRect(0,0,W,H)
  const dark=document.body.classList.contains('dark')
  ctx.fillStyle=dark?'#c4ddff':'#6f91da'
  for(const star of stars){
   const [x,y,z,k]=project(star),s=star[3]*k
   ctx.globalAlpha=clamp(.26+z*.0005,.08,.48)
   ctx.fillRect(x,y,s,s)
   if(s>1.75){ctx.fillRect(x-s,y,s*3,.6);ctx.fillRect(x,y-s,.6,s*3)}
  }
  const focus=hover<0?selected:hover
  const pts=points.map((p,i)=>{
   const [x,y,z,k]=project(p)
   const r=(i===0?(selected===0?21:13):groups[i]===1?11:8)*clamp(k*zoom**.4,.69,1.45)*(i===selected&&i!==0?1.36:1)
   return {x,y,z,k,r,i}
  })
  const near=new Set([focus])
  edges.forEach(([a,b],j)=>{
   const from=pts[a],to=pts[b],active=a===focus||b===focus
   if(active){near.add(a);near.add(b)}
   const p=points[a],q=points[b],bend=(j%2?1:-1)*.15
   const [u,v]=project([(p[0]+q[0])/2+(p[1]-q[1])*bend,(p[1]+q[1])/2+(q[0]-p[0])*bend,(p[2]+q[2])/2+45])
   const wire=wires[j]
   wire.setAttribute('d','M'+from.x+','+from.y+' Q'+u+','+v+' '+to.x+','+to.y)
   wire.setAttribute('stroke',active?(dark?'#adcaff':'#5679c7'):(dark?'#95bbef':'#6587b4'))
   wire.setAttribute('opacity',active?'.69':'.17');wire.setAttribute('stroke-width',active?'1.4':'1')
  })
  const sorted=[...pts].sort((a,b)=>a.z-b.z)
  if(!bodies.contains(document.activeElement))sorted.forEach(({i},j)=>{if(bodies.children[j]!==els[i])bodies.insertBefore(els[i],bodies.children[j])})
  const occupied=pts.map(({x,y,r})=>[x-r-3,y-r-3,x+r+3,y+r+3])
  occupied.push([0,0,235,52],[W-62,0,W,62],[0,H-52,247,H],[W-156,H-60,W,H])
  for(const {x,y,z,k,i,r} of sorted.sort((a,b)=>Number(b.i===focus)-Number(a.i===focus)||b.z-a.z)){
   const el=els[i],t=el.querySelector('text')
   el.setAttribute('transform','translate('+x+' '+y+')')
   el.dataset.depth=Math.round(z)
   el.setAttribute('aria-pressed',i===selected)
   el.classList.toggle('highlight',i===focus)
   el.setAttribute('opacity',i===selected||i===focus?1:near.has(i)?.89:clamp(.71+z/1200,.59,.8))
   el.querySelector('.ball').setAttribute('transform','scale('+r+')')
   const title=view===1&&groups[i]===1?sources[i-1].date:nodes[i]
   if(t.textContent!==title)t.textContent=title
   const font=i===focus?15:clamp(13*k,12,14)
   t.style.fontSize=font+'px'
   const w=title.length*font*.55+5,d=r+17
   let placed=false
   for(const [dx,dy] of [[0,d],[0,-d],[w+r+3,0],[-w-r-3,0],[0,d+22],[0,-d-22]]){
    const rect=[x+dx-w,y+dy-10,x+dx+w,y+dy+10]
    if(rect[0]<2||rect[1]<2||rect[2]>W-2||rect[3]>H-2||occupied.some(([l,u,h,b])=>rect[0]<h&&rect[2]>l&&rect[1]<b&&rect[3]>u))continue
    occupied.push(rect);t.setAttribute('x',dx);t.setAttribute('y',dy+5);placed=true;break
   }
   t.style.visibility=placed?'visible':'hidden'
  }
  host.querySelector('.percent').textContent=Math.round(zoom*100)+'%'
 }
 function size(){
  W=space.clientWidth;H=space.clientHeight;scale=Math.min(W/604,H/535)
  const d=Math.min(devicePixelRatio,2)
  canvas.width=W*d;canvas.height=H*d;ctx.setTransform(d,0,0,d,0,0);request()
 }
 const resize=new ResizeObserver(size);resize.observe(space);size()
 function magnify(f){zoom=clamp(zoom*f,.55,3);request()}
 function reset(){yaw=pitch=panX=panY=0;zoom=1;velocity=[0,0];hover=-1;request()}
 function pick(i){selected=i;choose(i);request()}
 space.onpointerdown=e=>{
  if(e.button!==0||drag)return
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,move:false,pan:e.shiftKey,node:e.target.closest('.orb')?.dataset.node}
  space.setPointerCapture(e.pointerId);velocity=[0,0];hover=-1
 }
 space.onpointermove=e=>{
  if(!drag){const n=e.target.closest('.orb');const i=n?+n.dataset.node:-1;if(hover!==i){hover=i;request()}return}
  if(drag.id!==e.pointerId)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!drag.move&&Math.hypot(dx,dy)<4)return
  drag.move=true;drag.x=e.clientX;drag.y=e.clientY
  if(drag.pan){panX=clamp(panX+dx,-W*.8,W*.8);panY=clamp(panY+dy,-H*.8,H*.8)}
  else{yaw+=dx*.009;pitch-=dy*.009;velocity=[clamp(dx*.004,-.06,.06),clamp(-dy*.004,-.06,.06)]}
  request()
 }
 space.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return
  const {move,node}=drag;drag=null
  if(!move&&node!==undefined)pick(+node)
  request()
 }
 space.onpointercancel=space.onlostpointercapture=()=>{if(drag){drag=null;velocity=[0,0]}}
 space.onpointerleave=()=>{hover=-1;request()}
 space.onwheel=e=>{e.preventDefault();magnify(Math.exp(-clamp(e.deltaY,-100,100)*(e.ctrlKey?.015:.003)))}
 let startScale
 space.addEventListener('gesturestart',e=>{e.preventDefault();startScale=zoom})
 space.addEventListener('gesturechange',e=>{e.preventDefault();if(startScale)magnify(startScale*e.scale/zoom)})
 space.onkeydown=e=>{
  const target=e.target.closest('.orb')
  const act={ArrowLeft:()=>yaw-=.16,ArrowRight:()=>yaw+=.16,ArrowUp:()=>pitch-=.16,ArrowDown:()=>pitch+=.16,'+':()=>magnify(1.2),'=':()=>magnify(1.2),'-':()=>magnify(1/1.2),'0':reset,Enter:()=>target&&pick(+target.dataset.node),' ':()=>target&&pick(+target.dataset.node)}[e.key]
  if(typeof act==='function'){e.preventDefault();act();request()}
 }
 host.querySelector('.minus').onclick=()=>magnify(1/1.2)
 host.querySelector('.plus').onclick=()=>magnify(1.2)
 host.querySelector('.percent').onclick=reset
 space.ondblclick=e=>{if(!e.target.closest('.orb'))reset()}
 return {pick,dispose:()=>{resize.disconnect();cancelAnimationFrame(raf)}}
}
