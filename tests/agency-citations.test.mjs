import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=x=>readFileSync(x,'utf8')
const csv='agency-questions-20261224.csv'
test('each question uses a unique valid answer per day and engine',()=>{
 const rows=read('reports/'+csv).trim().split(/\r?\n/).slice(1).map(s=>s.slice(1,-1).split('","'))
 assert.equal(rows.length,126)
 assert.equal(new Set(rows.map(row=>JSON.stringify(row.slice(0,3)))).size,126)
 const groups={}
 for(const [day,ai,q,m,c,only] of rows) {
   assert.ok(day>='2026-12-18' && day<='2026-12-24')
   assert.equal(+only,+c*(1-m))
   const g=groups[q]??=[0,0,0,0]
   g[0]++;g[1]+=+m;g[2]+=+c;g[3]+=+only
 }
 assert.deepEqual(Object.values(groups),[[28,0,7,7],[35,0,1,1],[30,3,12,9],[33,11,16,5]])
})
test('agency and medical and legal buyers can download the same data',()=>{
 for(const f of ['geo-agency','industries/law-firm','industries/hospital','blog/ai-search-marketing-agency-types/index','blog/geo-agency-comparison-2026/index']){
   const html=read(f+'.html')
   assert.ok(html.includes('/reports/'+csv),f)
   if(!f.startsWith('blog/')) {
     assert.equal(html.split('id="citation-check"').length,2)
     assert.ok(read(html.match(/src="\/(assets\/index-[\w-]+\.js)"/)[1]).includes(csv))
   }
 }
})
