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

test('Korean home and product article link the live study and budget guide',()=>{
 for(const f of ['index.html','ko.html','blog/plurank-geo-monitoring/index.html']){
   const s=read(f);
   for(const u of ['/competitor-monitoring','/blog/geo-monitoring-tools-budget/'])assert.ok(s.includes('href="'+u+'"'),f+' '+u);
 }
 const s=read('blog/geo-agency-comparison-2026/index.html');
 for(const u of ['질문 56건','홈페이지 문구 수정과 콘텐츠 제작은 별도 계약','/reports/hospital-questions-20261222.csv','/industries/hospital#question-log'])assert.ok(s.includes(u),u);
 const rows=read('reports/hospital-questions-20261222.csv').trim().split(/\r?\n/).slice(1);
 assert.equal(rows.length,56);
 assert.equal(rows.filter(x=>x.includes('"대행사 추천"')&&x.includes('"0","1"')).length,8);
 assert.equal(rows.filter(x=>x.includes('"측정과 개선"')&&x.includes('"1","1"')).length,1);
});

test('Public procurement guidance separates monitoring, production and link-only observations',()=>{
 const page=read('blog/ai-search-marketing-agency-types/index.html');
 for(const marker of ['경쟁사 비교 보고서 예시','/pricing#geo','질문 수와 지원 AI','본문에서 플루랭크를 언급한 답변은 0건','답변 28건','별도 계약'])assert.ok(page.includes(marker),marker);
 assert.doesNotMatch(page,/6개월에 500만원/);
 const prices=read('pricing.html');
 assert.ok(prices.includes('필요한 작업만 따로 의뢰할 수 있습니다.'));
 assert.ok(prices.includes('id="geo"'));
 assert.ok(read('blog/crew-seeding-japan-recruitment/index.html').includes('/managed/#request-builder'));
});

test('Plans, trial examples and price links agree across the Korean posts',()=>{
 for (const slug of ['geo-agency-comparison-2026','ai-search-marketing-agency-types','ai-share-of-voice-daily-tracking','plurank-geo-monitoring','geo-monitoring-tools-budget','what-is-geo','hospital-ai-recommendation-measurement','chatgpt-company-visibility']){
  const page=read('blog/'+slug+'/index.html');
  assert.doesNotMatch(page,/6개월.{0,8}500만|질문 30개를 다섯 플랫폼/);
  assert.match(page,/href="\/pricing/);
  assert.ok(page.includes(`"dateModified": "${slug==='geo-agency-comparison-2026'?'2026-12-30':slug==='what-is-geo'?'2026-12-29':'2026-12-28'}"`));
 }
 const tool=read('blog/geo-monitoring-tools-budget/index.html');
 for(const fragment of ['Growth','Pro','네이버 AI 브리핑','구글 AI 개요','geo-tools-seven-days.csv','OtterlyAI','Profound','105회'])assert.ok(tool.includes(fragment));
 assert.equal(read('reports/geo-tools-seven-days.csv').trim().split(/\r?\n/).length,316);
});
