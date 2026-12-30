import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import handler,{clean,store} from '../api/reading.js'

const visit=(extra={})=>({v:randomUUID(),n:1,source:'meta',campaign:'gangnam',creative:'p01',device:'mobile',active:12,row:7,
  depth:{list:63},zones:{'list/rows1':9,'list/intro':3},keys:{capture:2,'row-3':1},...extra})
const page={host:'plurank.com',origin:'https://plurank.com','content-type':'application/json','x-real-ip':'203.0.113.9'}
async function call(req){
  const out={};const res={setHeader(){},status(n){out.status=n;return {end(){},json(x){out.body=x}}}}
  await handler({headers:page,cookies:{},query:{},...req},res);return out
}
function fakeStore(){
  const files=new Map(),real={...store}
  store.put=async(name,body,opts)=>{if(files.has(name))throw Error('exists');files.set(name,{body,opts})}
  store.list=async({prefix})=>({blobs:[...files.keys()].filter(k=>k.startsWith(prefix)).map(pathname=>({pathname})),hasMore:false})
  store.get=async name=>({statusCode:200,stream:new Response(files.get(name).body).body})
  return {files,restore:()=>Object.assign(store,real)}
}
async function withEnv(values,run){
  const before=Object.fromEntries(Object.keys(values).map(k=>[k,process.env[k]]))
  Object.assign(process.env,values)
  try{await run()}finally{for(const [k,v] of Object.entries(before))v===undefined?delete process.env[k]:process.env[k]=v}
}

