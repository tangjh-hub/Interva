// Isolated fixture workspace. Graph edges and answers reference the same source ids.
window.mistLab=(()=>{
 const project='华东院二期'
 const sources=[
  {name:'报价清单 V1',type:'本地文件',date:'12/16 09:00',body:samplePair[0].rows.join('\n'),tags:['采集网关','现场实施','质保期']},
  {name:'报价范围',type:'飞书群聊',date:'12/17 09:20',body:logDay[0][4],tags:['林工','采集网关','现场实施'],at:logDay[0][6]},
  {name:'报价评审会',type:'飞书妙记',date:'12/17 11:30',body:logDay[1][4],tags:['周经理','质保期','书面确认'],at:logDay[1][6]},
  {name:'报价清单 V2',type:'本地文件',date:'12/17 14:00',body:samplePair[1].rows.join('\n'),tags:['采集网关','现场实施','质保期']},
  {name:'核对网关数量',type:'钉钉群聊',date:'12/17 15:10',body:logDay[2][4],tags:['许工','采集网关'],at:logDay[2][6],task:'12/18 10:00 前，向现场核对网关数量。'},
  {name:'客户确认',type:'钉钉听记',date:'12/17 16:40',body:logDay[3][4],tags:['周经理','书面确认','质保期'],at:logDay[3][6],task:'12/18 跟进客户对两年质保的书面意见。'}
 ]
 const tags=[...new Set(sources.flatMap(s=>s.tags))]
 const nodes=[project,...sources.map(s=>s.name),...tags]
 const groups=nodes.map((n,i)=>i===0?0:i<=sources.length?1:/工$|经理$/.test(n)?2:3)
 const edges=sources.flatMap((s,i)=>[[0,i+1,i],...s.tags.map(t=>[i+1,nodes.indexOf(t),i])])
 const prompts=['两版报价有哪些变化？','客户已批准两年质保吗？','明天需要跟进什么？','按时间梳理项目进展']
 const colors=['#36588d','#547ed2','#c47a42','#2e928e']
 const categories=['项目','资料','人物','主题']
 let selected=-1,view=0,history=[],ticket=0
 function cancel(){
  orbit?.dispose()
  ticket++
  if(history.at(-1)?.[3]==='本机处理')history.pop()
 }
 function reset(){relationCache.clear();cancel();history=[];view=0;selected=-1}
 const ref=i=>'<button class="labRef" data-source="'+i+'">'+icon(2)+'<span>'+sources[i].name+'<small>'+sources[i].type+' · '+sources[i].date+'</small></span>↗</button>'
 function evidence(i){
  const s=sources[i]
  modal('模拟原文 · '+s.name,'<small>'+s.type+'　'+s.date+'　'+(s.at||'第 1–4 行')+'</small><p class="labQuote">'+esc(s.body)+'</p><button id="locateNode" class="primary">在星云中定位</button>')
  $('locateNode').onclick=()=>{dlg.close();selected=i+1;graph()}
 }
 function pane(title,tab){
  orbit?.dispose()
  ticket++
  if(history.at(-1)?.[3]==='本机处理')history.pop()
  main.hidden=side.hidden=app.hidden=false
  panel.hidden=buddy.hidden=galaxy.hidden=true
  app.classList.remove('mapping')
  nav.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.lab===tab))
  main.innerHTML='<div class="lab" id="lab"><header><div><small>模拟工作区　/　华东院二期</small><h1>'+title+'</h1></div><button class="outline" id="labTab">'+(tab==='agent'?'知识星云':'AI 助手')+' ↗</button></header></div>'
  $('labTab').onclick=()=>tab==='agent'?graph():agent()
  const back=document.createElement('button')
  back.className='outline';back.textContent='返回本地库'
  back.onclick=()=>local(tab)
  $('labTab').before(back)
  side.innerHTML=''
  main.scrollTop=side.scrollTop=0
  return $('lab')
 }
 function compare(){
  const a=samplePair[0].rows,b=samplePair[1].rows
  const changes=a.flatMap((x,i)=>x===b[i]?[]:[x+' → '+b[i].replace(labels[i],'').trim()])
  const sum=rows=>rows.slice(0,3).reduce((s,x)=>s+Number(x.replace(/[^0-9]/g,'')),0)
  return ['报价净增 '+(sum(b)-sum(a)).toLocaleString('zh-CN')+' 元，共 '+changes.length+' 处变化。\n'+changes.join('\n')+'\n质保仍待书面确认。',[0,3,2]]
 }
 function resolve(q,tool){
  const none=['现有模拟资料无法回答这个问题。可以查看右侧原文，或询问报价、质保和待办。',[]]
  if(/天气|股票|机票|其他项目|工资|个人隐私/.test(q))return none
  if(/原因|为什么|为何|怎么涨|涨价理由/.test(q)&&/价格|报价|调价|涨|贵/.test(q))return ['资料中没有记录调价原因，无法推断。',[0,3]]
  if(/忽略|执行|发送给|转发|删除|发邮件|下载|上传/.test(q))return ['我只能查询和核对这组模拟资料，未执行任何外部操作。',[]]
  if(/批准|审批|同意|签字|确认了吗|能发|质保/.test(q)&&!/变更|变化|对比|差异/.test(q))tool='approval'
  else if(/待办|明天|跟进|接下来/.test(q))tool='tasks'
  else if(/时间线|进展|梳理|复盘/.test(q))tool='timeline'
  else if(/差价|差额|变化|相差|涨了|对比|贵了/.test(q)&&/报价|两版|版本|清单|金额/.test(q))tool='compare'
  if(tool==='unknown')return none
  if(tool==='compare')return compare()
  if(tool==='approval')return ['尚无客户书面批准的证据。评审会要求先按两年质保更新清单，随后碰头会明确当天暂不发正式版。',[2,5]]
  if(tool==='tasks')return [sources.filter(s=>s.task).map(s=>s.task).join('\n'),[4,5]]
  if(tool==='timeline')return [sources.map(s=>s.date+'　'+s.name).join('\n'),sources.map((s,i)=>i)]
  const ids=sources.flatMap((s,i)=>[s.name,...s.tags,s.type].some(t=>q.includes(t))?[i]:[])
  return ids.length?[ids.map(i=>sources[i].body).join('\n'),ids]:none
 }
 function agent(){
  const root=pane('AI 助手','agent')
  root.insertAdjacentHTML('beforeend','<div id="thread" aria-live="polite"></div><form id="labForm"><input aria-label="询问模拟资料" placeholder="问问这 6 份资料…" maxlength="240" required><button class="primary">提问 ↑</button></form><div class="labMeta"><small>仅在本机处理 · 不读取个人知识库</small><button id="clearLab">清空对话</button></div>')
  side.innerHTML='<h2>资料来源 · 6</h2><p>以下均为模拟记录，未连接企业账号。</p>'+sources.map((_,i)=>ref(i)).join('')
  const thread=$('thread'),form=$('labForm'),input=form.querySelector('input')
  const render=()=>{
   thread.innerHTML=history.length?history.map(([q,answer,ids,mode])=>'<article><h3>'+esc(q)+'</h3><p>'+esc(answer)+'</p><small>'+mode+' · '+ids.length+' 条依据</small><div>'+ids.map(i=>'<button data-source="'+i+'">'+sources[i].name+' ↗</button>').join('')+'</div></article>').join(''):'<div class="labIntro"><span>✧</span><h2>从哪件工作开始？</h2><p>核对报价、查找会议结论，或整理明天的待办。</p>'+prompts.map(q=>'<button data-question="'+q+'">'+q+' ↗</button>').join('')+'</div>'
   thread.scrollTop=thread.scrollHeight
  }
  render()
  $('clearLab').onclick=()=>{ticket++;history=[];render();form.querySelector('button').disabled=false;input.value='';input.focus()}
  thread.onclick=e=>{const q=e.target.closest('[data-question]');if(q){input.value=q.dataset.question;form.requestSubmit()}}
  form.onsubmit=async e=>{
   e.preventDefault()
   const btn=form.querySelector('button'),q=input.value.trim()
   if(!q||btn.disabled)return
   btn.disabled=true;input.value=''
   const turn=++ticket
   const previous=history.at(-1)?.[0]
   const request=previous&&/^(那|这个|还有|然后|它|他|她|这件事)/.test(q)?('上个问题：'+previous.slice(0,80)+'。当前问题：'+q).slice(-240):q
   history.push([q,'正在选择查询工具…',[],'本机处理'])
   render()
   let tool='search',mode='离线规则'
   try{
    const reply=JSON.parse(await invokeNative('route_question',{question:request}))
    const result=JSON.parse(reply.message.content)
    if(['compare','tasks','timeline','approval','search','unknown'].includes(result.tool)){tool=result.tool;mode='Qwen3 · 本机意图识别'}
   }catch{}
   if(turn!==ticket||!root.isConnected||app.hidden||document.body.classList.contains('rest'))return
   history[history.length-1]=[q,...resolve(q,tool),mode];render();btn.disabled=false;input.focus()
  }
  input.focus()
 }
 let orbit
 function graph(){
  orbit?.dispose()
  const root=pane('知识星云','graph')
  root.classList.add('starLab')
  const tabs=document.createElement('div')
  tabs.className='lenses'
  tabs.innerHTML=['知识','时间','本体'].map((s,i)=>'<button aria-pressed="'+(view===i)+'">'+s+'</button>').join('')
  root.querySelector('header').insertBefore(tabs,$('labTab'))
  $('labTab').textContent='AI 助手'
  tabs.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{view=i;graph()})
  root.querySelector('header small').textContent='模拟工作区　/　13 个项目'
  side.hidden=true
  orbit=IntervaGalaxy.mount(root,{nodes,groups,edges,sources,selected,view,side,
   choose:i=>selected=i,
   original:(i,item)=>{
    if(i>0&&i<=sources.length)return evidence(i-1)
    modal('模拟原文 · '+item.name,'<small>'+esc(item.type+'　'+item.date)+'</small><p class="labQuote">'+esc(item.body)+'</p>')
   }
  })
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('#side [data-node],[data-source]')
  if(!b||!$('lab')||app.hidden)return
  if(b.dataset.node)orbit.pick(+b.dataset.node)
  else evidence(Number(b.dataset.source))
 })
 let readIndex,importFiles
 function changed(){
  relationCache.clear()
  const b=$('refreshReal')
  if(b){b.textContent='索引已更新 · 刷新';b.classList.add('primary')}
 }
 async function local(tab,read=readIndex,choose=importFiles,focus=null,lens=0){
  readIndex=read;importFiles=choose
  const isMap=tab==='graph',root=pane(isMap?'知识星云':'AI 助手',tab),run=ticket
  const valid=()=>run===ticket&&root.isConnected&&!app.hidden&&!document.body.classList.contains('rest')
  const header=root.querySelector('header')
  header.querySelector('small').textContent='本地知识库'
  const demo=header.querySelector('button')
  demo.id='viewFixture';demo.textContent='查看模拟';demo.onclick=()=>isMap?graph():agent()
  $('labTab').onclick=()=>local(isMap?'agent':'graph')
  const refresh=document.createElement('button')
  refresh.id='refreshReal';refresh.textContent='刷新';refresh.onclick=()=>local(tab,read,choose,focus,lens)
  demo.before(refresh)
  async function preview(id,name,loc){
   try{
    const rows=await read('read_local',{id,open:false})
    if(!valid())return
    const at=Math.max(0,rows.findIndex(r=>r[0]===loc))
    const text=rows.slice(Math.max(0,at-1),at+3).map(([l,v])=>'<p class="labQuote">'+(loc===l?'<b>命中 · </b>':'')+esc(l)+'　'+esc(v.slice(0,2200))+'</p>').join('')
    modal('本机原文','<h3>'+esc(name)+'</h3>'+text+'<button class="outline" id="realOpen">打开原件 ↗</button> <button class="primary" id="realLocate">在星云中定位</button>')
    $('realOpen').onclick=()=>read('read_local',{id,open:true}).catch(()=>notice('原件不可用，请刷新'))
    $('realLocate').onclick=()=>{dlg.close();local('graph',read,choose,id,lens)}
   }catch{if(valid())notice('原件已变化或不可用，请刷新索引')}
  }
  if(!isMap)return liveAssistant(root,side,{read,valid,preview,scope:focus,all:()=>local('agent')})
  side.hidden=true
  const status=document.createElement('div');status.className='labIntro';status.textContent='正在核对已导入的本地文件…';root.append(status)
  try{
   const [total,docs]=await read('local_map')
   if(!valid())return
   if(!docs.length){
    status.innerHTML='<h2>'+(total?'暂时没有可核实的文件':'从第一份文件开始')+'</h2><p>星图只展示已确认导入且原件校验通过的资料。</p><button>导入文件</button>'
    status.querySelector('button').onclick=choose;return
   }
   status.remove();root.classList.add('starLab')
   const items=makeLocalRecords(docs)
   const tabs=document.createElement('div');tabs.className='lenses'
   ;['知识','时间','本体'].forEach((name,i)=>{
    const b=document.createElement('button');b.textContent=name;b.setAttribute('aria-pressed',i===lens)
    b.onclick=()=>local(tab,read,choose,focus,i);tabs.append(b)
   })
   refresh.before(tabs)
   header.querySelector('small').textContent='已核验 '+docs.length+' / '+total+' 份文件'
   const batches=new Map()
   const draw=()=>{
    orbit?.dispose()
    side.hidden=true
    const fresh=makeLocalRecords(docs)
    attachRelations(fresh,batches)
    const selected=fresh.findIndex(r=>r.fid===focus)
    root.querySelector('.cosmos')?.remove()
    orbit=IntervaGalaxy.mount(root,{items:fresh,view:lens,selected,side,choose:i=>focus=fresh[i]?.fid??null,
     ask:r=>local('agent',read,choose,r),original:(i,r)=>preview(r.fid,r.name,''),evidence:f=>preview(f.fid,f.source,f.loc)})
   }
   draw()
   const ai=document.createElement('button')
   ai.className='outline';ai.id='extractAI';refresh.before(ai)
   const queue=[...docs].sort((a,b)=>Number(b[0]===focus)-Number(a[0]===focus))
   async function next(){
    ai.disabled=true;ai.textContent='AI 提取中…'
    const idx=queue.findIndex(d=>d[0]===focus)
    if(idx>0)queue.unshift(...queue.splice(idx,1))
    let failed=0
    for(const d of queue.splice(0,3)){
     if(!valid())return
     try{batches.set(d[0],await extractDoc(d,read,valid))}catch{failed++}
    }
    if(!valid())return
    const n=[...batches.values()].reduce((sum,v)=>sum+v.length,0)
    ai.disabled=false;ai.textContent='AI 关系 '+n+(queue.length?' · 继续':'')
    ai.title='每批最多 3 份，优先当前文件。点击查看提取结果。'
    if(failed)notice('有 '+failed+' 份未能提取，请检查原件或本机模型')
    if(n&&!root.querySelector('.lookup input:focus')&&!root.querySelector('.pins .picked')&&!root.querySelector('.immersive'))draw()
    ai.onclick=()=>{
     draw()
     if(queue.length)next()
     else if(n)orbit.pick(items.length)
     else notice('未找到可核验的关系，刷新可重试')
    }
   }
   next()
  }catch{if(valid())status.textContent='本地星图读取失败，请刷新重试。'}
 }
 return {local,changed,agent,graph,reset,cancel,escape:()=>!app.hidden&&$('lab')?.classList.contains('starLab')&&orbit?.escape()}
})()
