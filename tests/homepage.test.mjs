import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import test from 'node:test';

/**
 * 2026-08-13 랜딩 개편(AI 검색 분석 포지셔닝) + 확장 페이지 기준 산출물 검증.
 * 소스는 plurank_landing 리포이며, 여기서는 배포되는 프리렌더 결과물을 본다.
 */
const read = (p) => readFile(new URL(`../${p}`, import.meta.url), 'utf8');

const html = await read('index.html');
const ko = await read('ko.html');
const en = await read('en/index.html');
const ja = await read('ja/index.html');
const pricing = await read('pricing.html');
const TRACKER_SLUGS = [
  'chatgpt-tracker',
  'naver-ai-briefing-tracker',
  'perplexity-tracker',
  'gemini-tracker',
  'claude-tracker',
  'google-ai-overview-tracker',
];
const trackers = Object.fromEntries(
  await Promise.all(TRACKER_SLUGS.map(async (s) => [s, await read(`tracker/${s}.html`)])),
);

// ── 홈 ──────────────────────────────────────────────
test('히어로가 브랜드 언급까지 매일 측정 메시지를 담고 있다 (2026-12-07)', () => {
  assert.match(html, /AI가 우리 브랜드를 언급할 때까지/);
  assert.match(html, /매일 측정하고 최적화합니다/);
  assert.doesNotMatch(html, /매일 재니까/);
});

test('구 포지셔닝(콘텐츠 발행 도구) 문구가 남아 있지 않다', () => {
  for (const stale of ['다채널 콘텐츠를 발행하는 도구', 'AI 최적화 콘텐츠를 발행', '툰에이전트', 'ToonAgent']) {
    assert.equal(html.includes(stale), false, `잔존 문구: ${stale}`);
  }
});

test('홈에서 상품 체험을 안내하고 가격 비교는 노출하지 않는다', () => {
  // Customer/Problem
  assert.match(html, /id="problem"/);
  assert.match(html, /ChatGPT에 물어보면/);
  assert.match(html, /이런 팀이 씁니다/);
  // Demand — 계약 형태를 명시해 지불 근거를 보인다
  assert.match(html, /연간 엔터프라이즈 계약/);
  assert.match(html, /화이트라벨 재판매/);
  assert.doesNotMatch(html, /id="alternatives"|OtterlyAI Lite|Peec AI Starter/);
  assert.match(html, /체험 대시보드 열기/);
  // Execution — 반복·개선 사이클
  assert.match(html, /모델 재학습·검증/);
});

test('핵심 섹션 앵커가 모두 있다', () => {
  for (const id of ['problem', 'diagnosis', 'metrics', 'features', 'coverage', 'naver', 'prediction', 'method', 'clients', 'contact', 'faq']) {
    assert.match(html, new RegExp(`id="${id}"`), `누락된 섹션: ${id}`);
  }
});

test('예측 모델 수치에 검증 조건이 병기돼 있다', () => {
  assert.match(html, /8\.6%/);
  assert.match(html, /홀드아웃/);
  assert.match(html, /업종·언어·질의 유형에 따라/);
});

test('GEO는 풀네임을 병기한다 (지역 혼동 방지)', () => {
  assert.match(html, /GEO\(생성형 엔진 최적화\)/);
});

test('고객사는 기공개 실명만 노출한다', () => {
  assert.match(html, /어센트코리아/);
  for (const secret of ['라움', 'raum-clinic', '삼성']) {
    assert.equal(html.includes(secret), false, `노출되면 안 되는 값: ${secret}`);
  }
});

