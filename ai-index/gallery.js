const stateKey=k=>new URLSearchParams(location.search).get(k)||''
const sector=()=>data.areas.includes(stateKey('area'))?stateKey('area'):''
const topicId=()=>/^[0-9]$/.test(stateKey('topic'))?Number(stateKey('topic')):-1
const selector=(id,label,values,sel)=>`<select id="${id}" aria-label="${label}">${values.map((o,i)=>`<option ${sel===i?'selected':''}>${o}</option>`).join('')}</select>`
const screenIcon='<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 16 5-5 4 4 2-2 5 5"/><circle cx="16" cy="9" r="1"/></svg>'
function home(){
 hidePeek();if(data.paired&&['info','rank','naver'].includes(stateKey('research')))return questionView()
 const base=data.table.filter(r=>[r.name,...(r.aliases||[])].some(v=>clean(v).toLowerCase().includes(clean(q).toLowerCase())))
 const list=base.filter(r=>!sector()||sector()===r.area)
 const leader=data.table[0]?.count||0
 const size=12,last=Math.max(1,Math.ceil(list.length/size)),page=Math.min(last,Math.max(1,parseInt(stateKey('page'),10)||1))
 const first=Math.max(1,Math.min(last-4,page-2))
 const pager=(i,t)=>`<button data-page="${i}" ${i===page?'aria-current="page"':''} ${i<1||i>last?'disabled':''}>${t}</button>`
 const stamp=data.beauty?data.end+' '+new Date(data.updated).toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hour12:false})+' 기준':data.start+' – '+data.end
 return `<div class="directory ranking"><section class="indexIntro">
 <div class="rankTitle"><h1>강남 피부과 AI 검색 순위</h1>
 <p>병원 <b>${data.table.length}곳</b>　·　질문 <b>${data.questions}개</b>　·　AI 답변 <b>${data.total}건</b></p></div>
 <form class="search" id="search"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/></svg><input type="search" name="q" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="suggestions" aria-expanded="false" maxlength="60" placeholder="우리 병원 이름으로 검색" aria-label="병원명" value="${html(q)}"><button class="primary">검색</button><div hidden class="clinicPicks" id="suggestions" role="listbox" aria-label="병원 추천"></div></form></section>
 ${data.registry&&(stateKey('hospital')||q)?'<section id="nationalResults">전국 병원 검색 중…</section>'+'<button class="switch" data-action="reset">전체 순위 보기</button></div>':`<div class="topicLine">${['전체 항목',...data.topics.map(topicLabel)].map((t,i)=>`<button data-topic="${i-1}" aria-pressed="${topicId()===i-1}">${t}</button>`).join('')}</div>
 <div class="row tools"><div><h2>${q||sector()?'검색 결과':'AI 언급 순위'} <em>${list.length}곳</em></h2><small>${stamp}</small></div><div class="controls">${q||sector()||topicId()!==-1||model!==-1||days!==1||subject()?btn('초기화','reset','reset'):''}${selector('area','소재지',['전체 지역',...data.areas],data.areas.indexOf(sector())+1)}${subjectOpt()}${filters()}</div></div>
 ${data.observed&&!data.total?'<p class="liveNote">'+(data.attempts?'AI 답변이 표시되지 않아 언급 통계에서 제외했습니다. 당시 검색 화면은 캡처에서 확인하세요.':'이 조건에 해당하는 수집 기록이 아직 없습니다.')+'</p>':''}
 ${list.length?`${rankingRows(list.slice((page-1)*size,page*size),leader)}
 <div class="pages">${pager(page-1,'‹')}${Array.from({length:Math.min(5,last)},(_,i)=>pager(first+i,first+i)).join('')}${pager(page+1,'›')}</div>`:base.length?cta('이 지역에는 일치하는 병원이 없어요.','지역 조건을 해제해 보세요.',btn('전체 지역','clearArea')):missing(q)}
 ${data.paired&&!q?runTabs():''}${data.report?reportLink():''}${method()}</div>`}
`
}
const services=['ChatGPT','Gemini','Google AI 개요','네이버 AI 브리핑']
const answerMark=['ChatGPT','Gemini','Google','NAVER']
const mentioned=(s,n)=>s.clinics.some(([v])=>v===n)
function fourScreens(group){
 if(!data.registry||!group?.length)return group
 return services.map((_,model)=>group.find(s=>s.model===model)||{
  model,day:group[0].day,question:group[0].question,valid:false,missing:true,clinics:[],url:null
 })
}
function verdict(s,n){
 if(s.missing)return '미수집'
 if(!n&&s.valid)return '답변 표시'
 if(s.ambiguous)return '지점 확인 필요'
 if(s.valid===false)return s.model===3?'브리핑 미표시':'AI 답변 없음'
 return mentioned(s,n)?html(n)+' 언급':'언급없음'
}
function summary(shots,n){
 const valid=shots.filter(s=>s.valid!==false)
 if(!n)return 'AI 답변 '+valid.length+'건'
 return valid.length?'유효 답변 '+valid.length+'건 중 '+valid.filter(s=>mentioned(s,n)).length+'건 언급':'유효 답변 없음'
}
function screen(s,n){
 if(s.missing)return '<div class="noImage">아직 수집된 화면이 없습니다.</div>'
 if(s.valid!==undefined&&!s.url)return '<div class="noImage">저장된 캡처가 없습니다.</div>' 
 if(s.url)return `<img src="${html(s.url)}" alt="${html(services[s.model])} 원본 캡처">`
 const k=s.model,places=s.clinics
 const intro=['강남구에서 '+s.topic+' 관련 정보를 확인할 수 있는 피부과를 정리했어요.','서울 강남구에서 '+s.topic+' 상담을 알아보고 계시는군요. 아래 병원별 위치와 안내를 확인해 보세요.','서울 강남구에서 '+s.topic+' 관련 정보를 제공하는 곳은 다음과 같습니다.','강남구 '+s.topic+' 관련 피부과 정보와 위치를 모았습니다.'][k]
 return `<div class="paper service${k}"><div class="appTitle">${answerMark[k]}<span>예시 화면</span></div><div class="prompt">${html(s.question)}</div><div class="answer"><b>${['ChatGPT','✦ Gemini','AI 개요','AI 브리핑'][k]}</b><div>${places.length?html(intro):'이 질문에서는 특정 병원을 안내하지 않았습니다. 병원별 공식 진료 안내를 확인해 주세요.'}</div>
 ${places.map(([v,a],i)=>`<div class="place"><strong>${i+1}. ${v===n?'<mark>'+html(v)+'</mark>':html(v)}</strong><span>서울 강남구 ${html(a)}　·　${html(s.topic)} 문의</span></div>`).join('')}
 <div class="note">방문 전 병원 홈페이지에서 진료 일정과 예약 방법을 확인하세요.</div></div></div>`
}
function gallery(shots,n){
 shots=fourScreens(shots)
 if(!shots?.length)return '<p>이 조건에는 표시할 답변이 없습니다.</p>'
 return `<div class="gallery">${pickGroup(data.groups,n,shots,"detail")}<div class="row"><h2>답변 캡처 <small>${data.observed?'실제 수집':'가상 예시'}</small></h2><small>${shots[0].day}　·　${summary(shots,n)}</small></div><div class="questionTitle">${html(shots[0].question)}${shots[0].search?'<small class="queryPair">구글 · 네이버　'+html(shots[0].search)+'</small>':''}</div>
 <div class="captures">${shots.map((s,i)=>`<button class="shot" ${s.missing?"disabled":""} data-shot="${i}" aria-label="${services[s.model]} 캡처 확대"><div class="row"><b class="serviceLabel">${dashboardIcon(s.model)}${services[s.model]}</b><span>↗</span></div><div class="mini">${screen(s,n)}</div><div class="status ${mentioned(s,n)?'yes':''}">${verdict(s,n)}</div></button>`).join('')}</div></div>`
}
function dashboardIcon(a) {
  return [
    '<svg viewBox="0 0 32 32">' +
      Array.from(
        { length: 6 },
        (_, i) =>
          '<path transform="rotate(' +
          i * 60 +
          ' 16 16)" d="M11 18V9a6.4 6.4 0 0 1 12-3L25 10 16 15" fill="none" stroke="#151719" stroke-width="2.1" stroke-linejoin="round"/>',
      ).join("") +
      "</svg>",
    '<i style="color:#5d79e7">✦</i>',
    '<i style="color:#ce7047">✳</i>',
    '<i style="color:#167577">◈</i>',
    '<i style="color:#4279e5">G</i>',
    '<i style="color:#03b753">N</i>',
    '<i style="color:#3976c8">G</i>',
    '<i style="color:#3976c8">D</i>',
  ][[0,1,4,5][a]];
}
function pickGroup(groups,n,shots,where){
 if(!groups||groups.length<2)return ''
 return `<select class="questionPick" data-where="${where}" aria-label="수집 날짜 및 질문">${groups.map((g,i)=>`<option value="${i}" ${g===shots||g[0].day===shots[0].day&&g[0].question===shots[0].question?'selected':''}>${summary(g,n)}　·　${data.beauty?html(g[0].question):g[0].day+"　"+html(g[0].topic)}</option>`).join('')}</select>`
}
let openGroups
document.addEventListener('change',e=>{
 const where=e.target.dataset.where
 if(where==='modal')showCapture(openGroups[e.target.selectedIndex],openName)
 if(where==='detail'){
  data.shots=data.groups[e.target.selectedIndex]
  e.target.closest('.gallery').outerHTML=gallery(data.shots,name)
 }
})
document.addEventListener('click',e=>{
 if(e.target.matches('.enlarged img'))e.target.classList.toggle('native')
})
document.addEventListener('error',e=>{
 if(e.target.matches?.('img[src^="/clinic-api/image/"]')){
  const fallback=document.createElement('div');fallback.className='noImage';fallback.textContent='캡처를 불러오지 못했습니다.'
  e.target.replaceWith(fallback)
 }
},true)
let openSet=[],openName='',position=-1,compareScroll=0
function showCapture(shots,n,index=-1){
 if(data.registry&&index>=0)index=shots[index].model
 shots=fourScreens(shots)
 if(index>=0&&shots[index]?.missing)return
 if(!data.user&&n&&shots?.length)return lockedCapture(shots,n)
 hidePeek()
 if(!shots?.length)return
 if(!dialog.open)compareScroll=0
 else if(position<0)compareScroll=dialog.scrollTop
 openSet=shots;openName=n;position=index
 const split=index<0&&shots.length>1,s=shots[Math.max(0,index)],back=!split&&shots.length>1
 const status=x=>`<span class="verdict ${mentioned(x,n)?'yes':''}">${verdict(x,n)}</span>`
 const logo=x=>`<b class="serviceLabel">${dashboardIcon(x.model)}${services[x.model]}</b>`
 dialog.classList.add('viewer')
 dialog.classList.toggle('compare',split)
 dialog.innerHTML=`<div class="row viewerHead"><h2 id="heading">${html(n||s.search||"질문별 비교")} <small>${s.day} · ${data.observed?'답변 캡처':'가상 예시'}</small></h2>
 ${data.member?.known&&s.intent?heart("question",s.intent,s.search):""}<button class="close" aria-label="닫기" data-action="close">×</button></div>
 ${index<0||shots.length===1?pickGroup(openGroups,n,shots,'modal'):''}
 <div class="row comparisonQ"><strong>${html(split?s.question:s.original||s.question)}${split&&s.search?'<small class="queryPair">구글 · 네이버　'+html(s.search)+'</small>':''}</strong>${split?`<small>${summary(shots,n)}</small>`:back?'<button data-compare>← 전체 비교</button>':''}</div>
 ${split?`<div class="wall cols${shots.length}">${shots.map((x,i)=>`<button class="capturePanel" ${x.missing?"disabled":""} data-enlarge="${i}" aria-label="${services[x.model]} 캡처 확대"><div class="row">${logo(x)}<span>↗</span></div><div class="mini">${screen(x,n)}</div><div class="row">${status(x)}<small>${x.missing?"":"캡처 확대 ↗"}</small></div></button>`).join('')}</div>`:`<div class="row info">${logo(s)}${status(s)}</div>${s.term?`<p class="evidence">${html(s.excerpt).replace(html(s.term),'<mark>'+html(s.term)+'</mark>')}</p>`:''}${sourceLinks(s)}${s.answer?'<details class="fullAnswer"><summary>답변 원문 보기</summary><p>'+html(s.answer)+'</p></details>':''}<div class="enlarged">${screen(s,n)}</div>`}
 <div class="row end"><small>${data.observed?(split?'화면을 선택해 원본을 확대하세요.':'이미지를 클릭하면 원본 크기로 볼 수 있습니다.'):'가상 답변으로 재현한 화면입니다.'}</small>${n&&n!==name?'<button class="primary" data-name="'+html(n)+'">병원 상세 보기 ↗</button>':''}</div>`
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=split?compareScroll:0
 if(back)dialog.querySelector('[data-compare]').focus({preventScroll:true})
}
document.getElementById('modal').addEventListener('close',()=>dialog.classList.remove('viewer','compare'))
document.getElementById('modal').addEventListener('cancel',e=>{
 if(dialog.classList.contains('viewer')&&position>=0&&openSet.length>1){
  e.preventDefault();showCapture(openSet,openName)
 }
})
document.addEventListener('click',async e=>{
 const b=e.target.closest('button')
 if(!b)return
 const d=b.dataset
 if(d.name&&dialog.open)dialog.close()
 if(d.page)go({page:d.page})
 if(d.topic)go({subject:null,topic:d.topic,page:null})
 if(d.shot){openGroups=data.groups;showCapture(fourScreens(data.shots),name,+d.shot)}
 if(d.enlarge)showCapture(openSet,openName,+d.enlarge)
 if('compare' in d)showCapture(openSet,openName)
 if(d.gap){const gap=data.gaps[+d.gap];openGroups=null;showCapture(data.groups.find(g=>g[0].day===gap.day&&g[0].question===gap.question)||[gap.shot],name)}
 if(d.preview){
  b.disabled=true
  const version=sequence
  try{
   hidePeek();const shots=await fetchSample(d.preview)
   if(version===sequence&&!shots.length&&!data.user)return auth(true,async()=>{const fresh=await fetchSample(d.preview);openGroups=fresh.groups;if(fresh.length)showCapture(fresh,d.preview)},d.preview,'capture')
   if(version===sequence&&!shots.length){
    const filtered=topicId()>=0||subject()||model!==-1||days===1
    return modal('현재 조건에 맞는 캡처가 없습니다','<p>'+html(d.preview)+'의 '+(data.user?'수집 기록':'공개 대표 질문')+'을 이 조건에서 볼 수 없습니다.</p>'+(filtered?btn('필터 초기화','clearFilters'):''))
   }
   if(version===sequence){openGroups=shots.groups;showCapture(shots,d.preview)}
  }catch(err){modal('캡처를 불러오지 못했습니다','<p>다시 시도해 주세요.</p>')}
  finally{b.disabled=false}
 }
})
let previewTimer,activePeek
const cacheShots=new Map()
function fetchSample(clinic){
 const key='index?'+new URLSearchParams({clinic,days,model,topic:topicId(),subject:subject()})
 if(!cacheShots.has(key))cacheShots.set(key,api(key).then(r=>Object.assign(r.shots,{groups:r.groups})).catch(err=>{cacheShots.delete(key);throw err}))
 return cacheShots.get(key)
}
function hidePeek(){
 clearTimeout(previewTimer)
 activePeek=null
 document.getElementById('hoverPreview')?.remove()
}
function hoverSample(b){
 if(!b||activePeek===b||dialog.open||!matchMedia('(hover: hover) and (min-width: 900px)').matches)return
 hidePeek()
 activePeek=b
 previewTimer=setTimeout(async()=>{
  const n=b.dataset.preview
  try{
   const shots=await fetchSample(n)
   if(activePeek!==b||!b.isConnected||dialog.open||!shots?.length)return
   const s=shots.find(x=>mentioned(x,n))||shots[0]
   const tip=document.createElement('div'),rect=b.getBoundingClientRect()
   tip.id='hoverPreview';tip.setAttribute('aria-hidden','true')
   tip.style.left=rect.left-332+'px';tip.style.top=Math.max(10,Math.min(innerHeight-375,rect.top-160))+'px'
   tip.innerHTML=`<div class="row"><b class="serviceLabel">${dashboardIcon(s.model)}${services[s.model]}</b><small>${s.url?'실제 수집':'가상 예시'} · ${s.day}</small></div><div class="mini">${screen(s,n)}</div><b class="status ${mentioned(s,n)?'yes':''}">${verdict(s,n)}</b>`
   document.body.append(tip)
  }catch{hidePeek()}
 },160)
}
document.addEventListener('pointerover',e=>hoverSample(e.target.closest('[data-preview]')))
document.addEventListener('pointerout',e=>{if(activePeek&&!activePeek.contains(e.relatedTarget))hidePeek()})
window.addEventListener('scroll',hidePeek,{passive:true})
window.addEventListener('resize',hidePeek)

