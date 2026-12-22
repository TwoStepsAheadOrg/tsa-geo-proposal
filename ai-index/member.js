const memberURL=(extra={})=>'?'+new URLSearchParams(extra)
const accountView=()=>data.member&&!name&&!q&&!stateKey('list')&&!stateKey('research')&&stateKey('mine')
const memberPost=values=>api('member',{clinic:data.member.clinic,...values})
const memberLink=(n,part='')=>memberURL({clinic:n,...(part?{part}:{})})
const heart=(kind,value,label='')=>{
 const saved=data.member[kind].includes(value)
 return `<button class="watchBtn" data-watch="${kind}" data-item="${html(value)}" aria-pressed="${saved}" title="${saved?'저장 해제':'저장'}" aria-label="${html(label||value)} ${saved?'저장 해제':'저장'}">${saved?'★':'☆'}</button>`
}
function memberToolbar(r){
 const p=data.member
 if(!p)return ''
 if(r.name===p.clinic)return '<div class="memberTools"><a href="?mine=1">← 내 병원</a><a href="?mine=plans">유료 서비스 보기 ↗</a></div>'
 return `<div class="memberTools"><button data-choose="${html(r.name)}">내 병원으로 설정</button>${p.known?heart('rival',r.name)+' 경쟁 병원':''}</div>`
}
function memberTop(){
 const p=data.member, plans=stateKey('mine')==='plans'
 return `<div class="myHeader"><div><div class="myLabel">무료 회원　·　${p.day} 수집 기준</div><h1>${html(p.clinic||'내 병원')} <button data-pick="clinic">${p.clinic?'변경':'선택'} ⌄</button></h1></div>
 <div class="myNav"><a class="${plans?'':'current'}" href="?mine=1">내 병원</a><a class="${plans?'current':''}" href="?mine=plans">유료 서비스${p.tickets.length?' · 접수 '+p.tickets.length:''}</a></div></div>`
}
function plansPanel(){
 const p=data.member
 const cards=[['월 모니터링','매일 우리 병원 노출을 확인하려면',['맞춤 질문과 경쟁 병원 설정','AI별 답변 원본과 언급 변화 추적','새로 언급되거나 빠진 질문 알림']],['GEO 최적화','다른 병원만 나오는 질문을 개선하려면',['월 모니터링 포함','AI가 인용한 출처와 홈페이지 분석','콘텐츠 개선 및 적용 전후 재측정']]]
 return `<div class="myPlans">${cards.map(([plan,desc,items])=>{
 const sent=p.tickets.find(t=>t.clinic===p.clinic&&t.plan===plan)
 return `<section class="panel"><h2>${plan}</h2><p>${desc}</p><ul>${items.map(t=>'<li>'+t+'</li>').join('')}</ul>
 ${sent?'<strong class="sent">상담 접수 완료</strong>':p.clinic?`<button class="primary" data-plan="${plan}">${plan} 상담 신청 ↗</button>`:'<button class="primary" data-pick="clinic">병원 선택하기</button>'}</section>`
 }).join('')}</div>
 <p class="myNote">질문 수와 작업 범위에 따라 견적을 안내하는 상품입니다. 상담 신청 시에는 결제되지 않습니다.</p>
 <section class="panel"><h2>상담 신청 내역</h2>${p.tickets.map(t=>`<div class="myLine"><b>${html(t.clinic)}</b><span>${t.plan}</span><small>${new Date(t.time.replace(' ','T')+'Z').toLocaleDateString('ko-KR')} · 접수 완료</small></div>`).join('')||'<p>아직 신청한 상담이 없습니다.</p>'}</section>`
}
function myQuestion(x){
 const p=data.member
 const marks=p.marks[x.id]
 const state=(m)=>x.purpose==='정보 탐색'?x.states[m]===true?'답변 표시':x.states[m]===false?'미표시':'미수집':({hit:'언급',miss:'언급 없음',unknown:'확인 필요'})[marks?.[m]]||(x.states[m]===null?'미수집':'미표시')
 return `<div class="myLine">${heart('question',x.id,x.search)}<button class="lineLink" data-catalog="${x.id}">${html(x.search)} <small>${x.purpose==='정보 탐색'?'정보 탐색':'캡처 보기'} ↗</small></button><div class="myIcons">${services.map((s,m)=>`<span title="${s} · ${state(m)}" aria-label="${s} ${state(m)}" class="${['언급','답변 표시'].includes(state(m))?'':'quietAI'}">${dashboardIcon(m)}</span>`).join('')}</div></div>`
}
function myPage(){
 const p=data.member
 const history=(data.report?reportLink():'')+p.national.map(t=>`<section class="panel"><h2>${html(t.clinic)} · 모니터링 신청 접수</h2><p>${html(t.address)}</p><small>신청을 확인하고 있습니다.</small></section>`).join('')
 if(stateKey('mine')==='plans')return memberTop()+plansPanel()
 if(!p.known)return memberTop()+history+`<section class="panel introMine"><h2>${p.clinic?'아직 순위에 연결된 병원이 없습니다':'내 병원에 등록할 병원을 선택하세요'}</h2><p>분석 중인 강남구 병원을 선택하면 다음 방문부터 이곳에 표시됩니다.</p><button class="primary" data-pick="clinic">병원 찾기</button>　<a href="?list=1">전국 병원 검색 ↗</a></section>`
 const h=p.me
 const byId=id=>data.catalog.find(x=>x.id===id)
 const watched=p.question.map(byId).filter(Boolean)
 const rivals=p.peers.filter(x=>p.rival.includes(x.name))
 const peers=rivals.length?rivals:p.peers.slice(0,3)
 const signals=p.events.slice().sort((a,b)=>Number(p.question.includes(b.id))-Number(p.question.includes(a.id)))
 const facts=[['언급 순위',h.rank||'–',h.rank?'위':'','강남구 피부과 기준'],['AI 언급',h.count,'회',`유효 답변 ${p.total}건 중 ${rate(h.count,p.total)}`],['놓친 질문',p.gaps.length,'개','다른 병원만 등장'],['전일 대비',p.delta==null?'–':(p.delta>0?'+':'')+p.delta,p.delta==null?'':'회',p.delta==null?'같은 조건의 전일 자료 없음':p.comparable+'건 비교']]
 return memberTop()+`<section class="clinicSummary">${facts.map(([k,v,u,sub])=>`<div><span>${k}</span><strong>${v}<small>${u}</small></strong><p>${sub}</p></div>`).join('')}</section>
 <div class="myActions"><a href="${memberLink(p.clinic)}">상세 리포트 ↗</a><a href="${memberLink(p.clinic,'part2')}">놓친 질문 보기 ↗</a>${data.report?'':'<button data-mytest>무료 진단 받기 ↗</button>'}</div>
 ${signals.length?`<section class="panel"><div class="row"><h2>전일 대비 변화 · ${signals.length}건</h2>${p.unread?'<button data-seen>읽음 표시</button>':'<small>확인 완료</small>'}</div>${signals.map(x=>`<button class="myLine" data-catalog="${x.id}">${html(byId(x.id)?.search||x.id)} · ${services[x.model]}　${x.added?'새로 언급':'언급에서 빠짐'} ↗</button>`).join('')}</section>`:''}
 <div class="myColumns"><section class="panel"><div class="row"><h2>관심 질문</h2><button data-pick="question">＋ 질문 추가</button></div>
 <p>${watched.length?(watched.some(x=>x.purpose==='정보 탐색')?'색이 있는 아이콘은 병원 언급 또는 정보 탐색 답변을 뜻합니다.':'우리 병원을 언급한 AI만 색으로 표시합니다.'):'놓친 질문 중 다시 확인할 항목을 별표로 저장하세요.'}</p>
 ${(watched.length?watched:p.gaps.map(byId).filter(Boolean).slice(0,3)).map(myQuestion).join('')||'<p>관심 질문을 추가하세요.</p>'}</section>
 <section class="panel"><div class="row"><h2>경쟁 병원</h2><button data-pick="rival">＋ 병원 추가</button></div>
 <p>${rivals.length?'최근 수집일 기준 AI 언급 횟수':'놓친 질문에 자주 나온 병원입니다. 별표로 저장하세요.'}</p>
 ${[h,...peers].map((v,i)=>`<div class="myLine">${i?heart('rival',v.name):'<small class="mineTag">내 병원</small>'}<a class="lineLink" href="${memberLink(v.name)}">${html(v.name)}</a><span class="miniBar"><i style="width:${v.count*100/Math.max(1,h.count,...peers.map(t=>t.count))}%"></i></span><b>${v.count}회</b></div>`).join('')}</section></div>
 <section class="myOffer"><div><h2>맞춤 질문으로 매일 추적할까요?</h2><p>우리 병원에 필요한 질문을 추가하거나, 콘텐츠 개선과 재측정까지 맡길 수 있습니다.</p></div><a href="?mine=plans">유료 서비스 비교 ↗</a></section>`+history
}
function memberPick(kind){
 const p=data.member,isQ=kind==='question',me=kind==='clinic'
 const opts=isQ?data.catalog.map(q=>[q.id,q.search,q.purpose]):data.table.filter(r=>r.name!==p.clinic).map(r=>[r.name,r.name,r.area])
 modal(isQ?'관심 질문 선택':me?'내 병원 선택':'경쟁 병원 선택','<input id="mySearch" type="search" placeholder="'+(isQ?'시술명 또는 검색어':'병원명 또는 동네')+'" aria-label="검색"><div id="myPicks"></div>')
 const show=()=>{
  const s=clean(el('mySearch').value).toLowerCase()
  el('myPicks').innerHTML=opts.filter(([k,v,a])=>clean(v+a).toLowerCase().includes(s)).map(([k,v,a])=>`<button type="button" class="myLine" data-add="${html(k)}">${html(v)}<small>${html(a)}</small><b>${!me&&p[kind].includes(k)?'저장 해제':'선택'}</b></button>`).join('')||'일치하는 결과가 없습니다.'
 }
 el('mySearch').oninput=show;show();el('mySearch').focus()
 el('myPicks').onclick=e=>{
  const item=e.target.closest('[data-add]')?.dataset.add
  if(item)saveMember(me?{action:'set',clinic:item}:{action:'watch',kind,item,save:!p[kind].includes(item)})
 }
}
async function saveMember(body){
 try{await memberPost(body);dialog.close();await load()}
 catch(e){modal('저장하지 못했습니다',html(e.message))}
}
function inquiry(plan){
 const p=data.member
 modal(plan+' 상담 신청',`<div class="leadForm"><p><b>${html(p.clinic)}</b> · ${html(data.user)}</p><p>관심 질문 ${p.question.length}개와 경쟁 병원 ${p.rival.length}곳을 함께 저장합니다.</p>
 <label>담당자명<input name="contact" required maxlength="40" value="${html(p.contact||'')}" placeholder="테스트 이름"></label>
 <label>문의 내용 <small>선택</small><textarea name="note" maxlength="500" placeholder="추적할 시술이나 개선하고 싶은 점"></textarea></label>
 <label class="consent"><input type="checkbox" name="agree" required> 상담 안내를 위해 가입 이메일과 신청 정보를 사용하는 데 동의합니다.</label><small>상담 이력은 최대 3년간 보관합니다. 환자 정보는 입력하지 마세요.</small></div>`,async fd=>{
  await memberPost({action:'inquiry',plan,contact:fd.get('contact'),note:fd.get('note'),agree:fd.has('agree')})
  dialog.close();await load()
  modal('상담 신청이 접수됐습니다','<p>'+html(p.clinic)+' · '+plan+'</p><p>내 병원 → 유료 서비스에서 신청 내역을 확인하세요. 가입 이메일로 안내드릴게요.</p>'+btn('확인','close'))
 },'상담 신청하기')
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||!data?.member)return
 const t=b.dataset,p=data.member
 if(t.pick)memberPick(t.pick)
 if(t.plan)inquiry(t.plan)
 if(t.choose)modal('내 병원 설정','<p>'+html(t.choose)+'을 내 병원 메뉴에 표시합니다.</p>',async()=>{await memberPost({action:'set',clinic:t.choose});location.assign('?mine=1')},'설정하기')
 if(t.watch){
  const body={action:'watch',kind:t.watch,item:t.item,save:!p[t.watch].includes(t.item)}
  if(dialog.open){
   b.disabled=true
   memberPost(body).then(async()=>{await load();if(b.isConnected)b.outerHTML=heart(t.watch,t.item)}).catch(e=>modal('저장하지 못했습니다',html(e.message)))
  }else saveMember(body)
 }
 if('seen' in t)saveMember({action:'seen'})
 if('mytest' in t)prepareDiagnosis(p.clinic,data.interests)
})
