// How far people read the home page, what they press and where they stay. Same rules as ai-index/reading.js.
// Sends only section names, button names, seconds, percentages, which signal sent the first record, and two times
// since opening: when the page was ready and when it was first hidden. Form values are never read, and the
// visitor cookie is not used. The id lives in memory for one page load, so a record cannot be tied to an
// inquiry, an account or a later visit.
;(()=>{
 if(!/^(www\.)?plurank\.com$/.test(location.hostname)||navigator.globalPrivacyControl||navigator.doNotTrack==='1'||
  navigator.webdriver||/bot|spider|crawl|headless|preview/i.test(navigator.userAgent)||/(^|; *)pl_staff=1(;|$)/.test(document.cookie))return
 // The head template loads this file on every page. Only the home page is measured.
 if(!/^\/(?:(?:ko|en|ja)\/?|(?:ko|index)(?:\.html)?)?$/.test(location.pathname))return
 const first=new URLSearchParams(location.search)
 const tag=k=>{const s=first.get('utm_'+k)||'';return /^[가-힣A-Za-z0-9_ -]{1,60}$/.test(s)&&!/\d{9}/.test(s)?s:''}
 // depth.home is set from the start: a visit shorter than one tick is still known to be a home visit.
 const record={v:crypto.randomUUID(),source:tag('source'),campaign:tag('campaign'),creative:tag('content'),
  device:/iPad|Tablet/i.test(navigator.userAgent)?'tablet':/Mobile|Android/i.test(navigator.userAgent)?'mobile':'desktop',
  opened:document.visibilityState==='visible'?'visible':'hidden',first:'',shown:0,away:0,active:0,row:0,depth:{home:0},zones:{},keys:{}}
 const LIMIT=6,IDLE=30000,TICK=500,MARKS=[8,60]
 const ZONES=['top','clients','case','product','problem','diagnosis','metrics','features','coverage','naver','prediction','method','contact','faq']
 const since=()=>Math.min(60000,Math.max(1,Math.round(performance.now())))
 const ready=()=>!!document.getElementById('diagnosis')
 let sent=0,mark=0,last='',input=Date.now(),before=Date.now()
 const press=k=>{if(k)record.keys[k]=Math.min(99,(record.keys[k]||0)+1)}
 const once=k=>{record.keys[k]||=1}
 // The section under a line 40% down the screen, or the closest one above it.
 function zone(){
  const line=innerHeight*.4
  const near=ZONES.map(id=>[id,document.getElementById(id)?.getBoundingClientRect()]).filter(([,r])=>r&&r.height&&r.top<=line)
   .sort((a,b)=>b[1].top-a[1].top)
  return (near.find(([,r])=>r.bottom>=line)||near[0]||['other'])[0]
 }
 function tick(){
  const now=Date.now(),gap=Math.min(now-before,TICK*2)
  before=now
  if(document.visibilityState!=='visible'||!ready())return
  record.depth.home=Math.max(record.depth.home,Math.min(100,Math.round(100*(scrollY+innerHeight)/document.documentElement.scrollHeight)))
  if(document.querySelector('#diagnosis .pl-ok'))once('form-done')
  if(document.querySelector('#diagnosis .pl-error')?.textContent)once('form-error')
  if(now-input>IDLE)return
  record.active+=gap/1000
  const key='home/'+zone()
  record.zones[key]=(record.zones[key]||0)+gap/1000
  // Separate from hidden and leave records: some in-app browsers report hidden about a second after opening.
  if(record.active>=MARKS[mark]){mark++;send('time')}
 }
 function send(why){
  const tidy=Object.fromEntries(Object.entries(record.zones).map(([k,s])=>[k,Math.round(s)]).filter(([,s])=>s))
  const state=JSON.stringify({...record,first:'',active:Math.round(record.active),zones:tidy})
  if(sent>=LIMIT||state===last)return
  last=state
  record.first||=why
  const body=JSON.stringify({...JSON.parse(state),first:record.first,n:++sent})
  try{if(navigator.sendBeacon?.('/api/reading',new Blob([body],{type:'application/json'})))return}catch{}
  fetch('/api/reading',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body}).catch(()=>{})
 }
 function name(target){
  const b=target.closest?.('button,a,summary')
  if(!b||b.disabled)return ''
  const href=b.getAttribute('href')||''
  if(/#diagnosis$/.test(href))return 'to-form'
  if(/^\/pricing/.test(href))return 'to-pricing'
  if(/^\/industries\//.test(href))return 'to-industry'
  if(/^\/ai-index/.test(href))return 'to-index'
  if(/dashboard\.plurank\.com|^\/(?:login|dashboard)/.test(href))return 'to-dashboard'
  if(b.closest('#faq'))return 'faq'
  return b.type==='submit'&&b.form?'':'other' // submits are counted below
 }
 // Only that the form was touched or sent. Which field, and what was typed, stay on the page.
 const inForm=e=>!!e.target.closest?.('#diagnosis form')
 document.addEventListener('click',e=>press(name(e.target)),true)
 document.addEventListener('submit',e=>{if(inForm(e))press('form-send')},true)
 document.addEventListener('focusin',e=>{if(inForm(e))once('form-focus')})
 for(const k of ['scroll','pointerdown','pointermove','touchmove','keydown'])addEventListener(k,()=>{input=Date.now()},{passive:true,capture:true})
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){record.away||=since();send('hide')}else input=before=Date.now()})
 addEventListener('pagehide',()=>{record.away||=since();send('leave')})
 const look=setInterval(()=>{if(ready()){record.shown=since();clearInterval(look)}},100)
 setInterval(tick,TICK)
})()
