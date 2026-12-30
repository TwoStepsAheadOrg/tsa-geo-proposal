// How far people read the ranking, what they press and where they stay.
// Sends only zone names, button names, seconds, percentages, which signal sent the first record, and two times since opening:
// when the list appeared and when the page was first hidden (0 means it did not happen). Typed text, clinic names,
// addresses and the existing session/visitor ids never leave this file. The id lives in memory
// for one page load, so a record cannot be tied to an account or to a later visit.
;(()=>{
 if(!/^(www\.)?plurank\.com$/.test(location.hostname)||navigator.globalPrivacyControl||navigator.doNotTrack==='1'||
  navigator.webdriver||/bot|spider|crawl|headless|preview/i.test(navigator.userAgent)||/(^|; *)pl_staff=1(;|$)/.test(document.cookie))return
 const first=new URLSearchParams(location.search)
 const tag=k=>{const s=first.get('utm_'+k)||'';return /^[가-힣A-Za-z0-9_ -]{1,60}$/.test(s)&&!/\d{9}/.test(s)?s:''}
 const record={v:crypto.randomUUID(),source:tag('source'),campaign:tag('campaign'),creative:tag('content'),
  device:/iPad|Tablet/i.test(navigator.userAgent)?'tablet':/Mobile|Android/i.test(navigator.userAgent)?'mobile':'desktop',
  opened:document.visibilityState==='visible'?'visible':'hidden',first:'',shown:0,away:0,active:0,row:0,depth:{},zones:{},keys:{}}
 const LIMIT=6,IDLE=30000,TICK=500,MARKS=[8,60]
 const since=()=>Math.min(60000,Math.max(1,Math.round(performance.now())))
 const ready=()=>!main.hasAttribute('aria-busy')&&!main.querySelector('.loading')
 let sent=0,mark=0,last='',input=Date.now(),before=Date.now()
 const press=k=>{if(k)record.keys[k]=Math.min(99,(record.keys[k]||0)+1)}
 const once=k=>{record.keys[k]||=1}
 function screen(){
  const p=new URLSearchParams(location.search)
  return ['mine','clinic','hospital','research'].find(k=>p.get(k))||(p.get('q')?'search':'list')
 }
 // Names are fixed here. market.js replaces main on every load, so look the zones up each time.
 const ZONES={intro:'.indexIntro',topics:'.topicLine',tools:'.tools',pages:'.pages',note:'.rankNote',guide:'.researchGuide',
  check:'.checkForm,.checkDone',nomatch:'.noMatch',national:'#nationalResults',summary:'.clinicSummary,.clinic',
  part0:'#part0',part1:'#part1',part2:'#part2',part3:'#part3',part4:'#part4',part5:'#part5',cta:'.cta',help:'details.help'}
 function box(){
  if(!dialog.open)return ''
  if(dialog.querySelector('.gate'))return 'box-gate'
  if(dialog.classList.contains('viewer'))return 'box-capture'
  if(dialog.querySelector('[name=contact]'))return 'box-join'
  return dialog.querySelector('[name=password]')?'box-login':'box-other'
 }
 // The zone under a line 40% down the screen, or the closest one above it.
 function zone(){
  const line=innerHeight*.4,found=[]
  for(const [name,css] of Object.entries(ZONES))for(const node of main.querySelectorAll(css))found.push([name,node.getBoundingClientRect()])
  main.querySelectorAll('.standing:not(.legend)').forEach((node,i)=>{
   const r=node.getBoundingClientRect()
   found.push(['rows'+(i<4?1:i<8?2:3),r])
   if(r.height&&r.top+r.height/2<innerHeight)record.row=Math.max(record.row,Math.min(12,i+1))
  })
  const near=found.filter(([,r])=>r.height&&r.top<=line).sort((a,b)=>b[1].top-a[1].top)
  return (near.find(([,r])=>r.bottom>=line)||near[0]||['other'])[0]
 }
 function tick(){
  const now=Date.now(),gap=Math.min(now-before,TICK*2)
  before=now
  if(document.visibilityState!=='visible'||!ready())return
  const at=screen(),place=box()||zone()
  if(!dialog.open)record.depth[at]=Math.max(record.depth[at]||0,Math.min(100,Math.round(100*(scrollY+innerHeight)/document.documentElement.scrollHeight)))
  if(main.querySelector('.checkDone'))once('check-done')
  if(main.querySelector('.checkForm .error')?.textContent)once('check-error')
  if(dialog.open&&dialog.querySelector('.error')?.textContent)once('box-error')
  if(now-input>IDLE)return
  record.active+=gap/1000
  const key=at+'/'+place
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
 const IDS={account:'account',memberNav:'my-clinic',unlockJoin:'gate-join',unlockLogin:'gate-login',requestMonitor:'monitor',resultsBack:'back'}
 function name(target){
  const b=target.closest?.('button,a,summary')
  if(!b||b.disabled)return ''
  const d=b.dataset
  if('preview' in d||'shot' in d||'catalog' in d||'proof' in d||'gap' in d)return 'capture'
  if('name' in d){
   const row=b.closest('.standing')
   return row?'row-'+Math.min(12,[...row.parentNode.querySelectorAll('.standing:not(.legend)')].indexOf(row)+1):'clinic'
  }
  if('topic' in d)return 'topic-'+Math.min(20,+d.topic+1)
  for(const k of ['page','research','jump','sub'])if(k in d)return k
  if(/^[a-zA-Z]{1,16}$/.test(d.action||''))return 'do-'+d.action
  if(b.id in IDS)return IDS[b.id]
  if(b.closest('#suggestions'))return 'suggest'
  if(b.matches('summary'))return 'help'
  if(b.matches('.brand'))return 'logo'
  if(b.matches('.home'))return 'home'
  if(b.matches('[href^="/privacy"]'))return 'privacy'
  if(b.matches('.switch'))return 'switch'
  return b.type==='submit'&&b.form?'':'other' // submits are counted below
 }
 const FIELDS=['q','company','phone','privacy','interest','contact','topics','email','password','callback','marketing']
 document.addEventListener('click',e=>press(name(e.target)),true)
 document.addEventListener('submit',e=>press(e.target.id==='search'?'search':e.target.matches('.checkForm')?'check-send':dialog.contains(e.target)?'box-send':''),true)
 document.addEventListener('change',e=>{if(['area','subject','model','days'].includes(e.target.id))press('filter-'+e.target.id)},true)
 document.addEventListener('focusin',e=>{if(FIELDS.includes(e.target.name))once('field-'+e.target.name)})
 for(const k of ['scroll','pointerdown','pointermove','touchmove','keydown'])addEventListener(k,()=>{input=Date.now()},{passive:true,capture:true})
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){record.away||=since();send('hide')}else input=before=Date.now()})
 addEventListener('pagehide',()=>{record.away||=since();send('leave')})
 const look=setInterval(()=>{if(ready()){record.shown=since();clearInterval(look)}},100)
 setInterval(tick,TICK)
})()
