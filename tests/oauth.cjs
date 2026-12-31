const assert=require('node:assert/strict')
const {verify,scopes}=require('../tools/feishu-native.cjs')
;(async()=>{
 for(const kind of Object.keys(scopes)){
  for(const extra of ['im:message:update','offline_access','missing','refresh','']){
   let reads=0
   const target='oc_sample'
   const r=await verify({kind,target,before:50},'test',async(path,opts)=>{
    if(opts.method==='POST')return {scope:extra==='missing'?'':[...scopes[kind],extra].join(' '),access_token:'mock',refresh_token:extra==='refresh'?'mock':null}
    reads++
    return {data:{summary:'test',items:[{chat_id:target,body:{content:'test'},create_time:'40000'}]}}
   })
   assert.equal(reads,extra?0:1)
   assert.match(r,extra?/^BLOCK/:/^(SUMMARY|HISTORY)_OK/)
  }
 }
 console.log('PASS OAuth 15')
})()
