import {contactRecorded} from './_lib/visitor.js';
import { displayUrl, leadEntry } from './_lib/lead-entry.js';
// Vercel Serverless Function: /api/contact
// Receives form submissions from Plurank (Hero modal & #contact section)
// and posts to Slack via Incoming Webhook.
// Required env var: SLACK_WEBHOOK_URL

const TYPE_LABELS = {
  'demo':          { emoji: '🤝', title: '데모 신청' },
  'brand-brochure': { emoji: '🎯', title: '브랜드 Full 스펙 마케팅 소개서 요청' },
  'instatoon-consulting': { emoji: '🎨', title: '인스타툰 제작 상담' },
  'shorts-consulting': { emoji: '🎬', title: '쇼츠·릴스 영상화 상담' },
  'agency-brochure': { emoji: '📊', title: '에이전시 GEO 데이터 제휴 소개서 요청' },
  'agency-demo':   { emoji: '🤝', title: '에이전시 데모 요청' },
  'data-catalog':  { emoji: '📊', title: '데이터 카탈로그 문의' },
  'api-key':       { emoji: '🔑', title: 'API Key 요청' },
  'diagnostic':    { emoji: '🎯', title: '무료 진단 신청' },
  'chatgpt-ads':   { emoji: '💬', title: 'ChatGPT 광고 상담 신청' },
  'toon-agent-consulting': { emoji: '🎨', title: 'Toon Agent 제작 상담' },
  'general':       { emoji: '✉️', title: '일반 문의' },
};

const PERSONA_LABELS = {
  'agency':  '🏢 마케팅 에이전시',
  'brand':   '🎯 브랜드 인하우스 (마케팅 담당자)',
  'developer': '⚙️ 개발자 / AI 엔지니어',
  'other':   '기타',
};

