// UI-only fixture. Run against dist with an existing Playwright/Chrome installation.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const page=await browser.newPage({viewport:{width:1220,height:800}})
 const errors=[]
 page.setDefaultTimeout(2500)
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(raw=>{
  const hits=raw.map((text,i)=>[i+1,'报价-V'+(i+1)+'.txt','/本地/报价'+i,'第 3 行','',128,1750000000])
  window.__TAURI__={core:{invoke:async(cmd,args)=>{
   if(cmd==='work_mode')window.active=args.active
   if(cmd==='find_local')return hits
   if(cmd==='read_local')return raw[args.id-1].split('\n').map((s,i)=>['第 '+(i+1)+' 行',s])
   if(cmd==='compare_text')return raw[args.id-1]
   return []
  }}}
 },[1,2].map(i=>fs.readFileSync('../Kbase/报价-V'+i+'.txt','utf8')))
 await page.goto('file://'+process.cwd()+'/dist/ui/desktop.html')
 await page.evaluate(()=>openMist('library'))
 const click=name=>page.getByRole('button',{name,exact:true}).click()
 await click('选为左侧版本')
 await page.locator('.localHit').nth(1).click()
 await click('与左侧版本对比')
 const text=()=>page.locator('#review').innerText()
 assert.match(await text(),/净增 2,000 元/)
 assert.match(await text(),/发现 3 处变化/)
 assert.match(await text(),/第 3 行/)
 await click('交换文件')
 assert.match(await text(),/净减 2,000 元/)
 await click('下班打卡')
 await click('下班')
 assert.equal(await page.evaluate(()=>window.active),false)
 assert.equal(await page.locator('#review').count(),0)
 await click('上班打卡')
 await page.waitForSelector('.localHit')
 assert.equal(await page.evaluate(()=>window.active),true)
 assert.deepEqual(errors,[])
 console.log('PASS · 已入库对比、交换方向、行号、上下班')
 }finally{await browser.close()}
})()
