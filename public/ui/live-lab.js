// Local data never enters the demo transcript or catalogue.
function makeLocalRecords(docs){
 const rows=[],folders=new Map(),topics=new Map()
 function add(name,kind,type,cluster,extra={}){
  rows.push({name,kind,type,cluster,body:'',date:'',links:new Set(),local:true,...extra})
  return rows.length-1
 }
 function link(a,b){rows[a].links.add(b);rows[b].links.add(a)}
 for(const [fid,name,folder,added,tags] of docs){
  if(!folders.has(folder))folders.set(folder,add(folder||'本机',0,'所在文件夹',folders.size%13))
  const parent=folders.get(folder),cluster=rows[parent].cluster
  const date=new Date(added*1000).toLocaleString()
  const doc=add(name,1,'本地文件',cluster,{fid,project:folder,date,added,body:'入库更新于 '+date+'\n'+tags.join(' · ')})
  link(parent,doc)
  for(const tag of tags){
   if(!topics.has(tag))topics.set(tag,add(tag,3,'正文关键词',cluster))
   link(doc,topics.get(tag))
  }
 }
 return rows
}
function liveAssistant(root,side,api){
 const $=s=>root.querySelector(s)
 root.insertAdjacentHTML('beforeend','<div id="thread" aria-live="polite"><div class="labIntro"><span>✧</span><h2>问问你的文件</h2><p>输入文件中的关键词，例如「采集网关多少钱？」。点击回答下方的依据，可以查看原文或定位星图。</p></div></div><form id="labForm"><input aria-label="询问本地资料" placeholder="输入问题或关键词…" maxlength="240" required><button class="primary">提问 ↑</button></form><div class="labMeta"><small>仅本机 · 匹配片段交给本机 Qwen3，离线时显示摘录</small><button id="clearLab">清空对话</button></div>')
 const thread=$('#thread'),form=$('#labForm'),input=$('input'),btn=form.querySelector('button')
 const intro=thread.firstElementChild
 side.innerHTML='<h2>本地知识库</h2><p>正在读取已导入文件…</p>'
 api.read('find_local',{query:'',today:false}).then(rows=>{
  if(!api.valid())return
  side.querySelector('p').textContent=rows.length?'最近入库 · 点击查看文件':'还没有文件，请先导入。'
  if(api.scope){side.querySelector('p').textContent='当前只检索所选文件。';rows=[[api.scope.fid,api.scope.name,null,'']]}
  for(const [id,name,,loc] of rows.slice(0,20)){
   const b=document.createElement('button');b.className='labRef';b.textContent=name;b.onclick=()=>api.preview(id,name,loc);side.append(b)
  }
 }).catch(()=>{if(api.valid())side.querySelector('p').textContent='本地索引暂不可用。'})
 if(api.scope){
  const scope=document.createElement('button');scope.className='outline'
  scope.textContent='仅查询 '+api.scope.name+'　×';scope.onclick=api.all
  intro.parentNode.before(scope)
 }
 let turn=0
 $('#clearLab').onclick=()=>{turn++;thread.replaceChildren(intro);btn.disabled=false;input.value='';input.focus()}
 form.onsubmit=async e=>{
  e.preventDefault()
  const question=input.value.trim()
  if(!question||btn.disabled)return
  const token=++turn,valid=()=>api.valid()&&token===turn
  input.value='';btn.disabled=true;intro.remove()
  const article=document.createElement('article')
  article.innerHTML='<h3></h3><p>正在核对文件和索引…</p><small></small><div></div>'
  article.querySelector('h3').textContent=question;thread.append(article)
  const answer=article.querySelector('p'),meta=article.querySelector('small')
  thread.scrollTop=thread.scrollHeight
  try{
   const rows=await api.read('local_evidence',{question,only:api.scope?.fid??null})
   if(!valid())return
   if(!rows.length){answer.textContent='没有找到可核实的正文。请换用文件中的关键词，或确认原件仍可读取。';return}
   answer.textContent='已找到 '+rows.length+' 段资料，正在本机整理…'
   const context=JSON.stringify({question,passages:rows.map(([,name,loc,body],i)=>[i+1,name.slice(0,80),loc.slice(0,48),body])})
   let refs=[],summary=''
   try{
    const reply=JSON.parse(await api.read('synthesize',{context}))
    const result=JSON.parse(reply.message.content)
    if(typeof result.answer==='string'&&Array.isArray(result.refs)&&result.refs.length&&result.refs.every(n=>Number.isInteger(n)&&n>=1&&n<=rows.length)){
     summary=result.answer.trim();refs=[...new Set(result.refs)].map(n=>rows[n-1])
    }
   }catch{}
   if(!valid())return
   if(!summary)refs=rows.slice(0,5)
   answer.textContent=summary||refs.map((r,i)=>'['+(i+1)+'] '+r[3]).join('\n')
   meta.textContent=summary?'本机 Qwen3 · 生成内容请核对原文':'本地检索摘录 · 未生成结论'
   refs.forEach(([id,name,loc],i)=>{
    const b=document.createElement('button');b.textContent='['+(i+1)+'] '+name+' · '+loc+' ↗'
    b.onclick=()=>api.preview(id,name,loc);article.querySelector('div').append(b)
   })
  }catch{if(valid())answer.textContent='本机检索失败，请返回知识库检查索引。'}
  finally{if(valid()){btn.disabled=false;thread.scrollTop=thread.scrollHeight;input.focus()}}
 }
 input.focus()
}
