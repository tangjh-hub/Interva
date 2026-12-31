// Shared by the native companion and the settings preview. No remote URLs.
window.atlas=(()=>{
 const key='mistAtlas'
 const selected=()=>localStorage.getItem(key)||''
 const choose=id=>localStorage.setItem(key,id)
 async function local(blob){
  const db=await new Promise((ok,no)=>{
   const r=indexedDB.open('interva-pets',1)
   r.onupgradeneeded=()=>r.result.createObjectStore('images')
   r.onsuccess=()=>ok(r.result)
   r.onerror=()=>no(r.error)
  })
  return new Promise((ok,no)=>{
   const tx=db.transaction('images',blob?'readwrite':'readonly')
   const images=tx.objectStore('images')
   const request=blob?images.put(blob,'local'):images.get('local')
   tx.oncomplete=()=>{db.close();ok(request.result)}
   tx.onabort=()=>{db.close();no(tx.error)}
  })
 }
 async function decode(blob){
  if(!blob||blob.size>16777216)throw Error('图集需小于 16 MB')
  const img=new Image()
  img.src=URL.createObjectURL(blob)
  try{await img.decode()}finally{URL.revokeObjectURL(img.src)}
  if(img.naturalWidth!==1536||img.naturalHeight!==1872)throw Error('请选择 1536 × 1872 的 Codex 图集')
  return img
 }
 async function catalog(){
  const rows=await window.__TAURI__.core.invoke('pet_catalog')
  return (rows||[]).flatMap(([id,text])=>{
   try{
    const m=JSON.parse(text)
    return [{id:'codex:'+id,label:String(m.displayName||id).slice(0,50),name:m.spritesheetPath||'spritesheet.webp'}]
   }catch{return []}
  })
 }
 async function load(id,prior='',entries){
  if(id.startsWith('local:'))return {image:await decode(await local()),stamp:''}
  const entry=(entries||await catalog()).find(e=>e.id===id)
  if(!entry)throw Error('宠物包不可用')
  const data=await window.__TAURI__.core.invoke('pet_sheet',{id:id.slice(6),name:entry.name,stamp:prior})
  const bytes=new Uint8Array(data)
  if(!bytes.length)return null
  const split=bytes.indexOf(0)
  if(split<1)throw Error('图集不可读')
  return {stamp:new TextDecoder().decode(bytes.slice(0,split)),image:await decode(new Blob([bytes.slice(split+1)]))}
 }
 function frame(canvas,img,row,col){
  const ctx=canvas.getContext('2d')
  ctx.clearRect(0,0,192,208)
  ctx.drawImage(img,col*192,row*208,192,208,0,0,192,208)
 }
 return {selected,choose,local,decode,load,catalog,frame}
})()
