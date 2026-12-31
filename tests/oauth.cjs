const assert=require('node:assert/strict')
const {verify,scopes}=require('../tools/feishu-native.cjs')
;(async()=>{
 for(const kind of Object.keys(scopes)){
  for(const extra of ['im:message:update','offline_access','missing','refresh','']){
   let reads=0
   const target='oc_sample'
   const r=await verify({kind,target,before:50},'test',async(path,opts)=>{
    if(path==='authen/v2/oauth/token')return {scope:extra==='missing'?'':[...scopes[kind],extra].join(' '),access_token:'mock',refresh_token:extra==='refresh'?'mock':null}
    if(kind==='search'){
     assert.equal(path,'search/v2/message?page_size=1')
     assert.equal(JSON.parse(opts.body).chat_type,reads++?'group_chat':'p2p_chat')
     return {data:{items:['om_mock']}}
    }
    if(path.startsWith('im/v1/chats?')){
     const type=new URLSearchParams(path.split('?')[1]).get('types')
     return {data:{items:[{chat_id:'oc_bot',chat_mode:'p2p',p2p_target_type:'bot'},{chat_id:target,chat_mode:type,p2p_target_type:'user'}]}}
    }
    reads++
    return {data:{summary:'test',items:[{chat_id:target,body:{content:'test'},create_time:'40000'}]}}
   })
   assert.equal(reads,extra?0:["chats","search"].includes(kind)?2:1)
   if(kind==='search'&&!extra){assert.equal(r,'p2p_chat ID_OK ｜ group_chat ID_OK');continue}
   if(kind==='chats'&&!extra){assert.equal(r.match(/HISTORY_OK/g)?.length,2);continue}
   assert.match(r,extra?/^BLOCK/:/^(SUMMARY|HISTORY)_OK/)
  }
 }
 for(const history of [false,true]){
  const calls=[]
  const result=await verify({kind:'chats'},'test',async(path,opts)=>{
   calls.push(path)
   if(path==='authen/v2/oauth/token')return {scope:scopes.chats.join(' '),access_token:'mock'}
   if(history&&path.startsWith('im/v1/chats?'))return {data:{items:[{chat_id:'oc_mock',chat_mode:'p2p',p2p_target_type:'user'}]}}
   throw Error('232034')
  })
  assert.equal(result,'p2p '+(history?'历史消息':'会话列表')+' STOP · 232034')
  assert.equal(calls.length,history?3:2)
 }
 for(const [patch,reason] of [[{access_token:''},'未返回访问令牌'],[{scope:''},'未返回权限清单'],[{scope:'search:message im:chat:unknown'},'其他未获准'],[{scope:'search:message im:message:update'},'其他未获准'],[{refresh_token:'secret'},'含刷新令牌'],[{scope:'search:message offline_access'},'含离线权限'],[{scope:'auth:user.id:read'},'缺少所需权限']]){
  let calls=0
  const result=await verify({kind:'search'},'mock',async()=>{calls++;return {access_token:'secret',scope:'search:message',...patch}})
  assert.equal(calls,1);assert(result.includes(reason));assert(!result.includes('secret'))
 }
 for(const extra of ['', ' im:message:update',' offline_access',' other:read']){
  let calls=0
  const result=await verify({kind:'search',target:'test',before:50},'mock',async path=>{
   if(path.startsWith('authen/'))return {access_token:'mock',scope:['search:message',...scopes.chats].join(' ')+extra}
   assert.equal(path,'search/v2/message?page_size=1')
   calls++;return {data:{items:['om_mock']}}
  })
  assert.equal(calls,extra?0:2)
  assert.equal(result.startsWith('BLOCK'),!!extra)
 }
 console.log('PASS OAuth 38')
})()
