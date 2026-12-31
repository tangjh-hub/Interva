const {modules,assess}=require('../tools/feishu-check.cjs')
const assert=require('node:assert/strict')
for(const [name,scopes] of Object.entries(modules)){
 const good={module:name,isolated:true,status:'valid',app:scopes,request:scopes,consent:scopes,granted:scopes,cli:scopes}
 assert.equal(assess(good).decision,'READY_FOR_REVIEW')
 for(const patch of [{app:[]},{consent:null},{isolated:false},{status:'needs_refresh'},{cli:[...scopes,'im:message:recall']},{granted:[...scopes,'im:message']},{request:['offline_access']}]){
 assert.equal(assess({...good,...patch}).decision,'BLOCK')
 }
}
console.log('PASS · 32 个权限检查场景')
