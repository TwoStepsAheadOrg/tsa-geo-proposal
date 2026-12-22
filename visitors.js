(() => {
  if (!/^(www\.)?plurank\.com$/.test(location.hostname) || navigator.globalPrivacyControl ||
      navigator.doNotTrack === '1' || navigator.webdriver || /bot|spider|crawl|headless|preview/i.test(navigator.userAgent)) return
  try {
    if (/(^|; *)pl_staff=1(;|$)/.test(document.cookie)) return
    if (!document.cookie.includes('__Host-pl_vis=')) {
      document.cookie='__Host-pl_vis='+crypto.randomUUID()+'; Secure; Path=/; Max-Age=7776000; SameSite=Lax'
    }
    if (!document.cookie.includes('__Host-pl_vis=')) return
  } catch {return}
  const send=(action,fields={})=>fetch('/clinic-api/traffic',{method:'POST',keepalive:true,
    referrerPolicy:'origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...fields})}).catch(()=>{})
  window.plVisitor=send
  const params=new URLSearchParams(location.search)
  const tag=k=>{
    const s=params.get(k)||''
    return /^[가-힣A-Za-z0-9_ -]{1,60}$/.test(s)&&!/\d{9}/.test(s)?s:''
  }
  function source(){
    let host=''
    try{host=new URL(document.referrer).hostname}catch{}
    const s=(params.get('utm_source')||host).toLowerCase()
    if(!s)return 'Direct'
    if(/(^|\.)plurank\.com$/.test(s))return 'Internal'
    if(/chatgpt|openai/.test(s))return 'ChatGPT'
    if(/youtu\.be/.test(s))return 'YouTube'
    if(/^(fb|meta)$/.test(s))return 'Facebook'
    if(s==='ig')return 'Instagram'
    return ['Gemini','Perplexity','Claude','Google','Naver','Bing','Daum','Instagram','Facebook','YouTube','LinkedIn','Threads'].find(c=>s.includes(c.toLowerCase()))||'Other'
  }
  const device=/iPad|Tablet/i.test(navigator.userAgent)?'tablet':/Mobile|Android/i.test(navigator.userAgent)?'mobile':'desktop'
  let last=''
  function view(){
    const path=location.pathname.replace(/^\/(ko|ja|en)\//,'/').replace(/\.html$/,'').split('/')[1]
    const query=new URLSearchParams(location.search)
    const detail=query.get('clinic')||query.get('hospital')
    const page=path==='ai-index'?(detail?'detail':'index'):
      ({'':'home',ko:'home',ja:'home',en:'home',index:'home',pricing:'pricing','geo-agency':'agency','chatgpt-ads':'ads',industries:'industry',demo:'demo',blog:'blog',tracker:'tracker',content:'content'})[path]||'other'
    const key=location.pathname+(path==='ai-index'?detail||'':'')
    if(last===key)return
    send('view',{page,channel:last?'Internal':source(),campaign:last?'':tag('utm_campaign'),creative:last?'':tag('utm_content'),device,lang:navigator.language.split('-')[0]})
    last=key
  }
  view()
  for(const k of ['pushState','replaceState']){
    const original=history[k]
    history[k]=function(...args){const result=original.apply(this,args);queueMicrotask(view);return result}
  }
  addEventListener('popstate',view)
  addEventListener('pageshow',e=>{if(e.persisted){last='';view()}})
})()

// First-party AI referrals. Count at most one confirmed inquiry per 30-minute tab.
// A short-lived random receipt stays in this tab. No URL, form fields or existing identifiers leave it.
;(() => {
  try {
    const key = 'mw_ai_entry_v1'
    const origin = location.origin
    const group = {'https://microwave.ai.kr':'crew','https://www.plurank.com':'pl',
      'https://plurank.com':'pl','https://reddit.microwave.ai.kr':'reddit'}[origin]
    if (!group) return
    const drop = () => { try { sessionStorage.removeItem(key) } catch {} }
    function allowed() {
      try {
        if (navigator.globalPrivacyControl || navigator.doNotTrack === '1' || navigator.webdriver ||
            /bot|spider|crawl|headless|preview/i.test(navigator.userAgent)) return false
        if (group === 'pl' && /(^|; *)pl_staff=1(;|$)/.test(document.cookie)) return false
        if (group === 'reddit' && JSON.parse(localStorage.getItem('mw_reddit_consent_v1') || 'null')?.value === 'rejected') return false
        return true
      } catch { return false }
    }
    if (!allowed()) return drop()
    if (group === 'reddit') document.addEventListener('mw:entry-rejected', drop)
    const now = Date.now()
    const read = () => {
      try {
        const v = JSON.parse(sessionStorage.getItem(key))
        if (v && /^[0-9a-f]{32}$/.test(v.id) && v.at <= Date.now() && Date.now() - v.at < 1800000) return v
      } catch {}
      drop()
    }
    const send = body => fetch('https://microwave.ai.kr/_geo/entry', {
      method: 'POST', mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer',
      redirect: 'error', keepalive: true, body
    })
    const query = new URLSearchParams(location.search)
    const ref = document.referrer ? new URL(document.referrer) : null
    const internal = ref?.origin === origin
    const engines = {'chatgpt.com':'CHATGPT','chat.openai.com':'CHATGPT',
      'gemini.google.com':'GEMINI','claude.ai':'CLAUDE',
      'www.perplexity.ai':'PERPLEXITY','perplexity.ai':'PERPLEXITY'}
    const from = ref?.protocol === 'https:' ? engines[ref.hostname] : ''
    const paid = [...query.keys()].some(k => /^(gclid|fbclid|ttclid|msclkid|wbraid|gbraid|n_media|nclid|adset_id|ad_id)$/i.test(k)) ||
        /paid|cpc|cpm|ppc|ads?|sponsored/i.test(query.get('utm_medium') || '')
    const tagged = !internal && [...query.keys()].some(k => /^utm_/i.test(k))
    if (paid || (!from && ((ref && !internal) || tagged))) return drop()
    const saved = read()
    if (!saved && !from) return
    const visit = saved && (!from || saved.from === from) ? Promise.resolve(saved) :
      (async () => {
        drop()
        const result = await send(from)
        if (result.status !== 200 || !allowed()) return
        const id = await result.text()
        if (!/^[0-9a-f]{32}$/.test(id)) return
        const v = {id, at: now, from}
        sessionStorage.setItem(key, JSON.stringify(v))
        return v
      })().catch(() => {})
    // Only the real intake handler adds this metric. Honeypots and errors do not.
    const endpoint = group === 'reddit' ? '/api/lead' : '/api/contact'
    if (typeof PerformanceObserver === 'undefined') return
    const observer = new PerformanceObserver(list => {
      const accepted = list.getEntries().some(e => {
        const u = new URL(e.name)
        return u.origin === origin && u.pathname === endpoint &&
          e.serverTiming?.some(m => m.name === 'mw_intake')
      })
      if (!accepted) return
      visit.then(async v => {
        if (!v || !allowed() || read()?.id !== v.id || v.done) return
        const res = await send('ok=' + v.id)
        if (res.ok && read()?.id === v.id) {
          sessionStorage.setItem(key, JSON.stringify({...v, done:true}))
          observer.disconnect()
        }
      }).catch(() => {})
    })
    observer.observe({type:'resource', buffered:true})
  } catch {}
})()
