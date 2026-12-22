function inputNameSync(n){
 const field=document.querySelector('#search input')
 if(field)field.value=n
 q=n
}
function chooseHospital(r){
 if(r.ranked)window.plVisitor?.('select',{hospital:r.ranked})
 measure('search')
 go({hospital:r.ranked?null:r.id,clinic:r.ranked||null,q:document.querySelector("#search input")?.value.trim()||r.name,area:null,topic:null,model:null,days:null,subject:null,page:null,list:null,part:null,saved:null})
}
function directoryRows(box,items,popup){
 box.innerHTML=items.map((r,i)=>`<button type="button" data-i="${i}" ${popup?'id="dir'+i+'" role="option" tabindex="-1" aria-selected="false"':''}><span>${r.score===4?'<em>유사</em>':''}${html(r.name)}<small>${html(r.address||r.area)}</small></span><small>${r.ranked?'AI 분석 보기':r.scope?'무료 진단':'모니터링 신청'} ↗</small></button>`).join('')
 box.onclick=e=>{
  const b=e.target.closest('[data-i]')
  if(b)chooseHospital(items[+b.dataset.i])
 }
}
let lastSearch
function lookupDirectory(term){
 if(lastSearch?.term===term&&lastSearch.until>Date.now()&&lastSearch.generation===cacheGeneration)return lastSearch.pending
 const item={term,until:Date.now()+30000,generation:cacheGeneration}
 item.pending=api('directory?q='+encodeURIComponent(term)).catch(e=>{if(lastSearch===item)lastSearch=null;throw e})
 lastSearch=item
 return item.pending
}
async function directoryResult(box){
 const id=stateKey('hospital')
 try{
  const {items,requested}=await (id?api('directory?'+new URLSearchParams({id})):lookupDirectory(q))
  if(!box.isConnected)return
  if(!id){
   box.innerHTML=`<h2>${!items.length?'일치하는 병원이 없습니다':items[0].score===4?'혹시 이 병원을 찾으셨나요?':'전국 병원 검색 결과'}</h2><p>지역이나 지점명을 함께 입력하면 검색 범위를 좁힐 수 있어요.</p><div class="clinicPicks"></div>`
   if(items.length)directoryRows(box.lastChild,items,false)
   else box.lastChild.remove()
   if(!items.length||items[0].score===4)box.insertAdjacentHTML('beforeend','<p>강남구 피부과를 찾고 계신가요?</p>'+noMatch(q))
   return
  }
  const r=items[0]
  if(r.ranked)return chooseHospital(r)
  inputNameSync(r.name)
  box.innerHTML=`<div class="panel dirCard"><span class="eyebrow">${html(r.kind)}</span><h2>${html(r.name)}</h2><p>${html(r.address)}</p><hr>${r.scope?'<p>강남 피부과 분석 대상입니다. 현재 순위에 없는 병원도 무료 진단을 신청할 수 있어요.</p>'+(data.report?reportLink():btn('우리 병원 무료 진단 받기','diagnose')):requested?'<h3>모니터링 신청이 접수됐습니다</h3><p>병원 확인 후 측정 여부를 안내합니다.</p>':'<p>현재 공개 분석은 서울 강남구 피부과만 제공합니다.<br>이 병원은 아직 측정 대상에 포함되지 않았습니다.</p><button class="primary" id="requestMonitor">병원 모니터링 신청</button><p>신청 후 측정 가능 여부를 확인합니다.</p>'}</div>`
  box.insertAdjacentHTML('beforeend','<button type="button" class="switch" id="resultsBack">← 검색 결과</button>')
  box.querySelector('#resultsBack').onclick=()=>go({hospital:null})
  const button=box.querySelector('#requestMonitor')
  if(button)button.onclick=()=>{
   const apply=async()=>{
    try{await api('monitor',{id});await load()}
    catch(error){if(box.isConnected)box.textContent=error.message;else modal("신청 오류",html(error.message))}
   }
   if(data.user)apply()
   else leadAuth(true,apply,r.name,'national')
  }
 }catch(error){box.textContent=error.message}
}
function bindSearch(){
 const input=document.querySelector('#search input'),box=document.querySelector('#suggestions')
 if(!input||!data.registry)return
 const result=document.querySelector('#nationalResults')
 if(result)directoryResult(result)
 let timer,version=0,index=-1
 function close(){
  clearTimeout(timer);version++;index=-1;box.hidden=true
  input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant')
 }
 function update(){
  close()
  const term=input.value.trim(),ticket=version
  if(!term)return
  timer=setTimeout(async()=>{
   try{
    const {items}=await lookupDirectory(term)
    if(ticket!==version||!input.isConnected)return
    if(items.length)directoryRows(box,items.slice(0,8),true)
    else box.innerHTML='<div class="dirMsg">일치하는 병원이 없어요. 병원명이나 지역을 확인해 주세요.</div>'
   }catch(e){if(ticket!==version)return;box.textContent=e.message}
   box.hidden=false;input.setAttribute('aria-expanded','true')
  },110)
 }
 input.oninput=input.onfocus=update
 input.onblur=()=>setTimeout(close,160)
 box.onmousedown=e=>e.preventDefault()
 input.onkeydown=e=>{
  if(e.isComposing||e.keyCode===229||box.hidden)return
  if(e.key==='Escape'){e.preventDefault();close();return}
  const rows=box.querySelectorAll('button')
  if(!rows.length)return
  if(e.key==='Enter'&&index>=0){e.preventDefault();rows[index].click();close();return}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return
  e.preventDefault()
  index=(index<0?(e.key==='ArrowDown'?0:rows.length-1):index+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length
  rows.forEach((b,i)=>b.setAttribute('aria-selected',i===index))
  input.setAttribute('aria-activedescendant',rows[index].id)
  rows[index].scrollIntoView({block:'nearest'})
 }
}
