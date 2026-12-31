// Isolated loopback port and intercepted OAuth redirect. No network to Feishu.
const {chromium}=require('playwright'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm'),http=require('node:http')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 let server
 try{
  const port=await new Promise(resolve=>{
   const s=http.createServer().listen(0,'127.0.0.1',()=>{const n=s.address().port;s.close(()=>resolve(n))})
  })
  let ready
  const url=new Promise(resolve=>ready=resolve)
  const code=fs.readFileSync('tools/feishu-native.cjs','utf8').replaceAll('18763',String(port))
  vm.runInNewContext(code+';serve("p2p")',{require:k=>k==='node:child_process'?{execFile:(_,args)=>ready(args[0])}:k==='node:http'?{createServer:f=>server=http.createServer(f)}:require(k.startsWith('.')?'../tools/'+k:k),module:{},process:{argv:[null,null,'p2p']},URL,URLSearchParams,setTimeout,clearTimeout,console})
  const page=await b.newPage()
  const home=await url
  assert.equal((await fetch(home,{method:'POST',headers:{Origin:'null'}})).status,403)
  await page.route('https://accounts.feishu.cn/**',r=>r.fulfill({body:'test'}))
  await page.goto(home)
  await page.fill('[name=app]','cli_mock')
  await page.fill('[name=secret]','mock')
  await page.click('button')
  await page.waitForURL('https://accounts.feishu.cn/**',{timeout:4000})
  const q=new URL(page.url()).searchParams
  assert.equal(q.get('code_challenge_method'),'S256')
  assert.equal((await fetch(q.get('redirect_uri')+'?state=wrong')).status,403)
  assert.equal((await fetch(q.get('redirect_uri')+'?error=access_denied&state='+q.get('state'))).status,200)
  console.log('PASS OAuth form')
 }finally{server?.close();await b.close()}
})()
