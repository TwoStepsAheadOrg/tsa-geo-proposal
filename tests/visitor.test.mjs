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