test('본점 주소는 마포구 월드컵북로 396이다 (소스 재빌드로 옛 주소가 되살아나지 않게)', () => {
  for (const [name, doc] of Object.entries({ index: html, pricing, ...trackers })) {
    assert.match(doc, /마포구 월드컵북로 396/, `${name}: 새 주소 누락`);
  }
  for (const [name, doc] of Object.entries({ index: html, en, ja, pricing, ...trackers })) {
    for (const old of ['압구정로', 'Apgujeong', '狎鴎亭', '양화로 186', 'Yanghwa-ro', '楊花路']) {
      assert.equal(doc.includes(old), false, `${name}: 옛 주소 잔존(${old})`);
    }
  }
});

test('법인 정보와 통신판매업신고가 푸터에 있다', () => {
  assert.match(html, /주식회사 투스텝스어헤드/);
  assert.match(html, /319-87-03770/);
  assert.match(html, /2025-서울강남-05963/);
});

test('ko.html이 index.html과 동일하다', () => {
  assert.equal(ko, html);
});

// ── 다국어 ──────────────────────────────────────────
test('EN/JA가 각자 언어로 렌더된다', () => {
  assert.match(en, /<html lang="en"/);
  assert.match(en, /Until AI mentions your brand/);
  assert.match(ja, /<html lang="ja"/);
  assert.match(ja, /AIがブランドに言及するまで/);
});

test('EN/JA는 최신 사례와 요금제로 연결하고 이전 가격 비교는 노출하지 않는다', () => {
  for (const [name, doc] of [['en', en], ['ja', ja]]) {
    assert.match(doc, /id="problem"/, `${name}: problem 누락`);
    assert.doesNotMatch(doc, /id="alternatives"|KRW 5M|500万ウォン/);
    assert.ok(doc.includes('href="/'+name+'/pricing"'));
    assert.match(doc, /id="case"/);
    assert.match(doc, /class="site-language"/);
  }
});

test('언어별 canonical이 자기 URL이다', () => {
  assert.match(html, /<link rel="canonical" href="https:\/\/www\.plurank\.com\/">/);
  assert.match(en, /<link rel="canonical" href="https:\/\/www\.plurank\.com\/en">/);
  assert.match(ja, /<link rel="canonical" href="https:\/\/www\.plurank\.com\/ja">/);
});

// ── 요금제 ──────────────────────────────────────────
test('월 구독 3종 및 별도 서비스 가격을 안내한다', () => {
  for (const [name, price] of [
    ['Starter', '99,000원'], ['Growth', '299,000원'], ['Pro', '499,000원'],
    ['인블로그 콘텐츠', '300만원'],
    ['홈페이지 구축', '200만원'],
    ['ChatGPT 광고 파일럿', '200만원'],
    ['ChatGPT 광고 운영', '매체비의 15%'],
  ]) {
    assert.match(pricing, new RegExp(name), `상품 누락: ${name}`);
    assert.match(pricing, new RegExp(price), `금액 누락: ${price}`);
  }
  assert.doesNotMatch(pricing, /정상가 월 100만원|6개월 계약 500만원/);
  assert.match(pricing, /월 20편 · 편당 15만원/);
  assert.match(pricing, /150만원/);
  for (const marker of ['무료 진단 신청','450','2,250','6,300','Claude','DeepSeek','매일 자동 수집']) assert.ok(pricing.includes(marker), marker);
  assert.match(pricing, /네이버 AI 브리핑/);
});

test('예전 셀프 구독 요금이 남지 않았다', () => {
  for (const old of ['스타터', '그로스', 'GEO 베이직', 'GEO 플러스', '49만원', '129만원', '149만원', '349만원', '240만원', '490만원']) {
    assert.equal(pricing.includes(old), false, `예전 요금 잔존: ${old}`);
  }
});

test('요금제 근거 문서의 내부 정보가 랜딩에 새지 않았다', () => {
  for (const internal of ['내부 하한', '리셀 할인', '가격 책정 근거', '마진이 남지', '450만', '워크스페이스 추가당']) {
    assert.equal(pricing.includes(internal), false, `내부 정보 노출: ${internal}`);
  }
});

