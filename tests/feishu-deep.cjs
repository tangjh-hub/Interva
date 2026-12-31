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
 if(history)assert(path.includes('end_time=80'))
 return {data:{items:[{message_id:history?'om_y':'om_x',chat_id:'oc_x',body:{content:'private'},create_time:history?'70000':'80000'}]}}
 })
 assert.equal(calls,extra?0:6)
 assert.equal(r.includes('private'),false)
 if(!extra)assert.equal(r.match(/HISTORY_OK/g).length,2)
 }
 console.log('PASS deep')
})()
