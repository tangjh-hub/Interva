const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1220,height:800}})
 p.setDefaultTimeout(2100)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>window.__TAURI__={core:{invoke:async()=>[]}})
 await p.goto('file://'+process.cwd()+'/dist/ui/desktop.html')
 await p.evaluate(()=>openMist('library'))
 const visit=async label=>{
  await p.locator('nav button').filter({hasText:label}).first().click()
  assert(await p.locator('main:visible,#galaxy:visible,dialog:visible').count())
 }
 for(const s of ['今日导入','知识检索','AI 助手','知识星云','查看演示工作区','今日工作','知识检索','收件箱','全部项目','华东院合作项目','智慧园区建设','年度经营管理','产品研发','版本核对','知识星云','设置','个性化'])await visit(s)
 await p.keyboard.press('Escape')
 await p.getByText('返回本地库').click()
 await p.waitForSelector('.localEmpty')
 assert.deepEqual(errors,[])
 console.log('PASS · 17 navigation checks')
}finally{await b.close()}})()
