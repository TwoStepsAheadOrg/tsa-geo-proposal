import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// api.plurank.com runs in Seoul. From the default region (iad1) every proxied call crossed the Pacific twice, 1.2-2.1s.
test('함수는 서울 서버 옆(icn1)에서 돈다',()=>{
  assert.deepEqual(JSON.parse(readFileSync('vercel.json','utf8')).regions,['icn1'])
})