export default async function handler(req, res) {
  // Allow cross-origin lead submissions (e.g. toonagent.co.kr standalone landing).
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = (req.body && typeof req.body === 'object') ? req.body : {};
  const {
    company,
    url = '',
    email,
    message = '',
    source = '',
    type = 'diagnostic',
    name = '',
    phone = '',
    persona = '',
    slot = '',
    service = '',
    request = '',
    pageUrl = '',
    referrer = '',
    utm_source = '',
    utm_medium = '',
    utm_campaign = '',
    utm_content = '',
    utm_term = '',
    plurank_offer = '',
    creative_type = '',
    industry = '',
  } = body;

  // The unranked-clinic check on /ai-index/ asks only for a clinic name and a phone number.
  const phoneOnly = type === 'diagnostic' && source === 'ai-index-check';

  if (!company || (!email && !phoneOnly)) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  if (phoneOnly && (typeof company !== 'string' || !company.trim() || company.length > 100)) {
    return res.status(400).json({ error: 'Missing or invalid contact details' });
  }

  if ((email || !phoneOnly) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Invalid email format' });
  }

  // The seven-day audit form requires contact details; other inquiry forms keep their contract.
  if (phoneOnly || (type === 'diagnostic' && source === 'plurank-landing-hero-gate')) {
    if ((!phoneOnly && (typeof name !== 'string' || !name.trim() || name.trim().length > 100)) ||
        typeof phone !== 'string' || !phone.trim()) {
      return res.status(400).json({ error: 'Missing or invalid contact details' });
    }
    const digits = phone.replace(/\D/g, '').length;
    if (phone.length > 40 || !/^\+?[0-9\s().-]+$/.test(phone.trim()) || digits < 8 || digits > 15) {
      return res.status(400).json({ error: 'Invalid phone format' });
    }
  }

  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) {
    return res.status(500).json({ error: 'Notification channel not configured' });
  }

  const t = TYPE_LABELS[type] || TYPE_LABELS.general;

  const submittedAt = new Date().toLocaleString('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  });

  const fields = [];
  if (persona && PERSONA_LABELS[persona]) {
    fields.push({ type: 'mrkdwn', text: `*신청자 유형*\n${PERSONA_LABELS[persona]}` });
  }
  fields.push({ type: 'mrkdwn', text: `*회사명*\n${company}` });
  if (email) fields.push({ type: 'mrkdwn', text: `*이메일*\n${email}` });
  if (name)  fields.push({ type: 'mrkdwn', text: `*담당자*\n${name}` });
  if (typeof phone === 'string' && phone.trim()) fields.push({ type: 'mrkdwn', text: `*연락처*\n${phone.trim()}` });
  if (url)   fields.push({ type: 'mrkdwn', text: `*URL / 도메인*\n${url}` });
  if (service) fields.push({ type: 'mrkdwn', text: `*관심 서비스*\n${service}` });
  if (request) fields.push({ type: 'mrkdwn', text: `*요청 자료*\n${request}` });
  if (slot)  fields.push({ type: 'mrkdwn', text: `*희망 미팅 시간*\n${slot}` });
  if (displayUrl(pageUrl)) fields.push({ type: 'mrkdwn', text: `*접수 페이지*\n${displayUrl(pageUrl)}` });
  if (displayUrl(referrer)) fields.push({ type: 'mrkdwn', text: `*이전 페이지*\n${displayUrl(referrer)}` });

  const first = leadEntry(pageUrl, body.landingEntry);
  const landingTags = first.tags || new URLSearchParams();
  if (first.observed) {
    fields.push({ type: 'plain_text', text: `첫 관측 페이지\n${first.path}\n외부 출처 · ${first.external || '확인 불가'}` });
  }
  if (first.clicks?.length) {
    fields.push({ type: 'plain_text', text: `광고 클릭 매개변수\n${first.clicks.join(', ')}` });
  }
  const campaignTags = {
    utm_source: utm_source || landingTags.get('utm_source') || '',
    utm_medium: utm_medium || landingTags.get('utm_medium') || '',
    utm_campaign: utm_campaign || landingTags.get('utm_campaign') || '',
    utm_content: utm_content || landingTags.get('utm_content') || '',
    utm_term: utm_term || landingTags.get('utm_term') || '',
  };
  const fromSearch = first.observed && !first.clicks.length && !landingTags.size &&
    !Object.values(campaignTags).some(Boolean) && /^(?:www\.)?google\.(?:com|co\.kr)$/i.test(first.external);
  let sector = '';
  try {
    const target = new URL(pageUrl);
    const chosen = target.searchParams.get('sector');
    if (target.origin === 'https://www.plurank.com' && target.pathname === '/' &&
        target.hash === '#diagnosis' && first.path === '/blog/geo-agency-comparison-2026/' &&
        ['hospital','law-firm'].includes(chosen)) sector = chosen;
  } catch {}
  if (sector) fields.push({type:'plain_text',text:'진단 업종 · '+(sector === 'hospital'?'병원':'법무법인')});
  const campaignFields = [
    ...Object.entries(campaignTags),
    ['plurank_offer', plurank_offer],
    ['creative_type', creative_type],
    ['industry', industry],
  ].filter(([, value]) => value);
  if (campaignFields.length) {
    fields.push({
      type: 'mrkdwn',
      text: `*광고 추적값*\n${campaignFields.map(([key, value]) => `${key}=${String(value).slice(0, 160)}`).join('\n')}`,
    });
  }
  fields.push({ type: 'mrkdwn', text: `*신청 시각*\n${submittedAt} KST` });

  const blocks = [
    {
      type: 'header',
      text: { type: 'plain_text', text: `${t.emoji} Plurank · ${t.title}`, emoji: true },
    },
    // Slack limits each section to ten fields, including attribution details.
    ...Array.from({ length: Math.ceil(fields.length / 10) }, (_, i) => ({
      type: 'section', fields: fields.slice(i * 10, (i + 1) * 10),
    })),
  ];

  if (message) {
    blocks.push({
      type: 'section',
      text: { type: 'mrkdwn', text: `*문의 내용*\n${message.slice(0, 1800)}` },
    });
  }

  blocks.push({
    type: 'context',
    elements: [
      { type: 'mrkdwn', text: `plurank.com · type: \`${type}\`${source ? ` · ${source}` : ''}` },
    ],
  });

  const slackPayload = {
    text: `${t.emoji} Plurank ${t.title} — ${company}`,
    blocks,
  };

  try {
    const slackRes = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(slackPayload),
    });

    if (!slackRes.ok) {
      const txt = await slackRes.text();
      console.error('Slack webhook error:', slackRes.status, txt);
      return res.status(502).json({ error: 'Notification dispatch failed' });
    }

    // 광고 랜딩 퍼널: 전환(상담)을 plurank-server로 forward (best-effort — 실패해도 리드 접수는 성공 처리)
    try {
      await fetch('https://api.plurank.com/api/plurank/track/landing-conversion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          page: body.page || first.path || (type === 'chatgpt-ads' ? '/chatgpt-ads' : source ? '/' + source.replace(/^\/+/, '') : ''),
          visitorId: body.visitorId || '',
          utmSource: body.utmSource || campaignTags.utm_source || (fromSearch ? 'google' : sector ? 'blog' : ''),
          utmMedium: body.utmMedium || campaignTags.utm_medium || (fromSearch ? 'organic' : sector ? 'internal' : ''),
          utmCampaign: body.utmCampaign || campaignTags.utm_campaign || (sector ? 'diagnosis_'+sector : ''),
          utmContent: body.utmContent || campaignTags.utm_content,
          utmTerm: body.utmTerm || campaignTags.utm_term,
          fbclid: body.fbclid || '',
          convType: type || '',
        }),
      });
    } catch (e) {
      console.error('landing-conversion forward failed:', e && e.message);
    }

    await contactRecorded(req,type);
    res.setHeader('Server-Timing','mw_intake');
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('Notification error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
