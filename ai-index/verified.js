const registryURL='https://data.seoul.go.kr/dataList/OA-16236/S/1/datasetView.do'
const regLink=()=>'<a href="'+registryURL+'" target="_blank" rel="noopener noreferrer">서울시 강남구 의원 인허가 정보 ↗</a>'
const subject=()=>stateKey('subject')
const subjectOpt=()=>data.registry?'<select id="subject" aria-label="세부 시술"><option value="">전체 시술</option>'+[...data.registry.subjects].sort((a,b)=>a.localeCompare(b,'ko')).map(t=>'<option '+(subject()===t?'selected':'')+'>'+html(t)+'</option>').join('')+'</select>':''
function registryHelp(){
 return `<details class="help"><summary>어떤 병원이 순위에 포함되나요?</summary>${data.paired?'<p>최근 수집일 전체 질문 100개 중 병원 선택 80개만 순위에 반영합니다. 정보 탐색 20개는 별도입니다. ChatGPT와 Gemini에는 대화형 질문을, 구글과 네이버에는 짧은 검색어를 사용합니다.</p><p>'+data.runs.map(x=>services[x.model]+' · 답변 '+x.valid+'건 / 캡처 '+x.shots+'장').join('<br>')+'</p>':''}<p>${regLink()} · ${data.registry.registryDate} 갱신분. 강남구에서 영업 중이고 피부과 진료가 등록된 의원 중, 도로명주소가 있고 답변 속 명칭 또는 지점·주소로 한 곳을 식별한 경우만 포함했습니다. 피부과 전문의 여부와 진료 수준을 평가하지 않습니다.</p><p>수집된 표기 ${data.registry.raw}개 중 ${data.registry.unmatched}개는 한 번 이상 일치 근거가 부족해 해당 언급을 보류했습니다. 확인되지 않은 표기를 폐업으로 간주하지 않습니다. 한 답변에서 같은 기관을 여러 번 언급해도 1회로 계산합니다. 순위는 현재 시술과 AI 조건의 언급 횟수 기준입니다. 동률은 공동 순위입니다.</p><p>${data.platforms.map((p,i)=>services[i]+' '+(p.attempts?p.valid+'건 / '+p.attempts+'회':'대기')).join('　·　')}<br>AI 답변이 표시되지 않은 화면 등 ${data.missing}건은 언급률 계산에서 제외했습니다.</p></details>`
}
function sourceLinks(x){
 return x.links?.length?`<details class="fullAnswer"><summary>답변에 인용된 사이트 ${x.links.length}개</summary><div class="refs">${x.links.map(l=>`<a href="${html(l.url)}" target="_blank" rel="noopener noreferrer">${html(l.domain)} ↗</a>`).join('')}</div></details>`:''
}
const evidenceButton=(q,m=-1,label='캡처 비교 ↗')=>`<button class="proof" data-proof="${data.groups.findIndex(g=>g[0].question===q)}" data-platform="${m}">${label}</button>`
function sectionList(arr,render,limit=4){
 if(!arr.length)return '<p>현재 조건에서 확인된 기록이 없습니다.</p>'
 return arr.slice(0,limit).map(render).join('')+(arr.length>limit?`<details class="rest"><summary>나머지 ${arr.length-limit}개 보기</summary>${arr.slice(limit).map(render).join('')}</details>`:'')
}
function verifiedDetail(r){
 if(!data.user)return publicProfile(r)
 const d=data,ctx=d.contexts,miss=d.missed,op=d.opportunities[0],best=d.subjects.find(x=>x.count),warnings=[...d.flags,...ctx.filter(c=>c.address)]
 const count=(key,val)=>ctx.filter(c=>c[key]===val).length
 const hot=d.subjects.filter(v=>v.count).slice(0,3).map(v=>v.title).join(' · ')
 
 const view='full',mode=''
 const head=mode+`<section class="panel overview"><div class="row"><span class="eyebrow">AI 노출 요약　/　${d.end}</span><button data-print>리포트 인쇄</button></div>
 <h2>${best?html(hot)+' 질문에서 자주 언급됐어요':d.total?'현재 조건에서 확인된 언급이 없습니다':'아직 분석할 답변이 없습니다'}</h2>
 <div class="facts">${[['언급 답변',r.count+'건',d.total+'건 중 '+rate(r.count,d.total)],['언급 순위',r.count?r.rank+'위':'—','같은 조건으로 비교'],['추천 문맥',count('kind','추천')+'건','분석 완료 '+ctx.length+'건'],['다른 병원만 나온 질문',miss.length+'개','질문 '+d.questions+'개 중']].map(([k,v,t])=>`<div><small>${k}</small><b>${v}</b><small>${t}</small></div>`).join('')}</div></section>
 <nav class="jump">${['답변 캡처','시술별 순위','놓친 질문','감성 분석','인용 출처','개선 과제'].map((v,i)=>`<button data-jump="part${i}">${v}</button>`).join('')}</nav>`
 if(view==='public')return head.split('<nav')[0]+gallery(d.shots,name)+cta('우리 병원이 놓친 질문 '+miss.length+'개','무료 가입하면 질문과 경쟁 병원, 감성 요약을 확인할 수 있어요.',d.user?'<button class="primary" data-mode="free">무료 분석 보기</button>':btn('무료 가입','previewJoin'))+registryHelp()
 const mainGrid=`<div class="grid" id="part1"><section class="panel"><h2>시술별 언급 순위</h2><p>언급 답변 수 / 유효 답변 수</p>${sectionList(d.subjects,x=>`<div class="metric"><button data-sub="${html(x.title)}">${html(x.title)} ↗</button><span>${x.count} / ${x.total}건</span><b>${x.rank?x.rank+'위':'—'}</b></div>`,6)}</section>
 <section class="panel"><h2>AI별 언급률</h2>${d.byModel.map(v=>v.total?bar(v.label,v.count,v.total):'<div class="row spacer">'+v.label+'<small>유효 답변 없음</small></div>').join('')}<h3>일일 리포트</h3>${d.changes.map(x=>`<p>${x.days===1?'전일':'전주'} 대비 · 동일 질문과 AI ${x.n}쌍에서 ${x.prev}건 → ${x.now}건</p>`).join('')}${d.daily.map(x=>`<div class="metric"><b>${x.date}</b><span>${x.mentions}/${x.total}</span><b>${rate(x.mentions,x.total)}</b></div><small>${html(x.topics.map(([t,n])=>t+' '+n+'건').join(' · '))}</small>`).join('')}<p>${d.series.length<2?'선택한 기간은 하루입니다. 2일 이상 수집하면 전체 수집일에서 변화를 볼 수 있습니다.':'날짜마다 수집 질문이 달라질 수 있습니다.'}</p></section></div>`
 const rivals=`<section class="panel" id="part2"><div class="row"><h2>다른 병원만 나온 질문 ${miss.length}개</h2></div><p>같은 질문의 유효 답변 전체에서 우리 병원은 한 번도 나오지 않은 경우입니다.</p>
 ${op?`<h3>${html(op[0])} 관련 질문 ${op[1]}개에서 다른 병원이 언급됐습니다.</h3>`:''}
 ${sectionList(miss,x=>`<div class="finding"><div><b>${html(x.question)}</b><small>${x.models.map(i=>services[i]).join(' · ')}　/　${html(x.names.join(', '))}</small></div>${evidenceButton(x.question)}</div>`,3)}
 <h3>같은 시술에서 자주 나온 병원</h3><p>우리 병원이 등장한 시술 주제의 답변 ${d.inScope}건 기준${r.count?'':' · 언급이 없어 전체 조건 적용'}</p>
 ${[{name,count:r.count},...d.rivals].map(x=>`<div class="metric"><button data-name="${html(x.name)}">${html(x.name)}${x.name===name?' · 선택':' ↗'}</button>${track(x.count,Math.max(r.count,...d.rivals.map(z=>z.count),1))}<b>${x.count}회</b></div>`).join('')}</section>`
 const tone=`<section class="panel" id="part3"><h2>AI가 이 병원을 설명한 방식</h2><p>DeepSeek 문맥 분석 · 원문과 일치하는 인용 ${ctx.length}건 / 언급 답변 ${r.count}건. AI 답변의 표현을 분류한 것으로, 환자 만족도와는 다릅니다.</p>
 <div class="tones">${['긍정','중립','부정'].map(v=>v+' '+count('tone',v)+'건').join('　 · 　')}</div>
 ${sectionList(ctx,c=>`<div class="finding"><div><small>${services[c.model]}　·　${c.kind}　·　${c.tone}</small>“${html(c.quote)}”</div>${evidenceButton(c.question,c.model,'원문 ↗')}</div>`,3)}
 <h3>주소 대조 · 확인 후보 ${warnings.length}건</h3>${warnings.length?warnings.slice(0,3).map(c=>`<p>답변 속 ${html(c.address)}와 인허가 명부의 주소 표기가 다릅니다. 층수, 추가 진료 공간과 이전 여부를 확인하세요. ${evidenceButton(c.question,c.model)}</p>`).join(''):'<p>대조 가능한 문장에서 주소 불일치 후보가 발견되지 않았습니다. 의료진, 시술 정보는 검증 범위에 포함되지 않습니다.</p>'}</section>`
 if(view==='free')return head.split('<nav')[0]+gallery(d.shots,name)+mainGrid+'<section class="panel"><h2>다른 병원만 언급된 질문 '+miss.length+'개</h2>'+miss.slice(0,3).map(x=>'<div class="finding">'+html(x.question)+evidenceButton(x.question)+'</div>').join('')+'<h3>AI 답변 감성 요약</h3>'+['긍정','중립','부정'].map(v=>v+' '+count('tone',v)+'건').join(' · ')+'</section>'+(d.report?reportLink():cta('맞춤 질문 10개 무료 진단','관심 시술을 선택하고 1회 진단을 신청하세요.',btn('진단 신청','diagnose')))+cta('매일 변화를 추적하려면','구독 시 전체 경쟁 분석, 출처, 주소 점검과 개선 과제까지 볼 수 있습니다.',btn('상담 신청',d.user?'consult':'askConsult'))
 const sources=`<section class="panel" id="part4"><h2>답변에 인용된 사이트</h2><p>우리 병원이 나온 답변 ${r.count}건과 다른 병원만 나온 답변 ${d.otherTotal}건을 비교합니다. 같은 도메인은 답변당 1회로 집계합니다. 개별 병원의 직접 인용 여부는 원문을 확인하세요.</p>
 <div class="metric"><small>도메인 · 원문 링크</small><small>우리 포함</small><small>타 병원만</small></div>
 ${sectionList(d.domains,l=>`<div class="metric"><a href="${html(l.url)}" rel="noopener noreferrer" target="_blank">${html(l.domain)} ↗</a><b>${l.mine}</b><b>${l.others}</b></div>`,6)}</section>`
 const todo=[warnings.length?'등록 주소와 다르게 소개된 답변을 확인하고 홈페이지의 지점 주소를 점검하세요.':'',op?op[0]+' 질문 중 다른 병원만 언급된 '+op[1]+'개를 열고, 반복해서 인용되는 출처를 확인하세요.':'',op?'홈페이지에서 '+op[0]+' 관련 질문에 답하는 내용과 담당 의료진 정보를 확인하고, 실제 제공하는 정보만 보완하세요.':'',best?best.title+' 관련 기존 언급 '+best.count+'건을 기준으로 같은 질문의 다음 수집 결과와 비교하세요.':''].filter(Boolean)
 return head+`<div id="part0">${gallery(d.shots,name)}</div>${clinicQuestionsPanel(r)}`+mainGrid+rivals+tone+sources+`<section id="part5" class="panel"><h2>이번 주 점검할 일</h2>${todo.length?todo.map((x,i)=>`<label class="check"><input type="checkbox" data-do="${i}" ${localStorage.getItem(taskKey(i))?'checked':''}>${html(x)}</label>`).join(''):'<p>유효 답변이 수집되면 과제를 표시합니다.</p>'}<small>완료 표시는 이 브라우저에 저장됩니다.</small></section>`+(d.report?reportLink():cta('우리 병원 맞춤 질문 10개','관심 시술을 선택해 무료 진단을 신청하세요. ',btn(d.user?'무료 진단 신청':'무료 가입하고 신청','diagnose')))+cta('매일 추적하고 개선하고 싶다면','월 구독은 매일 모니터링과 변화 분석을, GEO 대행은 콘텐츠 개선과 재측정까지 제공합니다.',btn('도입 상담',d.user?'consult':'askConsult','ghost'))+registryHelp()
}
function taskKey(i){return ['geo',name,data.end,model,topicId(),subject(),i].join('|')}
document.addEventListener('change',e=>{
 const t=e.target
 if(t.id==='subject')go({subject:t.value||null,topic:null,page:null})
 if(t.dataset.do!==undefined){const k=taskKey(t.dataset.do);if(t.checked)localStorage.setItem(k,'1');else localStorage.removeItem(k)}
})
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 const t=b.dataset
 if(t.proof!==undefined){
  const g=data.groups[+t.proof];if(!g)return
  openGroups=data.groups;showCapture(g,name,g.findIndex(x=>x.model===+t.platform))
 }
 if(t.sub)go({subject:t.sub,topic:null,clinic:null,q:null,area:null,page:null})
 if(t.mode)go({view:t.mode})
 if(t.jump)document.getElementById(t.jump)?.scrollIntoView({behavior:'smooth'})
 if('print' in t)window.print()
})
