import { landingEntry as entry } from './entry-v1.js';
// Aggregate only the two predefined buttons. No form data, visitor IDs or URL parameters.
if (location.pathname === '/blog/geo-agency-comparison-2026/' && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1') {
  const google = /^(?:www\.)?google\.(?:com|co\.kr)$/i.test(entry?.external || '') &&
    !entry.clicks.length && !Object.keys(entry.tags).length;
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a');
    if (!link || link.origin !== location.origin || link.pathname !== '/' || link.hash !== '#diagnosis') return;
    const sector = new URL(link.href).searchParams.get('sector');
    if (!['hospital','law-firm'].includes(sector)) return;
    const payload = {page:location.pathname,utmSource:google?'google':'blog',utmMedium:google?'organic':'internal',
      utmCampaign:'diagnosis_'+sector,referrer:''};
    fetch('https://api.plurank.com/api/plurank/track/landing-view', {method:'POST',credentials:'omit',
      referrerPolicy:'no-referrer',keepalive:true,headers:{'Content-Type':'text/plain'},body:JSON.stringify(payload)}).catch(()=>{});
  });
}
