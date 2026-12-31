import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
for (const [route, prices] of Object.entries({pricing:[99000,299000,499000], 'industries/hospital':[99000], 'industries/law-firm':[99000,499000],'geo-agency':[99000]})) {
  test('domestic monthly fees and public copy agree on '+route,()=>{
    const html=readFileSync(route+'.html','utf8')
    const data=Array.from(html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),m=>JSON.parse(m[1]))
    const {offers}=data.find(s=>s.offers)
    assert.deepEqual(offers.map(o=>+o.price),prices)
    for (const o of offers) {
      assert.equal(o.priceCurrency,'KRW')
      assert.equal(o.priceSpecification.price,o.price)
      assert.equal(o.priceSpecification.unitCode,'MON')
      assert.ok(html.split('<body>')[1].includes(Number(o.price).toLocaleString('ko-KR')+'원'))
    }
    assert.doesNotMatch(html,/6개월.{0,18}(500\s*만|5,?000,?000)/)
  })
}
