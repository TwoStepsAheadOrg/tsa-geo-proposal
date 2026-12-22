import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/clinic.js';

test('공홈은 최신 전체 순위 수만 익명으로 반환한다', async t => {
  const key = process.env.PL_INDEX_KEY;
  process.env.PL_INDEX_KEY = 'test';
  t.after(() => { if (key === undefined) delete process.env.PL_INDEX_KEY; else process.env.PL_INDEX_KEY = key; });
  const req = {method:'GET', query:{route:'count',days:30}, headers:{'x-real-ip':'127.0.0.1'}, cookies:{'__Host-pl_index':'a'.repeat(43)}};
  let result;
  const res = {setHeader(){}, status(code){this.code=code;return this}, json(value){result=value}, end(){}};
  let payload;
  const upstream = t.mock.method(globalThis,'fetch',async () => Response.json(payload));
  for(const n of [0,2,181]) {
    payload={table:Array(n).fill({name:'test'}),user:'private'};
    await handler(req,res);
    assert.equal(res.code,200);
    assert.deepEqual(result,{count:n});
  }
  const [url,init]=upstream.mock.calls[0].arguments;
  assert.equal(new URL(url).searchParams.get('days'),'1');
  assert.equal(init.headers.cookie,undefined);
  payload={};
  await handler(req,res);
  assert.equal(res.code,502);
});
