const entrySource=(()=>{const p=new URLSearchParams(location.search)
 const tag=p.get('utm_source')
 if(tag)sessionStorage.setItem('clinicSource',tag.slice(0,100))
 return sessionStorage.getItem('clinicSource')||'direct'
})()
function interests(selected=[]){
 return `<fieldset class="services"><legend>관심 시술 <small>1~3개 선택</small></legend>${data.topics.map((t,i)=>`<label><input type="checkbox" name="topics" value="${html(t)}" ${selected.includes(t)?'checked':''}><span>${html(topicLabel(t))}</span></label>`).join('')}</fieldset>`
}
function readTopics(fd,min=1){
 const chosen=fd.getAll('topics')
 if(chosen.length<min||chosen.length>3)throw Error('관심 시술을 1~3개 선택해 주세요.')
 return chosen
}
function leadAuth(join,then,clinic,origin,intent=''){
 if(join)window.plVisitor?.('start')
 const capture=origin==='capture'
 const nationalJoin=origin==="national",compare=origin.startsWith('compare'),diag=origin==='diagnosis',required=origin!=='account'
 const heading=capture?'AI 답변 원본 열기':nationalJoin?"병원 모니터링 신청":compare?'경쟁 병원 분석 열기':diag?'우리 병원 무료 진단':'무료 회원가입'
 const copy=nationalJoin?"가입 또는 로그인하면 선택한 병원의 모니터링 신청이 접수됩니다. 실제 수집은 시작되지 않습니다.":compare?`${html(clinic)}과 같은 시술에서 언급된 병원과 실제 답변을 확인하세요.`:diag?'관심 시술을 선택하면 가입 후 진단 질문 10개를 검토할 수 있어요.':'병원별 분석과 답변 원문을 확인하세요.'
 const field=(label,k,ex,type='text',needed=false,max=60,val='')=>`<label>${label}${needed?'':' <small>선택</small>'}<input type="${type}" maxlength="${max}" name="${k}" placeholder="${ex}" ${needed?'required':''} value="${html(val)}" ${k==='password'?'minlength="10" autocomplete="'+(join?'new-password':'current-password')+'"':''}></label>`
 const profile=join?`<div class="pair">${field('병원명','interest','병원명과 지점명','text',required,60,clinic)}${field('담당자명','contact','이름','text',required,40)}</div>${nationalJoin?'':interests(data.topics.includes(data.topics[topicId()])?[data.topics[topicId()]]:[])}`:''
 const extra=join?`<label class="consent"><input name="privacy" type="checkbox" required> <span>[필수] 계정 관리 및 분석 제공을 위한 개인정보 수집·이용에 동의합니다. <a href="/privacy" target="_blank" rel="noopener">자세히 보기</a></span></label>
 <small class="notice">업무 이메일, 비밀번호(암호화 해시), 입력한 병원·담당자와 관심 항목, 가입 경로를 탈퇴 시까지 보관합니다. 동의하지 않으면 가입이 어렵습니다.</small>
 <label class="consent"><input name="callback" type="checkbox"> <span>[선택] 전화 상담을 원합니다. 담당자가 진단 결과와 서비스 도입에 관해 연락드릴 수 있습니다.</span></label>
 <div class="phoneRow" hidden>${field('연락처','phone','010-0000-0000','tel',true,24)}<small>전화 상담용으로 최대 3년간 보관하며, 신청하지 않아도 가입할 수 있어요.</small></div>
 <label class="consent"><input name="marketing" type="checkbox"> [선택] 플루랭크 소식과 도입 안내 이메일 수신</label>`:''
 modal(join?heading:'로그인',`<div class="leadForm"><p>${copy}</p>${profile}<div class="pair">${field('업무 이메일','email','name@clinic.kr','email',true,254)}${field('비밀번호','password','10자 이상','password',true,128)}</div>${extra}</div>`,async fd=>{
 const details=Object.fromEntries(fd)
 if(join){
  details.topics=readTopics(fd,required&&!nationalJoin&&!capture?1:0)
  details.privacy=fd.has('privacy')
  details.callback=fd.has('callback')
  details.intent=intent
  if(!details.callback)delete details.phone
  details.marketing=fd.has('marketing')
  details.source=entrySource
  details.searched=clinic
  if(required&&(!details.interest.trim()||!details.contact.trim()))throw Error('병원명과 담당자명을 입력해 주세요.')
 }
 await api(join?'join':'login',{...details,origin})
 cacheShots.clear();dialog.close();await load()
 if(then)await then(join?details.interest:null)

 },join?(nationalJoin?'무료 가입하고 신청하기':compare?'무료 가입하고 경쟁 병원 보기':diag?'무료 가입하고 질문 확인하기':'무료 가입하기'):nationalJoin?'로그인하고 신청하기':'로그인')
 if(join){
  const toggle=dialog.querySelector('[name=callback]'),phone=dialog.querySelector('[name=phone]')
  const sync=()=>{phone.disabled=!toggle.checked;phone.closest('.phoneRow').hidden=!toggle.checked}
  toggle.onchange=sync;sync()
 }
 if(join&&nationalJoin)dialog.querySelector('[name=interest]').readOnly=true
 if(join&&(!required||capture))dialog.querySelector('.services small').textContent='선택 · 최대 3개'
 const toggle=document.createElement('button');toggle.className='switch';toggle.textContent=join?'이미 가입했어요 · 로그인':'무료 회원가입';toggle.onclick=()=>leadAuth(!join,then,clinic,origin,intent);dialog.append(toggle)
}
function noMatch(v){
 return `<section class="panel empty noMatch"><span class="eyebrow">병원별 무료 진단</span><h2>‘${html(v)}’의 AI 노출을 확인해 보세요</h2><p>현재 순위에서 일치하는 병원을 찾지 못했습니다.<br>지점명이나 표기가 다를 수 있어 언급 0건으로 집계하지 않습니다.</p>${data.user?`<div class="steps"><span>병원 정보 확인</span> → <span>관심 시술 선택</span> → <span>질문 10개 검토</span></div>${data.report?btn('내 진단 보기','saved'):btn('우리 병원 무료 진단 받기','diagnose')}<small>${data.report?'계정당 1회 신청 가능합니다.':'질문을 확인한 뒤 신청이 접수됩니다.'}</small>`:checkForm(v,'강남구 피부과 답변에서만 확인할 수 있습니다.')}</section>`
}
function diagnosisFlow(){
 if(data.report)return actions.saved()
 const typed=name||q
 if(!data.user)return leadAuth(true,chosen=>prepareDiagnosis(chosen||typed,data.interests),typed,'diagnosis')
 return prepareDiagnosis(typed||data.interest,data.interests)
}
function prepareDiagnosis(clinic,selected){
 if(data.report)return actions.saved()
 if(!selected?.length)return chooseTopics(clinic,[])
 api('question-preview',{clinic,topics:selected}).then(({questions})=>{
  const known=data.table.some(x=>x.name===clinic)
  modal('진단 질문 10개 확인',`<div class="leadForm"><p><b>${html(clinic)}</b> · ${selected.map(topicLabel).map(html).join(' · ')}</p><button type="button" class="adjust">병원명 · 시술 변경</button><ol class="questionReview">${questions.map(x=>'<li>'+html(x)+'</li>').join('')}</ol><small class="notice">${known?'기존 수집 답변으로 진단합니다.':'병원 확인 후 측정 여부를 안내합니다.'} 계정당 1회입니다.</small></div>`,async()=>{
   await api('report',{clinic,topics:selected,questions})
   dialog.close();go({clinic,saved:1,part:null,hospital:null})
  },'이 질문으로 무료 진단 신청')
  dialog.querySelector('.adjust').onclick=()=>chooseTopics(clinic,selected)
 }).catch(e=>modal('질문 확인',html(e.message)))
}
function chooseTopics(clinic,selected){
 modal('진단 정보 확인',`<div class="leadForm"><label>병원명<input name="clinic" maxlength="60" required value="${html(clinic)}"></label>${interests(selected)}</div>`,async fd=>{
  const n=fd.get('clinic').trim();if(!n)throw Error('병원명을 입력해 주세요.')
  prepareDiagnosis(n,readTopics(fd))
 },'맞춤 질문 10개 만들기')
}
// 순위에 없는 병원: 결과를 먼저 보여 주고, 병원명과 연락처만 받아 담당자가 이름을 직접 확인한다.
// 계정을 만들지 않으며 /api/contact 를 거쳐 Slack 으로 접수된다.
function unrankedResult(clinic){
 const held=data.registry?.unmatched
 const [,month,day]=(data.end||'').split('-').map(Number)
 return `<h3 class="checkResult">AI 답변 ${data.total}건에서 이름이 확인된 병원 ${data.table.length}곳 안에 ‘${html(clinic)}’ 이름이 없습니다</h3><p>${month?`${month}월 ${day}일에 모은 `:''}강남 피부과 답변 기준입니다.${held?` 어느 병원인지 확인하지 못한 이름이 ${held}개 있어, 다른 이름이나 지점명으로 나왔는지 직접 확인해 드립니다.`:' 다른 이름이나 지점명으로 나왔는지 직접 확인해 드립니다.'}</p>`
}
function checkForm(clinic,note=''){
 return `<form class="checkForm" data-check>
 <label>병원명<input name="company" required maxlength="60" autocomplete="organization" placeholder="병원명과 지점명" value="${html(clinic)}"></label>
 <label>연락처<input name="phone" type="tel" required maxlength="24" autocomplete="tel" placeholder="010-0000-0000"></label>
 <label class="consent"><input name="privacy" type="checkbox" required><span>[필수] 개인정보 수집·이용에 동의합니다. <a href="/privacy" target="_blank" rel="noopener">자세히 보기</a></span></label>
 <small>병원명과 연락처를 확인 결과 안내와 상담에 쓰고, 접수일부터 최대 3년간 보관합니다. 동의하지 않으면 신청할 수 없습니다.</small>
 <p class="error" role="alert"></p><button class="primary">무료로 확인받기</button>
 ${note?`<small>${note}</small>`:''}<button type="button" class="switch" data-action="diagnose">가입하고 질문 10개 직접 고르기</button></form>`
}
document.addEventListener('submit',async e=>{
 const form=e.target.closest?.('[data-check]')
 if(!form)return
 e.preventDefault()
 const button=form.querySelector('.primary'),error=form.querySelector('.error'),fd=new FormData(form)
 if(button.disabled)return
 error.textContent=''
 const company=fd.get('company').trim(),phone=fd.get('phone').trim(),digits=phone.replace(/\D/g,'').length
 if(!company){error.textContent='병원명을 입력해 주세요.';return}
 if(!/^\+?[0-9\s().-]+$/.test(phone)||digits<8||digits>15){error.textContent='연락처를 숫자로 확인해 주세요.';return}
 button.disabled=true
 try{
  const res=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
   company,phone,type:'diagnostic',source:'ai-index-check',request:'순위에 없는 병원 이름 확인',pageUrl:location.href})})
  if(!res.ok)throw Error()
  form.outerHTML='<div class="checkDone" role="status"><strong>신청을 받았습니다</strong><p>담당자가 답변을 확인한 뒤 남겨 주신 번호로 연락드립니다.</p></div>'
 }catch{
  error.textContent='접수하지 못했습니다. 잠시 후 다시 눌러 주세요.'
  button.disabled=false
 }
})
