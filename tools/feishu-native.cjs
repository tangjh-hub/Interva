// Single-use loopback verifier. No token persistence, telemetry, redirect following or raw response logging.
const http=require('node:http'),crypto=require('node:crypto')
const {modules}=require('./feishu-check.cjs')
const origin='http://127.0.0.1:18763',redirect=origin+'/callback'
const scopes={search:['search:message'],chats:modules.chats,p2p:modules.p2p,group:modules.group,summary:['minutes:minutes.artifacts:read']}
const minutes=['minutes:minutes.search:read','minutes:minutes.artifacts:read']
const requiredFor=(kind,deep,combined)=>deep?[...modules.chats,...scopes.search,...(combined?minutes:[])]:scopes[kind]
async function minuteProbe(headers,call,before){
 let end=before*1000
 for(let i=0;i<3;i++){
  const start=end-27*86400000
  const body=JSON.stringify({filter:{create_time:{start_time:new Date(start).toISOString(),end_time:new Date(end).toISOString()}},sorter:'create_time_desc'})
  const result=await call('minutes/v1/minutes/search?page_size=1',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body})
  const items=result.data?.items
  if(!Array.isArray(items))return 'MINUTES_UNKNOWN'
  if(items.length){
   const token=items[0].token
   if(!/^[a-zA-Z0-9_-]+$/.test(token||''))return 'MINUTES_NO_TOKEN'
   const d=await call('minutes/v1/minutes/'+token+'/artifacts',{headers})
   return typeof d.data?.summary==='string'&&d.data.summary.trim()?'SUMMARY_OK':'SUMMARY_EMPTY'
  }
  end=start
 }
 return 'MINUTES_EMPTY_81D'
}
const random=()=>crypto.randomBytes(32).toString('base64url')
function blockers(token,required){
 const got=new Set(String(token.scope||'').split(/[ ,]+/).filter(Boolean))
 const reasons=[]
 if(!token.access_token)reasons.push('未返回访问令牌')
 if(token.refresh_token)reasons.push('含刷新令牌')
 if(got.has('offline_access'))reasons.push('含离线权限')
 if(!got.size)reasons.push('未返回权限清单')
 else if(required.some(s=>!got.has(s)))reasons.push('缺少所需权限')
 const accepted=required.includes('search:message')?[...required,...modules.chats]:required
 const extra=[...got].filter(s=>!accepted.includes(s)&&s!=='auth:user.id:read'&&s!=='offline_access')
 const known=extra.filter(s=>modules.chats.includes(s))
 if(known.length)reasons.push('附带未请求的聊天只读权限 '+known.length+' 项')
 if(extra.length>known.length)reasons.push('其他未获准权限 '+(extra.length-known.length)+' 项')
 return reasons
}
function check(token,required){return blockers(token,required).length===0}
async function api(path,options){
 const res=await fetch('https://open.feishu.cn/open-apis/'+path,{...options,redirect:'error',signal:AbortSignal.timeout(12000)})
 const data=await res.json()
 if(!res.ok||Number(data.code||0)!==0||data.error){
  const err=Error(String(Number(data.code)||res.status))
  if(err.message==='99992402'){
   const fields=['start_time','end_time','time_range','query','chat_type','from_types','page_size']
   const detail=JSON.stringify([data.error?.field_violations,data.msg])
   err.fields=fields.filter(f=>detail.includes(f)).join(',')||'字段未指明'
  }
  throw err
 }
 return data
}
async function probe(hit,before,headers,call){
 let step='正文'
 try{
  const res=await call('im/v1/messages/'+hit,{headers})
  const row=res.data?.items?.[0]
  if(!row||row.message_id!==hit||row.deleted||!row.body?.content?.trim()||!(+row.create_time>0&&+row.create_time<before*1000))return 'BODY_UNVERIFIED'
  if(!/^oc_[a-zA-Z0-9_-]+$/.test(row.chat_id||''))return 'BODY_OK · NO_CHAT_ID'
  step='BODY_OK · CHAT_ID_OK · 历史'
  return step+' '+await history(row.chat_id,Math.floor(+row.create_time/1000)-1,headers,call,row)
 }catch(e){
  const code=/^\d+$/.test(e.message)?e.message:'响应异常'
  return step+' STOP '+code
 }
}
async function verify(session,code,call=api,retain){
 const {kind,target,verifier,client_id,client_secret}=session
 const token=await call('authen/v2/oauth/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({grant_type:'authorization_code',client_id,client_secret,redirect_uri:redirect,code,code_verifier:verifier})})
 const reasons=blockers(token,requiredFor(kind,session.deep,session.combined))
 if(reasons.length)return 'BLOCK · '+reasons.join('、')+'，已停止'
 const result=await runRead(session,token,call)
 if(session.reuse&&session.deep&&retain&&!result.includes('STOP')&&Number(token.expires_in)>10){
  const until=Date.now()+Math.min(600,Number(token.expires_in)-10)*1000
  const auth={access_token:token.access_token}
  const {deep,combined,before}=session
  retain({until,retry:(target,groupQuery)=>runRead({kind,deep,combined,before,target,groupQuery,retry:true},auth,call)})
 }
 return result
}
async function runRead(session,token,call){
 const {kind,target}=session
 if(session.auto){
  const headers={Authorization:'Bearer '+token.access_token}
  const results=[]
  for(const chat_type of ['p2p','group']){
   const time=seconds=>new Date((seconds+28800)*1000).toISOString().slice(0,19)+'+08:00'
   const time_range={start_time:time(session.before-27*86400),end_time:time(session.before)}
   const body=JSON.stringify({query:'',filter:{chat_type,from_types:['user'],time_range}})
   try{
    const {data}=await call('im/v1/messages/search?page_size=1',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body})
    const list=data.items??data.message_ids
    const id=list?.[0]?.meta_data?.message_id??list?.[0]?.message_id??list?.[0]?.id??list?.[0]
    const status=Array.isArray(list)&&!list.length?'EMPTY':typeof id==='string'&&/^om_[a-zA-Z0-9_-]+$/.test(id)?await probe(id,session.before,headers,call):'UNKNOWN'
    results.push(chat_type+' '+status)
    if(status.includes('STOP')&&!status.endsWith('232034'))return results.join(' ｜ ')
   }catch(e){
    if(e.message==='99992402'){results.push(chat_type+' 参数错误 99992402 '+(e.fields||''));continue}
    results.push(chat_type+' 搜索失败 '+(/^\d+$/.test(e.message)?e.message:'响应异常'))
    if(e.message!=='232034')return results.join(' ｜ ')
   }
  }
  try{results.push(await minuteProbe(headers,call,session.before))}
  catch(e){results.push('妙记失败 '+(/^\d+$/.test(e.message)?e.message:'响应异常'))}
  return results.join(' ｜ ')
 }
 if(kind==='search'){
  const results=[]
  for(const chat_type of ['p2p_chat','group_chat']){
   const body=JSON.stringify({query:chat_type==="group_chat"&&session.groupQuery||target,chat_type,from_type:'user',end_time:String(session.before)})
   const d=await call('search/v2/message?page_size=1',{method:'POST',headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'},body})
   const hits=d.data?.items
   if(session.deep&&/^om_[a-zA-Z0-9_-]+$/.test(hits?.[0]||'')){
    const result=await probe(hits[0],session.before,{Authorization:'Bearer '+token.access_token},call)
    results.push(chat_type+' ID_OK · '+result)
    if(result.includes('STOP')&&!result.endsWith('232034'))break
    continue
   }
   results.push(chat_type+' '+(!Array.isArray(hits)?'UNKNOWN':!hits.length?'EMPTY':typeof hits[0]==='string'&&hits[0].startsWith('om_')?'ID_OK':'UNKNOWN'))
  }
  if(session.combined&&!session.retry&&!results.some(r=>r.includes('STOP')&&!r.endsWith('232034'))){
   try{results.push(await minuteProbe({Authorization:'Bearer '+token.access_token},call,session.before))}
   catch(e){results.push('妙记 STOP '+(/^\d+$/.test(e.message)?e.message:'响应异常'))}
  }
  return results.join(' ｜ ')
 }
 if(kind==='chats'){
  const headers={Authorization:'Bearer '+token.access_token}
  const results=[]
  for(const type of ['p2p','group']){
   let cursor='',sample,stage='会话列表'
   try{
    for(let page=0;page<3&&!sample;page++){
     const params=new URLSearchParams({types:type,page_size:'20',sort_type:'ByActiveTimeDesc'})
     if(cursor)params.set('page_token',cursor)
     const {data}=await call('im/v1/chats?'+params,{headers})
     sample=data.items?.find(c=>/^oc_[a-zA-Z0-9]+$/.test(c.chat_id)&&(!c.chat_status||c.chat_status==='normal')&&
      (type==='p2p'?c.chat_mode==='p2p'&&c.p2p_target_type==='user':['topic','group'].includes(c.chat_mode)))
     if(!data.has_more||!data.page_token)break
     cursor=data.page_token
    }
    if(sample)stage='历史消息'
    results.push(type+' '+(sample?await history(sample.chat_id,session.before,headers,call):'NO_SAMPLE · 未发现适用会话'))
   }catch(e){results.push(type+' '+stage+' STOP · '+(/^\d+$/.test(e.message)?e.message:'响应异常'));break}
  }
  return results.join(' ｜ ')
 }
 if(!target)return 'SCOPE_ONLY · 只读范围符合，未提供样本，未验证读取'
 const headers={Authorization:'Bearer '+token.access_token}
 if(kind==='summary'){
  const d=await call('minutes/v1/minutes/'+target+'/artifacts?artifact_types=summary',{headers})
  const s=d.data?.artifacts?.summary??d.data?.summary
  return typeof s==='string'&&s.trim()?'SUMMARY_OK · 可读取摘要':'EMPTY · 未确认可读取摘要'
 }
 return history(target,session.before,headers,call)
}
async function history(target,before,headers,call,anchor){
 const q=new URLSearchParams({container_id_type:'chat',container_id:target,page_size:'1',sort_type:'ByCreateTimeDesc',end_time:String(before)})
 const d=await call('im/v1/messages?'+q,{headers})
 const row=d.data?.items?.[0]
 if(!row)return 'EMPTY · 无可见记录'
 if(row.deleted||!row.body?.content?.trim())return 'NO_BODY'
 if(row.chat_id&&row.chat_id!==target)return 'CHAT_MISMATCH'
 const ms=Number(row.create_time)
 if(anchor&&row.message_id===anchor.message_id)return 'SAME_MESSAGE'
 if(!Number.isSafeInteger(ms)||ms<1)return 'TIME_INVALID'
 if(anchor&&!row.message_id)return 'MESSAGE_ID_MISSING'
 if(anchor&&ms>=Number(anchor.create_time))return 'NOT_EARLIER'
 if(anchor?ms>=(before+1)*1000:ms>=before*1000)return 'OUTSIDE_WINDOW'
 if(!row.chat_id)return 'EARLIER_BODY_OK · 响应未回显会话ID'
 return 'HISTORY_OK · 已读取指定会话一条授权前记录'
}
function serve(kind){
 const auto=kind==='auto'
 const combined=auto||kind==='combined',deep=combined||kind==='deep'
 if(deep)kind='search'
 if(!Object.hasOwn(scopes,kind))throw Error('chats | p2p | group | summary')
 const nonce=random(),state=random(),verifier=random()
 let session,done=false,active,timer
 const retryPath='/retry/'+random()
 const finish=()=>{active=session=null;done=true;clearTimeout(timer);server.close();server.closeIdleConnections()}
 const form='<form method=post action="'+retryPath+'"><p>本轮免重复扫码 · 最多 10 分钟，重试仅查询聊天</p><input name=target maxlength=64 required placeholder="单聊关键词"><input name=groupQuery maxlength=64 placeholder="群聊关键词（可选）"><button>再次验证聊天</button><button name=end value=1 formnovalidate>结束并清除本轮授权缓存</button></form>'
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','same-origin')
  res.setHeader('Content-Security-Policy',"default-src 'none';style-src 'unsafe-inline';frame-ancestors 'none';form-action 'self' https://accounts.feishu.cn")
  res.setHeader('Content-Type','text/html; charset=utf-8')
  const send=(s,status=200)=>{res.statusCode=status;res.end('<meta charset=utf-8><style>body{font:16px/1.7 system-ui;margin:8vh auto;width:min(90%,580px);color:#233650}input,button{padding:12px;display:block;margin:12px 0;width:100%;font:inherit}button{background:#335fba;color:white;border:0;border-radius:12px}</style>'+s)}
  if(req.headers.host!==new URL(origin).host)return send('地址不匹配，请使用自动打开的 127.0.0.1 验证页。',403)
  if(active&&req.method==='POST'&&req.url===retryPath&&req.headers.origin===origin){
   if(Date.now()>=active.until){send('本轮已结束');return finish()}
   if(active.busy)return send('正在验证，请勿重复提交',409)
   active.busy=true
   try{
    let body=''
    for await(const chunk of req){body+=chunk;if(body.length>4096)throw Error()}
    const f=new URLSearchParams(body),q=f.get('target')?.trim()
    if(f.has('end')){send('已结束');return finish()}
    if(!q||q.length>64||!active||Date.now()>=active.until)throw Error()
    const result=await active.retry(q,f.get('groupQuery')?.trim().slice(0,64))
    console.log(kind,result)
    if(result.includes('STOP')||!active){send(result);return finish()}
    active.busy=false;return send(result+form)
   }catch{send('重试失败，本轮已停止');return finish()}
  }
  if(done)return send('本次授权已处理，请勿重复提交。',409)
  const url=new URL(req.url,origin)
  if(req.method==='GET'&&url.pathname==='/'+nonce&&!session){
   return send('<h2>序间 · 飞书只读验证 '+state.slice(0,5)+'</h2>'+(requiredFor(kind,deep,combined)).join('<br>')+'<p>仅使用新建应用。确认后台无写权限、无审批要求。密钥只在本机内存处理并提交给飞书。授权页如含额外权限请关闭。</p><form method=post action="/'+nonce+'" autocomplete=off><input required name=app placeholder="新应用 App ID"><input required name=secret type=password autocomplete=new-password placeholder="新应用 App Secret"><input name=target '+(auto?'type=hidden':kind==='search'?'required maxlength=64 placeholder="输入单聊和群聊中出现过的普通关键词"':kind==='chats'?'type=hidden':'placeholder="'+(kind==='summary'?'妙记链接':'已知测试会话 chat_id（oc_ 开头）')+'，留空只验证授权"')+'>'+(deep&&!auto?'<input name=groupQuery maxlength=64 placeholder="群聊专用关键词（可选，留空沿用上方关键词）">':'')+(deep&&!auto?'<label><input style="width:auto;display:inline" type=checkbox name=reuse> 本轮免重复扫码（仅内存，最多 10 分钟）</label>':'')+'<button>'+(auto?'无关键词验证近 27 天聊天与 81 天妙记':combined?'核验单聊、群聊与妙记摘要':deep?'验证单聊和群聊的正文、会话及更早历史':kind==='chats'?'扫码并自动核验单聊与群聊各一条':'打开飞书只读授权')+'</button></form>')
  }
  if(req.method==='POST'){
   if(url.pathname!=='/'+nonce||session)return send('页面已过期或已提交，请使用最新验证页。',403)
   if(req.headers.origin!==origin)return send('表单来源校验失败。请用系统浏览器打开最新验证页，勿使用旧标签页。',403)
   let body=''
   for await(const chunk of req){body+=chunk;if(body.length>8192)return send('输入过长',400)}
   const f=new URLSearchParams(body),client_id=f.get('app')?.trim(),client_secret=f.get('secret')?.trim()
   const raw=f.get('target')?.trim()||'',target=kind==='summary'?raw.match(/\/minutes\/([a-z0-9]+)/i)?.[1]:raw
   if(!/^cli_[a-zA-Z0-9]+$/.test(client_id||'')||!client_secret||(!auto&&kind==='search'?(!raw||raw.length>64):raw&&(kind==='summary'?!target:!/^oc_[a-zA-Z0-9]+$/.test(target))))return send('请返回检查应用与样本格式',400)
   session={kind,deep,combined,auto,reuse:!auto&&f.has('reuse'),groupQuery:f.get('groupQuery')?.trim().slice(0,64),client_id,client_secret,target,verifier,before:Math.floor(Date.now()/1000)}
   const query=new URLSearchParams({client_id,redirect_uri:redirect,state,scope:(requiredFor(kind,deep,combined)).join(' '),response_type:'code',code_challenge_method:'S256',code_challenge:crypto.createHash('sha256').update(verifier).digest('base64url')})
   res.writeHead(303,{Location:'https://accounts.feishu.cn/open-apis/authen/v1/authorize?'+query});return res.end()
  }
  if(req.method!=='GET'||url.pathname!=='/callback')return send('请使用最新验证页。',404)
  if(!session)return send('本次会话尚未提交应用信息，请使用最新验证页。',403)
  if(url.searchParams.get('state')!==state)return send('授权状态不匹配，请确认使用的是本次登录页面。',403)
  done=true
  let result='STOP · 未同意授权'
  try{const code=url.searchParams.get('code');if(code&&!url.searchParams.has('error'))result=await verify(session,code,api,value=>{if(session){active=value;clearTimeout(timer);timer=setTimeout(finish,value.until-Date.now()).unref()}})}
  catch(e){result='STOP · 飞书接口失败 '+(/^\d+$/.test(e.message)?e.message:'网络或响应异常')}
  session=null;console.log(kind,result);if(active)return send(result+form);send(result+'。可关闭本页。');finish()
 })
 server.listen(18763,'127.0.0.1',()=>{console.log('验证页编号',state.slice(0,5));require('node:child_process').execFile('/usr/bin/open',[origin+'/'+nonce])})
 timer=setTimeout(finish,600000).unref()
}
module.exports={verify,check,scopes}
if(require.main===module)serve(process.argv[2])
