import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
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
  for(const bad of [null,[],'x',{},visit({v:'1'}),visit({n:0}),visit({n:5}),visit({n:1.5}),visit({active:-1}),visit({active:99999})])assert.equal(clean(bad),null)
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
