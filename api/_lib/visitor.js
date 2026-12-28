import {createHmac} from 'node:crypto'

// Use the platform-set client address only. Never trust a browser-supplied IP.
export function isOffice(req){
  const ip=String(req.headers?.['x-real-ip']||'').trim().replace(/^::ffff:/i,'')
  return !!ip && (process.env.PL_VISITOR_EXCLUDE_IPS||'').split(',').some(x=>x.trim()===ip)
}

// Staff, the office, opted-out browsers and bots are never measured.
export function unmeasured(req){
  const h=req.headers
  return isOffice(req)||req.cookies?.pl_staff==='1'||h.dnt==='1'||h['sec-gpc']==='1'||
    /bot|spider|crawl|headless|preview/i.test(h['user-agent']||'')
}

export function visitorHeaders(req,key){
  const h=req.headers
  const id=req.cookies?.['__Host-pl_vis']
  if(!key||!/^([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/.test(id)||unmeasured(req))return {}
  return {'X-Pl-Visitor':createHmac('sha256',key).update('visitor:'+id).digest('hex'),
    'X-Pl-Country':/^[A-Z]{2}$/.test(h['x-vercel-ip-country'])?h['x-vercel-ip-country']:''}
}

export async function contactRecorded(req,type){
  const key=process.env.PL_INDEX_KEY
  const headers=visitorHeaders(req,key)
  if(!headers['X-Pl-Visitor'])return
  try {
    const r=await fetch('https://api.plurank.com/clinic-api/contact-success',{
      headers:{...headers,'X-Index-Key':key,'Content-Type':'application/json','X-Index-Client':headers['X-Pl-Visitor']},
      method:'POST',redirect:'error',signal:AbortSignal.timeout(1800),
      body:JSON.stringify({mailCode:req.body?.mailCode,action:type==='diagnostic'?'diagnostic':'consult'})})
    if(!r.ok)console.warn('Contact statistics unavailable',r.status)
  } catch {console.warn('Contact statistics unavailable')}
}
