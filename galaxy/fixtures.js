// Deterministic, in-memory demo. The first 14 ids match the assistant citations.
export function catalogue({nodes,groups,edges,sources}) {
 const records=nodes.map((name,i)=>({name,kind:groups[i],cluster:0,body:sources[i-1]?.body||'',date:sources[i-1]?.date||'',type:sources[i-1]?.type||['项目','资料','人物','主题'][groups[i]],links:new Set()}))
 function link(a,b){records[a].links.add(b);records[b].links.add(a)}
 edges.forEach(([a,b])=>link(a,b))
 const names=['滨江智慧园区','北辰数据中心','云岭能源站','南港物流园','星河研发楼','临海制造基地','西湖展览中心','青山医院','东岸产业园','松林实验室','新城交通枢纽','海棠总部']
 const topics=['网络架构','能耗计量','设备选型','现场勘查','施工图纸','网关调试','告警策略','系统联调','安装报价','安全评审','竣工验收','运维交接']
 const steps=['需求访谈','初稿','内部评审','客户反馈','差异清单','修订稿','现场复核','测试记录','遗留问题','整改方案','复验纪要','确认单']
 const owners=['林工','陈工','周经理','许工','李工','赵工']
 names.forEach((project,p)=>{
  const root=records.length
  records.push({name:project,kind:0,cluster:p+1,type:'项目',body:'12 个专题 · 144 份过程资料',links:new Set()})
  for(let t=0;t<12;t++)for(let s=0;s<12;s++){
   const n=records.length,owner=owners[(t+p)%6],date=String(t+1).padStart(2,'0')+'/'+String(s*2+2).padStart(2,'0')
   const type=['会议纪要','本地文件','群聊记录'][s%3]
   const body=project+' · '+topics[t]+'\n'+date+'，'+owner+'负责'+steps[s]+'，涉及 '+(p+t+2)+' 个区域、'+(26+p*9+t*3)+' 个点位。'+(s===11?'本轮工作已确认，资料归档。':'下一步由'+owner+'跟进'+steps[s+1]+'。')
   records.push({name:topics[t]+' · '+steps[s],type,date,body,owner,project,cluster:p+1,kind:1,t,s,links:new Set()})
   link(n,s===0?root:n-1)
   if(s>1)link(n,n-s)
   if(t&&s===11)link(n,n-12)
  }
 })
 return records
}
