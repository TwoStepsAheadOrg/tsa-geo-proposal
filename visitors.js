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
