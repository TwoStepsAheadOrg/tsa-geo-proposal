import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=f=>readFileSync(f,'utf8');
const page=read('competitor-monitoring.html');
const raw=JSON.parse(page.match(/id="study">(.+?)<\/script>/)[1]);
test('The interactive example and CSV contain the same 35 unique observations',()=>{
 const lines=read('reports/competitor-visibility-20261222.csv').trim().split(/\r?\n/).slice(1);
 assert.deepEqual(lines,raw.rows.map(r=>r.join(',')));
 assert.equal(new Set(raw.rows.map(r=>r[0]+r[1])).size,35);
 assert.ok(raw.rows.every(r=>r.length===10&&r.slice(2).every(x=>x===1||x===0)));
 assert.deepEqual(raw.rows[0].slice(2).map((_,i)=>raw.rows.reduce((a,r)=>a+r[i+2],0)),[2,2,14,8,8,8,3,8]);
});
test('Public observations and simulated demo link both ways, with labeled scope',()=>{
 assert.ok(page.includes('href="/demo#competitors"')&&page.includes('가상 브랜드'));
 for(const f of ['demo/index.html',...['ai-share-of-voice-daily-tracking','geo-monitoring-tools-budget','geo-agency-comparison-2026'].map(s=>'blog/'+s+'/index.html')])assert.ok(read(f).includes('href="/competitor-monitoring"'),f);
 assert.ok(read('sitemap.xml').includes('https://www.plurank.com/competitor-monitoring</loc>'));
});
