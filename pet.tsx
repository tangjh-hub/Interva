import {createRoot} from 'react-dom/client'
import {invoke} from '@tauri-apps/api/core'
import {getCurrentWindow} from '@tauri-apps/api/window'
import {mascot} from './mascot'
const root=createRoot(document.getElementById('root')!)
type Sheet={image:HTMLImageElement,stamp:string}
declare const atlas:{
 selected():string
 load(id:string,stamp:string):Promise<Sheet|null>
 frame(c:HTMLCanvasElement,img:HTMLImageElement,row:number,col:number):void
}
const counts=[6,8,8,4,5,8,6,6,6]
const motion=matchMedia('(prefers-reduced-motion: reduce)')
let sheet:Sheet|null=null,active='',generation=0
let row=0,col=0,timer=0
function animate(next:number){
 clearTimeout(timer)
 const canvas=document.querySelector('canvas')
 if(!sheet||!canvas)return
 if(row!==next)col=0
 row=next
 atlas.frame(canvas,sheet.image,row,col)
 if(motion.matches)return
 col=(col+1)%counts[row]
 timer=window.setTimeout(()=>animate(col===0?0:row),row===0?240:105)
}
motion.addEventListener('change',()=>animate(0))
async function refresh(){
 const id=atlas.selected()
 const ticket=++generation
 if(id!==active){active=id;sheet=null;draw()}
 if(!id)return
 try{
 const update=await atlas.load(id,sheet?.stamp||'')
 if(ticket!==generation||!update)return
 sheet=update;draw()
 }catch{
 if(ticket===generation && sheet){sheet=null;draw()}
 }
}
setInterval(()=>{if(active.startsWith('codex:'))void refresh()},30000)
let down: number[] | undefined
function draw(reset=false){
 const {pet,accent,size}=JSON.parse(localStorage.getItem('intervaMistStyle')||'{}')
 const safeColor=/^#[0-9a-f]{6}$/i.test(accent)?accent:'#355d9f'
 const custom=localStorage.getItem('mistPortrait')
 root.render(<div id="buddy"><button aria-label="打开序间，右键设置" title="序间 · 点击打开，拖动移动，右键设置"
 onMouseEnter={()=>animate(3)}
 onContextMenu={e=>{e.preventDefault();invoke('launch',{mode:'settings'})}}
 onMouseDown={e=>{if(e.button===0)down=[e.screenX,e.screenY]}}
 onMouseMove={e=>{
 if(!down || !(e.buttons&1))return
 if(Math.hypot(e.screenX-down[0],e.screenY-down[1])>=4){
 animate(e.screenX<down[0]?2:1)
 down=undefined
 void getCurrentWindow().startDragging()
 }
 }}
 onMouseUp={e=>{if(down && e.button===0)animate(4);if(down && e.button===0)invoke('launch',{mode:'library'});down=undefined}}
 onClick={e=>{if(!e.detail)invoke('launch',{mode:'library'})}}
 dangerouslySetInnerHTML={{__html:sheet?'<canvas width="192" height="208"></canvas>':custom && /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(custom)?'<img alt="自定义伙伴" src="'+custom+'">':mascot(pet??0,safeColor)}}/></div>)
 if(sheet)requestAnimationFrame(()=>animate(0))
 void invoke('locate' ,{size:size||148,reset})
}
Object.assign(window,{resetPet:()=>draw(true)})
window.addEventListener('storage',e=>{if(e.key==='mistAtlas')void refresh();if(['intervaMistStyle','mistPortrait'].includes(e.key||'')) draw()})
draw(true)

void refresh()
