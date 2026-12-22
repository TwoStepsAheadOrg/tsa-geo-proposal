function rankingRows(rows,leader){
 const columns=services.map((name,i)=>({name,i})).filter(x=>model<0||x.i===model)
 const icons=columns.map(({name,i})=>`<span title="${name}">${dashboardIcon(i)}<span>${['ChatGPT','Gemini','Google','네이버'][i]}</span></span>`).join('')
 const daily=days===1&&data.table.some(r=>r.previous)
 const line=r=>{
  const own=r.name===data.member?.clinic
  const n=html(r.name),shift=r.previous&&r.count?r.previous-r.rank:0
  const delta=daily&&shift?`<small class="${shift>0?'up':'down'}" title="전일 ${r.previous}위">${shift>0?'▲':'▼'}${Math.abs(shift)}</small>`:''
  const counts=columns.map(({name,i})=>{
   const v=data.platforms?.[i]?.valid?r.byModel?.[i]:null
   const label=name+' '+(v==null?'집계 불가':v+'회')
   return `<span title="${label}" aria-label="${label}" class="${v?'':'dim'}">${dashboardIcon(i)}${v??'–'}</span>`
  }).join('')
  return `<div class="standing${own?' own':''}">
   <div class="placeNo">${r.count?r.rank:'–'}${delta}</div>
   <button class="entity" data-name="${n}"><strong>${n}</strong><small>${r.unspecified?'지점 미표기':html(r.area)}${own?'<b>내 병원</b>':''}</small></button>
   <div class="themes">${r.highlights?.map(t=>'<span>'+html(t)+'</span>').join('')||'–'}</div>
   <button class="volume" data-preview="${n}" title="최다 언급 ${leader}회 기준" ${!data.attempts?'disabled':''}><strong>${data.total?r.count+'회':'–'}</strong>${leader?track(r.count,leader):''}</button>
   <div class="aiCells">${counts}</div>
   <button class="proof" data-preview="${n}" aria-label="${n} 원본 캡처 보기" ${!data.attempts?'disabled':''}>${screenIcon} <span>원본 </span>캡처</button>
  </div>`
 }
 return `<div class="standings ${model>=0?'single':''}"><div class="standing legend"><span>순위</span><span>병원명</span><span>주요 언급 항목</span><span>AI 언급 ↓</span><div class="aiCells">${icons}</div><span>답변 원본</span></div>${rows.map(line).join('')}</div><p class="rankNote">AI별 언급 횟수 기준입니다. 0은 언급 없음, –는 집계할 답변 없음을 뜻합니다.${daily?' ▲▼는 전일 대비 순위 변동입니다.':''}</p>`
}
