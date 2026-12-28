import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'

const source=readFileSync('ai-index/market.js','utf8').match(/function shell\(p\)\{[\s\S]*?\n\}\n/)[0]
const shell=vm.runInNewContext(source+';shell')
const at=q=>shell(new URLSearchParams(q))

test('순위를 기다리는 동안 제목과 검색 칸이 먼저 보이고 눌리지 않는다',()=>{
  for(const q of ['','utm_source=meta&utm_content=p01','list=1']){
    assert.match(at(q),/강남 피부과 AI 검색 순위/)
    assert.match(at(q),/<form class="search" id="search" inert>/)
  }
  assert.ok(!/\d+(곳|개|건)/.test(at('')),'집계 숫자를 미리 적지 않는다')
})
test('병원, 검색 결과, 내 병원 화면에는 순위 제목이 스치지 않는다',()=>{
  for(const q of ['clinic=a','hospital=1','q=a','mine=1','clinic=a&saved=1','research=info'])assert.equal(at(q),'')
})
