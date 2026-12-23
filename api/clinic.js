import {visitorHeaders,isOffice} from './_lib/visitor.js'
import {createHmac} from 'node:crypto'
export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  const key=process.env.PL_INDEX_KEY
  if(!key)return res.status(503).json({error:'점검 중입니다.'})
  const {route,...params}=req.query
  const post=req.method==='POST'
  if(route==='contact-success'||typeof route!=='string'||! /^(?:[a-z-]+|image\/[a-z0-9]+\.png)$/.test(route))return res.status(404).end()
  if(!post&&req.method!=='GET')return res.status(405).end()
  if(post&&(!['plurank.com','www.plurank.com'].includes(req.headers.host)||req.headers.origin!=='https://'+req.headers.host||!req.headers['content-type']?.startsWith('application/json')))return res.status(403).end()
  const body=post?JSON.stringify(req.body):undefined
  if(post&&(!body||Buffer.byteLength(body)>8192))return res.status(413).end()
  const office=post&&isOffice(req)
  if(office&&(route==='traffic'||route==='event'))return res.status(204).end()
  // sid only attributes conversions. Preserve the actual account/lead operation.
  const forwarded=office&&req.body&&typeof req.body==='object'&&!Array.isArray(req.body)
    ? JSON.stringify({...req.body,sid:undefined}) : body
  const countOnly=route==='count'
  if(countOnly&&post)return res.status(405).end()
  const token=!countOnly&&req.cookies?.['__Host-pl_index']
  const headers={...visitorHeaders(req,key),'X-Index-Key':key,'X-Index-Client':createHmac('sha256',key).update(req.headers['x-real-ip']||req.socket.remoteAddress||'unknown').digest('hex'),'content-type':'application/json'}
  if(token&&/^[\w-]{43}$/.test(token))headers.cookie='__Host-pl_index='+token
  try{
    if(route==='us-index'){
      if(post)return res.status(405).end()
      const secret=process.env.PL_US_INDEX_TOKEN
      if(!secret)return res.status(503).end()
      const search=new URLSearchParams()
      for(const k of ['mode','date','topic','area','model','clinic','q','page']){
        const v=params[k]
        if(typeof v==='string'&&v.length<=160)search.set(k,v)
      }
      let member=false
      if(headers.cookie){
        const session=await fetch('https://api.plurank.com/clinic-api/index?days=1&model=-1&topic=-1&clinic=&subject=',{headers,redirect:'error',signal:AbortSignal.timeout(12000)})
        if(!session.ok)return res.status(503).end()
        const {user}=await session.json()
        member=typeof user==='string'&&user.length>0
      }
      const result=await fetch('https://dashboard.plurank.com/public/us-clinics/explore?'+search,{
        headers:{'X-US-Token':secret,'X-US-Member':member?'1':'0'},redirect:'error',signal:AbortSignal.timeout(50000)
      })
      return res.status(result.status).json(await result.json())
    }
    // Match the unfiltered, most recent day shown on /ai-index/.
    const path=countOnly?'index?days=1&model=-1&topic=-1&clinic=&subject=':route+'?'+new URLSearchParams(params)
    const upstream=await fetch('https://api.plurank.com/clinic-api/'+path,{headers,body:forwarded,method:req.method,redirect:'error',signal:AbortSignal.timeout(15000)})
    if(countOnly){
      if(!upstream.ok)return res.status(502).end()
      const {table}=await upstream.json()
      if(!Array.isArray(table))return res.status(502).end()
      res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=60')
      return res.status(200).json({count:table.length})
    }
    const cookie=upstream.headers.get('set-cookie')
    if(cookie)res.setHeader('Set-Cookie',cookie)
    res.setHeader('Content-Type',upstream.headers.get('content-type')||'application/json')
    res.status(upstream.status).end(Buffer.from(await upstream.arrayBuffer()))
  }catch{res.status(502).json({error:'연결이 지연되고 있어요. 잠시 후 다시 시도해 주세요.'})}
}
