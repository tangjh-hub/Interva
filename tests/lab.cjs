const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1220,height:800}})
 p.setDefaultTimeout(2200)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{window.__TAURI__={core:{invoke:async()=>[]}}})
 await p.goto('file://'+process.cwd()+'/dist/ui/desktop.html')
 const click=s=>p.locator(s).first().click()
 await p.evaluate(()=>openMist('library'))
 await click('[data-lab=agent]')
await p.locator('#viewFixture').click()
 await click('[data-question]')
 await p.waitForSelector('#thread article button')
 assert.match(await p.locator('#thread').innerText(),/2,000/)
 await p.screenshot({path:'/tmp/ivqa.png'})
 await click('#thread [data-source]')
 await click('#locateNode')
 for(const i of [1,2,0]){
 await p.locator('.lenses button').nth(i).click()
 assert.match(await p.locator('#side h2').innerText(),/V1/)
 }
 await p.screenshot({path:'/tmp/ivgraph.png'})
 await click('#constellation [data-node="0"]')
 await click('#labTab')
 for(const [q,r] of [['获得审批了吗','尚无'],['明天要做什么','10:00'],['今天的天气','无法回答'],['为何涨价','无法推断']]){
 await p.locator('#labForm input').fill(q);await click('#labForm button')
 assert.match(await p.locator('#thread article').last().innerText(),new RegExp(r))
 }
 await click('#clearLab')
 await click('#shiftBtn');await click('#goRest')
 assert.equal(await p.locator('#lab').count(),0)
 assert.deepEqual(errors,[])
 console.log('PASS lab')
 }finally{await b.close()}
})()