function questionView(){
 const nav=stateKey('research')==='naver', group=stateKey('research')==='info'?'정보 탐색':'병원 선택'
 const list=data.catalog.filter(x=>nav?x.states[3]:x.purpose===group).sort((a,b)=>Number(b.available)-Number(a.available))
 const row=(x,i)=>`<button class="catalogRow" data-catalog="${x.id}">
 <span class="qnum">${x.id.slice(-3)}</span><span><b>${html(x.search)}</b><small>${html(x.dialog)}</small></span>
 <span class="catalogStates">${x.states.map((state,m)=>`<span title="${services[m]} · ${state===null?'미수집':state?'답변 표시':'미표시'}" class="${state===null?'absent':state?'shown':'blank'}">${dashboardIcon(m)}</span>`).join('')}</span>
 <span class="qopen">${x.available?'캡처 보기 ↗':'로그인 후 보기'}</span></button>`
 return `<div class="directory questionView"><button class="back" data-research="">← 병원 순위</button>
 <h1>${nav?'네이버 AI 브리핑':group+' 질문'}</h1>
 <p>${nav?'브리핑이 표시된 검색어입니다. 특정 병원이 언급됐다는 뜻은 아닙니다.':group==='정보 탐색'?'가격과 시술 정보를 묻는 질문입니다. 병원 순위 계산에서 제외합니다.':'병원을 찾는 질문입니다. 같은 의도의 검색어와 대화형 질문을 짝지었습니다.'}</p>
 ${runTabs()}<div class="qhead"><h2>${list.length}개 질문</h2><small>컬러 · 답변 표시　회색 · 미표시　점선 · 미수집</small></div>
 <div class="qtable">${list.map(row).join('')}</div></div>`
}
function runTabs(){
 const rank=data.catalog.filter(x=>x.purpose==='병원 선택')
 const info=data.catalog.filter(x=>x.purpose==='정보 탐색')
 const shown=rows=>rows.filter(x=>x.states[3]===true).length
 const link=(key,label)=>`<button data-research="${key}" aria-pressed="${stateKey('research')===key}">${label} →</button>`
 return `<section class="researchGuide" aria-label="최근 수집일 질문과 검색 결과">
 <div><h3>어떤 질문이 순위에 반영되나요?</h3>
 <p>최근 조사한 질문 ${data.catalog.length}개 중 병원을 찾는 질문 ${rank.length}개만 순위에 반영해요. 가격·시술 정보 질문 ${info.length}개는 제외해요.</p>
 <div class="runTabs">${link('rank','병원 선택 질문 '+rank.length+'개')}${link('info','가격·시술 질문 '+info.length+'개')}</div></div>
 <div><h3>네이버 AI 브리핑은 얼마나 떴나요?</h3>
 <p>검색 ${data.runs[3].count}건 중 ${data.runs[3].valid}건에 브리핑이 떴어요. 병원 선택 질문 ${shown(rank)}건, 가격·시술 질문 ${shown(info)}건이에요.</p>
 <div class="runTabs">${link('naver','브리핑이 뜬 검색어 보기')}</div></div>
 <details class="runCoverage"><summary>수집 현황 · 질문 ${data.catalog.length}개 × AI ${data.runs.length}곳 중 ${data.progress}건 확인</summary>
 <p>${data.runs.map(r=>services[r.model]+' '+r.count+'건').join(' · ')}</p>
 <p>브리핑이 뜨지 않은 화면도 수집 건수에 포함해요. 순위에는 병원 선택 질문에 AI 답변이 표시된 경우만 반영해요.</p></details></section>`
}
async function questionPreview(id){
 try{
  const r=await api('question?id='+encodeURIComponent(id))
  openGroups=null
  showCapture(r.shots,'',stateKey('research')==='naver'?r.shots.findIndex(x=>x.model===3):-1)
 }catch(e){modal('캡처를 열 수 없습니다',html(e.message))}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 if('research' in b.dataset)go({research:b.dataset.research||null})
 if(b.dataset.catalog){
  const id=b.dataset.catalog
  if(data.catalog.find(x=>x.id===id)?.available)return questionPreview(id)
  auth(false,()=>questionPreview(id),'','account')
 }
})