test('입력한 글자와 병원 이름은 저장 단계에서 모두 버려진다',()=>{
  const r=clean(visit({q:'비밀',clinic:'비밀의원',phone:'01012345678',creative:'01012345678',
    depth:{list:63,'비밀의원':10},zones:{'list/비밀의원':5,'list/rows1':9},keys:{'비밀의원':1,'do-비밀':1,'row-13':1,'field-phone':1}}))
  assert.ok(!/비밀|0101234/.test(JSON.stringify(r)))
  assert.deepEqual(r.keys,{'field-phone':1})
  assert.deepEqual(r.zones,{'list/rows1':9})
  assert.equal(r.creative,'')
})
test('모양이 다른 기록은 받지 않는다',()=>{
  for(const bad of [null,[],'x',{},visit({v:'1'}),visit({n:0}),visit({n:7}),visit({n:1.5}),visit({active:-1}),visit({active:99999})])assert.equal(clean(bad),null)
})
test('화면이 보내는 이름은 서버가 모두 안다',()=>{
  const code=readFileSync('ai-index/reading.js','utf8')
  const zones=[...code.match(/const ZONES=\{([\s\S]*?)\}/)[1].matchAll(/(\w+):'/g)].map(m=>'list/'+m[1])
    .concat([...code.matchAll(/'(box-(?:gate|capture|join|login|other))'/g)].map(m=>'list/'+m[1]),['list/rows1','list/rows2','list/rows3','list/other'])
  const fields=[...code.match(/const FIELDS=\[(.*?)\]/)[1].matchAll(/'(\w+)'/g)].map(m=>'field-'+m[1])
  const keys=[...code.matchAll(/(?:once|return )\(?'([a-z-]+[a-z])'/g)].map(m=>m[1]).filter(k=>!k.startsWith('box-')||k==='box-error')
    .concat([...code.match(/const IDS=\{(.*?)\}/)[1].matchAll(/:'([\w-]+)'/g)].map(m=>m[1]),fields,
      ['search','check-send','box-send','page','research','jump','sub','filter-area','filter-subject','filter-model','filter-days','row-1','row-12','topic-0','topic-20','do-previewJoin'])
  assert.ok(zones.length>20&&keys.length>40)
  const count=names=>Object.fromEntries(names.map(k=>[k,1]))
  assert.deepEqual(Object.keys(clean(visit({zones:count(zones)})).zones).sort(),[...new Set(zones)].sort())
  assert.deepEqual(Object.keys(clean(visit({keys:count(keys)})).keys).sort(),[...new Set(keys)].sort())
})
test('방문자 기록만 비공개로 저장하고 직원·사무실·거부 신호·다른 사이트는 저장하지 않는다',async()=>{
  const s=fakeStore()
  try{
    await withEnv({VERCEL_ENV:'production',PL_VISITOR_EXCLUDE_IPS:'198.51.100.7'},async()=>{
      const skip=[{cookies:{pl_staff:'1'}},...[{'x-real-ip':'198.51.100.7'},{dnt:'1'},{'sec-gpc':'1'},{'user-agent':'Googlebot'},
        {origin:'https://evil.example'},{host:'evil.example',origin:'https://evil.example'},{'content-type':'text/plain'},{'content-length':'5000'}].map(h=>({headers:{...page,...h}}))]
      for(const extra of skip)assert.equal((await call({method:'POST',body:visit(),...extra})).status,204)
      assert.equal(s.files.size,0)
      assert.equal((await call({method:'POST',body:visit()})).status,204)
      assert.equal(s.files.size,1)
      const [[name,{opts}]]=s.files
      assert.match(name,/^reading\/production\/20\d\d-\d\d-\d\d\/[0-9a-f-]{36}-1\.json$/)
      assert.deepEqual([opts.access,opts.ttlDays],['private',60])
    })
  }finally{s.restore()}
})
test('저장소가 멈춰도 방문자에게는 같은 답을 준다',async()=>{
  const real=store.put,warn=console.warn;store.put=async()=>{throw Error('down')};console.warn=()=>{}
  try{assert.equal((await call({method:'POST',body:visit(),headers:{...page,'x-real-ip':'203.0.113.10'}})).status,204)}finally{store.put=real;console.warn=warn}
})
test('기록은 사무실에서만 읽고, 방문마다 마지막 것만 센다',async()=>{
  const s=fakeStore()
  try{
    await withEnv({VERCEL_ENV:'production',PL_VISITOR_EXCLUDE_IPS:'198.51.100.7'},async()=>{
      const one=visit(),headers={...page,'x-real-ip':'203.0.113.11'}
      await call({method:'POST',body:one,headers})
      await call({method:'POST',body:{...one,n:2,active:70},headers})
      await call({method:'POST',body:visit(),headers})
      assert.equal((await call({method:'GET'})).status,404)
      const {status,body}=await call({method:'GET',headers:{'x-real-ip':'198.51.100.7'}})
      assert.equal(status,200)
      assert.deepEqual(body.rows.map(r=>r.active).sort(),[12,70])
      assert.equal((await call({method:'GET',headers:{'x-real-ip':'198.51.100.7'},query:{from:'2026-01-01',to:'2026-12-28'}})).status,400)
    })
  }finally{s.restore()}
})
test('한 곳에서 몰아 보내면 더 저장하지 않는다',async()=>{
  const s=fakeStore()
  try{
    await withEnv({VERCEL_ENV:'production'},async()=>{
      for(let i=0;i<30;i++)assert.equal((await call({method:'POST',body:visit(),headers:{...page,'x-real-ip':'203.0.113.12'}})).status,204)
      assert.equal(s.files.size,20)
    })
  }finally{s.restore()}
})

// Runs the page script against a small fake page with a hand-moved clock.
function page_({visible=true,listAt=0}={}){
  let now=1e12;const start=now,on={},sent=[],timers=new Map()
  const doc={cookie:'',visibilityState:visible?'visible':'hidden',documentElement:{scrollHeight:1000},addEventListener:(k,f)=>(on[k]||=[]).push(f)}
  const row={getBoundingClientRect:()=>({top:0,bottom:500,height:100})}
  const ctx={document:doc,location:{hostname:'plurank.com',search:'?utm_source=meta&utm_content=p01'},navigator:{userAgent:'Mobile',sendBeacon:(u,b)=>{sent.push(b.text());return true}},
    crypto:{randomUUID},URLSearchParams,Blob,JSON,Math,Object,Set,Date:{now:()=>now},scrollY:0,innerHeight:600,dialog:{open:false},
    main:{hasAttribute:()=>now-start<listAt,querySelector:()=>null,querySelectorAll:c=>c==='.standing:not(.legend)'?[row]:[]},
    performance:{now:()=>now-start},setInterval:(f,ms)=>{timers.set(f,ms);return f},clearInterval:f=>timers.delete(f),addEventListener:(k,f)=>(on[k]||=[]).push(f)}
  vm.runInNewContext(readFileSync('ai-index/reading.js','utf8'),ctx)
  const fire=k=>(on[k]||[]).forEach(f=>f({}))
  return {run:s=>{for(let i=0;i<s*10;i++){now+=100;fire('scroll');for(const [f,ms] of [...timers])if((now-start)%ms===0)f()}},show:v=>{doc.visibilityState=v?'visible':'hidden';fire('visibilitychange')},
    leave:()=>fire('pagehide'),records:async()=>(await Promise.all(sent)).map(JSON.parse)}
}
test('열리자마자 가려졌다가 다시 보인 화면도 8초를 읽으면 기록이 남는다',async()=>{
  const p=page_();p.run(1);p.show(false);p.show(true);p.run(9)
  const r=await p.records()
  assert.deepEqual(r.map(x=>[x.n,x.first,x.active]),[[1,'hide',1],[2,'hide',8]])
  assert.ok(clean(r[1]))
  assert.equal(clean(r[1]).first,'hide')
})
test('첫 기록을 보낸 까닭과 열릴 때 보였는지를 적는다',async()=>{
  const read=page_();read.run(9);read.show(false)
  assert.deepEqual((await read.records()).map(x=>[x.first,x.opened,x.active]),[['time','visible',8],['time','visible',9]])
  const shut=page_();shut.run(2);shut.leave();shut.show(false)
  assert.deepEqual((await shut.records()).map(x=>x.first),['leave'])
  const hidden=page_({visible:false});hidden.run(20);hidden.leave()
  assert.deepEqual((await hidden.records()).map(x=>[x.first,x.opened,x.active]),[['leave','hidden',0]])
  assert.deepEqual([clean(visit({first:'비밀',opened:'비밀'})).first,clean(visit({first:'비밀',opened:'비밀'})).opened],['',''])
})
test('오래 읽어도 기록은 여섯 번까지만 보낸다',async()=>{
  const p=page_();for(let i=0;i<12;i++){p.run(9);p.show(false);p.show(true)}
  const r=await p.records();assert.equal(r.length,6);assert.ok(r.every(x=>clean(x)))
})
test('순위가 뜬 때와 처음 가려진 때를 적어, 뜨기 전에 나간 방문을 가린다',async()=>{
  const early=page_({listAt:3000});early.run(1);early.show(false)
  assert.deepEqual((await early.records()).map(x=>[x.shown,x.away,x.active]),[[0,1000,0]])
  const seen=page_({listAt:1200});seen.run(2);seen.show(false);seen.show(true);seen.run(1);seen.leave()
  assert.deepEqual((await seen.records()).map(x=>[x.shown,x.away]),[[1200,2000],[1200,2000]])
  assert.deepEqual([clean(visit({shown:1200,away:2000})).shown,clean(visit({shown:-1,away:'비밀'})).shown,clean(visit({shown:-1,away:'비밀'})).away],[1200,0,0])
  const old=clean(visit());assert.deepEqual([old.shown,old.away],[0,0])
})
