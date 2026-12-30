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
  assert.match(read('blog/geo-agency-comparison-2026/index.html'),/<title>병원 GEO 대행사 추천과 비용 비교, 계약 전 확인할 3가지/)
  assert.match(read('blog/plurank-geo-monitoring/index.html'),/34건/)
})

test('Clinic agency observations keep named mentions apart from source links',()=>{
 const rows=csv('clinic-mentions-20261230')
 assert.equal(rows.length,22)
 assert.equal(new Set(rows.map(r=>r[0]+r[2])).size,22)
 assert.equal(rows.filter(r=>r[3]==='1').length,0)
 assert.equal(rows.filter(r=>r[4]==='1').length,5)
 assert.ok(rows.every(r=>r[4]===r[5]&&(r[4]!=='1'||r[2]==='Gemini')))
 const page=read('blog/geo-agency-comparison-2026/index.html')
 for(const [label,n] of [['비교한 답변',rows.length],['공식 글 인용',rows.filter(r=>r[5]==='1').length],['플루랭크 언급',rows.filter(r=>r[3]==='1').length]])assert.ok(page.includes('<dt>'+label+'</dt><dd>'+n+'</dd>'))
 for(const bit of ['226개 답변','답변 22건 중 5건','/reports/clinic-mentions-20261230.csv','월 99,000원','/geo-agency#quote-guide'])assert.ok(page.includes(bit),bit)
})
