import {Vector3,Quaternion,Euler} from 'three'
import {sky,palette} from './space.js'
import {catalogue} from './fixtures.js'

export function mount(root,opts){
 const {view,side}=opts,items=opts.items||catalogue(opts),local=!!opts.items
 root.insertAdjacentHTML('beforeend',`<section class="cosmos">
 <div tabindex="0" id="constellation" aria-label="三维星系，方向键旋转，加减缩放，0 复位"><canvas></canvas><canvas></canvas><div class="pins"></div></div>
 <div class="lookup"><input type="search" placeholder="${local?'搜索文件、文件夹或关键词':'搜索项目、人物或资料'}" aria-label="搜索星系"><div class="matches" hidden></div></div>
 <div class="skyTools"><button class="tone"></button><button class="wide" title="切换沉浸模式" aria-label="切换沉浸模式">⛶</button></div>
 <div class="skyInfo">${local?["本机 · 文件与关键词","本机 · 入库时间从左到右","本机 · 文件夹、文件、关键词"][view]:"模拟星系"}　·　${items.length.toLocaleString('en-US')} 个节点<br><small>拖动旋转　滚动缩放　⇧ 拖动平移</small></div>
 <div class="skyZoom"><button aria-label="缩小">−</button><button title="返回全景">100%</button><button aria-label="放大">+</button></div>
 <div class="peek" hidden></div></section>`)
 const $=s=>root.querySelector(s),stage=$('.cosmos'),zone=$('#constellation'),input=$('input'),list=$('.matches'),tip=$('.peek')
 const world=sky($('canvas'),items,view),overlay=$('canvas+canvas'),ctx=overlay.getContext('2d')
 zone.dataset.engine=world.engine;zone.dataset.count=items.length
 const {positions,projected:pts}=world
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 let W,H,base,zoom=1,yaw=0,pitch=0,frame=0,flight,drag,hover=-1,id=-1,light=localStorage.getItem('iv-sky')==='light',dead=false
 const target=new Vector3(),rotation=new Quaternion(),velocity=[0,0]
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
 const visible=p=>p.z>0&&p.z<1&&p.x>=0&&p.x<W&&p.y>=0&&p.y<H
 function request(){if(!dead&&!frame)frame=requestAnimationFrame(draw)}
 function size(){
  W=zone.clientWidth;H=zone.clientHeight
  if(!W||!H)return
  base=624*Math.max(1,H/W)
  const d=Math.min(devicePixelRatio,2)
  world.size(W,H,d);overlay.width=W*d;overlay.height=H*d;ctx.setTransform(d,0,0,d,0,0);request()
 }
 const ro=new ResizeObserver(size);ro.observe(zone)
 function tone(){
  stage.classList.toggle('morning',light)
  $('.tone').textContent=light?'☀  晨星':'☾  深空'
  $('.tone').title=light?'切换到深空':'切换到晨星';request()
 }
 $('.tone').onclick=()=>{light=!light;localStorage.setItem('iv-sky',light?'light':'dark');tone()}
 function immersive(on){
  root.classList.toggle('immersive',on)
  $('.wide').setAttribute('aria-pressed',on)
  side.hidden=on||id<0||innerWidth<=1060
 }
 $('.wide').onclick=()=>immersive(!root.classList.contains('immersive'))
 function draw(now){
  frame=0
  if(!W||!H||dead)return
  if(flight){
   const f=flight,t=reduced?1:clamp((now-f.start)/850,0,1),k=t*t*(3-2*t)
   target.lerpVectors(f.from,f.to,k);zoom=f.z*(f.end/f.z)**k
   if(t===1)flight=null;else request()
  }else if(!drag&&Math.abs(velocity[0])+Math.abs(velocity[1])>.0005){
   yaw+=velocity[0]*=.88;pitch+=velocity[1]*=.88;request()
  }
  rotation.setFromEuler(new Euler(pitch,yaw,0,'YXZ'))
  world.focus(id)
  world.render(W,H,light,target,rotation,base/zoom)
  ctx.clearRect(0,0,W,H)
  const active=hover<0?id:hover
  function wire(i,j,strong){
   const a=pts[i],b=pts[j]
   if(a.z>=1||b.z>=1||a.z<0||b.z<0)return
   ctx.beginPath();ctx.moveTo(a.x,a.y)
   ctx.quadraticCurveTo((a.x+b.x)/2+(a.y-b.y)*.055,(a.y+b.y)/2+(b.x-a.x)*.055,b.x,b.y)
   ctx.strokeStyle=light?'#3766b1':palette[items[j].cluster]
   ctx.globalAlpha=strong?.69:.058;ctx.lineWidth=strong?1.15:.65
   ctx.stroke()
  }
  items.forEach((r,i)=>r.links.forEach(j=>{if(i<j&&(i===active||j===active||active<0||zoom<2))wire(i,j,i===active||j===active)}))
  ctx.globalAlpha=1
  if(active>=0&&visible(pts[active])){
   const {x,y}=pts[active],hue=light?'#487ee0':palette[items[active].cluster]
   const flare=ctx.createRadialGradient(x,y,1,x,y,46)
   flare.addColorStop(0,light?'#4276cb':'#fff')
   flare.addColorStop(.13,light?'#5988cc':'#fffffc')
   flare.addColorStop(.27,hue+'aa');flare.addColorStop(1,hue+'00')
   ctx.fillStyle=flare;ctx.fillRect(x-46,y-46,92,92)
   for(const r of [14,19]){
    ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.strokeStyle=hue+(r===14?'aa':'4a');ctx.stroke()
   }
  }
  const pins=$('.pins'),boxes=[]
  const ids=id<0?items.flatMap((r,i)=>r.kind&&!(local&&r.kind===1)?[]:[i]):[id,...items[id].links]
  const maxPins=id>=0?7:zoom>1.6?10:5
  const show=new Set()
  for(const i of ids){
   if(show.size>=maxPins)break
   const p=pts[i],x=p.x,y=p.y+(i===id?31:17),w=Math.min(22,items[i].name.length)*(i===id?7:6)+16
   if(!visible(p)||x<w||x>W-w||y<66||y>H-65||boxes.some(b=>Math.abs(b.y-y)<(id>=0?46:26)&&Math.abs(b.x-x)<w+b.w))continue
   boxes.push({x,y,w});show.add(i)
   let el=pins.querySelector('[data-node="'+i+'"]')
   if(!el){el=document.createElement('button');el.dataset.node=i;el.textContent=items[i].name.slice(0,22);el.title=items[i].name;pins.append(el)}
   if(i===id&&!el.querySelector('small')){
    const meta=document.createElement('small');meta.textContent=items[i].type+' · '+items[i].links.size+' 个关联';el.append(meta)
   }else if(i!==id&&el.querySelector('small'))el.textContent=items[i].name.slice(0,22);el.title=items[i].name
   el.style.left=x+'px';el.style.top=y+'px';el.classList.toggle('picked',i===id)
  }
  for(const el of [...pins.children])if(!show.has(+el.dataset.node))el.remove()
  $('.skyZoom button:nth-child(2)').textContent=Math.round(zoom*100)+'%'
  zone.dataset.angle=yaw.toFixed(3);zone.dataset.focus=id
 }
 function clearHover(){hover=-1;tip.hidden=true;request()}
 function stop(){flight=null;velocity.fill(0);clearHover()}
 function fly(i){
  stop();id=i;list.hidden=true;input.value=''
  let end=i<0?1:items[i].kind?6:4
  if(local&&i>=0){
   const radius=Math.max(1,...Array.from(items[i].links,j=>positions[i].distanceTo(positions[j])))
   end=clamp(186/radius,.58,3)
  }
  flight={start:performance.now(),from:target.clone(),to:positions[i]||new Vector3(),z:zoom,end}
  if(i<0){$('.infoBtn')?.remove();side.hidden=true;opts.choose(-1);yaw=pitch=0}
  else {opts.choose(i);details(i)}
  request()
 }
 function details(i){
  const r=items[i]
  side.hidden=false;side.scrollTop=0
  side.innerHTML='<div class="orbDetails"><button class="backSky">‹　返回星系</button><small></small><h2></h2><p></p><div class="readSky"></div><h3>直接关联 · '+r.links.size+'</h3></div>'
  const pane=side.firstChild
  if(innerWidth<=1060||root.classList.contains('immersive')){
   side.hidden=true
   if(!$('.infoBtn')){
    const info=document.createElement('button');info.className='infoBtn';info.textContent='详情'
    info.onclick=()=>side.hidden=!side.hidden;$('.skyTools').prepend(info)
   }
  }
  pane.querySelector('.backSky').onclick=()=>fly(-1)
  pane.querySelector('small').textContent=(local?'本地库 · ':'模拟资料 · ')+r.type+' '+r.date
  pane.querySelector('h2').textContent=r.name
  pane.querySelector('p').textContent=r.body||(local?'由已核验的本地文件生成。':'选择关联资料，查看原始依据。')
  if((local||r.body)&&r.kind===1){
   const btn=document.createElement('button');btn.textContent='打开原文 ↗';btn.onclick=()=>opts.original(i,r);pane.querySelector('.readSky').append(btn)
  }
  if(local&&r.fid){
   const ask=document.createElement('button');ask.textContent='询问这份文件';ask.onclick=()=>opts.ask(r)
   pane.querySelector('.readSky').append(ask)
  }
  for(const fact of r.facts||[]){
   const btn=document.createElement('button')
   btn.className='labRef'
   btn.textContent='AI 待核实 · '+fact.a+' → '+fact.rel+' → '+fact.b+' · '+fact.loc+' ↗'
   btn.onclick=()=>opts.evidence(fact)
   pane.querySelector('.readSky').append(btn)
  }
  for(const j of r.links){
   const btn=document.createElement('button');btn.className='labRef';btn.textContent=items[j].name+'　›';btn.onclick=()=>fly(j);pane.append(btn)
  }
 }
 let hits=[],idx=0
 function search(){
  idx=0
  const q=input.value.trim().toLowerCase().split(/\s+/)
  hits=items.map((r,i)=>({i,name:r.name.toLowerCase(),all:[r.name,r.project,r.owner,r.type,r.body].join(' ').toLowerCase()}))
   .filter(r=>q.every(k=>r.all.includes(k))).sort((a,b)=>Number(b.name.includes(q[0]))-Number(a.name.includes(q[0]))).slice(0,8)
  list.hidden=false;list.textContent=hits.length?'':(local?'没有匹配的文件或关键词':'没有匹配的模拟资料')
  hits.forEach(({i},n)=>{
   const btn=document.createElement('button'),r=items[i]
   btn.textContent=r.name;const label=document.createElement('small');label.textContent=r.project||r.type;btn.append(label)
   btn.onclick=()=>{fly(i);zone.focus()};list.append(btn)
  });highlight()
 }
 function highlight(){[...list.children].forEach((b,n)=>b.classList.toggle('current',n===idx))}
 input.oninput=input.onfocus=search
 input.onkeydown=e=>{
  if(e.key==='Escape'){list.hidden=true;input.blur();e.stopPropagation()}
  if(e.key==='Enter'&&hits[idx])list.children[idx].click()
  if(['ArrowUp','ArrowDown'].includes(e.key)&&hits.length){e.preventDefault();idx=(idx+(e.key==='ArrowUp'?-1:1)+hits.length)%hits.length;highlight();list.children[idx].scrollIntoView({block:"nearest"})}
 }
 input.onblur=()=>{if(!list.matches(':hover'))list.hidden=true}
 function hit(e){
  const pin=e.target.closest('[data-node]')
  if(pin)return +pin.dataset.node
  const rect=zone.getBoundingClientRect()
  let best=10,index=-1
  pts.forEach((p,i)=>{if(visible(p)){const d=Math.hypot(p.x-e.clientX+rect.left,p.y-e.clientY+rect.top);if(d<best){best=d;index=i}}})
  return index
 }
 zone.onpointerdown=e=>{
  list.hidden=true;stop()
  drag={x:e.clientX,y:e.clientY,i:hit(e),moved:false,pan:e.shiftKey}
  zone.setPointerCapture(e.pointerId)
 }
 zone.onpointermove=e=>{
  if(drag){
   const x=e.clientX-drag.x,y=e.clientY-drag.y
   if(!drag.moved&&Math.hypot(x,y)<4)return
   drag.moved=true;drag.x=e.clientX;drag.y=e.clientY
   if(drag.pan)target.add(new Vector3(-x,y,0).applyQuaternion(rotation).multiplyScalar(base/zoom/H*.83))
   else {yaw-=x*.006;pitch-=y*.006;if(!reduced){velocity[0]=-x*.003;velocity[1]=-y*.003}}
   request();return
  }
  if(flight||velocity.some(v=>Math.abs(v)>.001))return
  const i=hit(e)
  zone.style.cursor=i<0?'grab':'pointer'
  if(i===hover)return
  clearHover();if(i<0)return
  hover=i
  const r=items[i],p=pts[i]
  tip.hidden=false;tip.replaceChildren()
  for(const [tag,value] of [['b',r.name],['small',(r.project||r.type)+' · '+r.links.size+' 个关联'],['span',r.body.slice(0,66)||'单击探索关联资料']]){
   const el=document.createElement(tag);el.textContent=value;tip.append(el)
  }
  tip.style.left=(p.x+246>W?p.x-238:p.x+16)+'px';tip.style.top=clamp(p.y-22,8,H-tip.offsetHeight-8)+'px'
 }
 let last=-1,at=0,lastX,lastY
 zone.onpointerup=e=>{
  if(!drag)return
  const {i,moved}=drag;drag=null
  if(moved)return
  if(last>=0&&performance.now()-at<340&&Math.hypot(e.clientX-lastX,e.clientY-lastY)<5&&items[last].kind===1){opts.original(last,items[last]);last=-1;return}
  lastX=e.clientX;lastY=e.clientY;last=i;at=performance.now()
  if(i>=0)fly(i);else if(id>=0)fly(-1)
 }
 zone.onpointercancel=()=>{drag=null;stop()}
 zone.onpointerleave=clearHover
 zone.onclick=e=>{if(e.detail===0&&e.target.dataset.node)fly(+e.target.dataset.node)}
 function magnify(n){stop();zoom=clamp(n,.55,14);request()}
 zone.onwheel=e=>{e.preventDefault();magnify(zoom*Math.exp(clamp(-e.deltaY*(e.ctrlKey?.014:.002),-.35,.35)))}
 let startZoom
 zone.addEventListener('gesturestart',e=>{e.preventDefault();startZoom=zoom})
 zone.addEventListener('gesturechange',e=>{e.preventDefault();magnify(startZoom*e.scale)})
 zone.onkeydown=e=>{
  const fn={ArrowUp:()=>pitch+=.1,ArrowDown:()=>pitch-=.1,ArrowLeft:()=>yaw-=.1,ArrowRight:()=>yaw+=.1,'+':()=>magnify(zoom*1.2),'-':()=>magnify(zoom/1.2),'0':()=>fly(-1)}[e.key]
  if(fn){e.preventDefault();stop();fn()}
 }
 function escape(){
  if(dead)return false
  if(!list.hidden||document.activeElement===input){list.hidden=true;input.blur();return true}
  if(id>=0){fly(-1);return true}
  if(root.classList.contains('immersive')){immersive(false);return true}
  return false
 }
 $('.skyZoom').onclick=e=>{const n=[...e.currentTarget.children].indexOf(e.target);if(n===1)fly(-1);else if(n>=0)magnify(zoom*(n?1.25:.8))}
 size();tone()
 if(opts.selected>=0)fly(opts.selected)
 return {pick:fly,escape,dispose(){if(dead)return;dead=true;ro.disconnect();cancelAnimationFrame(frame);world.dispose();side.hidden=false}}
}
