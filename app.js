// 지금 어디부터? — 공연장 업무 우선순위 보드 (시제품, 가짜 데이터)
// 서버 없이 이 파일 하나가 시뮬레이션, 점수 계산, 화면 그리기를 모두 합니다.
{
const T=(h,m)=>h*60+m;
const g=(t,c,s)=>Math.exp(-(((t-c)/s)**2));
// 공간: cap 정원, per 직원 1명이 감당하는 인원, load(t) 예상 인원, jobs 정해진 준비 작업
const turn=(lbl,work)=>[T(18,0),T(19,0),T(20,0)].map(d=>({due:d,win:12,work,label:lbl,until:`${d/60}:00 교대 전까지`}));
const hourly=t=>{const m=((t%60)+60)%60;return g(Math.min(m,60-m),0,6)};
// 층 순서: 위층부터. f=층, s=짧은 이름, n=층 포함 이름
const FLOORS=['5층','4층','3층','2층','1층','B2','B3','B4'];
const Z=[
 {id:'orch',f:'5층',s:'오케스트라실',cap:80,per:40,u:'명',act:'리허설 지원',
  load:t=>t<T(17,45)?6:t<T(18,0)?6+(t-T(17,45))*4:68,
  jobs:[{due:T(18,0),win:30,work:30,label:'의자·보면대 배치',until:'18:00 리허설 전까지'}]},
 {id:'chamber',f:'4층',s:'체임버홀 (약 60석)',cap:60,per:30,u:'명',act:'마스터클래스 안내',
  load:t=>t<T(19,0)?3:3+45*g(t,T(19,40),25),
  jobs:[{due:T(19,15),win:35,work:15,label:'마스터클래스 의자·음향 세팅',until:'19:15 입장 전까지'}]},
 {id:'rooms',f:'3층',s:'연습실·레슨실',cap:36,per:18,u:'명',act:'교대 안내·문의 응대',
  load:t=>22+10*hourly(t),jobs:turn('3층 연습실 교대 정리',10)},
 {id:'rooms2',f:'2층',s:'연습실·레슨실',cap:30,per:15,u:'명',act:'교대 안내·문의 응대',
  load:t=>16+8*hourly(t),jobs:turn('2층 연습실 교대 정리',8)},
 {id:'desk',f:'2층',s:'사무실·안내',cap:15,per:8,u:'명',act:'연습실 체크인·열쇠 안내',q:true,
  load:t=>2+9*hourly(t)},
 {id:'entry',f:'1층',s:'입구·엘리베이터 홀',cap:40,per:20,u:'명',act:'층별 길 안내·엘리베이터 정리',q:true,
  load:t=>4+12*g(t,T(17,50),12)+32*g(t,T(18,38),14)+8*g(t,T(19,20),10)},
 {id:'hall',f:'B2',s:'콘서트홀 (210석)',cap:210,per:70,u:'명',act:'객석 안내',
  load:t=>t<T(18,30)?4:Math.min(200,4+(t-T(18,30))*7),
  jobs:[{due:T(18,30),win:60,work:70,label:'무대·음향·조명 세팅',until:'18:30 입장 전까지'}]},
 {id:'lobby',f:'B3',s:'콘서트홀 로비',cap:120,per:40,u:'명',act:'티켓 확인·입장 줄 안내',q:true,
  load:t=>t<T(18,10)?3:3+95*g(t,T(18,45),18)},
 {id:'back',f:'B4',s:'다목적홀 (출연자 대기)',cap:50,per:25,u:'명',act:'출연자 안내',
  load:t=>2+20*g(t,T(18,45),30),
  jobs:[{due:T(18,40),win:25,work:12,label:'출연자 대기 공간 정리',until:'18:40 출연자 집합 전까지'}]}
];
Z.forEach(z=>z.n=`${z.f} ${z.s}`);
const SCHED=[[T(17,45),'5층 오케스트라 단원 도착'],[T(18,0),'5층 리허설 시작, 연습실 교대'],[T(18,30),'B2 콘서트홀 입장 (B3 로비)'],[T(18,40),'B4 출연자 집합'],[T(19,0),'공연 시작, 연습실 교대'],[T(19,15),'4층 체임버홀 마스터클래스 입장'],[T(20,0),'연습실 교대']];
const NAMES=['민지','준호','서연','도윤','하은','지훈','유나','현우'];
const START=['entry','lobby','hall','hall','orch','rooms','desk','lobby'];
const END=T(20,15);
let me=localStorage.getItem('me')||'민지',dismissed={},lastReq=null;
let S,run=true,speed=1,sel='hall',W=[8,7,5],timer;
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const hm=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
const buzz=ms=>{try{navigator.vibrate&&navigator.vibrate(ms)}catch(e){}};

function init(){
  S={t:T(17,30),z:{},staff:NAMES.map((n,i)=>({n,z:START[i]})),log:[]};
  Z.forEach(z=>S.z[z.id]={p:Math.round(z.load(S.t)),w:0,h:[],dots:[],jobs:(z.jobs||[]).map(j=>({...j,rem:j.work}))});
  addLog('기본 배치로 시작');
}
const staffIn=id=>S.staff.filter(s=>s.z===id);
function job(id){ // 지금 보이는 가장 급한 준비 작업
  return S.z[id].jobs.filter(j=>j.rem>0&&S.t>=j.due-j.win).sort((a,b)=>a.due-b.due)[0];
}
function rate(id){const h=S.z[id].h;if(h.length<2)return 0;const k=Math.min(5,h.length-1);return (h[h.length-1]-h[h.length-1-k])/k}
function score(z){
  const d=S.z[z.id],st=staffIn(z.id).length,j=job(z.id),rt=rate(z.id),fc=Math.max(0,Math.round(d.p+rt*10));
  const crowd=clamp(Math.max(d.p,fc)/z.cap*100,0,100);
  let time=z.q?clamp(d.w/10*100,0,100):0,need=d.p>=z.per*0.25?Math.ceil(d.p/z.per):0;
  if(j){const left=j.due-S.t;
    time=Math.max(time,left<=0?100:clamp((1-left/j.win)*100,0,100));
    need+=Math.ceil(j.rem/Math.max(left,3));}
  if(j)need=Math.max(need,1);
  const short=need?clamp((need-st)/need*100,0,100):0;
  const sw=W[0]+W[1]+W[2]||1;
  return {s:Math.round((crowd*W[0]+time*W[1]+short*W[2])/sw),crowd,time,short,need,st,j,rt,fc};
}
const lv=s=>s>=75?3:s>=50?2:s>=25?1:0;
const LC=['var(--g)','var(--y)','var(--o)','var(--r)'];
const WORD=['괜찮음','지켜보기','곧 막힘','지금 바로'];
function tick(){
  S.t++;
  Z.forEach(z=>{
    const r=S.z[z.id],st=staffIn(z.id).length,j=job(z.id);
    const target=z.load(S.t)*(0.9+Math.random()*0.2)+(r.extra||0);
    r.extra=Math.max(0,(r.extra||0)-2);
    r.p=Math.round(clamp(r.p+(target-r.p)*0.35,0,z.cap*1.2));
    r.h.push(r.p);if(r.h.length>15)r.h.shift();
    let free=st;
    if(j){const used=Math.min(free,Math.max(1,free-Math.ceil(r.p/z.per)));j.rem=Math.max(0,j.rem-used);free-=used;
      if(j.rem===0)addLog(`${z.n}: ${j.label} 완료`);}
    if(z.q){const capa=free*z.per;r.w=r.p>capa?clamp(r.w+(r.p-capa)/z.per*0.7,0,20):clamp(r.w-1.5,0,20);r.w=Math.round(r.w*10)/10}
  });
  if(S.t>=END)run=false;
  draw();
}
function addLog(msg){S.log.unshift({t:S.t,msg});S.log=S.log.slice(0,50)}
function suggest(target){
  const c=Z.filter(z=>z.id!==target).map(z=>({z,o:score(z)})).filter(x=>x.o.st>0&&(x.o.st>x.o.need||x.o.s<40))
    .sort((a,b)=>(a.o.s-b.o.s)||((b.o.st-b.o.need)-(a.o.st-a.o.need)));
  return c.length?{from:c[0].z,who:staffIn(c[0].z.id)[0]}:null;
}
function move(who,to){
  const s=S.staff.find(x=>x.n===who);if(!s||s.z===to)return;
  const a=Z.find(z=>z.id===s.z),b=Z.find(z=>z.id===to);
  s.z=to;addLog(`${who}: ${a.n} → ${b.n}`);buzz(30);draw();
}
const trend=r=>r>=1?`↑${Math.round(r)}/분`:r<=-1?`↓${Math.round(-r)}/분`:'';
function draw(){
  $('clock').textContent=hm(S.t);
  $('play').textContent=run?'일시정지':'재생';$('play').classList.toggle('on',run);
  const sc=Object.fromEntries(Z.map(z=>[z.id,score(z)]));
  const list=Z.map(z=>({z,o:sc[z.id]})).sort((a,b)=>b.o.s-a.o.s);
  if(document.body.classList.contains('staff')){drawStaff(sc,list.filter(x=>x.o.s>=25));return}
  $('sched').innerHTML=SCHED.map(([t,x])=>`<li class="${t<S.t?'past':''}"><b>${hm(t)}</b>${x}</li>`).join('');
  const card=({z,o})=>{const r=S.z[z.id],lack=o.need-o.st,sg=lack>0&&o.s>=25?suggest(z.id):null;
    const when=o.j?(o.j.due<=S.t?'시작 시간 지남':`${o.j.due-S.t}분 남음 · ${Math.round((1-o.j.rem/o.j.work)*100)}%`):(z.q&&r.w>=2?`대기 ${Math.round(r.w)}분`:'');
    return `<div class="z lv${lv(o.s)}${sel===z.id?' sel':''}" data-z="${z.id}" role="button" tabindex="0" aria-label="${z.n} ${WORD[lv(o.s)]} ${o.s}점">
    <span class="badge">${WORD[lv(o.s)]}</span>
    <div class="zh"><b>${z.s}</b><span class="sc">${o.s}점</span></div>
    ${o.s>=25?`<span class="act">${o.j?o.j.label:z.act}${when?` · ${when}`:''}</span>`:''}
    <span class="m">${r.p}/${z.cap}${z.u} ${trend(o.rt)} · 직원 ${o.st}/${o.need}${lack>0&&o.s>=25?` (${lack}명 부족)`:''}</span>
    <div class="ft"><span class="dots">${staffIn(z.id).map(s=>`<i>${s.n}</i>`).join('')}</span>${sg?`<button data-mv="${sg.who.n}" data-to="${z.id}">${sg.who.n} 보내기</button>`:''}</div></div>`};
  const LV=[3,2,1,0];
  $('sum').innerHTML=LV.map(l=>`<span class="c${l}">${WORD[l]} ${list.filter(x=>lv(x.o.s)===l).length}</span>`).join('');
  $('plan').innerHTML=`<div></div>`+LV.map(l=>`<div class="colh c${l}">${WORD[l]}</div>`).join('')+
    FLOORS.map(f=>{const fz=list.filter(x=>x.z.f===f);if(!fz.length)return'';
      return `<div class="fl">${f}</div>`+LV.map(l=>`<div class="cell">${fz.filter(x=>lv(x.o.s)===l).map(card).join('')}</div>`).join('')}).join('');
  drawEd(sc[sel]);drawCams(sc);
  $('log').innerHTML=S.log.map(l=>`<li><time>${hm(l.t)}</time>${l.msg}</li>`).join('');
}
const CAMN=Object.fromEntries(Z.map((z,i)=>[z.id,i+1]));
function drawCams(sc){
  $('cams').innerHTML=Z.map(z=>{const r=S.z[z.id],o=sc[z.id],n=Math.min(r.p,90);
    while(r.dots.length<n)r.dots.push([8+Math.random()*284,40+Math.random()*112]);
    r.dots.length=n;
    r.dots.forEach(d=>{d[0]=clamp(d[0]+(Math.random()-.5)*6,8,292);d[1]=clamp(d[1]+(Math.random()-.5)*4,40,152)});
    const mx=Math.max(...r.h,1);
    return `<div class="cam"><svg viewBox="0 0 300 160" role="img" aria-label="${z.n} 카메라, ${r.p}명 감지">
      <polygon points="40,30 260,30 300,160 0,160" fill="#34303f"/>
      <rect x="0" y="0" width="300" height="30" fill="#24202c"/>
      <text x="10" y="20" fill="#cfc9da" font-size="12">CAM ${CAMN[z.id]} · ${z.n}</text>
      <text x="290" y="20" fill="#ff6b6b" font-size="12" text-anchor="end">● 분석 중</text>
      ${r.dots.map(d=>`<g transform="translate(${d[0].toFixed(0)},${d[1].toFixed(0)})"><circle r="3.2" cy="-5" fill="#ffd9a8"/><rect x="-3" y="-1" width="6" height="8" rx="2" fill="#ffd9a8"/><rect x="-6" y="-10" width="12" height="20" fill="none" stroke="#6fe0a0" stroke-width="1"/></g>`).join('')}
      ${r.p>n?`<text x="290" y="150" fill="#fff" font-size="12" text-anchor="end">+${r.p-n}명 더</text>`:''}
    </svg><div class="cap"><b>${r.p}명 감지 · 밀도 ${Math.round(r.p/z.cap*100)}%</b>
      <span class="${o.rt>=1?'up':o.rt<=-1?'dn':''}">${o.rt>=1?`분당 ${Math.round(o.rt)}명씩 늘어남`:o.rt<=-1?`분당 ${Math.round(-o.rt)}명씩 줄어듦`:'변화 거의 없음'} · 10분 뒤 약 ${o.fc}명</span>
      <span class="spark">${r.h.map(v=>`<i style="height:${Math.max(6,v/mx*100)}%"></i>`).join('')}</span></div></div>`}).join('');
}
function drawStaff(sc,list){
  $('who').innerHTML=S.staff.map(s=>`<button data-me="${s.n}" class="${s.n===me?'on':''}">${s.n}</button>`).join('');
  const my=S.staff.find(s=>s.n===me),z=Z.find(x=>x.id===my.z),o=sc[z.id];
  let req=null;
  for(const x of list){if(x.o.need<=x.o.st)continue;const sg=suggest(x.z.id);if(sg&&sg.who.n===me){req=x;break}}
  const show=req&&!dismissed[req.z.id];
  if(show&&lastReq!==req.z.id)buzz([200,100,200]); // 새 이동 요청이 오면 휴대폰 진동
  lastReq=show?req.z.id:null;
  $('meAlert').innerHTML=show?`<div class="alert" role="alert"><strong>${req.z.n} 쪽으로 이동해 주세요</strong>
    ${req.o.j?`${req.o.j.label}, ${req.o.j.until}`:req.z.act} · 급함 ${req.o.s}점
    <div class="acts"><button class="go" data-go="${req.z.id}">지금 갈게요</button><button data-no="${req.z.id}">지금은 못 가요</button></div></div>`:'';
  $('meCard').innerHTML=`<div class="me lv${lv(o.s)}"><small>지금 내 위치 · 급함 ${o.s}점</small><strong>${z.n}</strong>
    ${o.j?`할 일: ${o.j.label} (${Math.round((1-o.j.rem/o.j.work)*100)}% 완료, ${o.j.until})`:`할 일: ${z.act}`}<br>
    지금 ${S.z[z.id].p}명 · 함께 있는 직원: ${staffIn(z.id).map(s=>s.n).join(', ')}</div>`;
  $('others').innerHTML=list.filter(x=>x.z.id!==z.id).slice(0,3).map(x=>`<li style="--c:${LC[lv(x.o.s)]}"><b>${x.z.n}</b> ${x.o.s}점 · ${x.o.j?x.o.j.label:x.z.act}</li>`).join('')||'<li style="--c:var(--g)">다른 공간은 괜찮아요.</li>';
}
function setView(st){document.body.classList.toggle('staff',st);$('vMgr').classList.toggle('on',!st);$('vStaff').classList.toggle('on',st);
  try{history.replaceState(null,'',st?'#staff':'#manager')}catch(e){}draw()}
function drawEd(o){
  const z=Z.find(x=>x.id===sel),r=S.z[sel];
  $('edT').textContent=`${z.n} 상황 입력`;
  const stp=(k,label,val)=>`<div class="row"><label>${label}</label><div class="step"><button data-st="${k}" data-d="-1" aria-label="${label} 줄이기">−</button><output>${val}</output><button data-st="${k}" data-d="1" aria-label="${label} 늘리기">+</button></div></div>`;
  $('ed').innerHTML=stp('p',`지금 인원 (${z.u})`,r.p)+(z.q?stp('w','대기 시간 (분)',Math.round(r.w)):'')+
    (o.j?stp('j',`${o.j.label} 남은 일 (%)`,Math.round(o.j.rem/o.j.work*100)):'')+stp('s','투입 직원 (명)',o.st)+
   `<p class="note">지금 ${S.z[sel].p}명, 10분 뒤 예상 ${o.fc}명 → 혼잡도 ${Math.round(o.crowd)} · 시간 압박 ${Math.round(o.time)} · 일손 부족 ${Math.round(o.short)} → <b>${o.s}점</b></p>`;
}
function stepEd(k,dl){
  run=false;const z=Z.find(x=>x.id===sel),r=S.z[sel];
  if(k==='p')r.p=clamp(r.p+dl*Math.max(1,Math.round(z.cap/20)),0,Math.round(z.cap*1.2));
  if(k==='w')r.w=clamp(Math.round(r.w)+dl,0,20);
  if(k==='j'){const j=job(sel);if(j)j.rem=clamp(j.rem+dl*j.work/10,0,j.work);}
  if(k==='s'){
    if(dl>0){const c=suggest(sel),s=c?c.who:S.staff.find(x=>x.z!==sel);if(s)move(s.n,sel);return}
    const mine=staffIn(sel);if(!mine.length)return;
    const best=Z.filter(x=>x.id!==sel).sort((a,b)=>score(b).s-score(a).s)[0];move(mine[mine.length-1].n,best.id);return;
  }
  draw();
}
function loop(){clearInterval(timer);timer=setInterval(()=>{if(run&&!document.hidden)tick()},1000/speed)}
document.body.addEventListener('click',e=>{
  const b=e.target.closest('button')||e.target.closest('[data-z]');if(!b)return;
  if(b.dataset.z){sel=b.dataset.z;draw();$('ed').closest('.card').scrollIntoView({behavior:'smooth',block:'nearest'});return}
  if(b.dataset.me){me=b.dataset.me;localStorage.setItem('me',me);dismissed={};lastReq=null;draw();return}
  if(b.dataset.go){move(me,b.dataset.go);return}
  if(b.dataset.no){dismissed[b.dataset.no]=1;addLog(`${me}: ${Z.find(z=>z.id===b.dataset.no).n} 이동 요청 보류`);draw();return}
  if(b.id==='vMgr'){setView(false);return}
  if(b.id==='vStaff'){setView(true);return}
  if(b.dataset.mv){move(b.dataset.mv,b.dataset.to);return}
  if(b.dataset.st){stepEd(b.dataset.st,+b.dataset.d);return}
  if(b.id==='play'){if(S.t>=END)init();run=!run;draw()}
  if(b.id==='spd'){speed=speed===1?3:speed===3?8:1;b.textContent=`속도 ${speed}배`;loop()}
  if(b.id==='bus'){const r=S.z.lobby;r.p=clamp(r.p+30,0,140);r.extra=30;r.w+=3;addLog('단체 관객 30명 B3 로비 도착');draw()}
  if(b.id==='call'){S.z.rooms.jobs.push({due:S.t+8,win:8,work:6,rem:6,label:'3층 레슨실 앰프 고장 대응',until:'8분 안에'});addLog('3층 레슨실에서 장비 고장 호출');draw()}
  if(b.id==='rst'){init();run=true;draw()}
  if(b.id==='install'&&installEvt){installEvt.prompt();installEvt=null;b.classList.remove('show')}
});
['w1','w2','w3'].forEach((id,i)=>$(id).addEventListener('input',e=>{W[i]=+e.target.value;const sw=W[0]+W[1]+W[2]||1;
  ['fw1','fw2','fw3'].forEach((f,k)=>$(f).textContent=(W[k]/sw).toFixed(2));draw()}));
$('plan').addEventListener('keydown',e=>{const t=e.target.closest('[data-z]');if(t&&(e.key==='Enter'||e.key===' ')&&e.target===t){e.preventDefault();sel=t.dataset.z;draw()}});
addEventListener('hashchange',()=>setView(location.hash==='#staff'));

// 앱 설치(안드로이드 크롬): 설치 가능하면 '홈 화면에 설치' 버튼을 보여 줌
let installEvt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;$('install').classList.add('show')});
// 오프라인에서도 열리도록 서비스 워커 등록
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));

init();
// 주소 끝이 #staff 이면 직원 화면, #manager 이면 매니저 화면. 둘 다 없으면 휴대폰은 직원 화면부터.
const startStaff=location.hash==='#staff'||(location.hash!=='#manager'&&matchMedia('(max-width:700px)').matches);
document.body.classList.toggle('staff',startStaff);$('vMgr').classList.toggle('on',!startStaff);$('vStaff').classList.toggle('on',startStaff);
for(let i=0;i<48;i++)tick(); // 18:18, 콘서트홀 입장 직전 여러 층이 동시에 바쁜 시점에서 열기
lastReq=null;draw();loop();
}
