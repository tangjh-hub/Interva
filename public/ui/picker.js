async function fillPets(){
 const list=document.getElementById('petList')
 const status=document.getElementById('petStatus')
 const show=(id,label,image)=>{
  const button=document.createElement('button')
  const canvas=document.createElement('canvas')
  canvas.width=192;canvas.height=208
  atlas.frame(canvas,image,0,0)
  button.append(canvas,document.createTextNode(label))
  button.setAttribute('aria-pressed',String(atlas.selected()===id))
  button.onclick=()=>{atlas.choose(id);customize()}
  list.append(button)
 }
 document.getElementById('petImport').onchange=async e=>{
  const files=Array.from(e.target.files)
  e.target.value=''
  if(!files.length)return
  try{
   const json=files.find(f=>f.name==='pet.json')
   if(json && json.size>65536)throw Error('配置文件过大')
   const meta=json?JSON.parse(await json.text()):{}
   const sheet=json?files.find(f=>f.name===(meta.spritesheetPath||'spritesheet.webp')):files[0]
   if(!sheet)throw Error('请同时选择 pet.json 和对应的图集文件')
   if(!/\.(webp|png)$/i.test(sheet.name))throw Error('请选择 WebP 或 PNG 图集')
   await atlas.decode(sheet)
   await atlas.local(sheet.slice(0,sheet.size,sheet.type))
   const id='local:'+Date.now()
   localStorage.setItem('lastAtlas',id)
   atlas.choose(id);customize()
  }catch(err){status.textContent=err.message||'导入失败'}
 }
 const localID=localStorage.getItem('lastAtlas')
 if(localID){
  try{show(localID,'我的图集',(await atlas.load(localID)).image)}catch{status.textContent='请重新导入本地图集'}
 }
 try{
  const entries=await atlas.catalog()
  let count=0
  for(const entry of entries.slice(0,12)){
   if(!list.isConnected)return
   try{show(entry.id,entry.label,(await atlas.load(entry.id,'',entries)).image);count++}catch{}
  }
  status.textContent=count?'Codex · '+count+' 个可选，选中后只读同步':'未发现可用的 Codex 宠物，可直接导入图集'
 }catch{status.textContent='无法读取本机 Codex 宠物目录'}
}
