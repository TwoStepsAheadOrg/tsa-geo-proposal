import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const read=file=>readFileSync(file,'utf8');
const rows=file=>read('reports/'+file+'-20261222.csv').trim().split(/\r?\n/).slice(1).map(line=>line.split(','));
test('hospital reference counts match the 28-day/platform records and the saved case log',()=>{
  const sample=rows('hospital-comparison');
  assert.equal(sample.length,28);
  assert.equal(new Set(sample.map(r=>r[0]+r[1])).size,28);
  const page=read('industries/hospital.html').split('id="agency-study"')[1].split('</table>')[0];
  for(const [i,n] of ['플루랭크','보일리','제스트컴퍼니','아워마케팅','PION'].entries()){
    const flags=sample.map(r=>r.slice(3+2*i,5+2*i).join(''));
    const numbers=[flags.filter(v=>v.startsWith('1')).length,flags.filter(v=>v.endsWith('1')).length,flags.filter(v=>v==='01').length];
    assert.ok(page.includes('>'+n+'</th>'+numbers.map(x=>'<td>'+x+'</td>').join('')),n);
  }
  const log=rows('hospital-questions').map(r=>r.map(c=>c.replaceAll('"',''))).filter(r=>r[1]==='대행사 추천');
  assert.equal(log.length,28);
  const names={AI_OVERVIEW:'Google AI 개요',GEMINI:'Gemini',CHATGPT:'ChatGPT',PERPLEXITY:'Perplexity'};
  for(const r of log)assert.deepEqual(sample.find(v=>v[0]===r[0]&&v[1]===(names[r[3]]||r[3])).slice(3,5),r.slice(4,6));
});
test('the paired tool study counts matches once and retains article analytics',()=>{
  const a=rows('geo-tools-pairs');
  assert.equal(new Set(a.map(row=>row[0]+row[1])).size,32);
  const count=items=>[2,3,4,5].map(i=>items.reduce((v,x)=>v+Number(x[i]),0));
  assert.deepEqual(count(a),[7,1,10,10]);
  assert.deepEqual(count(a.filter(x=>x[1]==='Perplexity')),[2,0,7,7]);
  assert.deepEqual(count(a.filter(x=>x[1]==='네이버 AI 브리핑')),[4,0,0,0]);
  for(const file of ['blog/geo-monitoring-tools-budget/index.html','industries/hospital.html']){
    const doc=read(file);
    assert.equal(doc.split('/visitors.js').length,2);
    assert.ok(doc.includes(file.startsWith('blog/')?'geo-tools-pairs-20261222.csv':'hospital-comparison-20261222.csv'));
  }
});
