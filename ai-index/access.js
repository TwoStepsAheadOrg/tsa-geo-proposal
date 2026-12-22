const indexSession=(()=>{
 try{
   let s=sessionStorage.getItem('plIndexFlow')
   if(!s)sessionStorage.setItem('plIndexFlow',s=crypto.randomUUID())
   return s
 }catch{return crypto.randomUUID()}
})()
function measure(stage){
 if(location.hostname==='127.0.0.1'||location.hostname==='localhost')return
 fetch('/clinic-api/event',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sid:indexSession,stage}),keepalive:true}).catch(()=>{})
}
measure('visit')
document.addEventListener('submit',e=>{if(e.target.id==='search'&&e.target.querySelector('input').value.trim())measure('search')},true)
document.addEventListener('click',e=>{if(e.target.closest('[data-preview],[data-shot],[data-catalog]'))measure('capture')},true)
function lockedCapture(shots,n){
 hidePeek()
 const s=shots.find(x=>!x.missing)
 dialog.classList.add('viewer','compare')
 dialog.innerHTML=`<div class="row viewerHead"><h2 id="heading">${html(n)} <small>AI 답변 미리보기</small></h2><button class="close" data-action="close" aria-label="닫기">×</button></div>
 <div class="comparisonQ"><strong>${html(s.question)}</strong></div>
 <div class="locked"><div class="wall cols4">${shots.map(x=>`<div class="capturePanel"><div class="serviceLabel">${dashboardIcon(x.model)}${services[x.model]}</div><div class="mini">${x.url?screen(x,n):'미수집'}</div></div>`).join('')}</div>
 <section class="gate"><h2>AI가 어떤 병원을 함께 언급했을까요?</h2>
 <p>무료 가입하면 답변 원본과 경쟁 병원을 확인할 수 있어요.</p>
 <button class="primary" id="unlockJoin">무료로 전체 답변 보기 ↗</button>
 <button id="unlockLogin">이미 회원이신가요? <u>로그인</u></button></section></div>`
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
 const resume=async()=>{
  const fresh=await fetchSample(n)
  openGroups=fresh.groups
  const match=fresh.groups?.find(g=>g.some(x=>x.intent===s.intent&&x.day===s.day))
  if(fresh.length)showCapture(match||fresh,n)
  else modal('캡처 확인','<p>현재 조건에서 확인할 수 있는 캡처가 없습니다.</p>')
 }
 for(const id of ['unlockJoin','unlockLogin'])el(id).onclick=()=>{
  dialog.classList.remove('viewer','compare')
  leadAuth(id==='unlockJoin',resume,n,'capture',s.intent)
  dialog.scrollTop=0
 }
}
