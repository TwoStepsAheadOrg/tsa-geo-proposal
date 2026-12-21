import {readFile} from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
const get=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
test('industry comparison uses equal question, weekday and platform samples',async()=>{
 const rows=(await get('reports/industry-pairs-20261221.csv')).trim().split(/\r?\n/).slice(1);
 const groups={};const keys=new Set();
 for(const line of rows){
  const [topic,a,b,ai,...rest]=line.split(',');
  assert.equal(Date.parse(b)-Date.parse(a),604800000);
  const key=[topic,a,ai].join('/');assert(!keys.has(key));keys.add(key);
  const data=groups[topic]??=[0,0,0,0,0];data[0]++;
  for(let i=0;i<4;i++){assert.match(rest[i],/^[01]$/);data[i+1]+=Number(rest[i]);}
 }
 assert.deepEqual(groups,{'병원 대행사':[28,1,5,0,8],'병원 측정':[27,0,0,1,1],'법무법인 대행사':[30,5,9,6,12],'법무법인 측정':[35,4,3,9,11]});
 for (const file of ['hospital','law-firm']){
  const html=await get('industries/'+file+'.html');
  assert.ok(html.includes('/reports/industry-pairs-20261221.csv'));
  assert.ok(html.includes('id="weekly-proof"'));
 }
});
