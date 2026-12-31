// Only pair unambiguous item rows. Keep totals and non-currency terms out of the calculation.
function quoteSummary(left,right){
 function parse(rows){
  const map=new Map()
  for(const row of rows){
   const m=row.trim().match(/^(.{1,60}?)\s*(?:[:：]\s*|\s+)(?:[¥￥]\s*)?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)\s*元$/u)
   if(!m)continue
   const key=m[1].trim()
   if(/合计|小计|总计|总价|总额|折扣|优惠|税额|预付|已付|余额|尾款|减免|单价|退款/.test(key))continue
   if(map.has(key)||/[-+%＝=]/.test(key))return null
   const [whole,fraction='']=m[2].replaceAll(',','').split('.')
   map.set(key,BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0')))
  }
  return map
 }
 const a=parse(left),b=parse(right)
 if(!a||!b||!a.size||a.size!==b.size)return ''
 let cents=0n,changed=0
 for(const [key,value] of a){
  if(!b.has(key))return ''
  const diff=b.get(key)-value
  cents+=diff
  if(diff!==0n)changed++
 }
 if(!changed)return ''
 const n=cents<0n?-cents:cents
 const fraction=n%100n
 const value=(n/100n).toLocaleString('zh-CN')+(fraction?'.'+String(fraction).padStart(2,'0'):'')
 return '右侧相对左侧 · '+a.size+' 项同名金额'+(cents>0n?'净增 ':cents<0n?'净减 ':'净变化 ')+value+' 元'
}
