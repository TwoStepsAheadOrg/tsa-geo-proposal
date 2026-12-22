import {createHmac} from 'node:crypto'
export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  const key=process.env.PL_INDEX_KEY
  if(!key)return res.status(503).json({error:'점검 중입니다.'})
  const {route,...params}=req.query
  const post=req.method==='POST'
  if(typeof route!=='string'||! /^(?:[a-z-]+|image\/[a-z0-9]+\.png)$/.test(route))return res.status(404).end()
  if(!post&&req.method!=='GET')return res.status(405).end()
  if(post&&(!['plurank.com','www.plurank.com'].includes(req.headers.host)||req.headers.origin!=='https://'+req.headers.host||!req.headers['content-type']?.startsWith('application/json')))return res.status(403).end()
  const body=post?JSON.stringify(req.body):undefined
  if(post&&(!body||Buffer.byteLength(body)>8192))return res.status(413).end()
  const token=req.cookies?.['__Host-pl_index']
  const headers={'X-Index-Key':key,'X-Index-Client':createHmac('sha256',key).update(req.headers['x-real-ip']||req.socket.remoteAddress||'unknown').digest('hex'),'content-type':'application/json'}
  if(token&&/^[\w-]{43}$/.test(token))headers.cookie='__Host-pl_index='+token
  try{
    const upstream=await fetch('https://api.plurank.com/clinic-api/'+route+'?'+new URLSearchParams(params),{headers,body,method:req.method,redirect:'error',signal:AbortSignal.timeout(15000)})
    const cookie=upstream.headers.get('set-cookie')
    if(cookie)res.setHeader('Set-Cookie',cookie)
    res.setHeader('Content-Type',upstream.headers.get('content-type')||'application/json')
    res.status(upstream.status).end(Buffer.from(await upstream.arrayBuffer()))
  }catch{res.status(502).json({error:'연결이 지연되고 있어요. 잠시 후 다시 시도해 주세요.'})}
}
