import assert from 'node:assert/strict';
import test from 'node:test';
import handler from '../api/contact.js';

const audit = {
  company: 'example.com', url: 'example.com', email: 'audit@example.com',
  name: '테스트 담당자', phone: '+82 10-1234-5678',
  type: 'diagnostic', source: 'plurank-landing-hero-gate',
};

async function submit(body) {
  const res = {
    setHeader() {},
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
  };
  await handler({ method: 'POST', body }, res);
  return res;
}

function notifications(t, ok = true) {
  const previous = process.env.SLACK_WEBHOOK_URL;
  process.env.SLACK_WEBHOOK_URL = 'https://slack.invalid/test';
  t.after(() => {
    if (previous === undefined) delete process.env.SLACK_WEBHOOK_URL;
    else process.env.SLACK_WEBHOOK_URL = previous;
  });
  return t.mock.method(globalThis, 'fetch', async () => ({ ok, status: ok ? 200 : 500, text: async () => 'test response' }));
}

test('seven-day audit rejects missing, malformed, or oversized contact details before dispatch', async (t) => {
  const fetch = notifications(t);
  for (const invalid of [
    { name: '' }, { name: '   ' }, { name: null }, { name: 'x'.repeat(101) },
    { phone: '' }, { phone: '   ' }, { phone: 1012345678 },
    { phone: 'call me' }, { phone: '123' }, { phone: '1234567890123456' },
    { phone: '+82 10-1234-5678 ext 42' },
  ]) {
    const res = await submit({ ...audit, ...invalid });
    assert.equal(res.statusCode, 400, JSON.stringify(invalid));
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test('domestic and international numbers are included in Slack with the contact name', async (t) => {
  const fetch = notifications(t);
  for (const phone of ['010-1234-5678', '+1 (202) 555-0123', '+81 90-1234-5678']) {
    const before = fetch.mock.callCount();
    const res = await submit({ ...audit, phone });
    assert.equal(res.statusCode, 200);
    const [url, options] = fetch.mock.calls[before].arguments;
    assert.equal(url, 'https://slack.invalid/test');
    const payload = JSON.parse(options.body);
    const fields = payload.blocks.flatMap((block) => block.fields || []).map((field) => field.text);
    assert.ok(fields.includes(`*담당자*\n${audit.name}`));
    assert.ok(fields.includes(`*연락처*\n${phone}`));
    assert.ok(fields.includes(`*이메일*\n${audit.email}`));
  }
});

test('attribution and contact details fit Slack section field limits', async (t) => {
  const fetch = notifications(t);
  const res = await submit({ ...audit, persona: 'brand', service: 'audit', request: 'report', slot: 'morning', pageUrl: 'https://plurank.com/', referrer: 'https://example.com/', utm_source: 'test' });
  assert.equal(res.statusCode, 200);
  const payload = JSON.parse(fetch.mock.calls[0].arguments[1].body);
  const sections = payload.blocks.filter((block) => block.fields);
  assert.ok(sections.length > 1);
  assert.ok(sections.every((section) => section.fields.length <= 10));
});

test('other inquiry forms retain their existing required fields', async (t) => {
  notifications(t);
  const res = await submit({ company: 'Example', email: 'audit@example.com', type: 'general' });
  assert.equal(res.statusCode, 200);
});

test('failed notification is not reported as a successful audit request', async (t) => {
  const fetch = notifications(t, false);
  t.mock.method(console, 'error', () => {});
  const res = await submit(audit);
  assert.equal(res.statusCode, 502);
  assert.equal(fetch.mock.callCount(), 1);
});

test('ChatGPT ad inquiries recover campaign tags from their own landing page', async (t) => {
  const fetch = notifications(t);
  for (const [host, expected] of [['www.plurank.com', true], ['example.com', false]]) {
    const pageUrl = 'https://' + host + '/chatgpt-ads?utm_source=naver&utm_campaign=plurank_chatgpt_ads_kr';
    const res = await submit({ company: 'QA', email: 'qa@example.com', type: 'chatgpt-ads', pageUrl });
    assert.equal(res.statusCode, 200);
    const conversion = JSON.parse(fetch.mock.calls.at(-1).arguments[1].body);
    assert.equal(conversion.page, '/chatgpt-ads');
    assert.equal(conversion.utmSource, expected ? 'naver' : '');
    const payload = JSON.parse(fetch.mock.calls.at(-2).arguments[1].body);
    const fields = payload.blocks.flatMap(block => block.fields || []);
    assert.equal(fields.some(f => f.text.includes('utm_source=naver\nutm_campaign=plurank_chatgpt_ads_kr')), expected);
  }
});

test('diagnosis keeps entry tags and omits raw click IDs and unrelated query parameters', async t => {
  const fetch = notifications(t);
  await submit({ ...audit, pageUrl: 'https://www.plurank.com/?gclid=SECRET#diagnosis',
    referrer: 'https://www.plurank.com/geo-agency?private=SECRET',
    landingEntry: { path: '/geo-agency', external: 'www.google.com', clicks: ['gclid', 'SECRET'],
      tags: { utm_source: 'google', utm_campaign: 'geo', other: 'SECRET' } } });
  const slack = fetch.mock.calls[0].arguments[1].body;
  assert.match(slack, /www.google.com/);
  assert.match(slack, /gclid/);
  assert.doesNotMatch(slack, /SECRET/);
  const event = JSON.parse(fetch.mock.calls[1].arguments[1].body);
  assert.equal(event.page, '/geo-agency');
  assert.equal(event.utmSource, 'google');
  assert.equal(event.utmCampaign, 'geo');
});

test('untrusted entry paths fall back to the Plurank page without guessing a paid source', async t => {
  const fetch = notifications(t);
  await submit({ ...audit, pageUrl: 'https://www.plurank.com/tracker/naver-ai-briefing-tracker',
    landingEntry: { path: '//fake', tags: { utm_source: 'naver' } } });
  const event = JSON.parse(fetch.mock.calls[1].arguments[1].body);
  assert.equal(event.utmSource, '');
  assert.equal(event.page, '/tracker/naver-ai-briefing-tracker');
});

test('comparison blog preserves Google entry and selected vertical without labeling ads organic', async t => {
  const fetch = notifications(t);
  for(const clicks of [[],['gclid']]){
    await submit({...audit, pageUrl:'https://www.plurank.com/?sector=hospital#diagnosis',
      landingEntry:{path:'/blog/geo-agency-comparison-2026/',external:'www.google.co.kr',tags:{},clicks}});
    const event=JSON.parse(fetch.mock.calls.at(-1).arguments[1].body);
    assert.equal(event.utmCampaign,'diagnosis_hospital');
    assert.equal(event.utmMedium,clicks.length?'internal':'organic');
    assert.equal(event.page,'/blog/geo-agency-comparison-2026/');
  }
});

test('unranked clinic check needs only a clinic name and phone, and keeps ad attribution', async (t) => {
  const fetch = notifications(t);
  const check = { company: '테스트의원', phone: '010-1234-5678', type: 'diagnostic', source: 'ai-index-check',
    request: '순위에 없는 병원 이름 확인', pageUrl: 'https://plurank.com/ai-index/?hospital=x&utm_source=ig&utm_content=p01' };
  for (const invalid of [{ company: '' }, { company: '   ' }, { company: 'x'.repeat(101) }, { company: { a: 1 } },
    { phone: '' }, { phone: undefined }, { phone: '123' }, { phone: 'call me' }, { email: 'not-an-email' }]) {
    assert.equal((await submit({ ...check, ...invalid })).statusCode, 400, JSON.stringify(invalid));
  }
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal((await submit(check)).statusCode, 200);
  const text = fetch.mock.calls[0].arguments[1].body;
  assert.ok(text.includes('*연락처*\\n010-1234-5678') && text.includes('utm_content=p01') && text.includes('ai-index-check'));
  assert.ok(!text.includes('*이메일*') && !text.includes('hospital=x'));
  const conversion = JSON.parse(fetch.mock.calls[1].arguments[1].body);
  assert.equal(conversion.utmContent, 'p01');
});

test('email stays required for every other form', async (t) => {
  const fetch = notifications(t);
  for (const source of ['', 'plurank-landing-hero-gate', 'direct_mail']) {
    assert.equal((await submit({ ...audit, email: '', source })).statusCode, 400);
  }
  assert.equal((await submit({ ...audit, email: '', type: 'general', source: 'ai-index-check' })).statusCode, 400);
  assert.equal(fetch.mock.callCount(), 0);
});
