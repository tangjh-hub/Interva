const channels=['飞书群聊','飞书妙记','钉钉群聊','钉钉听记']
const logDay=[
[0,'09:20','华东院二期项目群','确认报价范围','客户希望把网关和实施费分开列，质保期限也请单独注明。','需求','林工 · 消息 F-102'],
[1,'11:30','报价评审会','质保期调整为 24 个月','本轮报价按两年质保出稿。请先更新清单，最终仍要等客户书面确认。','会议结论','周经理 · 12:46'],
[2,'15:10','实施协同群','明早核对网关数量','请你明早十点前和现场核对网关数，确认后再发最终报价。','待办','许工 · 消息 D-225'],
[3,'16:40','项目碰头会','提醒客户确认质保条款','明天跟进客户对两年质保的书面意见，今天先不发正式版。','待办','周经理 · 08:24']]
let allowed=[true,true,true,true],doneDay=new Set(),filterDay='',clockLink='手动',activeDay=1
const savedDay=JSON.parse(localStorage.getItem('intervaDayDemo')||'null')
if(savedDay){allowed=savedDay.allowed;doneDay=new Set(savedDay.done);clockLink=savedDay.clockLink}
function keepDay(){localStorage.setItem('intervaDayDemo',JSON.stringify({allowed,done:[...doneDay],clockLink}))}
const available=()=>logDay.filter(x=>allowed[x[0]]),pendingDay=()=>available().filter(x=>x[5]=='待办'&&!doneDay.has(x[0]))
function workDay(qry=''){filterDay=qry==='纪要'?'会议':qry==='聊天'?'群聊':qry;panel.hidden=buddy.hidden=true;app.hidden=false;go(5)}
function paintWork(){
main.innerHTML=`<div id="work"><header><div><small>工作模式　 /　 模拟数据</small><h1>今日工作</h1></div><div class="row wrap"><button class="outline" onclick="configDay()">来源与打卡</button><button class="primary" onclick="finishDay()">下班打卡 ↗</button></div></header>
<div class="report"><small>华东院合作项目　·　今日回顾</small><h2>${allowed[1]?'质保拟延至两年，待客户书面确认':available().length?'今天的项目动态':'尚未选择工作来源'}</h2><div>${available().filter(x=>x[0]%2===0).length} 条群消息　·　${available().filter(x=>x[0]%2).length} 份会议记录　·　${pendingDay().length} 项待跟进</div><button onclick="sampleReview()">核对两版报价 ↗</button></div>
<div class="row wrap"><input class="grow" type="search" id="lookupDay" aria-label="搜索工作记录" placeholder="搜索聊天、会议纪要或发言人…" oninput="filterDay=this.value;dayList()"><button onclick="lookupDay.value=filterDay='';dayList()">全部</button><button onclick="lookupDay.value=filterDay='待办';dayList()">待办</button></div>
<div class="dayGrid"><div id="dayListBox"></div><div id="dayProof"></div></div><small>示例记录 · 未连接企业账号</small></div>`
showLink();lookupDay.value=filterDay;dayList();main.scrollTop=0}
function dayList(){
let items=available().filter(x=>(channels[x[0]]+' '+x.join(' ')+(x[0]%2?'会议纪要':'聊天')).includes(filterDay.trim()))
if(!items.some(x=>x[0]===activeDay))activeDay=items[0]?.[0]
dayListBox.innerHTML=items.map(([i,t,g,title,body,kind])=>`<button class="dayRow ${i===activeDay?'on':''}" onclick="activeDay=${i};dayList()"><span class="square" style="background:${i<2?'#416ae6':'#058ebf'}">${i<2?'飞':'钉'}</span><div class="grow"><small>${t}　${channels[i]} · ${g}</small><h3>${title}</h3></div><small>${doneDay.has(i)?'已完成':kind}</small></button>`).join('')||'<p>没有匹配的工作记录，试试其他关键词或检查来源。</p>'
let x=logDay[activeDay];dayProof.innerHTML=x?`<small>${channels[x[0]]}　/　原文摘录</small><h2>${x[2]}</h2><p>${x[4]}</p><small>${x[6]}</small><section>${x[5]=='待办'?`<button class="primary" onclick="markDay()">${doneDay.has(x[0])?'撤销完成':'标为完成'}</button><p>仅更新本机演示状态</p>`:'<button class="link" onclick="sampleReview()">对照报价变更 ↗</button>'}</section>`:''
}
function markDay(){if(doneDay.has(activeDay))doneDay.delete(activeDay);else doneDay.add(activeDay);keepDay();paintWork()}
function configDay(){
modal('来源与打卡',`<p>以下开关仅控制演示记录。正式版按组织授权和个人可见范围读取指定工作群与会议，不默认收录私聊。</p>${channels.map((c,i)=>`<label class="row"><input style="width:auto" class="scopeDay" type="checkbox" ${allowed[i]?'checked':''}>${c} · ${logDay[i][2]}</label>`).join('')}<label>下班切换方式<select id="clockSource">${['手动','飞书','钉钉'].map(s=>`<option ${clockLink===s?'selected':''}>${s}</option>`).join('')}</select></label><p>联动只模拟读取下班结果，收到后由你确认。不会代打卡或写入考勤。</p><button class="primary full" onclick="saveDay()">应用演示设置</button>`)
}
function saveDay(){allowed=Array.from(dlg.querySelectorAll('.scopeDay'),x=>x.checked);clockLink=clockSource.value;keepDay();dlg.close();filterDay='';paintWork()}
function showLink(){if(clockLink!='手动')$('work').querySelector('header').insertAdjacentHTML('afterend','<button class="link" onclick="finishDay(true)">模拟收到'+clockLink+'下班记录 →</button>')}
function finishDay(auto=false){
if(busy){notice('文件正在收录，完成后即可下班');return}
modal(auto?'检测到'+clockLink+'下班记录 · 模拟':'下班前，收个尾',`<p>已选示例来源中还有 ${pendingDay().length} 项待跟进。下次上班可继续查看。</p>${pendingDay().map(x=>`<div class="row"><small>${channels[x[0]]}</small><b>${x[3]}</b></div>`).join('')}<section><p>陪伴模式隐藏工作内容，停止工作提醒和文件投喂。本次只切换 序间，不向公司打卡。</p><button class="primary full" onclick="restNow()">下班，切换陪伴模式</button><button class="full" onclick="dlg.close()">继续工作</button></section>`)}
const restLayer=document.createElement('div');restLayer.id='restLayer';document.body.append(restLayer)
function restNow(){
dlg.close();dlg.innerHTML='';clearTimeout(timer);toast.textContent='';bubble.hidden=true;app.hidden=panel.hidden=true;buddy.hidden=false;document.body.classList.add('rest');localStorage.setItem('intervaRest','on');moved=false;positionPet()
restLayer.innerHTML=`<div class="glass"><small>☾　陪伴模式</small><h1>今天辛苦了。</h1><p>工作已经收好，剩下的时间留给自己。</p><div class="row"><button class="primary" onclick="relax()">摸摸伙伴</button><button onclick="customize()">换个造型</button><button onclick="startShift()">上班打卡</button></div><small>仅切换本机模式 · 不提交企业考勤</small></div>`
}
function relax(){say(['陪你发会儿呆。','伸个懒腰，慢慢呼吸。','去散散步吧，今晚的风也许很舒服。'][Math.floor(Math.random()*3)]);if(!matchMedia('(prefers-reduced-motion: reduce)').matches)cat.animate([{transform:'translateY(0)'},{transform:'translateY(-14px) rotate(-8deg)'},{transform:'translateY(0)'}],{duration:500})}
function startShift(){document.body.classList.remove('rest');localStorage.setItem('intervaRest','off');bubble.hidden=true;workDay()}
const onCatUp=cat.onpointerup,onCatClick=cat.onclick,normalDrop=document.ondrop,normalKey=document.onkeydown
cat.onpointerup=e=>{if(!document.body.classList.contains('rest'))return onCatUp(e);if(!drag?.did&&e.button===0)relax();drag=null}
cat.onclick=e=>{if(!document.body.classList.contains('rest'))return onCatClick(e);if(!e.detail)relax()}
document.ondrop=e=>document.body.classList.contains('rest')?e.preventDefault():normalDrop(e)
document.onkeydown=e=>{if(!document.body.classList.contains('rest'))return normalKey(e);if(!dlg.open&&((shortcut=='⌥ Space'&&e.altKey&&e.code=='Space')||(shortcut=='⌘ K'&&(e.metaKey||e.ctrlKey)&&e.code=='KeyK')||(shortcut=='⌘ ⇧ Space'&&e.metaKey&&e.shiftKey&&e.code=='Space'))){e.preventDefault();relax()}}
if(localStorage.getItem('intervaRest')==='on')restNow();else if(location.hash==='#work')workDay()
window.addEventListener('load',()=>{if(!panel.hidden)positionPet()})
