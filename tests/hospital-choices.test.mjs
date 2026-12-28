import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = name => readFileSync(new URL('../'+name, import.meta.url), 'utf8')
const csv = name => read('reports/'+name+'.csv').trim().split(/\r?\n/).slice(1).map(r=>r.slice(1,-1).split('","'))
test('Hospital evidence separates source links from name mentions across seven days',()=>{
  const rows=csv('hospital-questions-20261222')
  assert.equal(rows.length,56)
  assert.equal(new Set(rows.map(r=>[r[0],r[1],r[3]].join('|'))).size,56)
  assert.equal(rows.filter(r=>r[4]==='1').length,1)
  assert.equal(rows.filter(r=>r[5]==='1').length,9)
  const agency=rows.filter(r=>r[1]==='대행사 추천')
  assert.equal(agency.length,28)
  assert.equal(agency.filter(r=>r[4]==='1').length,0)
  assert.equal(agency.filter(r=>r[5]==='1').length,8)
})
test('Comparison readers can reach the worksheet and supporting measurements',()=>{
  const page=read('industries/hospital.html')
  for(const key of ['hospital-quote-check.csv','hospital-questions-20261222.csv','id="question-log"','56건']) assert.ok(page.includes(key),key)
  assert.equal(csv('hospital-quote-check').length,9)
  assert.match(read('blog/geo-agency-comparison-2026/index.html'),/<title>병원 GEO 대행사 추천 전 비교할 3가지 .*법무법인 포함 AI 답변 226건/)
  assert.match(read('blog/plurank-geo-monitoring/index.html'),/34건/)
})
