const types=['组织','项目','文件','概念'],lightsG=['#ffc47a','#bf99ff','#6cbcff','#59ebd4']
const starsData=[
// 名称、类别、知识坐标、本体坐标、时间坐标
['华东院',0,382,306,380,60,385,65],
['华东院合作项目',1,220,238,196,170,235,150],
['智慧园区建设',1,565,395,588,170,456,160],
['框架协议',2,203,423,79,313,78,305],
['验收报告',2,107,152,220,313,227,305],
['会议纪要',2,397,147,373,313,528,305],
['报价清单',2,524,233,521,313,683,305],
['园区建设方案',2,650,317,675,313,377,305],
['智慧能源',3,94,518,65,470,68,496],
['数字化转型',3,303,533,182,548,143,412],
['一期验收',3,208,64,224,436,247,524],
['接口评审',3,336,56,347,528,512,510],
['二期建设',3,550,93,446,434,604,190],
['采集网关',3,668,165,557,546,681,530],
['能源管控',3,485,520,672,439,355,423],
['告警联动',3,650,485,677,574,417,540]]
const evidenceIds={3:0,4:4,5:2,6:1,7:3}
const graphEdges=[[0,1,'合作方'],[0,3,'签署'],[0,4,'参与验收'],[0,5,'参加交流'],[0,6,'报价对象'],[0,7,'联合建设'],[1,3,'包含'],[1,4,'包含'],[1,5,'包含'],[1,6,'包含'],[2,7,'包含'],[3,8,'涉及'],[3,9,'涉及'],[4,10,'记录'],[5,11,'安排'],[5,12,'讨论'],[6,12,'面向'],[6,13,'列出'],[7,14,'提出'],[7,15,'覆盖'],[8,14,'主题相关'],[9,2,'主题相关'],[10,12,'阶段相关'],[11,13,'技术相关'],[12,1,'属于'],[14,15,'同一方案']]
let lens=0,focusG=0,scaleG=1,pxG=0,pyG=0,dragG=null
const modes=['知识','时间','本体'],hints=['按内容和共同主题连接','按文件修改日期排列，等距展示','按实体类型分层，箭头表示关系方向']
let dust='',sG=327
function rndG(){sG=sG*16807%2147483647;return sG/2147483647}
for(let i=0;i<1850;i++){
let r=rndG()**.72*355,a=r*.009+(i%3)*2.094+(rndG()-.5)*1.22,x=380+r*Math.cos(a)+(rndG()-.5)*78,y=308+r*Math.sin(a)*.73+(rndG()-.5)*80
if(i<590){x=rndG()*940-90;y=rndG()*920-150}
dust+='<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+(.22+rndG()**5*1.1).toFixed(2)+'" fill="'+['#fff','#a2beff','#d3a5ff'][i%3]+'" opacity="'+(.1+rndG()*.52).toFixed(2)+'"/>'
}
function openMap(){
app.hidden=false;panel.hidden=buddy.hidden=true;galaxy.hidden=false;app.classList.add('mapping');nav.querySelectorAll('.on').forEach(b=>b.classList.remove('on'));mapBtn.classList.add('on')
galaxy.innerHTML=`<header><div><h1>知识星云</h1><small>华东院专题　·　示例图谱</small></div><div id="tabs">${modes.map((m,i)=>`<button onclick="setLens(${i})">${m}图谱</button>`).join('')}</div></header><div id="space"><div id="skyfield"><svg viewBox="0 0 760 620" aria-label="华东院专题关系网络"><defs>${lightsG.map((c,i)=>`<radialGradient id="light${i}"><stop stop-color="${c}" stop-opacity=".86"/><stop offset=".24" stop-color="${c}" stop-opacity=".31"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}<marker id="tipG" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0L6 3 0 6" fill="#b2c8ff"/></marker></defs><g pointer-events="none">${dust}</g><g id="world"></g></svg></div><div id="evidence"></div></div><footer>${types.map((s,i)=>`<span><i style="color:${lightsG[i]};background:${lightsG[i]}"></i>${s}</span>`).join('')}<div class="zoom"><button aria-label="缩小" onclick="zoomG(-.2)">−</button><button onclick="resetG()" id="ratioG">100%</button><button aria-label="放大" onclick="zoomG(.2)">＋</button></div></footer>`
let svg=skyfield.firstChild
svg.onwheel=e=>{e.preventDefault();zoomG(e.deltaY<0?.1:-.1)}
svg.onpointerdown=e=>{if(e.target.closest('.star'))return;dragG=[e.clientX,e.clientY,pxG,pyG];svg.setPointerCapture(e.pointerId)}
svg.onpointermove=e=>{if(dragG){let t=svg.getScreenCTM().a;pxG=dragG[2]+(e.clientX-dragG[0])/t;pyG=dragG[3]+(e.clientY-dragG[1])/t;transformG()}}
svg.onpointerup=svg.onpointercancel=()=>dragG=null;setLens(lens)}
function transformG(){world.setAttribute('transform',`translate(${380+pxG} ${310+pyG}) scale(${scaleG}) translate(-380 -310)`);ratioG.textContent=Math.round(scaleG*100)+'%'}
function resetG(){scaleG=1;pxG=pyG=0;transformG()}
function zoomG(v){scaleG=Math.min(2.5,Math.max(.6,scaleG+v));transformG()}
function setLens(n){lens=n;resetG();drawG(focusG)}
function drawG(id){
focusG=id
Array.from(tabs.children).forEach((b,i)=>{b.classList.toggle('picked',i===lens);b.setAttribute('aria-pressed',i===lens)})
let coords=i=>starsData[i].slice([2,6,4][lens],[4,8,6][lens]),edges=graphEdges.filter(e=>!lens||!['主题相关','阶段相关','技术相关','同一方案'].includes(e[2]))
let links=edges.filter(([a,b])=>a==id||b==id),neighbors=links.map(([a,b])=>a==id?b:a)
let html=''
if(lens==1)html='<path d="M35 305H731" stroke="#a7baff" stroke-width="2" marker-end="url(#tipG)"/>'+[3,4,7,5,6].map(i=>`<text x="${coords(i)[0]}" y="273" text-anchor="middle" fill="#bbcaff" font-size="14" class="edgeTitle">${docs[evidenceIds[i]].date}</text>`).join('')
for(let [a,b,t] of edges){
let [x,y]=coords(a),[u,v]=coords(b),hit=a==id||b==id,d=Math.hypot(u-x,v-y),k=1-17/d
let cx=(x+u)/2+(v-y)*.09,cy=(y+v)/2-(u-x)*.09
html+=`<path d="M${x} ${y} Q${cx} ${cy} ${x+(u-x)*k} ${y+(v-y)*k}" fill="none" stroke="${hit?'#b2d6ff':'#96a2ef'}" stroke-opacity="${hit?.85:.35}" stroke-width="${hit?1.9:1.25}" ${t.endsWith('相关')?'stroke-dasharray="5 5"':''} ${lens==2?'marker-end="url(#tipG)"':''}/>`
if(lens==2&&hit)html+=`<text class="edgeTitle" x="${(cx+(x+u)/2)/2}" y="${(cy+(y+v)/2)/2}" text-anchor="middle" fill="#d9e7ff" font-size="13">${t}</text>`
}
world.innerHTML=html+starsData.map(([name,type],i)=>{
let [x,y]=coords(i),active=i==id,c=lightsG[type],r=active?17:[14,12,10,7][type]
return `<g class="star" tabindex="0" role="button" aria-label="${name}" transform="translate(${x} ${y})" onclick="drawG(${i})" onkeydown="if(event.key=='Enter'||event.key==' '){event.preventDefault();drawG(${i});world.children[world.children.length-16+${i}].focus()}"><circle r="${r*5}" fill="url(#light${type})" pointer-events="none"/><circle class="ring" r="${r+7}" stroke="${c}" stroke-opacity="${active?1:.28}" fill="transparent"/><circle r="${r}" fill="${c}"/>${type==0?'<circle r="7" fill="white"/>':type==1?'<rect x="-6" y="-6" width="12" height="12" rx="2" fill="white"/>':type==2?'<path d="M0 -7L7 0 0 7 -7 0Z" fill="white"/>':'<circle r="4" stroke="white" stroke-width="2" fill="#444"/>'}<text y="${r+24}" font-size="${active?19:16}" font-weight="${active?700:500}" fill="${active?c:'#f1f4ff'}" text-anchor="middle">${name}</text></g>`}).join('')
let [s,t]=starsData[id],sources=[id,...neighbors].filter(i=>i in evidenceIds)
evidence.innerHTML=`<small>${hints[lens]}</small><section><small style="color:${lightsG[t]}">●　${types[t]}</small><h2>${s}</h2><p>${links.length} 条直接关联 · ${sources.length} 份关联文件</p></section><section><h3>关系明细</h3>${links.map(([a,b,r])=>`<button onclick="drawG(${a==id?b:a})"><small>${a==id?'→':'←'} ${r}</small> ${starsData[a==id?b:a][0]}</button>`).join('')}</section><section><h3>关联出处</h3>${sources.map(i=>{let d=docs[evidenceIds[i]];return `<button class="ref" onclick="graphRef(${d.id})">${esc(d.name)}<br><small>${d.date}　·　${d.loc} ↗</small></button>`}).join('')}</section>`
}
const drawBase=drawG
drawG=function(id){drawBase(id);if(id===6)evidence.insertAdjacentHTML('afterbegin','<button class="primary" style="justify-content:center;margin-bottom:15px" onclick="sampleReview()">核对两版报价 ↗</button>')}
function graphRef(i){let d=docs[i];modal('关联出处 · '+d.loc,'<p>'+esc(d.original)+'</p><div class="paper"><strong>'+esc(d.name)+'</strong>'+esc(d.body)+'</div>')}
if(location.hash=='#galaxy')openMap()
