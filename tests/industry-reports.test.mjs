import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import middleware from '../middleware.js';

test('comparison URL redirects once with query intact', () => {
  const base = 'https://www.plurank.com/blog/geo-agency-comparison-2026';
  for (const method of ['GET', 'HEAD']) {
    const response = middleware(new Request(base + '?utm_source=qa', {method}));
    assert.equal(response.status, 308);
    assert.equal(response.headers.get('location'), base + '/?utm_source=qa');
    assert.equal(middleware(new Request(base + '/', {method})), undefined);
    assert.equal(middleware(new Request(base + '/en', {method})), undefined);
  }
});

for (const [industry, valid, mentioned, cited] of [['hospital', 8, 0, 1], ['law-firm', 9, 1, 2]]) {
  test(industry + ' CSV matches the public report', async () => {
    const html = await readFile('industries/' + industry + '.html', 'utf8');
    const path = 'reports/' + industry + '-20261218.csv';
    assert.ok(html.includes('/' + path) && html.includes('id="report"'));
    const csv = await readFile(path, 'utf8');
    const rows = csv.trim().split(/\r?\n/).slice(1).map(r => r.slice(1,-1).split('","'));
    assert.equal(rows.length, 10);
    assert.equal(rows.filter(r => r[4] === '표시').length, valid);
    assert.equal(rows.filter(r => r[5] === '1').length, mentioned);
    assert.equal(rows.filter(r => r[6] === '1' && r[7]).length, cited);
    assert.equal(rows[4][7], 'https://www.plurank.com/blog/geo-agency-comparison-2026/');
    for (const row of rows) {
      assert.ok(html.includes(row[2]));
      if (row[4] === '미표시') assert.deepEqual(row.slice(5), ['', '', '']);
    }
  });
}

test('hospital scope is distinct from dated, first-party observations', async () => {
  const html=await readFile('industries/hospital.html','utf8');
  const csv=await readFile('reports/hospital-agency-20261221.csv','utf8');
  const page=await readFile('blog/geo-agency-comparison-2026/index.html','utf8');
  const rows=csv.trim().split(/\r?\n/).slice(1).map(l=>l.split(','));
  assert.equal(rows.length,12);
  assert.equal(new Set(rows.map(r=>r[0]+r[1])).size,12);
  assert.equal(rows.filter(r=>r[3]==='1').length,0);
  assert.equal(rows.filter(r=>r[4]==='1'&&r[5].endsWith('/geo-agency-comparison-2026/')).length,4);
  for (const s of [html,page]) assert.ok(s.includes('/reports/hospital-agency-20261221.csv'));
  for (const marker of ['id="weekly-example"', 'id="deliverables"', '6개월 계약 500만원', '개선 작업은 별도 계약','"@type": "Service"']) assert.ok(html.includes(marker),marker);
  assert.ok(!(await readFile('industries/law-firm.html','utf8')).includes('id="deliverables"'));
});