// ── 엔진별 트래커 ───────────────────────────────────
test('트래커 6종이 모두 생성됐고 canonical이 각자 URL이다', () => {
  for (const slug of TRACKER_SLUGS) {
    const doc = trackers[slug];
    assert.match(doc, new RegExp(`<link rel="canonical" href="https://www\\.plurank\\.com/tracker/${slug}">`), slug);
  }
});

test('트래커는 템플릿 복제가 아니라 엔진별 고유 내용이다', () => {
  const h1s = TRACKER_SLUGS.map((s) => (trackers[s].match(/<h1[^>]*>(.*?)<\/h1>/s) || [])[1] || s);
  assert.equal(new Set(h1s).size, TRACKER_SLUGS.length, '중복된 H1이 있습니다');
  assert.match(trackers['naver-ai-briefing-tracker'], /네이버/);
  assert.match(trackers['chatgpt-tracker'], /ChatGPT/);
});

test('플랫폼별 비교는 네이버 미표시와 실제 답변을 구분하고 출처를 연결한다', async () => {
  const blog = await read('blog/plurank-geo-monitoring/index.html');
  const service = await read('geo-agency.html');
  for (const slug of TRACKER_SLUGS) {
    for (const page of [blog, service]) assert.ok(page.includes(`href="/tracker/${slug}"`), slug);
    assert.ok(trackers[slug].includes('href="/industries/hospital#agency-study"'), slug);
  }
  assert.match(trackers['naver-ai-briefing-tracker'], /미표시/);
  assert.match(trackers['naver-ai-briefing-tracker'], /언급률을 계산할 수 없습니다/);
});

// ── 공통 ────────────────────────────────────────────
test('전 페이지에 구조화 데이터 3종이 들어 있다 (peec.ai 결함 공략)', () => {
  const all = { index: html, en, ja, pricing, ...trackers };
  for (const [name, doc] of Object.entries(all)) {
    assert.match(doc, /"@type":\s*"Organization"/, `${name}: Organization 누락`);
    assert.match(doc, /"@type":\s*"SoftwareApplication"/, `${name}: SoftwareApplication 누락`);
    assert.match(doc, /"@type":\s*"FAQPage"/, `${name}: FAQPage 누락`);
  }
});

test('전 페이지에 트래킹이 보존돼 있다', () => {
  for (const [name, doc] of Object.entries({ index: html, en, ja, pricing, ...trackers })) {
    assert.match(doc, /AW-18267771264/, `${name}: gtag 누락`);
    assert.match(doc, /_vercel\/insights\/script\.js/, `${name}: insights 누락`);
  }
});

test('GEO 대행과 트래커는 자체 진단 폼으로, 요금제는 홈으로 이동한다', async () => {
  assert.match(pricing, /href="\/#diagnosis"/);
  assert.doesNotMatch(pricing, /href="#[a-z]+"/);
  const agency = await read('geo-agency.html');
  for (const [name, doc] of Object.entries({ agency, ...trackers })) {
    assert.equal(doc.match(/id="diagnosis"/g)?.length, 1, name);
    assert.ok(doc.match(/href="#diagnosis"/g)?.length >= 3, name);
    assert.match(doc, /id="diagnosis"[^]*?<form /);
    for (const [, id] of doc.matchAll(/href="#([a-z-]+)"/g)) {
      assert.ok(doc.includes(`id="${id}"`), name + ' #' + id);
    }
  }
});

test('홈은 순수 해시 앵커를 유지한다 (같은 페이지 스크롤)', () => {
  assert.match(html, /id="metrics"/);
  assert.match(html, /class="pl-nav__index" type="button" aria-expanded="false"/);
  assert.ok(html.includes('class="indexMenu__entry" href="/ai-index/us?via=header"'));
  assert.match(html, /class="indexMenu__entry" href="\/ai-index\/\?via=header"/);
  for (const a of ['/demo/', '/geo-agency', '/pricing', '#diagnosis', '#contact']) {
    assert.match(html, new RegExp(`href="${a}"`), `홈 앵커 누락: ${a}`);
  }
});

