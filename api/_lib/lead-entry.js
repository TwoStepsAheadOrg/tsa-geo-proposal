const origins = new Set(['https://plurank.com', 'https://www.plurank.com']);
const clickKeys = ['gclid', 'gbraid', 'wbraid', 'nclid', 'n_click', 'fbclid', 'msclkid'];
const tagKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

export function displayUrl(value) {
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol)) return '';
    if (!origins.has(url.origin)) return url.origin;
    return (url.origin + url.pathname + (/^#[a-z-]+$/i.test(url.hash) ? url.hash : '')).slice(0, 300);
  } catch { return ''; }
}

export function leadEntry(pageUrl, entry) {
  let url;
  try { url = new URL(pageUrl); } catch { return {}; }
  if (!origins.has(url.origin)) return {};
  const valid = typeof entry?.path === 'string' && /^\/(?!\/)[a-z0-9/_-]{0,200}$/i.test(entry.path);
  const path = valid ? entry.path : url.pathname;
  const external = valid && typeof entry.external === 'string' && /^[a-z0-9.-]{1,253}$/i.test(entry.external)
    ? entry.external : '';
  const clicks = clickKeys.filter(k => valid ? Array.isArray(entry.clicks) && entry.clicks.includes(k) : url.searchParams.get(k));
  const tags = new URLSearchParams();
  for (const key of tagKeys) {
    const val = valid ? entry.tags?.[key] : url.searchParams.get(key);
    if (typeof val === 'string' && val) tags.set(key, val.replace(/[<>\r\n]/g, '').slice(0, 120));
  }
  return { path, external, clicks, tags, observed: valid };
}
