const $=s=>document.getElementById(s)
let quiet=localStorage.getItem('intervaQuiet')!=='off';let pref=JSON.parse(localStorage.getItem('intervaMistStyle')||'{}'),skin=pref.skin||0,pet=pref.pet||0,accent=pref.accent||'#355d9f',size=pref.size||0,shortcut=pref.shortcut||'⌥ Space',custom=localStorage.getItem('mistPortrait')||'',busy=false,moved=false,idx=0,actions=[],speech,drag
if(/^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(custom))pet=3
function mascot(){
if(pet==3)return '<img alt="自定义伙伴" src="'+custom+'">'
let fur=['#fffaf1','#505876','#ffbc73'][pet],shadow=['#ccc1ce','#22273c','#c47051'][pet],eye=pet==1?'#fff2a8':'#33283c'
return `<svg viewBox="0 0 160 160"><defs><radialGradient id="coat" cx=".39" cy=".29" r=".75"><stop stop-color="${fur}"/><stop offset=".62" stop-color="${fur}"/><stop offset="1" stop-color="${shadow}"/></radialGradient></defs>
<ellipse cx="82" cy="149" rx="52" ry="6" fill="#45315933"/><path d="M111 135Q157 144 145 103" stroke="${shadow}" stroke-width="18" stroke-linecap="round" fill="none"/>
<ellipse cx="80" cy="116" rx="42" ry="35" fill="url(#coat)"/>
<path fill="url(#coat)" d="M24 66Q18 8 35 14Q53 19 62 32Q80 27 98 32Q132 0 135 24L136 66C158 140 3 140 24 66"/>
<path fill="#ed989d" opacity=".7" d="M32 51L32 24Q44 28 51 37ZM110 37Q122 26 128 24L128 52Z"/>
${pet==2?'<path d="M60 32l7 16 2-18 9-1 3 22 8-21 10 2-6 16 17-12" fill="#ce764e"/>':''}
<g class="eyes" fill="${eye}"><ellipse cx="54" cy="75" rx="7" ry="9"/><ellipse cx="106" cy="75" rx="7" ry="9"/><g fill="white"><circle cx="52" cy="72" r="2.6"/><circle cx="104" cy="72" r="2.6"/></g></g>
<g fill="#f997a2" opacity=".65"><ellipse cx="42" cy="88" rx="10" ry="5"/><ellipse cx="118" cy="88" rx="10" ry="5"/></g><path d="M72 86Q75 91 80 85Q85 91 88 86M80 85v-3" stroke="${eye}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M75 80Q80 77 85 80L80 85Z" fill="#d78184"/>
<path d="M42 110Q80 127 118 110L116 121Q80 136 44 121Z" fill="${accent}"/><circle cx="80" cy="126" r="9" fill="#ffbd49"/><circle cx="78" cy="123" r="3" fill="#fff4bc"/>
<g fill="url(#coat)"><ellipse cx="57" cy="141" rx="17" ry="11"/><ellipse cx="103" cy="141" rx="17" ry="11"/></g></svg>`}
function styleDesk(){
document.body.dataset.skin=skin;document.documentElement.style.colorScheme=skin===2?'dark':'light';document.body.classList.toggle('dark',skin===2);document.body.style.setProperty('--p',accent);scene.style.filter=['none','hue-rotate(-55deg) saturate(.78)','brightness(.42) saturate(1.3)','hue-rotate(49deg)'][skin]
if(pet!==3)localStorage.removeItem('mistPortrait');cat.innerHTML=mascot();buddy.style.width=size?size+'px':'';hot.textContent=shortcut;localStorage.setItem('intervaMistStyle',JSON.stringify({skin,pet:pet==3?0:pet,accent,size,shortcut}))
}
function say(s,ms=4500){clearTimeout(speech);bubble.textContent=s;bubble.hidden=false;speech=setTimeout(()=>bubble.hidden=true,ms)}
function customize(){
 const focus=document.activeElement?.dataset.pref
 const scroll=dlg.querySelector('.prefBody')?.scrollTop||0
 const themes=['晨雾','松林','石墨','玫瑰']
 const iconFor=i=>{
  const current=pet
  pet=i
  const svg=mascot().replaceAll('coat','coat'+i)
  pet=current
  return svg
 }
 modal('外观与快捷键',`
 <div class="prefBody">
  <div class="prefTitle">界面主题</div>
  <div class="themes">${themes.map((s,i)=>`<button data-pref="theme${i}" aria-pressed="${skin===i}" onclick="skin=${i};styleDesk();customize()"><span class="mini"><span></span></span>${s}</button>`).join('')}</div>
  <div class="prefTitle">桌面伙伴 <span class="tools"><button onclick="portrait.click()" title="PNG、JPEG、GIF 或 WebP，最大 1.5 MB">导入图片</button><button onclick="document.getElementById('petImport').click()" title="1536 × 1872 · PNG 或 WebP">导入 Codex 图集</button></span></div>
  <input type="file" hidden multiple id="petImport" accept=".webp,.png,.json">
  <div id="petList">${['奶糖','墨墨','橘子'].map((s,i)=>`<button data-pref="pet${i}" aria-pressed="${pet===i&&!atlas.selected()}" onclick="atlas.choose('');pet=${i};styleDesk();customize()">${iconFor(i)}${s}</button>`).join('')}${pet===3?'<button id="myPortrait" aria-pressed="'+(!atlas.selected())+'" onclick="atlas.choose(\'\');customize()">自定义</button>':''}</div>
  <small role="status" id="petStatus">正在查看本机宠物…</small>
  <div class="prefRows">
   <label>伙伴大小<input type="range" min="80" max="180" value="${size||148}" oninput="size=+this.value;this.nextElementSibling.value=size+' px';styleDesk()"><output>${size||148} px</output></label>
   <label>强调色<input type="color" value="${accent}" oninput="accent=this.value;styleDesk()"></label>
   <label>主动气泡<input type="checkbox" role="switch" ${quiet?'':'checked'} onchange="quiet=!this.checked;localStorage.setItem('intervaQuiet',quiet?'on':'off');bubble.hidden=true"></label>
   <label>快速唤起<select onchange="changeBinding(this)">${['⌥ Space','⌘ K','⌘ ⇧ Space'].map(s=>'<option '+(shortcut===s?'selected':'')+'>'+s+'</option>').join('')}</select></label><small role="alert"></small>
  </div>
 </div>
 <footer class="prefFooter"><small>更改自动保存在本机</small><button type="button" class="primary" data-dismiss>完成</button></footer>`)
 const portraitButton=$('myPortrait')
 if(portraitButton){const img=new Image();img.src=custom;img.alt='';portraitButton.prepend(img)}
 dlg.scrollTop=0
 dlg.querySelector('.prefBody').scrollTop=scroll
 if(focus)Array.from(dlg.querySelectorAll('[data-pref]')).find(el=>el.dataset.pref===focus)?.focus({preventScroll:true})
 fillPets()
}
portrait.onchange=()=>{let x=portrait.files[0];if(!x||!['image/png','image/jpeg','image/webp','image/gif'].includes(x.type))return;portrait.value='';if(x.size>1500000)return notice('请选择 1.5 MB 以内的图片');let reader=new FileReader();reader.onload=()=>{atlas.choose('');custom=reader.result;localStorage.setItem('mistPortrait',custom);pet=3;styleDesk();dlg.close()};reader.readAsDataURL(x)}
function positionPet(){
if(moved)return
buddy.style.cssText= (size?'width:'+size+'px;':'')+(panel.hidden?'left:auto;right:3%;top:auto;bottom:5%;transform:none':'top:'+Math.max(48,panel.getBoundingClientRect().top-buddy.offsetHeight-6)+'px;transform:translateX(-50%)')
buddy.classList.toggle('left',panel.hidden)}
function home(){app.hidden=panel.hidden=true;buddy.hidden=true;dismissMist()}
function library(n=0){fed=false;panel.hidden=buddy.hidden=true;app.hidden=false;go(n);if(!n)query.focus()}
function quick(){app.hidden=true;panel.hidden=buddy.hidden=false;ask.value='';suggest();positionPet();ask.focus()}
function suggest(){
let v=ask.value.trim().toLowerCase()
actions=[['今日工作',7,'飞书 · 钉钉', '#3587bf',()=>workDay()],['下班打卡',8,'切换陪伴模式','#7b5cc3',()=>finishDay()],['打开知识库',2,'浏览项目与文件','#568eed',()=>library()],['核对报价版本',7,'华东院 · 3 处变化','#5473bf',()=>sampleReview()],['知识星云',8,'知识 · 时间 · 本体','#7855da',()=>openMap()],['喂文件给我',9,'选择本地文件','#f39a49',()=>files.click()],['查看收件箱',1,docs.filter(d=>!d.status).length+' 份待确认','#25ae96',()=>library(1)],['外观与快捷键',3,'宠物与皮肤','#9072dc',customize]].filter(a=>a[0].includes(v))
if(v){
if(/飞书|钉钉|纪要|聊天|听记|妙记/.test(v))actions.unshift(['查找工作记录',7,'今日工作','#3587bf',()=>workDay(v)])
let found=docs.filter(d=>d.status==1&&[d.name,d.body,d.tag].join('').toLowerCase().includes(v)).slice(0,4).map(d=>[d.name,2,d.loc,'#508ce3',()=>{library();related(d.id)}])
actions.push(...found,['搜索「'+v+'」',0,'全部结果','#6670ca',()=>{q=v;library()}])}
idx=0;options.innerHTML=actions.map(([s,i,t,c],k)=>`<button onclick="actions[${k}][4]()"><span class="tile" style="--tone:${c}">${icon(i)}</span><span class="cut">${esc(s)}</span><small>${t}</small></button>`).join('');selectAction(0)}
function selectAction(delta){idx=(idx+delta+actions.length)%actions.length;[...options.children].forEach((x,k)=>x.classList.toggle('active',idx==k));options.children[idx].scrollIntoView({block:'nearest'})}
document.onkeydown=e=>{
if(dlg.open)return
if(document.body.classList.contains("rest")){if(e.code=="Space"&&e.altKey||e.metaKey&&e.key=="k"){e.preventDefault();relax()}return}
if((shortcut=='⌥ Space'&&e.altKey&&e.code=='Space')||(shortcut=='⌘ K'&&(e.metaKey||e.ctrlKey)&&e.code=='KeyK')||(shortcut=='⌘ ⇧ Space'&&e.metaKey&&e.shiftKey&&e.code=='Space')){e.preventDefault();if(!e.repeat)panel.hidden?quick():home();return}
if(e.key=='Escape')home()
if(e.target==ask&&!e.isComposing){if(['ArrowUp','ArrowDown','Enter'].includes(e.key))e.preventDefault();if(e.key=='ArrowUp')selectAction(-1);if(e.key=='ArrowDown')selectAction(1);if(e.key=='Enter'&&!e.isComposing)actions[idx][4]()}
if(!app.hidden&&(e.metaKey||e.ctrlKey)&&e.code=='KeyK'){e.preventDefault();go(0);query.select()}}
cat.onpointerdown=e=>{let r=buddy.getBoundingClientRect();drag={x:e.clientX,y:e.clientY,l:r.left,t:r.top};cat.setPointerCapture(e.pointerId)}
cat.onpointermove=e=>{if(!drag)return;let dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)<5)return;drag.did=moved=true;Object.assign(buddy.style,{transform:'none',left:Math.max(0,Math.min(innerWidth-buddy.offsetWidth,drag.l+dx))+'px',top:Math.max(65,Math.min(innerHeight-buddy.offsetHeight,drag.t+dy))+'px',bottom:'auto',right:'auto'});buddy.classList.toggle('left',e.clientX>innerWidth*.64)}
cat.onpointerup=e=>{if(!drag?.did&&e.button==0&&!busy)library(fed?1:0);drag=null}
cat.onclick=e=>{if(!e.detail)library(fed?1:0)}
cat.oncontextmenu=e=>{e.preventDefault();customize()}
let fed=false
function acceptFeed(a){if(!a.length||busy)return;if(!app.hidden){ingest(a);notice('已加入待确认 · 未读取正文');return}busy=true;buddy.classList.add('eating');say('嚼嚼… 正在想放在哪儿');setTimeout(()=>{ingest(a);fed=true;busy=false;buddy.classList.remove('eating');say('收到 '+a.length+' 份文件，点我确认归类',10000);if(!panel.hidden)suggest()},1300)}
files.onchange=()=>feed([...files.files])
document.ondragover=e=>{e.preventDefault();if(!document.body.classList.contains("rest")&&!quiet&&!busy&&!buddy.hidden)say('松手，交给我吧！',1600)}
document.ondrop=e=>{e.preventDefault();if(!dlg.open)feed([...e.dataTransfer.files])}
window.onresize=()=>{moved=false;positionPet()}
setInterval(()=>{if(!document.body.classList.contains("rest")&&!quiet&&!busy&&!buddy.hidden&&bubble.hidden&&!dlg.open)say(['在想今天的文件怎么分…','右键点我，可以换造型','试试搜「华东院」','拖着我就能换位置'][Math.floor(Math.random()*4)])},17000)
styleDesk();panel.hidden=true;buddy.hidden=true
