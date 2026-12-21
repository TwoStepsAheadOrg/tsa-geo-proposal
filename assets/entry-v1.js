// Keep the first observed landing in this tab across internal navigation.
// Only campaign metadata leaves the tab, and only with a submitted lead.
const key = 'plurank.entry.v1';
const ttl = 30 * 60 * 1000;
const tags = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
const clicks = ['gclid', 'wbraid', 'gbraid', 'nclid', 'n_click', 'fbclid', 'msclkid'];

export function captureEntry(win, now = Date.now()) {
  const { pathname, search, origin } = win.location;
  const params = new URLSearchParams(search);
  let from;
  try { from = new URL(win.document.referrer); } catch {}
  const internal = from?.origin === origin;
  const entry = {
    path: pathname,
    external: !internal && /^https?:$/.test(from?.protocol) ? from.hostname : '',
    clicks: clicks.filter(k => params.get(k)),
    tags: Object.fromEntries(tags.filter(k => params.get(k)).map(k => [k, params.get(k).slice(0, 120)])),
  };
  try {
    const old = JSON.parse(win.sessionStorage.getItem(key));
    if (old?.entry && now >= old.time && now - old.time < ttl &&
        (internal || (!from && !entry.clicks.length && !Object.keys(entry.tags).length))) {
      return old.entry;
    }
  } catch {}
  try { win.sessionStorage.setItem(key, JSON.stringify({ time: now, entry })); } catch {}
  return entry;
}

export const landingEntry = typeof window === 'undefined' ? undefined : captureEntry(window);
