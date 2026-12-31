// Session-only. Source text, labels and predictions are never interpreted as HTML.
const relationCache=new Map()
const entityKinds=['人物','项目','会议','决策','待办']
function validatedLinks(lines,predictions){
 const out=[],seen=new Set()
 for(const p of predictions.slice(0,10)){
  if(!Number.isInteger(p?.line)||p.line<1)continue
  const row=lines[p.line-1]
  if(!row||!['负责','参与','决定','提出','安排','属于','讨论'].includes(p.rel))continue
  const {a,b,rel}=p
  if(![a,b].every(s=>typeof s==='string'&&s.trim().length>=2&&s.length<=56&&row[1].includes(s)&&s!==rel)||a===b)continue
  if(!entityKinds.includes(p.at)||!entityKinds.includes(p.bt))continue
  const at=/会议$|评审会$|例会$|碰头会$/.test(a)?'会议':a.endsWith('项目')?'项目':p.at
  const bt=rel==='决定'?'决策':p.bt
  const key=JSON.stringify([a,b,rel,row[0]])
  if(seen.has(key))continue
  seen.add(key);out.push({a,b,at,bt,rel,loc:row[0],quote:row[1]})
 }
 return out
}
async function extractDoc(doc,read,valid){
 const rows=await read('read_local',{id:doc[0],open:false})
 if(!valid())return []
 const lines=[]
 let length=0
 for(const [loc,text] of rows){
  for(const m of text.matchAll(/[^。！？\n]{1,360}/gu)){
   if(!/项目|会议|开会|评审会|例会|决定|决议|负责|跟进|待办|安排|参与|提出|确认|完成|讨论/.test(m[0]))continue
   length+=m[0].length+8
   if(length>3500||lines.length>=24)break
   lines.push([loc,m[0]])
  }
  if(length>3500||lines.length>=24)break
 }
 if(!lines.length)return []
 const context=lines.map((r,i)=>'['+(i+1)+'] '+r[1]).join('\n')
 const cached=relationCache.get(doc[0])
 if(cached?.context===context)return validatedLinks(lines,cached.links)
 const response=JSON.parse(await read('extract_links',{context}))
 if(!valid())return []
 const {links}=JSON.parse(response.message.content)
 if(!Array.isArray(links))throw Error('提取失败')
 if(relationCache.size>=100)relationCache.delete(relationCache.keys().next().value)
 relationCache.set(doc[0],{context,links})
 return validatedLinks(lines,links)
}
function attachRelations(items,batches){
 const entities=new Map()
 const join=(i,j)=>{items[i].links.add(j);items[j].links.add(i)}
 for(const [fid,links] of batches){
  const file=items.findIndex(r=>r.fid===fid)
  if(file<0)continue
  const src=items[file]
  function entity(type,name){
   const key=JSON.stringify([fid,type,name])
   if(!entities.has(key)){
    entities.set(key,items.length)
    items.push({local:true,kind:4+entityKinds.indexOf(type),type,name,project:src.name,body:'AI 提取 · 请核对原文',date:'',cluster:src.cluster,links:new Set(),facts:[]})
   }
   return entities.get(key)
  }
  for(const fact of links){
   const a=entity(fact.at,fact.a),b=entity(fact.bt,fact.b)
   join(a,b);join(file,a);join(file,b)
   for(const n of [a,b,file]){
    const node=items[n]
    node.facts??=[]
    node.facts.push({...fact,fid,source:src.name})
   }
  }
 }
}
