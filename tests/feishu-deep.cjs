const {verify,scopes}=require('../tools/feishu-native.cjs')
const assert=require('node:assert/strict')
;(async()=>{
 for(const extra of ['',' im:message:update',' offline_access']){
 let calls=0
 const r=await verify({kind:'search',deep:true,before:90,target:'test'},'test',async path=>{
 if(path.includes('oauth/token'))return {access_token:'mock',scope:[...scopes.chats,...scopes.search].join(' ')+extra}
 calls++
 if(path.startsWith('search/'))return {data:{items:['om_x']}}
 const history=path.includes('?')
 if(history)assert(path.includes('end_time=79'))
 return {data:{items:[{message_id:history?'om_y':'om_x',chat_id:'oc_x',body:{content:'private'},create_time:history?'70000':'80000'}]}}
 })
 assert.equal(calls,extra?0:6)
 assert.equal(r.includes('private'),false)
 if(!extra)assert.equal(r.match(/HISTORY_OK/g).length,2)
 }
 console.log('PASS deep')
})()
;(async()=>{
 const r=await verify({kind:'search',deep:true,combined:true,before:1800000000,target:'test'},'mock',async path=>{
 if(path.includes('oauth/token'))return {access_token:'mock',scope:[...scopes.chats,...scopes.search,'minutes:minutes.search:read','minutes:minutes.artifacts:read'].join(' ')}
 if(path.startsWith('search/'))return {data:{items:[]}}
 if(path.includes('minutes/search'))return {data:{items:[{token:'sample'}]}}
 assert.equal(path,'minutes/v1/minutes/sample/artifacts')
 return {data:{summary:'private'}}
 })
 assert.equal(r,'p2p_chat EMPTY ｜ group_chat EMPTY ｜ SUMMARY_OK')
 console.log('PASS combined')
})()
;(async()=>{
 for(const reuse of [true,false]){
  let held,exchanges=0,reads=0
  await verify({kind:'search',deep:true,before:90,target:'sample',reuse},'mock',async path=>{
   if(path.includes('oauth/token')){
    exchanges++
    return {access_token:'mock',expires_in:7200,scope:[...scopes.chats,...scopes.search].join(' ')}
   }
   reads++;return {data:{items:[]}}
  },x=>held=x)
  assert.equal(!!held,reuse)
  if(held){assert(held.until<=Date.now()+600000);await held.retry('next')}
  assert.equal(exchanges,1);assert.equal(reads,reuse?4:2)
 }
 console.log('PASS session')
})()
;(async()=>{
 const types=[]
 const r=await verify({kind:'search',auto:true,deep:true,combined:true,before:1800000000},'mock',async(path,opts)=>{
 if(path.includes('oauth/token'))return {access_token:'test',scope:[...scopes.chats,...scopes.search,'minutes:minutes.search:read','minutes:minutes.artifacts:read'].join(' ')}
 if(path.includes('minutes/search'))return {data:{items:[]}}
 if(path.startsWith('im/v1/messages/search')){
  const b=JSON.parse(opts.body);assert.equal(b.query,'');types.push(b.filter.chat_type)
  assert(b.filter.time_range.start_time.endsWith('+08:00'));return {data:{items:[{meta_data:{message_id:'om_x'}}]}}
 }
 return {data:{items:[{message_id:path.includes('?')?'om_y':'om_x',chat_id:'oc_x',body:{content:'test'},create_time:path.includes('?')?'1700000000000':'1710000000000'}]}}
 })
 assert.deepEqual(types,['p2p','group']);assert.equal(r.match(/HISTORY_OK/g).length,2);assert.match(r,/MINUTES_EMPTY_81D/)
 console.log('PASS auto')
})()
