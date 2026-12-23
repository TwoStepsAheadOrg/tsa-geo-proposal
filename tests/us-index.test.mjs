import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/clinic.js';

test('해외 지수는 서버에서 확인한 로그인 상태만 전달한다',async t=>{
 process.env.PL_INDEX_KEY='test';
 process.env.PL_US_INDEX_TOKEN='test-bridge';
 let user=null;
 const req={method:'GET',headers:{'x-real-ip':'127.0.0.1','x-us-member':'1'},query:{route:'us-index',mode:'capture',member:'1'},cookies:{}};
 const headers={}
 const res={setHeader(k,v){headers[k]=v},status(n){this.code=n;return this},json(data){this.data=data},end(){}};
 t.mock.method(globalThis,'fetch',async (url,init)=>{
   if(new URL(url).host==='api.plurank.com')return Response.json({user});
   assert.equal(new URL(url).searchParams.has('member'),false);
   assert.equal(init.headers.cookie,undefined);
   return Response.json({member:init.headers['X-US-Member']});
 });
 await handler(req,res);
 assert.equal(res.data.member,'0');
 req.cookies['__Host-pl_index']='x'.repeat(43);
 await handler(req,res);
 assert.equal(res.data.member,'0');
 user='member@example.invalid';
 await handler(req,res);
 assert.equal(res.data.member,'1');
 assert.equal(headers['Cache-Control'],'private, no-store');
});
