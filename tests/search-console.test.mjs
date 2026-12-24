import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=file=>readFileSync(file,'utf8');
const schema=html=>[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(x=>JSON.parse(x[1]));
test('the careers list does not advertise stale jobs and keeps live listings and applications',()=>{
  const s=read('hr.html');
  assert.ok(schema(s).some(v=>v['@type']==='CollectionPage'&&v.url==='https://www.plurank.com/hr'));
  assert.doesNotMatch(s,/JobPosting|그로스 마케터 채용|2026-12-31/);
  for (const path of ['/api/careers/jobs','/api/careers/apply','/api/careers/upload']) assert.ok(s.includes(path));
});
test('old article URLs point directly at relevant canonical articles',()=>{
  const config=JSON.parse(read('vercel.json'));
  for (const [old,target] of [['seo-to-geo-transition-strategy-2026','what-is-geo'],['multilingual-brand-info-ai-learning-mechanism-2026','global-tourists-search-differently']]){
    const row=config.redirects.find(r=>r.source==='/blog/'+old);
    assert.equal(row.destination,'/blog/'+target+'/');
    assert.equal(row.permanent,true);
    assert.ok(read('blog/'+target+'/index.html').includes('rel="canonical" href="https://www.plurank.com'+row.destination+'"'));
  }
});
test('downloadable study links a visible usage note',()=>{
  const s=read('competitor-monitoring.html'),v=schema(s).find(x=>x['@type']==='Dataset');
  assert.ok(v.description.length>=50&&v.description.length<=5000&&v.creator.name);
  assert.equal(v.license,v.url+'#data-use');
  assert.ok(s.includes('id="data-use"')&&s.includes(new URL(v.distribution.contentUrl).pathname));
});
