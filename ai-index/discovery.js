const lockIcon='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>'
function unlock(n,join=true,part='part2'){
 const origin=name?'compare-detail':'compare-home'
 auth(join,()=>{go({clinic:n,view:null,part})},n,origin)
}
function overviewPanel(d,r){
 const n=html(r.name),s=d.summary
 const shot=d.shots.find(v=>v.model===model&&v.url)||d.shots.find(v=>mentioned(v,r.name)&&v.url)


 const stats=[
  ['언급 순위',r.count?r.rank:'—',r.count?'위':'','강남구 피부과 기준'],
  ['AI 언급',r.count,'회',`유효 답변 ${d.total}건 중 ${rate(r.count,d.total)}`],
  ['AI 추천',s.recommended,'건',`문맥 분석 ${s.analyzed}건 기준`],
  ['놓친 질문',s.missed,'개','다른 병원만 언급된 질문']
 ]
 return `<section class="clinicSummary" aria-label="AI 노출 요약">
 ${stats.map(([label,value,unit,desc])=>`<div><span>${label}</span><strong>${value}<small>${unit}</small></strong><p>${desc}</p></div>`).join('')}
 </section>
 <div class="grid profilePair">
 <section class="panel proofCard">
 <div class="row"><h2>AI 답변 캡처</h2>${shot?`<button class="gold" data-preview="${n}">4개 AI 비교 ↗</button>`:''}</div>
 ${shot?`<p>${html(shot.question)}</p>
 <button class="proofImage" data-preview="${n}" aria-label="답변 캡처 비교"><span class="serviceLabel">${dashboardIcon(shot.model)} ${services[shot.model]}</span><img src="${html(shot.url)}" alt="${n} 답변 원본"></button>`:'<p>선택한 조건에 공개된 대표 캡처가 없습니다.</p>'+(topicId()>=0||subject()||model!==-1||days===1?btn('전체 조건에서 보기','clearFilters','gold'):'')}
 </section>
 <section class="panel rivalCard">
 <h2>경쟁 병원 분석</h2>
 <p>${s.missed?`우리 병원이 빠진 질문 ${s.missed}개에서 어떤 병원이 언급됐을까요?`:'같은 시술에서 어떤 병원이 함께 언급됐을까요?'}</p>
 <div class="frost"><div aria-hidden="true">${[85,60,42].map(w=>`<div><i></i><b style="width:${w}%"></b></div>`).join('')}</div>
 <button class="unlock" data-unlock="${n}">${lockIcon} 무료로 경쟁 병원 보기</button></div>
 <div class="signIn">이미 회원이신가요? <button data-signin="${n}">로그인</button></div>
 </section></div>`
}
function publicProfile(r){
 const d=data,s=d.summary,n=html(r.name)
 const link=(id,label)=>`<button data-report="${n}" data-section="${id}">${label} ↗</button>`
 return `${overviewPanel(d,r)}
 <div class="grid" id="part1"><section class="panel"><h2>시술별 언급 순위</h2>${r.count?'<p>주요 시술　'+d.subjects.filter(x=>x.count).slice(0,2).map(x=>html(x.title)).join(' · ')+'</p>':''}${sectionList(d.subjects.slice(0,5),x=>`<div class="metric"><span>${html(x.title)}</span><span>${x.count} / ${x.total}건</span><b>${x.rank?x.rank+'위':'—'}</b></div>`,5)}</section>
 <section class="panel"><h2>AI별 언급률</h2>${d.byModel.map(x=>x.total?bar(x.label,x.count,x.total):'<p>'+x.label+' · 유효 답변 없음</p>').join('')}</section></div>
 <nav class="profileLinks" aria-label="추가 분석">${link('part3','감성 분석 · 긍정 '+s.positive+'건')}${link('part4','인용 사이트 '+s.domains+'개')}${link('part5','개선 과제')}${s.flags?link('part3','주소 확인 '+s.flags+'건'):''}</nav>
 ${cta('관심 시술로 맞춤 진단 받기','무료 가입 후 질문 10개로 진단을 신청할 수 있어요.',btn('무료 진단 신청','diagnose'))}${registryHelp()}`
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 const t=b.dataset
 if(t.unlock||t.signin)unlock(t.unlock||t.signin,!!t.unlock)
 if(t.report){
  if(!data.user&&t.section!=='part1')return unlock(t.report,true,t.section)
  if(name===t.report)document.getElementById(t.section)?.scrollIntoView({behavior:'smooth'})
  else go({clinic:t.report,part:t.section})
 }
})
