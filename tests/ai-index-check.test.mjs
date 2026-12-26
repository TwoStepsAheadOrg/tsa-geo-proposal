import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'

function page(data){
  const listeners={}
  const ctx={URLSearchParams,location:{search:'',href:'https://plurank.com/ai-index/'},
    sessionStorage:{getItem:()=>null,setItem(){}},document:{addEventListener:(k,f)=>{listeners[k]=f}},
    html:v=>String(v).replace(/[&<>"']/g,k=>'&#'+k.charCodeAt(0)+';'),btn:(t,a)=>'<button data-action="'+a+'">'+t+'</button>',data}
  vm.runInNewContext(readFileSync('ai-index/leads.js','utf8'),ctx)
  return {ctx,listeners}
}
const data={total:226,table:Array(175).fill({}),end:'2026-12-21',registry:{unmatched:161},user:null,report:null}

test('순위에 없는 병원은 화면이 아는 사실만 듣고 보류된 이름이 있다는 것도 안다',()=>{
  const text=page(data).ctx.unrankedResult('<b>가상의원')
  for(const part of ['226건','175곳','12월 21일','161개','&#60;b&#62;가상의원'])assert.ok(text.includes(part),part)
  assert.ok(!/0건|0회|<b>/.test(text))
})
test('신청 칸은 병원명, 연락처, 동의뿐이고 가입한 회원은 원래 진단을 쓴다',()=>{
  const names=s=>[...s.matchAll(/<input name="(\w+)"/g)].map(m=>m[1])
  assert.deepEqual(names(page(data).ctx.noMatch('가상의원')),['company','phone','privacy'])
  const member=page({...data,user:'a'}).ctx.noMatch('가상의원')
  assert.deepEqual(names(member),[])
  assert.ok(member.includes('data-action="diagnose"'))
})
test('우편과 미국 지수 페이지에서 leads.js를 불러도 오류가 없고 다른 양식은 가로채지 않는다',()=>{
  const {listeners}=page(undefined)
  let stopped=false
  listeners.submit({target:{closest:()=>null},preventDefault(){stopped=true}})
  assert.equal(stopped,false)
})
