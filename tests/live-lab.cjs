const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:1220,height:800},reducedMotion:'reduce'})
  p.setDefaultTimeout(6500)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
   const docs=[[2,'报价-V2.txt','报价',1766617212,['采集网关','现场实施']],[1,'报价-V1.txt','报价',1766607152,['采集网关','质保期']]]
   window.__TAURI__={core:{invoke:async(cmd,args)=>{
    if(cmd==='local_map')return [2,docs]
    if(cmd==='local_evidence'){window.only=args.only;return [[2,docs[0][1],'第 3 行','采集网关 28000 元']]}
    if(cmd==='synthesize')return JSON.stringify({message:{content:'{"answer":"不存在","refs":[55]}'}})
    if(cmd==='extract_links')return JSON.stringify({message:{content:JSON.stringify({links:[
     {a:'张三',at:'人物',rel:'负责',b:'整理报价单',bt:'待办',line:1},
     {a:'李四',at:'人物',rel:'负责',b:'整理报价单',bt:'待办',line:1}]})}})
    if(cmd==='read_local')return [['第 3 行',args.id===2?'采集网关 28000 元，张三负责整理报价单':'采集网关 24000 元']]
    return []
   }}}
  })
  await p.goto('file://'+process.cwd()+'/dist/ui/desktop.html')
  await p.evaluate(()=>openMist('library'))
  await p.locator('[data-lab=graph]').click()
  const input=p.locator('.lookup input')
  await p.getByText('AI 关系 1',{exact:true}).waitFor()
  await input.fill('张三')
  await input.press('Enter')
  await p.locator('.readSky .labRef').first().click()
  assert.match(await p.locator('dialog').innerText(),/张三/)
  await p.keyboard.press('Escape')
  await input.fill('V2');await input.press('Enter')
  await p.getByText('询问这份文件').waitFor()
  await p.waitForTimeout(450)
  await p.screenshot({path:'/tmp/real-lab.png'})
  await p.getByText('询问这份文件').click()
  await p.locator('#labForm input').fill('采集网关多少钱？')
  await p.locator('#labForm button').click()
  await p.locator('#thread article button').waitFor()
  assert.equal(await p.evaluate(()=>window.only),2)
  assert.doesNotMatch(await p.locator('#thread').innerText(),/不存在|华东院/)
  assert.match(await p.locator('#thread').innerText(),/28000/)
  await p.locator('#thread article button').click()
  await p.locator('#realLocate').click()
  await p.getByText('询问这份文件').waitFor()
  assert.match(await p.locator('#side h2').innerText(),/V2/)
  await p.locator('#shiftBtn').click();await p.locator('#goRest').click()
  assert.equal(await p.locator('#lab').count(),0)
  assert.deepEqual(errors,[])
  console.log('PASS live fixture, scope, invalid citations, navigation and lock')
 }finally{await browser.close()}
})()
