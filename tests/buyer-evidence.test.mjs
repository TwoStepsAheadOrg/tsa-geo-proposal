import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('published query totals partition all 189 answers without counting overlap twice',()=>{
  const rows=read('reports/plurank-intent-20261222.csv').trim().split('\n').slice(1).map(r=>r.split(','));
  assert.equal(rows.length,6);
  let total=0;
  for(const row of rows) {
    assert.equal(row.length,10);
    const [n,m,c,b,onlyLink,onlyName,neither]=row.slice(3).map(Number);
    assert.equal(c,b+onlyLink);
    assert.equal(m,b+onlyName);
    assert.equal(n,b+onlyLink+onlyName+neither);
    total+=n;
  }
  assert.equal(total,189);
  assert.equal(read('reports/geo-vendor-check.csv').trim().split('\n').length,11);
});
test('the three service pages keep their evidence links and ship the correct bundle',()=>{
  for(const [file,id] of [['geo-agency.html','buyer-check'],['industries/hospital.html','question-log'],['industries/law-firm.html','law-report']]){
    const doc=read(file);
    assert.ok(doc.includes('id="'+id+'"'));
    assert.equal(doc.match(/<h1[ >]/g).length,1);
    const js=doc.match(/src="\/(assets\/index-[\w-]+\.js)"/)[1];
    assert.ok(read(js).includes(id));
    for(const [,link] of doc.matchAll(/href="\/(reports\/[^"]+\.csv)"/g))assert.ok(read(link).length>20);
  }
});
test('blog listings match the visible comparison, download and definition',()=>{
  const records=JSON.parse(read('api/_lib/blog-local-posts.json'));
  for(const slug of ['what-is-geo','geo-monitoring-tools-budget']){
    const page=read('blog/'+slug+'/index.html');
    const rec=records.find(r=>r.slug===slug&&r.lang==='ko');
    assert.ok(page.includes('<h1 class="article-title">'+rec.title+'</h1>'));
    assert.ok(page.includes('"dateModified": "'+rec.modified+'"'));
    assert.ok(page.includes(slug==='what-is-geo'?'#buyer-check':'geo-vendor-check.csv'));
  }
});
