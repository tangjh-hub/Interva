// The prototype keeps its fixtures. No fixture is ever passed to index_one.
(()=>{
 const demo={library,go,workDay,suggest,finishDay,feed}
 const $id=id=>document.getElementById(id)
 let live=true,sequence=0,previewSeq=0,day=false,busyImport=false,searchTimer
 const resting=()=>document.body.classList.contains('rest')
 let first=null
 const modeReady=invokeNative('work_mode',{active:!resting()})
 const read=async(command,args)=>{await modeReady;return invokeNative(command,args)}
 const originalRest=restNow, originalStart=startShift
 function clearWork(){
  mistLab.reset()
  clearTimeout(searchTimer);sequence++;previewSeq++;first=null
  chosenBase.clear();personal=null;pair=samplePair;delta=[]
  side.replaceChildren();main.replaceChildren();options.replaceChildren()
  ask.value='';actions=[]
 }
 restNow=async function(){
  clearWork()
  originalRest()
  try{await invokeNative('work_mode',{active:false})}
  catch{notice('工作区锁定失败，请退出应用')}
 }
 startShift=async function(){
  try{await invokeNative('work_mode',{active:true})}
  catch{notice('无法恢复本地库，请重试');return}
  originalStart()
 }
 const bytes=n=>n<1024?n+' B':(n/1024).toFixed(1)+' KB'
 function badges(){
  $id('menu').querySelector('small').textContent=live?'本机 · 飞书未连接':'示例数据 · 未同步'
  $id('foot').firstElementChild.textContent=live?'●　本地知识库 · 仅本机':'●　演示工作区'
  ask.placeholder=live?'搜索本地文件、正文或操作…':'搜索示例资料…'
 }
 function switchMode(){
  clearWork();live=!live;badges()
  if(!live){$id('menu').querySelector('small').innerHTML='<button onclick="returnLocal()">返回本地库</button>';q='华东院';demo.library()}
  else library()
 }
 window.returnLocal=switchMode
 $id('menu').querySelector('[onclick="files.click()"]').onclick=()=>live?choose():files.click()
 async function choose(){
  if(resting()||busyImport)return
  try{await invokeNative('choose_local')}catch(e){notice(String(e))}
 }
 function labPage(page){
  if(resting()||!live)return
  if(!nav.querySelector('[data-lab]'))workspace()
  clearTimeout(searchTimer);sequence++;previewSeq++
  mistLab.local(page,read,choose)
 }
 function workspace(text='',today=false,target){
  mistLab.cancel();day=today
  panel.hidden=buddy.hidden=galaxy.hidden=true
  app.hidden=side.hidden=main.hidden=false
  app.classList.remove('mapping')
  nav.innerHTML='<div class="logo"><img src="../品牌素材/Interva.svg" width="36" alt="">序间</div>'+
   ['今日导入','知识检索','导入文件','临时对比'].map((s,i)=>'<button class="'+(i===(today?0:1)?'on':'')+'">'+icon([7,0,9,8][i])+s+'</button>').join('')+
   '<small>数据来源</small><div class="sourceNote">本地文件 · 自动更新<br><small>飞书 · 权限待复核</small></div><div style="flex:1"></div><button>'+icon(8)+'个性化</button><button>'+icon(2)+'查看演示工作区</button>'
  nav.querySelectorAll('button').forEach((b,i)=>b.onclick=[()=>workspace('',true),()=>workspace(),choose,pickPair,customize,switchMode][i])
  nav.querySelector('small').insertAdjacentHTML('beforebegin','<small>本地工作区</small><button data-lab="agent">'+icon(8)+'AI 助手</button><button data-lab="graph">'+icon(7)+'知识星云</button>')
  nav.querySelectorAll('[data-lab]').forEach(b=>b.onclick=()=>labPage(b.dataset.lab))
  main.innerHTML='<header><h1>'+(today?'今日导入':'知识检索')+'</h1><button class="primary">'+icon(4)+'导入文件</button></header><div class="query row">'+icon(0)+'<input type="search" id="query" aria-label="搜索本地知识库" placeholder="输入文件名或正文关键词"><kbd>⌘ K</kbd></div><div id="localCount" role="status"></div><div id="hits"></div>'
  main.querySelector('header button').onclick=choose
  const bar=document.createElement('div')
  bar.id='compareBar';bar.setAttribute('role','status')
  main.querySelector('.query').after(bar)
  pinned()
  const input=$id('query')
  input.value=text;input.focus()
  input.oninput=()=>{clearTimeout(searchTimer);sequence++;previewSeq++;searchTimer=setTimeout(()=>{if(input.isConnected)results(input.value)},150)}
  side.innerHTML=''
  results(text,target)
 }
 async function results(text,target){
  if(!live||app.hidden||resting()||!$id('hits'))return
  const tick=++sequence
  try{
   const hits=await read('find_local',{query:text,today:day})
   if(tick!==sequence||!live||resting()||app.hidden)return
   $id('localCount').textContent=(hits.length===200?'显示前 200':hits.length)+' 份文件 · '+(text?'匹配结果':'最近入库')
   const list=$id('hits')
   list.innerHTML=hits.map(([id,name,path,loc,sample,size,date])=>'<button data-id="'+id+'" class="card full localHit"><div class="row">'+file({t:name.split('.').pop().toUpperCase()})+'<h3>'+esc(name)+'</h3></div><small>'+new Date(date*1000).toLocaleDateString()+'　'+bytes(size)+'　'+esc(loc)+'</small><p>'+esc(sample||path)+'</p></button>').join('')
   const buttons=[...list.children]
   buttons.forEach((b,i)=>b.onclick=()=>{buttons.forEach(x=>x.classList.toggle('selected',x===b));details(hits[i])})
   if(buttons.length)buttons[Math.max(0,hits.findIndex(h=>h[0]===target))].click()
   else{
    previewSeq++
    list.innerHTML='<div class="localEmpty">'+icon(2)+'<h2>'+(text?'没有匹配的文件':day?'今天还没有导入资料':'把第一份文件交给序间')+'</h2><p>拖到窗口或桌宠上，确认后建立本地索引。</p><button class="primary">选择文件</button></div>'
    list.querySelector('button').onclick=choose
    side.innerHTML='<h2>本机知识库</h2><section>支持 TXT、Markdown、文字 PDF、DOCX、XLSX 和 PPTX。每份最大 16 MB。</section><section>仅导入你确认的文件。原件保持不变，正文和路径存放在本机 SQLite 数据库中，未加密。</section><section>工作时自动更新已导入路径。移动或删除原件后，磁盘索引仍保留。</section>'
   }
  }catch(e){if(tick===sequence&&$id('localCount')){$id('hits').replaceChildren();side.replaceChildren();$id('localCount').textContent=String(e)}}
 }
 function pinned(){
  const bar=$id('compareBar')
  if(!bar)return
  bar.hidden=!first
  if(!first){bar.replaceChildren();return}
  bar.innerHTML='<span>左侧 · '+esc(first.name)+'<br><small>再选择另一份文本，在详情中开始对比</small></span><button>取消</button>'
  bar.querySelector('button').onclick=()=>{first=null;pinned();$id('hits').querySelector('.selected')?.click()}
 }
 function compareButton(id,name,path,size,tick){
  if(!/\.(md|markdown|txt)$/i.test(name)||size>262144)return
  const button=document.createElement('button')
  button.className='outline full'
  button.textContent=!first?'选为左侧版本':first.id===id?'已选为左侧版本':'与左侧版本对比'
  button.disabled=first?.id===id
  button.onclick=async()=>{
   if(!first){first={id,name,path};pinned();button.disabled=true;button.textContent='已选为左侧版本';return}
   const left=first
   button.disabled=true
   try{
    const versions=await Promise.all([left,{id,name,path}].map(async entry=>{
     const raw=await read('compare_text',{id:entry.id})
     const rows=raw.replace(/^\uFEFF/,'').split(/\r\n?|\n/)
     if(rows.length>1000)throw Error('最多对比 1,000 行，请先拆分长文本')
     return {name:entry.name,where:entry.path,rows}
    }))
    if(!live||resting()||app.hidden||tick!==previewSeq||left!==first)return
    first=null;chosenBase.clear();pair=personal=versions;reviewOpen()
   }catch(e){if(tick===previewSeq&&!resting())notice(String(e))}
   finally{button.disabled=false}
  }
  $id('localBody').before(button)
 }
 async function details([id,name,path,loc,,size,date]){
  const tick=++previewSeq
  side.innerHTML='<header><h2>文件详情</h2><button class="link">打开原件 '+icon(6)+'</button></header><section><h3>'+esc(name)+'</h3><small>'+esc(path)+'</small></section><p>'+bytes(size)+' · '+new Date(date*1000).toLocaleString()+'</p><div id="localBody">核对原件中…</div>'
  side.scrollTop=0
  side.querySelector('button').onclick=()=>read('read_local',{id,open:true}).catch(e=>notice(String(e)))
  const body=$id('localBody')
  try{
   const rows=await read('read_local',{id,open:false})
   if(tick!==previewSeq||!body.isConnected||resting())return
   compareButton(id,name,path,size,tick)
   const pos=Math.max(0,rows.findIndex(r=>r[0]===loc))
   let start=Math.max(0,pos-3)
   const display=()=>{
    const end=Math.min(start+60,rows.length)
    body.innerHTML='<div class="row"><button '+(!start?'disabled':'')+'>上一段</button><small>'+(start+1)+'–'+end+' / '+rows.length+'</small><button '+(end===rows.length?'disabled':'')+'>下一段</button></div>'+rows.slice(start,end).map(([label,value])=>'<section class="'+(label===loc?'matched':'')+'"><small>'+esc(label)+'</small><p>'+esc(value)+'</p></section>').join('')
    body.querySelector('button').onclick=()=>{start=Math.max(0,start-60);display()}
    body.querySelectorAll('button')[1].onclick=()=>{start=end;display()}
    side.scrollTop=0
    body.querySelector('.matched')?.scrollIntoView({block:'nearest'})
   }
   display()
  }catch(e){
   body.textContent=String(e)
   const retry=document.createElement('button')
   retry.textContent='重新选择文件';retry.className='outline full';retry.onclick=choose;body.append(retry)
  }
 }
 library=function(n=0){if(!live)return demo.library(n);workspace()}
 go=function(n,j){if(!live)return demo.go(n,j)
  if(n===4&&personal&&pair===personal){
   first=null;clearTimeout(searchTimer)
   sequence++;previewSeq++;side.hidden=true
   nav.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('on',i===3))
   reviewPaint();return
  }
  workspace()}
 workDay=function(v){if(!live)return demo.workDay(v);workspace('',true)}
 finishDay=function(){
  if(!live)return demo.finishDay()
  modal('下班打卡','<p>收起本地工作区，切换到陪伴模式。</p><button class="primary full" id="goRest">下班</button>')
  $id('goRest').onclick=()=>{restNow()}
 }
 suggest=function(){
  const tick=++sequence
  if(!live)return demo.suggest()
  const v=ask.value.trim()
  const base=[['打开知识库',2,'本地资料',()=>workspace()],['AI 助手',8,'本地资料',()=>labPage('agent')],['知识星云',7,'本地资料',()=>labPage('graph')],['导入文件',9,'Office · PDF · 文本',choose],['今日导入',7,'本机',()=>workspace('',true)],['外观与快捷键',3,'桌面伙伴',customize],['下班打卡',8,'陪伴模式',finishDay]]
  function paint(hits){
   actions=[...hits.slice(0,4).map(([id,name,path,loc])=>[name,2,loc||'本地',()=>workspace(v,false,id)]),...base.filter(a=>a[0].toLowerCase().includes(v.toLowerCase()))]
   if(v)actions.push(['搜索「'+v+'」',0,'本地知识库',()=>workspace(v)])
   idx=0
   options.innerHTML=actions.map(([s,i,t])=>'<button><span class="tile" style="--tone:#5079b2">'+icon(i)+'</span><span class="cut">'+esc(s)+'</span><small>'+esc(t)+'</small></button>').join('')
   ;[...options.children].forEach((b,i)=>b.onclick=actions[i][3])
   actions=actions.map(a=>[...a,a[3]])
   selectAction(0)
  }
  paint([])
  clearTimeout(searchTimer);if(v)searchTimer=setTimeout(()=>read('find_local',{query:v,today:false}).then(h=>{if(tick===sequence&&!panel.hidden&&!resting()&&idx===0)paint(h)}).catch(e=>notice(String(e))),120)
 }
 async function pending({payload:[batch,rows,extra]}){
  const discard=()=>invokeNative('discard',{batch})
  if(resting()||busyImport||!live||dlg.open){discard();if(!resting())notice('请返回本地库并关闭当前对话框后再拖入');return}
  window.openMist('library')
  const valid=rows.filter(r=>!r[2]).length
  modal('确认导入','<p>工作模式会监听已导入文件。确认后将正文和路径存入本机未加密的 SQLite 库，不修改原件。'+(extra?'超出本批上限，另有 '+extra+' 份未加入。':'')+'</p><div id="pendingList">'+rows.map(([name,n,why])=>'<div><span>'+esc(name)+'</span><small>'+esc(why||bytes(n))+'</small></div>').join('')+'</div><button class="primary full" id="commitFiles" '+(valid?'':'disabled')+'>确认导入 '+valid+' 份</button>')
  const btn=$id('commitFiles'),items=[...$id('pendingList').querySelectorAll('small')]
  dlg.addEventListener('close',()=>{discard();if(!app.hidden&&!resting()&&live)results($id('query')?.value||'')},{once:true})
  btn.onclick=async()=>{
   busyImport=true;btn.disabled=true
   let success=0
   try{
    for(const [index,row] of rows.entries()){
     if(!dlg.open||!btn.isConnected||resting())break
     if(row[2])continue
     btn.textContent='正在处理 '+(index+1)+' / '+rows.length
     try{items[index].textContent=await invokeNative('index_one',{batch,index});success++}
     catch(e){items[index].textContent=String(e)}
    }
   }finally{
    busyImport=false
    if(btn.isConnected&&dlg.open){
     btn.textContent='完成 · '+success+' 份可检索，'+(rows.length-success)+' 份跳过或失败'
     btn.disabled=false;btn.onclick=()=>{dlg.close();workspace()}
    }
   }
  }
 }
 window.__TAURI__.event?.listen('index-updated',({payload:[ok,bad]})=>{
  if(resting()||!live)return
  if(!app.hidden&&!dlg.open&&$id('hits'))results($id('query').value,Number($id('hits').querySelector('.selected')?.dataset.id))
  if(!app.hidden&&ok)mistLab.changed()
  if(!panel.hidden&&!dlg.open)suggest()
  if(!app.hidden||!panel.hidden)notice([ok&&('已更新 '+ok+' 份资料'),bad&&('有 '+bad+' 份原件不可用或解析失败')].filter(Boolean).join(' · '))
 })
 badges()
 window.__TAURI__.event?.listen('pending-files',pending)
 document.ondrop=e=>e.preventDefault()
})()
