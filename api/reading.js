import {isOffice,unmeasured} from './_lib/visitor.js'

// Reading depth, button and dwell records from ai-index/reading.js and, for the home page, reading-home.js.
// Everything stored is a number or a name from the lists below, plus the advertising tags.
export const store={
  put:async(...a)=>(await import('@vercel/blob')).put(...a),
  list:async(...a)=>(await import('@vercel/blob')).list(...a),
  get:async(...a)=>(await import('@vercel/blob')).get(...a),
}
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
const SCREEN='(?:list|search|clinic|hospital|research|mine|home)'
// Home page sections and buttons (reading-home.js).
const HOME_ZONE='top|clients|case|product|problem|diagnosis|metrics|features|coverage|naver|prediction|method|contact|faq'
const HOME_KEY='form-(?:focus|send|done|error)|to-(?:form|pricing|industry|index|dashboard)|faq'
const DEPTH=new RegExp('^'+SCREEN+'$')
const ZONE=new RegExp('^'+SCREEN+'/(?:intro|topics|tools|rows[123]|pages|note|guide|check|nomatch|national|summary|part[0-5]|cta|help|other|box-(?:gate|capture|join|login|other)|'+HOME_ZONE+')$')
const KEY=new RegExp('^(?:capture|clinic|row-(?:[1-9]|1[0-2])|topic-(?:1?\\d|20)|page|research|jump|sub|do-[a-zA-Z]{1,16}|account|my-clinic|gate-join|gate-login|monitor|back|suggest|help|logo|home|privacy|switch|other|'+
  'search|check-(?:send|done|error)|box-(?:send|error)|filter-(?:area|subject|model|days)|field-(?:q|company|phone|privacy|interest|contact|topics|email|password|callback|marketing)|'+HOME_KEY+')$')
const whole=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max
const tag=s=>typeof s==='string'&&/^[가-힣A-Za-z0-9_ -]{1,60}$/.test(s)&&!/\d{9}/.test(s)?s:''
function table(o,names,max){
  if(!o||typeof o!=='object'||Array.isArray(o))return {}
  return Object.fromEntries(Object.entries(o).filter(([k,v])=>names.test(k)&&whole(v,max)).slice(0,60))
}
export function clean(b){
  if(!b||typeof b!=='object'||Array.isArray(b)||!UUID.test(b.v)||!whole(b.n,6)||!b.n||!whole(b.active,14400))return null
  return {v:b.v,n:b.n,source:tag(b.source),campaign:tag(b.campaign),creative:tag(b.creative),
    device:['mobile','tablet'].includes(b.device)?b.device:'desktop',active:b.active,row:whole(b.row,12)?b.row:0,
    opened:b.opened==='hidden'?'hidden':b.opened==='visible'?'visible':'',first:['hide','leave','time'].includes(b.first)?b.first:'',
    shown:whole(b.shown,60000)?b.shown:0,away:whole(b.away,60000)?b.away:0,
    depth:table(b.depth,DEPTH,100),zones:table(b.zones,ZONE,14400),keys:table(b.keys,KEY,99)}
}
const day=t=>new Date(t+9*3600000).toISOString().slice(0,10) // Seoul date
const root=()=>'reading/'+(process.env.VERCEL_ENV==='production'?'production':'preview')+'/'

// Per instance only. Addresses stay in memory and are never stored.
const hits=new Map()
function flooding(req,now=Date.now()){
  const ip=req.headers['x-real-ip']||'unknown',h=hits.get(ip)
  if(hits.size>5000)hits.clear()
  if(!h||now-h.at>600000){hits.set(ip,{at:now,n:1});return false}
  return ++h.n>20
}
function ownPage(h){
  const hosts=process.env.VERCEL_ENV==='preview'?[process.env.VERCEL_URL,process.env.VERCEL_BRANCH_URL]:['plurank.com','www.plurank.com']
  return hosts.includes(h.host)&&h.origin==='https://'+h.host&&h['content-type']?.startsWith('application/json')&&!(+h['content-length']>4096)
}

export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store')
  if(req.method==='POST'){
    // Always the same answer: a visitor never sees a measurement problem.
    try{
      if(ownPage(req.headers)&&!unmeasured(req)&&!flooding(req)){
        const r=clean(req.body)
        if(r)await store.put(root()+day(Date.now())+'/'+r.v+'-'+r.n+'.json',JSON.stringify({...r,at:new Date().toISOString()}),
          {access:'private',contentType:'application/json',ttlDays:60})
      }
    }catch(e){console.warn('Reading record not stored',e?.name)}
    return res.status(204).end()
  }
  // Records are read from the office network only. Everyone else sees a missing page.
  if(req.method!=='GET'||!(isOffice(req)||process.env.VERCEL_ENV==='preview'))return res.status(404).end()
  const ok=s=>/^20\d\d-\d\d-\d\d$/.test(s)
  const to=ok(req.query?.to)?req.query.to:day(Date.now()),from=ok(req.query?.from)?req.query.from:to
  const span=(Date.parse(to)-Date.parse(from))/86400000
  if(!(span>=0&&span<=60))return res.status(400).json({error:'from, to'})
  try{
    const newest=new Map() // each record is cumulative, so keep the last one per page load
    for(let i=0;i<=span;i++){
      const prefix=root()+new Date(Date.parse(from)+i*86400000).toISOString().slice(0,10)+'/'
      let cursor
      do{
        const page=await store.list({prefix,cursor,limit:1000})
        for(const {pathname} of page.blobs){
          const id=pathname.slice(prefix.length,prefix.length+36),n=+pathname.slice(prefix.length+37,-5)
          if(!(newest.get(id)?.n>=n))newest.set(id,{n,pathname})
        }
        cursor=page.hasMore?page.cursor:undefined
      }while(cursor)
    }
    const files=[...newest.values()],rows=[]
    for(let i=0;i<files.length;i+=40)rows.push(...await Promise.all(files.slice(i,i+40).map(async f=>{
      const r=await store.get(f.pathname,{access:'private'})
      return r?.statusCode===200?new Response(r.stream).json():null
    })))
    return res.status(200).json({from,to,rows:rows.filter(Boolean)})
  }catch(e){console.warn('Reading records unavailable',e?.name);return res.status(503).json({error:'저장소에 연결하지 못했습니다.'})}
}
