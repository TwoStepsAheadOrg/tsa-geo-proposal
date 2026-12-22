import test from 'node:test'
import assert from 'node:assert/strict'
import {visitorHeaders} from '../api/_lib/visitor.js'
import handler from '../api/clinic.js'
import {randomUUID} from 'node:crypto'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'

test('only pseudonymous ids for eligible browsers',()=>{
  const req={cookies:{'__Host-pl_vis':randomUUID()},headers:{'x-vercel-ip-country':'KR'}}
  const h=visitorHeaders(req,'test')
  assert.match(h['X-Pl-Visitor'],/^[0-9a-f]{64}$/)
  assert.equal(h['X-Pl-Country'],'KR')
  for(const headers of [{dnt:'1'},{'sec-gpc':'1'},{'user-agent':'Googlebot'}])
    assert.deepEqual(visitorHeaders({...req,headers},'test'),{})
  req.cookies.pl_staff='1'
  assert.deepEqual(visitorHeaders(req,'test'),{})
})
test('browser cannot call server conversion route',async()=>{
  const before=process.env.PL_INDEX_KEY
  try{
    process.env.PL_INDEX_KEY='test'
    await handler({query:{route:'contact-success'},method:'POST'},{setHeader(){},status(n){assert.equal(n,404);return {end(){}}}})
  }finally{if(before===undefined)delete process.env.PL_INDEX_KEY;else process.env.PL_INDEX_KEY=before}
})
test('no typed query or referrer path sent and filters are not views',()=>{
  const sent=[]
  const ctx={document:{referrer:'https://chatgpt.com/c/private',cookie:''},navigator:{language:'ko-KR'},
    location:{hostname:'plurank.com',pathname:'/ai-index/',search:'?q=private'},crypto:{randomUUID},
    window:{},URL,URLSearchParams,history:{pushState(){},replaceState(){}},queueMicrotask:f=>f(),addEventListener(){},
    fetch:async(_,opts)=>sent.push(JSON.parse(opts.body))}
  vm.runInNewContext(readFileSync('visitors.js','utf8'),ctx)
  ctx.location.search='?model=1'
  ctx.history.pushState()
  ctx.location.search='?clinic=private'
  ctx.history.pushState()
  assert.deepEqual(sent.map(r=>r.page),['index','detail'])
  assert.equal(sent[0].channel,'ChatGPT')
  assert.ok(!JSON.stringify(sent).includes('private'))
})

test('office visits and conversions excluded without dropping business requests',async t=>{
  const env={...process.env}
  process.env.PL_INDEX_KEY='test'
  process.env.PL_VISITOR_EXCLUDE_IPS='192.0.2.1, 192.0.2.2'
  t.after(()=>{for(const k of ['PL_INDEX_KEY','PL_VISITOR_EXCLUDE_IPS']){
    if(env[k]===undefined)delete process.env[k];else process.env[k]=env[k]
  }})
  const headers={host:'plurank.com',origin:'https://plurank.com','content-type':'application/json','x-real-ip':'::ffff:192.0.2.2'}
  const req={method:'POST',cookies:{'__Host-pl_vis':randomUUID()},headers,body:{sid:randomUUID(),interest:'test'}}
  const requests=[]
  t.mock.method(globalThis,'fetch',async(url,options)=>{requests.push(options);return new Response('{}')})
  let code
  const res={setHeader(){},status(n){code=n;return this},end(){}}
  const {contactRecorded}=await import('../api/_lib/visitor.js')
  await contactRecorded(req,'diagnostic')
  for(const route of ['traffic','event']){
    await handler({...req,query:{route}},res)
    assert.equal(code,204)
  }
  assert.equal(requests.length,0)
  await handler({...req,query:{route:'join'}},res)
  assert.equal(code,200)
  assert.deepEqual(JSON.parse(requests[0].body),{interest:'test'})
  assert.equal(requests[0].headers['X-Pl-Visitor'],undefined)
  headers['x-real-ip']='192.0.2.21'
  headers['x-forwarded-for']='192.0.2.1'
  await handler({...req,query:{route:'join'}},res)
  assert.deepEqual(JSON.parse(requests[1].body),req.body)
  assert.ok(requests[1].headers['X-Pl-Visitor'])
})
