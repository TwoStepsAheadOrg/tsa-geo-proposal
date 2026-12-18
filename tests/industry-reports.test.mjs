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
