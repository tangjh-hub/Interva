const invokeNative=window.__TAURI__.core.invoke
let currentSurface='hide'
function dismissMist(){
 window.mistLab?.cancel()
 currentSurface='hide'
 invokeNative('surface',{mode:'hide'})
}
function present(mode){
 currentSurface=mode
 return invokeNative('surface',{mode}).then(()=>{
 if(mode==='quick')setTimeout(focusSearch,100)
 })
}
function syncSurface(){
 if(currentSurface==='hide')return
 const mode=app.hidden?'quick':'main'
 if(currentSurface!==mode)present(mode)
}
for(const el of [app,panel])new MutationObserver(syncSurface).observe(el,{attributes:true,attributeFilter:['hidden']})
let directSettings=false
function closeSettings(){
 if(dlg.open)dlg.close()
 if(directSettings){
  directSettings=false
  document.body.classList.remove('direct-settings')
  home()
 }
}
dlg.addEventListener('close',()=>{
 if(!dlg.open&&directSettings)closeSettings()
})
dlg.addEventListener('click',event=>{
 if(event.target.closest('button[data-dismiss]'))closeSettings()
})
window.openMist=mode=>{
 directSettings=false
 document.body.classList.remove('direct-settings')
 if(mode==='settings'){
  dlg.close()
  directSettings=true
  document.body.classList.add('direct-settings')
  panel.hidden=app.hidden=buddy.hidden=true
  customize()
  present('quick')
  return
 }
 if(mode==='toggle' && currentSurface==='quick' && document.hasFocus()){
 dlg.close();home();return
 }
 dlg.close()
 if(document.body.classList.contains('rest')){
 present('quick')
 }else if(mode==='library'){
 library();present('main')
 }else{
 quick();present('quick')
 }

}
async function changeBinding(select){
 try{
 await invokeNative('bind',{key:select.value})
 shortcut=select.value;styleDesk()
 }catch(err){select.value=shortcut;select.parentElement.nextElementSibling.textContent=String(err)}
}
invokeNative('bind',{key:shortcut}).catch(err=>{
 window.openMist('settings')
 dlg.querySelector('select').parentElement.nextElementSibling.textContent=String(err)
})
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat){if(dlg.open)closeSettings();else if(!window.mistLab?.escape())home()}}
},true)
window.addEventListener('blur',()=>{
 if(currentSurface==='quick'&&!dlg.open&&!document.body.classList.contains('rest'))home()
})
document.getElementById('menu').addEventListener('mousedown',e=>{
 if(e.button===0 && !e.target.closest('button'))window.__TAURI__.window.getCurrentWindow().startDragging()
})
function focusSearch(){
 if(currentSurface==='quick' && !panel.hidden && !dlg.open)ask.focus({preventScroll:true})
}
window.addEventListener('focus',()=>requestAnimationFrame(focusSearch))
