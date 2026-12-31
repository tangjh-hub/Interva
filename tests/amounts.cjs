const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const context=vm.createContext({})
vm.runInContext(fs.readFileSync('public/ui/amounts.js','utf8'),context)
const summarize=context.quoteSummary
const a=['设备 1,000.55 元','实施 0.10 元','合计 1000.65 元','质保期 24 个月']
const b=['设备 1,000.65 元','实施 0.30 元','合计 1000.95 元','质保期 36 个月']
assert.match(summarize(a,b),/2 项同名金额净增 0.30 元/)
assert.match(summarize(b,a),/净减 0.30 元/)
assert.equal(summarize(a,a),'')
assert.equal(summarize(a,b.slice(1)),'')
assert.equal(summarize(a,[...b,b[1]]),'')
assert.equal(summarize(['合同期 12 个月'],['合同期 24 个月']),'')
assert.equal(summarize(['合计 1 元'],['合计 3 元']),'')
console.log('PASS · 小数、合计、重复项、缺项、非金额和方向')
