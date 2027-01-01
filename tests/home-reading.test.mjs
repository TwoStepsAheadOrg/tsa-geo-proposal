import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {clean} from '../api/reading.js'

const code=readFileSync('reading-home.js','utf8')

// A small fake home page with a hand-moved clock. Every field holds a value the record must never carry.
function home({path='/',search='?sector=supp&utm_source=meta&utm_campaign=sec_supp&utm_content=supp1',cookie='__Host-pl_vis=visitor-cookie-secret'}={}){
  let now=1e12;const start=now,on={},sent=[],timers=new Map(),found={}
  const box=(top,bottom)=>({getBoundingClientRect:()=>({top,bottom,height:bottom-top})})
  const sections={top:box(-900,-300),diagnosis:box(-300,700),metrics:box(700,1500)}
  const form={closest:c=>c==='#diagnosis form'?form:null}
  const field={name:'phone',value:'010-9999-8888',closest:c=>c==='#diagnosis form'?form:null}
  const link=href=>({disabled:false,getAttribute:()=>href,closest(c){return c==='button,a,summary'?this:null}})
  const doc={cookie,visibilityState:'visible',documentElement:{scrollHeight:4000},getElementById:id=>sections[id]||null,
    querySelector:c=>found[c]||null,addEventListener:(k,f)=>(on[k]||=[]).push(f)}
  const ctx={document:doc,location:{hostname:'plurank.com',pathname:path,search},navigator:{userAgent:'Mobile',sendBeacon:(u,b)=>{sent.push(b.text());return true}},
    crypto:{randomUUID},URLSearchParams,Blob,JSON,Math,Object,Date:{now:()=>now},scrollY:1200,innerHeight:800,
    performance:{now:()=>now-start},setInterval:(f,ms)=>{timers.set(f,ms);return f},clearInterval:f=>timers.delete(f),addEventListener:(k,f)=>(on[k]||=[]).push(f)}
  vm.runInNewContext(code,ctx)
  const fire=(k,e={})=>(on[k]||[]).forEach(f=>f(e))
  return {started:()=>timers.size>0,run:s=>{for(let i=0;i<s*10;i++){now+=100;fire('scroll');for(const [f,ms] of [...timers])if((now-start)%ms===0)f()}},
    focus:()=>fire('focusin',{target:field}),submit:()=>fire('submit',{target:form}),click:href=>fire('click',{target:link(href)}),
    done:()=>{found['#diagnosis .pl-ok']={}},leave:()=>fire('pagehide'),records:async()=>(await Promise.all(sent)).map(JSON.parse)}
}

test('홈 두 파일이 읽기 기록 스크립트를 불러온다',()=>{
  // 이 줄은 plurank_landing scripts/head-template.mjs에도 있어야 한다. 없으면 다음 배포에서 사라지고, 업종 광고로 온 사람이 몇 초 읽었는지 셀 수 없다.
  for(const f of ['index.html','ko.html'])assert.match(readFileSync(f,'utf8'),/<script defer src="\/visitors\.js"><\/script>\s*<script defer src="\/reading-home\.js"><\/script>/,f)
})
test('홈에서만 잰다',()=>{
  for(const path of ['/','/ko','/ko.html','/index.html','/en/','/ja/'])assert.ok(home({path}).started(),path)
  for(const path of ['/pricing','/industries/hospital','/ai-index/','/blog/what-is-geo','/geo-agency'])assert.ok(!home({path}).started(),path)
  assert.ok(!home({cookie:'pl_staff=1'}).started())
})
test('양식에 적은 값과 방문자 번호는 기록에 들어가지 않는다',async()=>{
  const p=home();p.run(3);p.focus();p.submit();p.click('/#diagnosis');p.click('https://dashboard.plurank.com');p.done();p.run(7);p.leave()
  const r=await p.records(),all=JSON.stringify(r)
  assert.ok(!/9999|8888|visitor-cookie-secret|phone|sector|supp(?!1"|")/.test(all.replaceAll('sec_supp','')),all)
  assert.deepEqual(r.at(-1).keys,{'form-focus':1,'form-send':1,'to-form':1,'to-dashboard':1,'form-done':1})
  assert.deepEqual([r.at(-1).campaign,r.at(-1).creative,r.at(-1).source],['sec_supp','supp1','meta'])
  assert.ok(!/\.value|FormData|pl_vis|localStorage|sessionStorage/.test(code))
})
test('바로 나간 방문도 홈 방문으로 남고, 머문 구역은 이름으로만 남는다',async()=>{
  const quick=home();quick.leave()
  const [q]=await quick.records()
  assert.deepEqual([q.depth,q.zones,q.active,q.first],[{home:0},{},0,'leave'])
  assert.deepEqual(clean(q).depth,{home:0})
  const read=home();read.run(10);read.leave()
  const last=(await read.records()).at(-1)
  assert.deepEqual([last.zones,last.depth,last.first],[{'home/diagnosis':10},{home:50},'time'])
  assert.deepEqual(clean(last).zones,{'home/diagnosis':10})
})
test('홈 스크립트가 보내는 이름은 서버가 모두 안다',()=>{
  const zones=[...code.match(/const ZONES=\[(.*?)\]/)[1].matchAll(/'(\w+)'/g)].map(m=>'home/'+m[1]).concat('home/other')
  const keys=[...code.matchAll(/(?:once|press|return )\(?'([a-z]+-[a-z]+|faq|other)'/g)].map(m=>m[1])
  assert.ok(zones.length===15&&keys.length>=10,keys.join())
  const count=names=>Object.fromEntries(names.map(k=>[k,1]))
  const base={v:randomUUID(),n:1,active:3}
  assert.deepEqual(Object.keys(clean({...base,zones:count(zones)}).zones).sort(),[...zones].sort())
  assert.deepEqual(Object.keys(clean({...base,keys:count(keys)}).keys).sort(),[...new Set(keys)].sort())
  assert.deepEqual(clean({...base,keys:{'form-phone':1,'to-비밀':1},zones:{'home/비밀':3},depth:{home:40,'비밀':1}}),{...clean(base),depth:{home:40}})
})
