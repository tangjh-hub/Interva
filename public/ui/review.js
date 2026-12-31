const samplePair=[
{name:'二期报价清单 V1.xlsx',where:'~/文稿/华东院合作项目 · 12 月 16 日',rows:['监控系统　¥ 86,000','采集网关　¥ 24,000','现场实施　¥ 18,000','质保期　12 个月','付款方式　分期']},
{name:'二期报价清单 V2.xlsx',where:'~/下载/华东院合作项目 · 12 月 23 日',rows:['监控系统　¥ 86,000','采集网关　¥ 28,000','现场实施　¥ 16,000','质保期　24 个月','付款方式　分期']}]
let pair=samplePair,personal,chosenBase=new Map(),rowFocus=0,onlyChanges=true
const labels=['监控系统','采集网关','现场实施','质保期','付款方式']
function diffLines(a,b){
 const m=a.length,n=b.length,grid=Array.from({length:m+1},()=>new Uint16Array(n+1))
 for(let i=m-1;i>=0;i--)for(let j=n-1;j>=0;j--)grid[i][j]=a[i]===b[j]?1+grid[i+1][j+1]:Math.max(grid[i+1][j],grid[i][j+1])
 let i=0,j=0,out=[]
 while(i<m||j<n){
 if(i<m&&j<n&&a[i]===b[j]){out.push([i++,j++,'相同']);continue}
 let l=[],r=[]
 while((i<m||j<n)&&!(i<m&&j<n&&a[i]===b[j])){
 if(i<m&&(j===n||grid[i+1][j]>=grid[i][j+1]))l.push(i++);else r.push(j++)}
 for(let k=0;k<Math.max(l.length,r.length);k++)out.push([l[k],r[k],l[k]==null?'新增':r[k]==null?'移除':'修改'])
 }return out
}
let delta=[]
function sampleReview(){pair=samplePair;reviewOpen()}
function reviewOpen(){fed=false;app.hidden=false;panel.hidden=buddy.hidden=true;rowFocus=0;delta=diffLines(pair[0].rows,pair[1].rows);onlyChanges=delta.some(x=>x[2]!='相同');go(4)}
function swapPair(){pair.reverse();reviewOpen()}
function setBaseline(i){
 if(i===undefined)chosenBase.delete(pair);else chosenBase.set(pair,pair[i])
 reviewPaint()
}
function place(i){return i==null?'无对应行':pair===samplePair?'报价表 · B'+(4+i)+':D'+(4+i):'第 '+(i+1)+' 行'}
function visibleRows(){return delta.filter(x=>!onlyChanges||x[2]!='相同')}
function reviewPaint(){
 const demo=pair===samplePair,rows=visibleRows(),count=delta.filter(x=>x[2]!='相同').length,base=chosenBase.get(pair)
 const summary=demo?'':quoteSummary(pair[0].rows,pair[1].rows)
 const subtotal=x=>x.rows.slice(0,3).reduce((sum,s)=>sum+Number(s.replace(/[^0-9]/g,'')),0);let change=demo?(subtotal(pair[1])-subtotal(pair[0])).toLocaleString('zh-CN',{signDisplay:'always'}):''
 main.innerHTML=`<div id="review"><header><div><small>${demo?'华东院合作项目　/　示例报价':'仅本次会话　/　本机文本'}</small><h1>版本核对</h1></div><div class="row wrap">${personal&&document.getElementById('menu').querySelector('small button')?`<button class="outline" onclick="pair=pair===personal?samplePair:personal;reviewOpen()">${demo?'我的文件':'示例报价'}</button>`:''}<button class="primary" onclick="pickPair()">${icon(4)}对比两份文件</button></div></header>
<div class="report"><small>${demo?'二期建设　 /　 费用与条款':'逐行比对　 /　 不上传正文'}</small>
<h2>${demo?'费用小计变化　¥ '+change:count?'发现 '+count+' 处变化':'两份文本内容一致'}</h2>
${summary?'<h3 class="moneyDelta">'+esc(summary)+'</h3><p>仅统计两侧同时识别的同名元金额行，不含汇总行。请核对原文，无法据此判断审批状态或变更原因。</p>':''}
<div>${demo?'网关与实施费调整，质保期变化。小计仅含表内三项费用。':'按行对齐，保留空格与空行。连续改动按位置配对。'}</div>
<div class="row wrap">${demo?'<button onclick="openMap();drawG(6)">⁂　查看关联星云 ↗</button><button onclick="graphRef(2)">查看同期会议纪要 ↗</button>':''}</div></div>
<div class="sources">${pair.map((x,i)=>`<div><small>${i?'右侧文件':'左侧文件'}　${base===x?'● 当前基准':''}</small><h3>${esc(x.name)}</h3><small>${esc(x.where)}</small><br><button class="link" onclick="setBaseline(${base===x?'':i})">${base===x?'撤销基准':'设为工作基准'}</button></div>`).join('<button aria-label="交换文件" onclick="swapPair()">⇄</button>')}</div>
<div class="row wrap"><small class="grow">${base?'已标记基准，仅本次有效，不影响原件或审批状态。':'尚未指定基准，文件日期不代表审批状态。'}</small><button class="outline" onclick="onlyChanges=!onlyChanges;rowFocus=0;reviewPaint()">${onlyChanges?'查看全部 '+delta.length+' 行':'只看变化 '+count+' 处'}</button></div>
<div class="reviewGrid"><div class="sheet"><table aria-label="两份文件逐行差异"><thead><tr><th scope="col">变化</th><th scope="col">左侧原文</th><th scope="col">右侧原文</th></tr></thead><tbody>${rows.map(([a,b,t],k)=>`<tr class="${k===rowFocus?'current':''}" onclick="focusLine(${k})"><th scope="row"><button aria-label="核对第 ${k+1} 项">${demo?labels[a]:t} ›</button></th>${[a,b].map((n,i)=>`<td>${n==null?'—':esc(pair[i].rows[n]||'（空行）')}</td>`).join('')}</tr>`).join('')}</tbody></table>${rows.length?'':'<p>没有差异。</p>'}</div><div id="proof"></div></div></div>`
 focusLine(rowFocus);main.scrollTop=0
}
function focusLine(k){
 rowFocus=k;let r=visibleRows()[k];if(!r){proof.innerHTML='无待核对内容';return}
 main.querySelectorAll('tbody tr').forEach((x,j)=>x.classList.toggle('current',j===k))
 proof.innerHTML='<h3>原文核验</h3>'+pair.map((x,i)=>`<small>${i?'右':'左'}　·　${place(r[i])}</small><p>${r[i]==null?'—':esc(x.rows[r[i]]||'（空行）')}</p>${r[i]==null?'':`<button class="link" onclick="showContext(${i})">查看上下文 ↗</button>`}`).join('')
}
function showContext(i){let n=visibleRows()[rowFocus][i],x=pair[i];modal('原文上下文',`<p>${esc(x.name)} · ${place(n)}</p>`+x.rows.slice(Math.max(0,n-2),n+3).map((s,k)=>`<p style="white-space:pre-wrap">${k+Math.max(0,n-2)===n?'<mark>'+esc(s||'（空行）')+'</mark>':esc(s)}</p>`).join(''))}
function pickPair(){modal('对比两份文本','<p>选择两份 UTF-8 的 TXT 或 Markdown 文件。每份最多 256 KB、1,000 行。只在此页面读取，不上传、不写入原件。刷新即清空。</p><input id="twoFiles" type="file" accept=".txt,.md,.markdown" multiple aria-label="选择两份文本文件"><p id="readMsg" role="status"></p>');twoFiles.onchange=()=>readPair([...twoFiles.files])}
async function readPair(a){
 let target=$('readMsg')
 try{
 if(a.length!==2||a.some(x=>!/[.](md|markdown|txt)$/i.test(x.name)||x.size>262144))throw Error('请选择两份不超过 256 KB 的 TXT 或 MD 文件。')
 let data=await Promise.all(a.map(async f=>{
 let s=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()),rows=s===''?[]:s.split(/\r\n?|\n/)
 if(rows.length>1000)throw Error('文件超过 1,000 行，请选择较短文本。')
 return {rows,name:f.name,where:rows.length+' 行 · 本地只读'}
 }))
 if(!target.isConnected||!dlg.open)return
 dlg.close();if(personal)chosenBase.delete(personal);pair=personal=data;reviewOpen()
 }catch(e){target.textContent=e instanceof TypeError?'无法解码，请使用 UTF-8 文本。':e.message}
}
function feed(a){
 if(!a.length||busy)return
 const ok=a.length==2&&a.every(x=>/\.(txt|md)$/i.test(x.name))
 modal('收到了 '+a.length+' 份文件',`<p>${a.slice(0,3).map(x=>esc(x.name)).join('、')}${a.length>3?'…':''}</p><button id="keepMeta" class="primary full">加入收件箱 · 仅记录文件信息</button><p>演示归类使用文件名、大小和修改时间，原文件保持不动。</p>${ok?'<button id="checkPair" class="outline full">在本机读取两份正文并核对</button><p>UTF-8 · 每份最多 256 KB、1,000 行，刷新即清空。</p>':'<small>同时投喂两份 TXT 或 MD 文件可在本机对比。</small>'}<p id="readMsg" role="status"></p>`)
 keepMeta.onclick=()=>{dlg.close();acceptFeed(a)}
 if(ok)checkPair.onclick=()=>readPair(a)
 dlg.addEventListener('close',()=>files.value='',{once:true})
}
if(location.hash==='#review')sampleReview()
