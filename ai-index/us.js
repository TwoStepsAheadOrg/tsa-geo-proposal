(()=> {
const get=id=>document.getElementById(id)
const esc=v=>String(v).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\s:·-]/g,'')
const total=row=>row.counts.reduce((a,b)=>a+b,0)
const metric=(label,value)=>'<div><small>'+esc(label)+'</small><b>'+esc(value)+'</b></div>'
function show(data,snapshot){
 const {date,questions,engines,rows}=data
 get('date').textContent='미국 · 영어　/　'+date+' 수집'+(snapshot?' · 저장된 집계':'')
 get('totals').innerHTML=[['언급된 병원',rows.length+'곳'],['영어 질문',questions+'개'],['검색 AI',engines.length+'곳'],['분석한 답변',questions*engines.length+'건']].map(x=>metric(...x)).join('')
 const district=r=>r.area.split(' · ')[0]
 for(const d of [...new Set(rows.map(district))].sort())get('region').add(new Option(d,d))
 engines.forEach((e,i)=>get('engine').add(new Option(e,i)))
 let limit=20
 function render(){
 const q=norm(get('query').value),area=get('region').value,ai=get('engine').value
 const count=r=>ai===''?total(r):r.counts[+ai]
 const max=questions*(ai===''?engines.length:1)
 const list=rows.filter(r=>(!area||district(r)===area)&&norm(r.name+' '+r.english).includes(q)).sort((a,b)=>count(b)-count(a)||total(b)-total(a))
 get('summary').textContent=list.length+'곳 · '+max+'개 답변 기준 · 언급이 많은 순서'
 get('results').innerHTML=list.slice(0,limit).map(r=>{
 const n=count(r),label=r.name===r.english?r.area:r.area+' · '+r.english
 return '<details><summary><span class="clinicTitle">'+esc(r.name)+'<small>'+esc(label)+'</small></span><small class="topics">'+esc(ai===''?r.topics.slice(0,2).join(' · '):engines[+ai])+'</small><span class="count">'+n+'회<span class="meter"><i style="width:'+100*n/max+'%"></i></span></span></summary><div class="metrics">'+engines.map((e,i)=>metric(e,r.counts[i]+' / '+questions+'건')).join('')+'</div></details>'
 }).join('')||'<div class="empty">검색 조건에 맞는 병원이 없습니다.<p>명단에 없어도 실제 언급이 없었다는 뜻은 아닙니다.</p><a href="/tracker/chatgpt-tracker#diagnosis" class="primary">우리 병원 무료 진단 신청 ↗</a></div>'
 get('more').hidden=limit>=list.length
 get('more').textContent='병원 더 보기　'+Math.min(limit,list.length)+' / '+list.length
 }
 for(const id of ['region','engine','query'])get(id).oninput=()=>{limit=20;render()}
 get('more').onclick=()=>{limit+=20;render()}
 render()
}
async function read(url){
 const res=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(7000)})
 if(!res.ok)throw Error()
 const data=await res.json()
 if(!data.rows?.length)throw Error()
 return data
}
read('https://dashboard.plurank.com/public/us-clinics').then(d=>show(d,false)).catch(()=>read('us-data.json').then(d=>show(d,true))).catch(()=>get('totals').textContent='집계를 불러오지 못했습니다. 잠시 후 새로고침해 주세요.')
})()
