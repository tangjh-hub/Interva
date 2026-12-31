// Offline only. Pass scope names, never credentials or raw CLI output.
const modules={
 p2p:['im:message:readonly','im:message.p2p_msg:get_as_user'],
 group:['im:message:readonly','im:message.group_msg:get_as_user'],
 chats:['im:chat:read','im:message:readonly','im:message.p2p_msg:get_as_user','im:message.group_msg:get_as_user'],
 minutes:['minutes:minutes.search:read','minutes:minutes.basic:read','minutes:minutes.artifacts:read']
}
function assess(input){
 const expected=modules[input.module]
 if(!expected)throw Error('请选择 p2p、group、chats 或 minutes')
 const allowed=new Set([...expected,'auth:user.id:read'])
 const errors=[]
 for(const key of ['app','request','consent','granted','cli']){
  const scopes=input[key]
  if(!Array.isArray(scopes)||!scopes.length){errors.push(key+' 缺少证据');continue}
  const extra=scopes.filter(x=>!allowed.has(x)).length
  if(extra)errors.push(key+' 超出范围 '+extra+' 项')
  const missing=expected.filter(x=>!scopes.includes(x))
  if(missing.length)errors.push(key+' 缺少 '+missing.join(', '))
 }
 if(input.isolated!==true)errors.push('尚未核实独立应用与账号隔离')
 if(input.status!=='valid')errors.push('授权不是有效状态')
 return {decision:errors.length?'BLOCK':'READY_FOR_REVIEW',errors}
}
module.exports={assess,modules}
if(require.main===module){
 try{
 const input=JSON.parse(require('node:fs').readFileSync(0,'utf8'))
 const result=assess(input)
 console.log(JSON.stringify(result))
 if(result.errors.length)process.exitCode=2
 }catch{console.error('BLOCK · 请输入有效脱敏权限清单');process.exitCode=2}
}