// ── ChatGPT 퍼포먼스 광고 (2026-11-25) ──────────────
test('ChatGPT 광고 페이지가 있고 홈 히어로에서 바로 간다', async () => {
  const gpt = await read('chatgpt-ads.html');
  assert.match(gpt, /<title>ChatGPT 퍼포먼스 광고 \| Plurank<\/title>/);
  assert.match(gpt, /rel="canonical" href="https:\/\/www\.plurank\.com\/chatgpt-ads"/);
  for (const id of ['where', 'why', 'how', 'cases', 'honest', 'channels', 'gpt-contact', 'faq']) {
    assert.match(gpt, new RegExp(`id="${id}"`), `누락된 섹션: ${id}`);
  }
  assert.match(gpt, /"@type": "FAQPage"/);
  assert.match(html, /class="pl-hero__ad" href="\/chatgpt-ads"/);
  assert.match(html, /href="\/chatgpt-ads">ChatGPT 광고 보기/);
});

test('ChatGPT 광고 페이지 v2: 설명 그림, 인포그래픽, 사례 로고', async () => {
  const gpt = await read('chatgpt-ads.html');
  for (const cls of ['pl-gpt-chat', 'pl-gpt-map', 'pl-gpt-steps', 'pl-gpt-roas']) {
    assert.match(gpt, new RegExp(`class="[^"]*${cls}`), `누락된 그림: ${cls}`);
  }
  const logos = [...gpt.matchAll(/src="(\/logos\/cases\/[^"]+\.png)"/g)].map((m) => m[1]);
  assert.ok(new Set(logos).size >= 8, `사례 로고 수: ${new Set(logos).size}`);
  for (const src of new Set(logos)) {
    const st = await stat(new URL(`..${src}`, import.meta.url));
    assert.ok(st.size > 0, `로고 파일 없음: ${src}`);
  }
  assert.doesNotMatch(gpt, /싸서가 아니라|솔직하게/);
});

test('ChatGPT 광고 페이지: 히어로 배경 선과 설명 영상', async () => {
  const gpt = await read('chatgpt-ads.html');
  assert.match(gpt, /class="pl-gpt-flow"/);
  assert.match(gpt, /id="video"/);
  assert.match(gpt, /poster="\/video\/gptads-explainer-poster\.jpg"/);
  for (const f of ['video/gptads-explainer.mp4', 'video/gptads-explainer-poster.jpg']) {
    const st = await stat(new URL(`../${f}`, import.meta.url));
    assert.ok(st.size > 10_000 && st.size < 3_000_000, `${f} 크기 ${st.size}`);
  }
});

test('All localized pages keep canonical, alternate links and a language selector', async () => {
  const pages = ['', 'pricing', 'geo-agency', 'chatgpt-ads', 'industries/hospital', 'industries/law-firm',
    ...['chatgpt','gemini','claude','perplexity','google-ai-overview','naver-ai-briefing'].map(ai=>'tracker/'+ai+'-tracker')];
  for (const lang of ['ko','en','ja']) {
    for (const page of pages) {
      const prefix = lang === 'ko' ? '' : lang+'/';
      const path = prefix+(page || 'index')+'.html';
      const doc = await readFile(new URL('../'+path,import.meta.url),'utf8');
      const route = (prefix+page).replace(/\/$/,'');
      assert.ok(doc.includes('rel="canonical" href="https://www.plurank.com/'+route+'"'),path);
      for (const locale of ['ko','en','ja']) assert.ok(doc.includes('hreflang="'+locale+'"'),path);
      assert.match(doc,/class="site-language"/);
      assert.doesNotMatch(doc,/undefined<|>NaN/);
      if (!page) assert.match(doc,/9\.4%/);
    }
  }
});
