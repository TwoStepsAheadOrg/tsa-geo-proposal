const topicLabel=t=>t==='지역별 미용 피부과'?'지역별 피부과':t
const el=id=>document.getElementById(id),main=el('main'),dialog=el('modal')
const html=v=>String(v).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[k])
const rate=(n,total)=>total?(100*n/total).toFixed(1)+'%':'—'
const track=(n,t)=>'<span class="track"><i style="width:'+(t?100*n/t:0)+'%"></i></span>'
const bar=(label,n,t)=>'<div class="bar" title="'+n+' / '+t+'건"><span>'+html(label)+'</span>'+track(n,t)+'<b>'+rate(n,t)+'</b></div>'
const btn=(text,action,cls='primary')=>'<button class="'+cls+'" data-action="'+action+'">'+text+'</button>'
const cta=(label,info,action)=>'<section class="cta row"><div><h2>'+label+'</h2><p>'+info+'</p></div>'+action+'</section>'
let data,name,q,model,days,sequence=0
const clean=v=>v.replace(/\s/g,'')
// Only keep a bounded, in-memory list cache. Never persist member or clinic detail.
const listCache=new Map()
let cacheGeneration=0
function invalidateLists(){
 cacheGeneration++
 listCache.clear()
 cacheShots.clear()
}
function listKey(topic){
 return 'index?'+new URLSearchParams({clinic:name,days,model,topic,subject:subject()})
}
function listRequest(key){
 const old=listCache.get(key)
 if(old&&old.until>Date.now())return old.pending
 if(listCache.size>=12)listCache.delete(listCache.keys().next().value)
 const entry={until:Date.now()+60000}
 entry.pending=api(key).catch(error=>{
  if(listCache.get(key)===entry)listCache.delete(key)
  throw error
 })
 listCache.set(key,entry)
 return entry.pending
}
async function api(path,body){
 const endpoint=location.hostname.endsWith('plurank.com')?path.replace(/^index[?]/,'ranking?'):path
 const res=await fetch('/clinic-api/'+endpoint,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,sid:indexSession})}:{})
 if(!res.headers.get('content-type')?.includes('application/json'))throw Error('연결이 지연되고 있어요. 잠시 후 다시 시도해 주세요.')
 const obj=await res.json()
 if(!res.ok)throw Error(obj.error||'다시 시도해 주세요.')
 if(body)invalidateLists()
 return obj
}
function go(values,replace=false){
 let url=new URL(location.href)
 for(const [key,val] of Object.entries(values))val==null?url.searchParams.delete(key):url.searchParams.set(key,val)
 history[replace?'replaceState':'pushState']({},'',url)
 if('topic' in values)main.querySelectorAll('[data-topic]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.topic===topicId())))
 scrollTo(0,0);load()
}
function filters(){
 return '<div class="controls">'+[['model',['전체 AI',...data.models],model+1],['days',data.observed?['최근 수집일','전체 수집일']:['최근 7일','최근 30일'],data.observed?(days===1?0:1):days===7?0:1]].map(([k,opts,idx])=>'<select aria-label="'+(k==='days'?'측정 기간':'AI 서비스')+'" id="'+k+'">'+opts.map((o,i)=>'<option '+(idx===i?'selected':'')+'>'+o+(data.beauty&&k==='model'&&i&&!data.available.includes(i-1)?' (대기)':'')+'</option>').join('')+'</select>').join('')+'</div>'
}
function method(){
 if(data.registry)return registryHelp()
 if(data.observed)return `<details class="help"><summary>언급 횟수와 평균 대비 배수는 어떻게 계산하나요?</summary><p>${data.beauty?'강남구 피부과 관련 질문 100개를 4개 서비스에서 수집 중입니다. 영문과 한글 별칭을 통합하고 지점명이 명시된 경우 구분했습니다.':'강남구 피부과 관련 질문 10개를 4개 서비스에 보냈습니다.'} 현재 조건에서 조회 ${data.attempts}건, 저장 화면 ${data.captures}장, 유효 답변 ${data.total}건입니다. AI 요약이 표시되지 않았거나 본문이 없는 경우는 언급률에서 제외합니다.</p><p>같은 병원명이 한 답변에 여러 번 나와도 1회로 셉니다. 막대 길이는 1위의 언급 횟수를 기준으로 합니다. 평균 대비 배수는 각 병원의 언급 횟수를 전체 ${data.table.length}곳의 평균(${data.average.toFixed(2)}회)으로 나눈 값입니다. 유효 답변이나 비교 기준이 없으면 —로 표시합니다. 병원명과 지역은 AI 답변에서 추출해 일부 표기를 합쳤습니다. 지점, 주소, 진료과를 별도로 검증하지 않았으며 실제 병원 수와 다를 수 있습니다. 순위는 지역 및 이름 검색 전의 언급률 기준입니다.</p></details>`
 return '<details class="help"><summary>언급률은 어떻게 계산하나요?</summary><p>선택 기간의 유효 답변 '+data.total+'건 중 병원명이 한 번 이상 나온 답변의 비율입니다. 답변이 없으면 제외합니다. 비교 평균은 예시 병원 '+data.table.length+'곳의 언급률을 단순 평균한 값입니다.</p><p>진료 항목 6개를 매일 AI 4곳에 물어본 예시입니다. 순위는 선택한 AI와 기간, 항목 기준이며 지역과 병원명 검색은 목록만 좁힙니다. 공통 조사와 개인별 맞춤 질문은 별도로 집계합니다.</p></details>'
}
function missing(v){
 if(data.registry)return noMatch(v)
 return `<section class="panel empty"><h2>‘${html(v)}’ 검색 결과가 없습니다</h2><p>현재 순위에 일치하는 병원이 없습니다. 명칭이나 지점이 모호한 경우도 포함됩니다. AI 언급률을 0%로 계산하지 않습니다.</p>${data.report?btn('내 진단 보기','saved'):btn(data.user?'맞춤 질문 5개 신청':'무료 가입하고 진단 신청','diagnose')}</section>`
}
function reportLink(){return cta('내 무료 진단',html(data.report.clinic)+'의 맞춤 질문 진단',btn('진단 보기','saved','ghost'))}
function detail(r){
 if(data.registry)return verifiedDetail(r)
 let top=data.top
 return `${gallery(data.shots,name)}<div class="grid"><section class="panel"><div class="row"><h2>AI 언급률</h2><small>${data.total}건 중 ${r.count}건</small></div>
 <strong class="big">${rate(r.count,data.total)}</strong><small>비교 병원 평균 ${rate(data.average,data.total)}</small>
 <div class="trend" aria-label="일별 언급률">${data.series.map(v=>`<i title="${v.label}　${rate(v.count,v.total)}" style="height:${v.total?100*v.count/v.total:0}%"></i>`).join('')}</div><div class="row"><small>${data.start}</small><small>일별 언급률</small><small>${data.end}</small></div></section>
 <section class="panel"><h2>AI별 언급률</h2>${data.byModel.map(v=>v.total?bar(v.label,v.count,v.total):'<div class="row spacer"><span>'+v.label+'</span><small>AI 답변 없음</small></div>').join('')}<p class="spacer">${top&&top.count?'<b class="gold">'+topicLabel(top.label)+'</b> 질문의 답변 '+top.total+'건 중 '+top.count+'건에 나왔습니다.':data.total?'이 조건에서 병원명이 나온 답변이 없습니다.':'AI 답변이 없어 언급률을 계산하지 않았습니다.'}</p></section></div>
 ${data.user?membership():cta('어떤 질문에 다른 병원만 나왔을까요?','가입하면 진료 항목별 언급률과 다른 병원 3곳을 비교하고 맞춤 질문 5개로 한 번 더 진단할 수 있어요.',btn('무료 가입하고 상세 분석 보기','join'))}${method()}`
}
function membership(){
 return `<div class="grid"><section class="panel"><h2>진료 항목별 언급률</h2>${data.detail.map(v=>bar(topicLabel(v.label),v.count,v.total)).join('')}</section><section class="panel"><h2>다른 병원과 비교</h2><p>같은 질문에서 자주 등장한 3곳입니다.</p>${[data.table.find(r=>r.name===name),...data.peers].map(r=>bar(r.name,r.count,data.total)).join('')}</section></div>
 <section class="panel"><h2>다른 병원만 등장한 질문</h2><p>항목별로 가장 최근 답변 한 건씩, 최대 3개를 보여드립니다.</p>${(data.gaps||[]).map((v,i)=>`<div class="report"><button class="gold" data-gap="${i}">캡처 보기 ↗　</button><strong>${html(v.question)}</strong><small>${v.day} · ${v.model}　언급 병원　${v.peers.map(html).join(', ')}</small></div>`).join('')||'<p>해당하는 질문이 없습니다.</p>'}</section>
 ${data.report?reportLink():cta('우리 병원 맞춤 진단','관심 항목을 선택하면 질문 5개로 진단합니다. 무료 계정당 1회 이용할 수 있어요.',btn('맞춤 질문 선택','diagnose'))}
 ${data.observed?'':data.private?privateInfo():cta('병원 관계자 전용 분석','감성 분석과 개선 제안은 해당 병원의 관계자 확인 후 열립니다.',data.claim?'<b>확인 대기 중</b>':btn('관계자 확인 신청','claim','ghost'))}
 ${consult()}`
}
function privateInfo(){
 const {tones,weakest:w}=data.private
 return `<section class="panel private"><h2>관계자 전용 분석</h2><p>가상 답변의 문맥별 분류　${['긍정','중립','부정'].map(t=>t+' '+(tones[t]||0)+'건').join('　')}</p>${w?`<p><b>${w.label}</b> 언급률이 가장 낮습니다. 병원 공식 안내 페이지에 ${w.label} 관련 정보가 정확한지 점검하고 같은 질문으로 다시 측정해 보세요.</p>`:''}</section>`
}
function consult(){
 return cta('매일 언급 변화를 확인하려면','월 구독은 맞춤 모니터링을, GEO 대행은 홈페이지 수정과 재측정을 포함합니다.',btn('도입 상담','consult','ghost'))
}
function report(){
 const items=data.report.items,results=items.flatMap(x=>x.results),total=results.filter(x=>x==='언급'||x==='미언급').length,n=results.filter(x=>x==='언급').length
 return `<section class="panel"><h2>${results.length?'맞춤 질문 '+items.length+'개 진단 결과 · 기존 수집분':'무료 진단 신청 접수'}</h2>${results.length?`<strong class="big">${rate(n,total)}</strong><p>유효 답변 ${total}건 중 ${n}건 언급 · ${['미수집','답변 없음','지점 확인 필요'].map(k=>[k,results.filter(x=>x===k).length]).filter(([,v])=>v).map(([k,v])=>k+' '+v+'건 제외').join(' · ')}</p>`:'<p>신청 접수 완료　→　병원 확인 대기　→　측정 예정<br>신청 내역은 내 병원에서 확인할 수 있습니다.</p>'}
 ${items.map((v,i)=>`<div class="report"><b class="gold">${i+1}</b>${html(v.question)}<small>${v.results.map((x,j)=>data.models[j]+' <b class="'+(x==='언급'?'gold':'')+'">'+x+'</b>').join(' ')}</small></div>`).join('')}</section>${consult()}`
}
// First visit to the ranking only: show the title and search frame while the list loads.
// The form is inert, so home() can replace it without dropping a half-typed name.
function shell(p){
 if(['clinic','hospital','q','mine','saved','research'].some(k=>p.has(k)))return ''
 return `<div class="directory ranking"><section class="indexIntro"><div class="rankTitle"><h1>강남 피부과 AI 검색 순위</h1><p>병원별 AI 언급 횟수를 불러오고 있습니다…</p></div>
 <form class="search" id="search" inert><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/></svg><input type="search" placeholder="우리 병원 이름으로 검색" aria-label="병원명"><button class="primary">검색</button></form></section><div class="standings loading" aria-hidden="true"></div></div>`
}
async function load(){
 const id=++sequence,p=new URLSearchParams(location.search)
 q=(p.get('q')||'').trim().slice(0,60);name=(p.get('clinic')||'').trim().slice(0,60)
 days=(!p.has('days')&&!name)||p.get('days')==='1'?1:p.get('days')==='30'?30:7;model=['0','1','2','3'].includes(p.get('model'))?Number(p.get('model')):-1
 main.setAttribute('aria-busy','true')
 if(!data)main.innerHTML=shell(p)||main.innerHTML
 try{
 const key=listKey(topicId())
 const next=await (!name&&!p.has('mine')?listRequest(key):api(key))
 if(id!==sequence)return
 data=next
 if(data.observed){
   const remaining=Math.max(0,(data.expected||400)-data.progress)
   const missingService=data.runs?.find(r=>data.catalog?.length-r.count===remaining)
   const source=missingService?services[missingService.model]+' ':''
   document.querySelector('.demo').textContent=!data.beauty?'실제 수집':data.jobStatus==='running'?'수집 중 '+data.progress+'/'+data.expected:remaining?source+remaining+'건 미수집':'수집 완료'
   document.querySelector('footer').innerHTML='강남구 피부과 관련 AI 답변의 병원명 언급 통계입니다. 순위는 AI 답변의 언급 빈도이며 진료 수준을 평가하지 않습니다. 투스텝스어헤드 주식회사 · <a href="/privacy" target="_blank" rel="noopener">개인정보처리방침</a>'
 }
 el('memberNav').hidden=!data.member
 el('memberNav').classList.toggle('alert',!!data.member?.unread)
 el('account').textContent=data.user?'내 계정':'로그인'
 const r=data.table.find(v=>v.name===name),saved=p.has('saved')&&data.report?.clinic===name
 if(!data.registry&&!name&&q&&!p.has('list')&&!p.has('hospital')){
   const match=data.table.find(v=>clean(v.name)===clean(q))
   if(match)return go({clinic:match.name},true)
 }
 document.title=name?name+' AI 검색 지수 · Plurank':'강남 피부과 AI 검색 순위 · Plurank'
 if(accountView()){
  document.title='내 병원 · Plurank'
  main.innerHTML=myPage()
  return
 }
 main.innerHTML=name?`<button class="back" data-action="back">←　${q?'검색 결과':'병원 목록'}</button><div class="row"><div class="clinic"><h1>${html(name)}</h1><p>${data.observed?'':'서울 강남구'} ${r?.area||''} ${!saved&&topicId()>=0?'· '+topicLabel(data.topics[topicId()]):''} · ${saved?'무료 진단':'AI 검색 지수'} · ${data.observed?'실제 수집':'가상 데이터'}</p></div>${r&&!saved?'<div class="controls">'+subjectOpt()+filters()+'</div>':''}</div>${saved?report():r?detail(r):missing(name)}`:home()
 if(!name)bindSearch()
 if(r&&data.member&&!saved)main.querySelector('.clinic').closest('.row').insertAdjacentHTML('afterend',memberToolbar(r))
 if(data.registry)document.querySelector('.demo').title='최근 수집일 기준 · '+data.progress+' / '+data.expected+'건'
 if(r&&!saved&&data.registry&&(topicId()>=0||subject()||model!==-1||days===1))main.querySelector('.controls')?.insertAdjacentHTML('beforeend',btn('필터 초기화','clearFilters','gold'))
 if(name&&/^part[0-5]$/.test(p.get('part')))document.getElementById(p.get('part'))?.scrollIntoView()
 }catch(e){if(id!==sequence)return;main.innerHTML='<p>'+html(e.message)+'</p>'+btn('다시 시도','retry')}
 finally{if(id===sequence)main.removeAttribute('aria-busy')}
}
function modal(title,body,submit,label){
 dialog.innerHTML=`<div class="row"><h2 id="heading">${title}</h2>${btn('×','close','close')}</div><form>${body}<p class="error" role="alert"></p>${label?'<button class="primary">'+label+'</button>':''}</form>`
 if(!dialog.open)dialog.showModal()
 dialog.querySelector('form').onsubmit=async e=>{
  e.preventDefault()
  const form=e.currentTarget,button=form.querySelector('.primary')
  if(!button||button.disabled||!submit)return
  button.disabled=true
  try{await submit(new FormData(form))}catch(err){form.querySelector('.error').textContent=err.message}finally{button.disabled=false}
 }
}
function auth(join,then,interest=name||q,origin='account'){
 if(data.registry)return leadAuth(join,then,interest,origin)
 const comparing=origin.startsWith('compare')
 const field=join?`<label>관심 병원 <small>선택</small><input name="interest" maxlength="60" value="${html(interest)}" placeholder="병원명 또는 지점명"></label>`:''

 modal(join?(comparing?'경쟁 병원 분석 열기':'무료 회원가입'):'로그인',`<p>${comparing?html(interest)+' 대신 언급된 병원과 답변 원문을 확인하세요.':'병원 분석을 이어서 확인하세요.'}</p>${field}<label>이메일<input name="email" type="email" required autocomplete="email" placeholder="name@example.com"></label><label>비밀번호<input name="password" type="password" required minlength="10" maxlength="128" placeholder="10자 이상" autocomplete="${join?'new-password':'current-password'}"></label><small>로컬 체험용입니다. 테스트 이메일과 전용 비밀번호를 사용하세요. ${join?'가입 경로와 입력한 관심 병원이 이 기기에 저장됩니다.':''}</small>`,async fd=>{
  await api(join?'join':'login',{...Object.fromEntries(fd),origin});cacheShots.clear();dialog.close();await load()
  if(then)then()
  else if(name)document.querySelector('.grid + .grid')?.scrollIntoView({behavior:'smooth',block:'center'})
 },join?'무료 가입하고 계속':'로그인')
 const toggle=document.createElement('button');toggle.className='switch';toggle.textContent=join?'이미 가입했어요 · 로그인':'무료 회원가입';toggle.onclick=()=>auth(!join,then,interest,origin);dialog.append(toggle)
}
function diagnose(){
 if(data.registry)return diagnosisFlow()
 if(!data.user)return auth(true,diagnose,name||q,'diagnosis')
 if(data.report)return actions.saved()
 const clinic=name||q
 modal('맞춤 질문 5개 무료 진단',`<p>${html(clinic)} · 관심 항목을 2~3개 선택하세요.</p><div class="pick">${data.topics.map(t=>'<label><input type="checkbox" name="topics" value="'+t+'"> '+topicLabel(t)+'</label>').join('')}</div><small>계정당 1회입니다. ${data.observed?'명부와 연결된 병원은 기존 수집분으로 결과를 보여드립니다. 그 외에는 신청만 저장됩니다.':'예시 병원은 가상 결과를 제공하고, 목록에 없는 병원은 신청만 저장합니다.'}</small>`,async fd=>{
 await api('report',{clinic,topics:fd.getAll('topics')});dialog.close();go({clinic,saved:1})
 },'무료 진단 신청')
}
const actions={
 previewJoin:()=>auth(true,()=>go({view:"free"})),askConsult:()=>auth(true,actions.consult,name,'consult'),reset:()=>go({hospital:null,focus:null,part:null,subject:null,q:null,area:null,topic:null,page:null,days:null,model:null}),clearArea:()=>go({area:null,page:null}),
 back:()=>go({mine:null,part:null,clinic:null,saved:null,hospital:null,list:q?null:1}),saved:()=>go({clinic:data.report.clinic,saved:1,part:null,hospital:null}),clearFilters:()=>{dialog.close();go({topic:null,subject:null,part:null,model:null,days:null,page:null})},retry:load,close:()=>dialog.close(),join:()=>auth(true),diagnose,
 claim:()=>modal('관계자 확인 신청','<p>'+html(name)+' 담당자로 확인을 요청합니다. 관리자가 별도로 소속을 확인한 후 승인합니다.</p><small>요청이 접수됩니다.</small>',async()=>{await api('claim',{clinic:name});dialog.close();await load()},'신청하기'),
 consult:()=>data.member?location.assign('?mine=plans'):modal('도입 상담','<p>'+html(name)+' · 관심 서비스를 선택하세요.</p><label>서비스 <select name="service"><option>월 구독</option><option>GEO 대행</option></select></label><small>상담은 무료입니다.</small>',async fd=>{await api('consult',{clinic:name,service:fd.get('service')});await load();modal('상담 신청을 저장했습니다','<p>'+html(name)+' · '+html(data.requests.join(', '))+'</p><small>신청이 접수되었습니다.</small>')},'상담 신청'),
 unmarket:async()=>{await api('marketing-off',{});dialog.close();await load()},logout:async()=>{await api('logout',{});history.replaceState({},'',location.pathname);cacheShots.clear();openSet=[];openGroups=null;hidePeek();dialog.replaceChildren();dialog.close();main.replaceChildren();await load()}
}
el('account').onclick=()=>{if(!data?.user)return auth(false);modal('내 계정','<p>'+html(data.user)+'</p><small>무료 회원</small>'+(data.member?'<div class="myActions"><a href="?mine=1">내 병원</a><a href="?mine=plans">유료 서비스 · 신청 내역</a></div>':'')+(data.report?btn('내 무료 진단 보기','saved','switch'):'')+(data.marketing?btn('안내 이메일 수신 동의 철회','unmarket','switch'):'')+btn('로그아웃','logout','switch'))}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.dataset.name)go({clinic:b.dataset.name,days,saved:null,part:null,hospital:null})
 if(b.dataset.action){e.preventDefault();if(b.dataset.action==='saved')dialog.close();actions[b.dataset.action]()}
})
main.addEventListener('submit',e=>{e.preventDefault();if(e.target.id!=='search')return;go({mine:null,area:null,topic:null,subject:null,part:null,model:null,days:null,hospital:null,q:new FormData(e.target).get('q').trim(),clinic:null,list:null,saved:null,page:null})})
main.addEventListener('change',e=>{if(e.target.id==='area')go({area:data.areas[e.target.selectedIndex-1],page:null});if(e.target.id==='model')go({model:e.target.selectedIndex-1});if(e.target.id==='days')go({days:data.observed?(e.target.selectedIndex?7:1):e.target.selectedIndex?30:7})})
window.onpopstate=()=>{dialog.close();load()}
window.addEventListener('pageshow',e=>{if(e.persisted){invalidateLists();load()}})
let warmTopic
main.addEventListener('pointerover',e=>{
 const b=e.target.closest('[data-topic]')
 if(!b||name||e.pointerType!=='mouse')return
 clearTimeout(warmTopic)
 warmTopic=setTimeout(()=>{
   if(b.isConnected&&b.matches(':hover')&&!subject())listRequest(listKey(+b.dataset.topic)).catch(()=>{})
 },140)
})
load()
