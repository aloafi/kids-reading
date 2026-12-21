{
const $=s=>document.querySelector(s);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const pick=a=>a[Math.floor(Math.random()*a.length)];
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const C=window.COURSE;
const h=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e};

/* ---------- feels like an app: no zoom, no text selection, no long-press menus ---------- */
['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault(),{passive:false}));
document.addEventListener('touchmove',e=>{if(e.touches&&e.touches.length>1)e.preventDefault()},{passive:false});
addEventListener('wheel',e=>{if(e.ctrlKey)e.preventDefault()},{passive:false});
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('dragstart',e=>e.preventDefault());

/* ---------- settings + progress ---------- */
let S={score:0,hint:true,reps:2,voice:'f',color:'#58cc02',greeted:false,tips:{}};
try{Object.assign(S,JSON.parse(localStorage.getItem('kidsread1')||'{}'))}catch(e){}
if(!S.tips)S.tips={};
const save=()=>{try{localStorage.setItem('kidsread1',JSON.stringify(S))}catch(e){}};
let P={done:{},m:{},w:{},days:[],t:0};
try{Object.assign(P,JSON.parse(localStorage.getItem('kidsread3')||'{}'))}catch(e){}
if(!Array.isArray(P.days))P.days=[];
const saveLocal=()=>{try{localStorage.setItem('kidsread3',JSON.stringify(P))}catch(e){}};
const G={item:null,shown:0,prog:0,done:true,hint:false,coached:false,speaking:false,ignoreUntil:0,resFrom:0,resLen:0,heard:'',running:false,reading:false};

/* ---------- Arabic helpers ---------- */
const MARKS=/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g,MARK1=/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/;
const norm=s=>s.replace(MARKS,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
  .replace(/[^\u0621-\u064A\s]/g,'').replace(/\s+/g,' ').trim();
/* what the voice service accepts: Arabic letters, vowel marks, spaces and ، . ! ? */
const speakable=t=>t.replace(/[:…\-–\u0640\u200D]/g,'،').replace(/[^\u0621-\u064A\u064B-\u065F\u0670 !?.\u060C\u061F]/g,' ').replace(/\s+/g,' ').replace(/^[\u060C\s]+|[\u060C\s]+$/g,'').slice(0,120);

/* ---------- sounds (soft, short) ---------- */
let ac=null;
function tone(f,d=.12,type='sine',v=.16,when=0,slide=1){
  try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();
  const t=ac.currentTime+when,o=ac.createOscillator(),g=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);if(slide!==1)o.frequency.exponentialRampToValueAtTime(f*slide,t+d);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.012);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d+.05)}catch(e){}
}
const NOTES=[523,587,659,784,880,1047,1175,1319,1568,1760];
const sLetter=i=>tone(NOTES[i%NOTES.length],.12,'triangle',.13,0,1.2);
const sTap=()=>tone(700,.05,'sine',.08);
const sSel=()=>tone(880,.06,'sine',.1);
const buzz=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
const sGood=()=>{tone(880,.12,'sine',.16);tone(1320,.22,'sine',.16,.1);buzz(18)};
const sBad=()=>{tone(300,.14,'triangle',.13);tone(220,.22,'triangle',.13,.12);buzz([30,40,30])};
const sWin=()=>{[523,659,784,1047,1319].forEach((f,i)=>tone(f,.25,'triangle',.15,i*.1));tone(1568,.6,'sine',.1,.55)};

/* ---------- database ---------- */
const API='https://lsvzudrcmjxeerarfevw.supabase.co/rest/v1/',KEY='sb_publishable_z_jlpq7Ox_UXZWcQ0xNE8w_qg19YKP6';
const HD={apikey:KEY,'Content-Type':'application/json'};
let DEV='';try{DEV=localStorage.getItem('kidsreaddev')||'';if(!DEV){DEV='r'+Math.random().toString(36).slice(2,12)+Date.now().toString(36);localStorage.setItem('kidsreaddev',DEV)}}catch(e){DEV='r'+Math.random().toString(36).slice(2,12)}
let Q=[];try{Q=JSON.parse(localStorage.getItem('kidsreadq')||'[]')}catch(e){}
const saveQ=()=>{try{localStorage.setItem('kidsreadq',JSON.stringify(Q.slice(-500)))}catch(e){}};
let flushing=false;
async function flush(){
  if(flushing)return;if(!Q.length){sync();return}
  flushing=true;const batch=Q.slice(0,50);
  try{const r=await fetch(API+'reading_attempts',{method:'POST',headers:{...HD,Prefer:'return=minimal'},body:JSON.stringify(batch)});if(r.ok||r.status===400){Q=Q.slice(batch.length);saveQ()}}catch(e){}
  flushing=false;if(Q.length){if(navigator.onLine!==false)setTimeout(flush,3000)}else sync();
}
async function sync(){try{const r=await fetch(API+'rpc/reading_live',{method:'POST',headers:HD,body:'{}'});if(r.ok)applyLive(await r.json())}catch(e){}}
function applyLive(l){
  try{if(!l)return;
    if(typeof l.show_hint==='boolean')S.hint=l.show_hint;
    if(typeof l.hint_repeats==='number')S.reps=l.hint_repeats;
    if(l.voice==='m'||l.voice==='f')S.voice=l.voice;
    if(!Q.length&&typeof l.score==='number'&&l.score!==S.score){S.score=l.score;$('#score').textContent=S.score}
    save();
  }catch(e){}
}
let live=null;
function connectLive(){if(live||!window.supabase)return;
  try{const sb=window.supabase.createClient(API.replace('/rest/v1/',''),KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    live=sb.channel('reading').on('broadcast',{event:'live'},m=>{if(!Q.length)applyLive(m.payload)}).subscribe(st=>{if(st==='SUBSCRIBED')sync()})}catch(e){}}
function log(target,ok,skipped,hint,ms,points){
  Q.push({device:DEV,level:1,target:String(target).slice(0,80)||'?',heard:(G.heard||'').slice(0,200),ok,skipped,hint,ms:Math.max(0,Math.min(3600000,Math.round(ms||0))),points:Math.max(0,Math.min(2,points))});
  saveQ();flush();
}
function mergeP(a,b){
  const o={done:{...a.done},m:{...a.m},w:{...a.w},days:[...new Set([...(a.days||[]),...(b.days||[])])].sort().slice(-400),t:Math.max(a.t||0,b.t||0)};
  for(const k in b.done||{})o.done[k]=Math.max(o.done[k]||0,b.done[k]);
  o.daylog={...(a.daylog||{})};for(const k in b.daylog||{})o.daylog[k]=Math.max(o.daylog[k]||0,b.daylog[k]);
  o.tries={...(a.tries||{})};for(const k in b.tries||{})o.tries[k]=Math.max(o.tries[k]||0,b.tries[k]);
  for(const f of ['m','w'])for(const k in b[f]||{}){const x=o[f][k],y=b[f][k];if(!x||y[1]>x[1])o[f][k]=y}
  return o;
}
async function pullP(){try{const r=await fetch(API+'rpc/reading_progress_get',{method:'POST',headers:HD,body:'{}'});if(!r.ok)return;const d=await r.json();
  if(d&&d.done){P=mergeP(P,d);saveLocal();if(cur==='home')drawHome()}}catch(e){}}
async function pushP(){
  P.t=Date.now();saveLocal();
  try{const r=await fetch(API+'rpc/reading_progress_get',{method:'POST',headers:HD,body:'{}'});if(r.ok){const d=await r.json();if(d&&d.done)P=mergeP(P,d)}}catch(e){}
  try{await fetch(API+'rpc/reading_progress_save',{method:'POST',headers:HD,body:JSON.stringify({p:P})})}catch(e){}
}
addEventListener('online',flush);
setInterval(()=>{if(!document.hidden&&!flushing){Q.length?flush():sync()}},20000);
/* her old progress from the earlier version carries over */
try{const old=JSON.parse(localStorage.getItem('kidsread2')||'null');if(old&&old.done&&!P.t){for(const k in old.done){const ch=k.slice(1);if(k[0]==='L'){P.done['M'+ch]=old.done[k];P.done['V'+ch]=old.done[k]}if(k[0]==='P')P.done['P'+ch]=old.done[k]}P.m={...old.m,...P.m};P.w={...old.w,...P.w};saveLocal()}}catch(e){}

const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function streak(){const set=new Set(P.days);let n=0;const d=new Date();if(!set.has(today()))d.setDate(d.getDate()-1);
  for(;;){const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');if(!set.has(k))break;n++;d.setDate(d.getDate()-1)}return n}

/* ---------- Sara's voice ---------- */
function bestVoice(){
  const vs=('speechSynthesis' in window?speechSynthesis.getVoices():[]).filter(v=>/^ar/i.test(v.lang));
  const g=/(zariyah|laila|hoda|salma|mariam|amira|female)/i,q=/(neural|natural|enhanced|premium|online|google)/i;
  return vs.find(v=>g.test(v.name)&&q.test(v.name))||vs.find(v=>g.test(v.name))||vs.find(v=>q.test(v.name))||vs[0]||null;
}
function webSay1(t){
  return new Promise(res=>{
    if(!('speechSynthesis' in window)){setTimeout(res,500+t.length*95);return}
    try{speechSynthesis.cancel()}catch(e){}
    const u=new SpeechSynthesisUtterance(t);u.lang='ar-SA';u.rate=.88;const v=bestVoice();if(v)u.voice=v;
    const t0=Date.now(),min=400+t.length*90;
    let done=false;const end=()=>{if(done)return;done=true;setTimeout(res,Math.max(0,min-(Date.now()-t0)))};u.onend=end;u.onerror=end;speechSynthesis.speak(u);setTimeout(end,1500+t.length*170);
  });
}
const HV={ok:null,fails:0};
const hvReady=fetch('/api/tts?probe=1',{cache:'no-store'}).then(r=>r.ok?r.json():{}).then(j=>{HV.ok=!!j.ready}).catch(()=>{HV.ok=false});
const HVA=new Audio();HVA.preload='auto';
const ttsUrl=t=>'/api/tts?k=4&v='+(S.voice==='m'?'m':'f')+'&t='+encodeURIComponent(speakable(t));
/* Sara's voice plays through Web Audio (the same sound engine woken by the first tap): steadier on iPhone/iPad than an <audio> tag */
const VC=new Map();
async function voiceBuf(t){
  if(VC.has(t))return VC.get(t);
  const p=(async()=>{const r=await fetch(ttsUrl(t));if(!r.ok)throw new Error('tts '+r.status);const ab=await r.arrayBuffer();
    ac=ac||new(window.AudioContext||window.webkitAudioContext)();
    return await new Promise((ok,no)=>ac.decodeAudioData(ab,ok,no))})();
  VC.set(t,p);p.catch(()=>VC.delete(t));if(VC.size>80)VC.delete(VC.keys().next().value);return p;
}
let curSrc=null;
async function waSay1(t){
  const buf=await Promise.race([voiceBuf(t),wait(15000).then(()=>{throw new Error('slow')})]);
  if(ac.state==='suspended')await ac.resume();
  return new Promise(res=>{const s=ac.createBufferSource(),g=ac.createGain();g.gain.value=1;s.buffer=buf;s.connect(g).connect(ac.destination);curSrc=s;
    s.onended=()=>{if(curSrc===s)curSrc=null;res()};s.start();setTimeout(res,buf.duration*1000+1500)});
}
function hvSay1(t){
  return new Promise((res,rej)=>{
    let started=false,over=false;
    const fin=ok=>{if(over)return;over=true;HVA.onended=HVA.onerror=HVA.onplaying=null;ok?res():rej()};
    HVA.onplaying=()=>{started=true};HVA.onended=()=>fin(true);HVA.onerror=()=>fin(started);
    HVA.muted=false;HVA.src=ttsUrl(t);HVA.play().catch(()=>fin(false));
    setTimeout(()=>{if(!started){try{HVA.pause()}catch(e){}fin(false)}},14000);
    setTimeout(()=>fin(true),16000+t.length*250);
  });
}
/* one line at a time; the face, the bubble and the voice move together */
let sayQ=Promise.resolve(),talkN=0,sayTk=0,lastLine='',BUB=null;
function say(t,mood,show){
  const tk=sayTk;
  const p=sayQ.then(async()=>{
    if(tk!==sayTk||!t)return;
    talkN++;G.speaking=true;lastLine=t;
    if(mood)Sara.set(mood);Sara.talk(true);
    if(BUB){BUB.innerHTML='';const s=h('span','tx');s.textContent=show||t.replace(/\u200D/g,'');BUB.appendChild(s)}
    try{
      if(HV.ok===null)await Promise.race([hvReady,wait(1500)]);
      const st=speakable(t);
      /* only Sara's own voice: if a line fails, try again once; never switch to the robotic browser voice */
      if(HV.ok!==false&&st){try{await waSay1(st)}catch(e){if(tk===sayTk){try{await hvSay1(st)}catch(e2){await wait(300+st.length*60)}}}}
      else await wait(400+(st||t).length*80);
    }finally{
      if(--talkN===0){G.speaking=false;G.ignoreUntil=performance.now()+550;G.resFrom=G.resLen;AZ.final='';EL.final='';Sara.talk(false)}
    }
  });
  sayQ=p.catch(()=>{});return p;
}
function hush(){sayTk++;try{curSrc&&curSrc.stop()}catch(e){}curSrc=null;try{HVA.pause()}catch(e){}try{speechSynthesis.cancel()}catch(e){}Sara.talk(false)}
function warm(t){if(HV.ok){const s=speakable(t);if(s)voiceBuf(s).catch(()=>{})}}

const PRAISE=['أحسنتِ!','رائع يا بطلة!','ممتازة!','شاطرة!','برافو عليكِ!','واو، كفو!','أنتِ نجمة!','صح عليكِ!'];
const PRAISE_M=['cheer','correct','clap','star','proud','wink','hearts','celebrate'];
const SOFT=['قريبة! نحاول مرة ثانية','ما عليه، نتعلم مع بعض','لا تشيلين هم، جربي مرة ثانية'];

/* ---------- screens ---------- */
let cur='start';
function show(id){
  if(id===cur)return;const a=$('#'+cur),b=$('#'+id);
  b.classList.remove('off-l','off-r');a.classList.add('off-r');
  setTimeout(()=>{a.classList.remove('off-r');a.classList.add('off-l')},460);
  cur=id;
}
function confetti(x,y,n=60){
  const cs=['#58cc02','#1cb0f6','#ffc800','#ff4b4b','#ce82ff','#ff9600'];
  for(let i=0;i<n;i++){
    const d=h('i','conf');d.style.background=pick(cs);d.style.left=x+'px';d.style.top=y+'px';document.body.appendChild(d);
    const dx=rnd(-240,240),dy=rnd(-360,-140),rot=rnd(-720,720);
    d.animate([{transform:'translate(-50%,-50%)',opacity:1},{transform:`translate(${dx}px,${dy}px) rotate(${rot/2}deg)`,opacity:1,offset:.45},{transform:`translate(${dx*1.2}px,${dy+520}px) rotate(${rot}deg)`,opacity:0}],{duration:1500+rnd(0,600),easing:'cubic-bezier(.2,.7,.4,1)'}).onfinish=()=>d.remove();
  }
}

/* ============================== HOME (the path) ============================== */
const acc=x=>x&&x[1]?x[0]/x[1]:0;
const passed=id=>(P.done[id]||0)>=2||((P.done[id]||0)>=1&&((P.tries||{})[id]||0)>=2);
/* lessons she already did stay open; the next new one opens once the one before it is passed */
const unlocked=i=>i===0||!!P.done[C.PATH[i].id]||passed(C.PATH[i-1].id);
const curIndex=()=>{const i=C.PATH.findIndex(n=>!P.done[n.id]);if(i<0)return C.PATH.length-1;return i>0&&!unlocked(i)?i-1:i};
const knownNow=()=>C.known(curIndex()-1);
function weakLetters(){return [...knownNow()].filter(ch=>{const m=P.m[ch];return m&&m[1]>=4&&acc(m)<.7}).slice(0,4)}
const ICONS={lock:'<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="3" fill="#afafaf"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#afafaf" stroke-width="2.6"/></svg>',
  spk:'<svg viewBox="0 0 24 24"><path d="M4 9h4l6-5v16l-6-5H4z" fill="#fff"/><path d="M17 8.5q2.5 3.5 0 7M19.5 6q4.5 6 0 12" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>',
  mic:'<svg viewBox="0 0 24 24"><rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill="#fff"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>'};
function nodeTitle(n){
  if(n.letter)return C.KIND[n.type]+' · '+C.letter(n.letter).name;
  return C.KIND[n.type]||'';
}
const DECO=['read','star','idea','wink','clap','hearts','teach','proud','cheer','bulb'];
const GOAL=3;
function drawHome(){
  $('#pracBtn').hidden=knownNow().size<2;
  const gd=(P.daylog||{})[today()]||0;$('#goalTx').textContent=Math.min(gd,GOAL)+'/'+GOAL;$('#goalRing').style.strokeDashoffset=59.7*(1-Math.min(1,gd/GOAL));
  $('#streak').textContent=streak();$('#crowns').textContent=Object.keys(P.done).filter(k=>C.PATH.some(n=>n.id===k)).length;$('#score').textContent=S.score;
  const path=$('#path');path.innerHTML='';const ci=curIndex();
  const weak=weakLetters();
  let u=-1,track=null,k=0,curEl=null;
  C.PATH.forEach((n,i)=>{
    if(n.unit!==u){u=n.unit;k=0;
      const uh=h('div','unit',`<div class="uh" style="--uc:${C.COLORS[u]};--ud:${C.DARK[u]}"><div><small>المرحلة ${u+1}</small><b>${C.UNIT_NAMES[u]}</b></div>${u<7?`<span class="ls">${C.unitLetters(u).join(' ')}</span>`:''}</div>`);
      const uu=u;uh.firstElementChild.style.cursor='pointer';uh.onclick=()=>{sTap();hush();
        say(uu<7?'في '+C.UNIT_NAMES[uu]+' نتعلم: '+C.unitLetters(uu).map(c=>C.letter(c).name).join('، '):C.UNIT_NAMES[uu]+'! مرحلة الأبطال',pick(['teach','explain','proud']))};
      path.appendChild(uh);track=h('div','track');track.style.setProperty('--uc',C.COLORS[u]);track.style.setProperty('--ud',C.DARK[u]);path.appendChild(track);
    }
    const lock=!unlocked(i),done=!!P.done[n.id],isCur=i===ci&&!lock;
    const x=Math.round(Math.sin(k*.85)*7*10)/10;k++;
    const d=h('div','node'+(lock?' lock':'')+(done?' done':'')+(isCur?' cur':''));d.style.setProperty('--x',`calc(var(--u)*${x})`);
    const emo=/[\u{1F300}-\u{1FAFF}\u2B50]/u.test(n.label);
    d.innerHTML=(isCur?`<div class="tip">${S.tips.started?'كمّلي':'ابدئي'}</div>`:'')+
      `<button class="nb${emo?' emo':''}" aria-label="${nodeTitle(n)}"><span class="lb">${lock?ICONS.lock.replace('<svg','<svg style="width:46%;height:46%"'):n.label}</span></button>`+
      (done?`<div class="crowns">${[1,2,3].map(s=>`<i class="${P.done[n.id]>=s?'on':''}"></i>`).join('')}</div>`:'');
    d.querySelector('button').onclick=()=>{
      sTap();
      if(lock){hush();Sara.set('shy',2200);say('نخلّص الدرس اللي قبله أول، وبعدين ينفتح هذا');return}
      if(cur!=='home')return;startLesson(n,i);
    };
    track.appendChild(d);if(isCur)curEl=d;
    const ix=k-1;/* Sara stands on the empty side of the winding path */
    if(ix===2||ix===6){const dc=h('img','deco');dc.alt='';dc.src='/img/sara/'+DECO[(u*2+(ix>2?1:0))%DECO.length]+'.webp?v=1';dc.style.top=`calc(var(--u)*${5.5+ix*10.5-1})`;dc.classList.add(ix===2?'l':'r');track.appendChild(dc)}
  });
  /* the special practice card when a letter needs more love */
  if(weak.length){
    const w=h('div','unit',`<div class="uh" style="--uc:#ff9600;--ud:#e08600;cursor:pointer"><div><small>تمرين خاص</small><b>نتقن ${weak.map(c=>C.letter(c).name).join(' و')}</b></div><span class="ls">${weak.join(' ')}</span></div>`);
    w.style.position='relative';w.onclick=()=>{sTap();startLesson({id:'X',type:'practice',letters:weak})};path.prepend(w);
  }
  HOMECUR=curEl;if(FRESH&&curEl){FRESH=false;curEl.classList.add('fresh');const ce=curEl;setTimeout(()=>{sGood()},500);setTimeout(()=>ce.classList.remove('fresh'),1600)}
  requestAnimationFrame(()=>{if(curEl){path.style.scrollBehavior='auto';path.scrollTop=curEl.offsetTop+curEl.parentNode.offsetTop-path.clientHeight*.42;path.style.scrollBehavior=''}});
}
$('#backCur').onclick=()=>{sTap();const p=$('#path');if(HOMECUR)p.scrollTo({top:HOMECUR.offsetTop+HOMECUR.parentNode.offsetTop-p.clientHeight*.42,behavior:'smooth'})};
$('#pracBtn').onclick=()=>{sTap();if(cur==='home')startLesson({id:'F',type:'mix'})};
let HOMECUR=null,FRESH=false;
$('#path').addEventListener('scroll',()=>{const p=$('#path'),b=$('#backCur');if(!HOMECUR||!b)return;const y=HOMECUR.offsetTop+HOMECUR.parentNode.offsetTop-p.scrollTop;b.hidden=!(y<-40||y>p.clientHeight-80)},{passive:true});
function homeTalk(){
  BUB=$('#homeTx');const i=curIndex(),n=C.PATH[i],weak=weakLetters();
  hush();
  if(weak.length){say('عندنا تمرين خاص فوق على '+weak.map(ch=>C.letter(ch).name).join(' و')+'، يخلّيك أشطر!','idea');return}
  if(i===0&&!P.done[n.id]){say('هلا! هذي رحلتنا. كل دائرة درس صغير. اضغطي على الدائرة اللي تنط وأنا معك!','wave');return}
  const lines={meet:['يلا نتعرف على حرف '+(n.letter?C.letter(n.letter).name:'')+'!','explain'],vowels:['نتعلم حركات حرف '+(n.letter?C.letter(n.letter).name:'')+'!','teach'],
    forms:['نشوف شكل '+(n.letter?C.letter(n.letter).name:'')+' في الكلمة!','bulb'],lread:['يلا نقرأ كلمات فيها '+(n.letter?C.letter(n.letter).name:'')+'!','read'],
    review:['وقت المراجعة! نشوف وش تعلمنا','think'],words:['تحدي القراءة! جاهزة؟','cando'],madd:['نتعلم المد: الصوت الطويل!','explain'],tan:['نتعلم التنوين!','explain'],sent:['صرتِ تقرين جمل! يا سلام','proud']};
  const l=lines[n.type]||['يلا نكمل!','talk'];say(l[0]+' اضغطي على الدائرة',l[1]);
}
function goHome(talk=true){hideSheet();micOff();G.reading=false;G.done=true;teaching=false;LS=null;hush();drawHome();show('home');if(talk)setTimeout(homeTalk,350)}

/* ============================== LESSONS ============================== */
let LS=null;
function optionsFor(ch,max=4){
  const m=P.m[ch],n=m?m[1]:0,a=acc(m);
  const count=Math.min(max,n<3?2:a<.85?3:4);
  const known=[...knownNow()].filter(x=>x!==ch);
  let pool=a>=.7&&n>=4?C.looks(ch):[];
  pool=pool.concat(shuffle(known)).concat(shuffle(C.LETTERS.map(l=>l.ch).filter(x=>x!==ch&&!C.looks(ch).includes(x))));
  return shuffle([ch,...[...new Set(pool)].slice(0,count-1)]);
}
function pickWords(set,n,prefer){
  let ws=C.readable(set);if(!ws.length)return [];
  const good=ws.filter(w=>P.w[w.t]&&acc(P.w[w.t])>=.8&&P.w[w.t][1]>=2).length/ws.length;
  const maxLen=good>.6?6:good>.3?5:good>.1?4:3;
  let pool=ws.filter(w=>w.len<=maxLen);if(pool.length<n)pool=ws.filter(w=>w.len<=maxLen+1);if(pool.length<n)pool=ws;
  const pref=w=>prefer&&prefer.some(c=>w.need.includes(c))?1:0;
  pool=shuffle(pool).sort((a,b)=>pref(b)-pref(a)||acc(P.w[a.t])-acc(P.w[b.t]));
  return pool.slice(0,n);
}
function weighted(letters,n){const out=[];for(let i=0;i<n;i++){const ws=letters.map(ch=>1.4-acc(P.m[ch]));let r=Math.random()*ws.reduce((a,b)=>a+b,0),j=0;while(r>ws[j]&&j<ws.length-1){r-=ws[j];j++}out.push(letters[j])}return out}
function build(n,i){
  const L=n.letter&&C.letter(n.letter),s=[];
  switch(n.type){
    case 'meet':s.push({k:'meet',L},{k:'find',L,score:1},{k:'find',L,score:1},{k:'repeat',L,syl:L.vow[0]},{k:'find',L,score:1});break;
    case 'vowels':s.push({k:'vowels',L,set:'vow'},{k:'findV',L,set:'vow',v:0,score:1},{k:'findV',L,set:'vow',v:1,score:1},{k:'findV',L,set:'vow',v:2,score:1},{k:'repeat',L,syl:L.vow[1]},{k:'find',L,score:1});break;
    case 'forms':s.push({k:'forms',L},{k:'spot',L,place:0,score:1},{k:'spot',L,place:2,score:1},{k:'spot',L,place:1,score:1});break;
    case 'lread':{const ws=C.readable(C.known(i)).filter(w=>w.need.includes(L.ch));
      if(ws.length)pickWords(C.known(i),4,[L.ch]).forEach((w,j)=>s.push({k:j===1?'pick':j===2&&w.v.includes('|')?'build':'read',w,score:1}));
      else{s.push({k:'spot',L,place:rnd(0,2),score:1},{k:'find',L,score:1},{k:'findV',L,set:'vow',v:rnd(0,2),score:1})}
      s.push({k:'find',L,score:1});break}
    case 'review':case 'practice':{const set=n.mode||'vow';
      weighted(n.letters,7).forEach((ch,j)=>{const l=C.letter(ch);s.push(j%3===2||n.mode?{k:'findV',L:l,set,v:rnd(0,2),score:1}:{k:'find',L:l,score:1})});
      if(!n.mode)weighted(n.letters,2).forEach(ch=>s.push({k:'spot',L:C.letter(ch),place:rnd(0,2),score:1}));break}
    case 'words':pickWords(C.known(i),6,C.unitLetters(n.unit)).forEach((w,j)=>s.push({k:j%3===2?'pick':j===3&&w.v.includes('|')?'build':'read',w,score:1}));break;
    case 'madd':case 'tan':{const set=n.type==='madd'?'madd':'tan';
      n.letters.forEach((ch,j)=>{const l=C.letter(ch);if(j<2)s.push({k:'vowels',L:l,set});s.push({k:'findV',L:l,set,v:rnd(0,2),score:1})});
      s.push({k:'findV',L:C.letter(n.letters[2]),set,v:rnd(0,2),score:1});
      if(set==='madd')pickWords(knownNow(),2).filter(w=>/[اوي]/.test(w.t.slice(1))).forEach(w=>s.push({k:'read',w,score:1}));break}
    case 'sent':C.SENTENCES.slice(n.part*4,n.part*4+4).forEach(w=>s.push({k:'read',w,score:1}));break;
    case 'free':s.push(...pickWords(knownNow(),5).map(w=>({k:'read',w,score:1})));break;
    case 'mix':{const ks=[...knownNow()];weighted(ks,5).forEach((ch,j)=>{const l=C.letter(ch);s.push(j%2?{k:'findV',L:l,set:'vow',v:rnd(0,2),score:1}:{k:'find',L:l,score:1})});
      if(ks.length>=3)weighted(ks,1).forEach(ch=>s.push({k:'spot',L:C.letter(ch),place:rnd(0,2),score:1}));
      pickWords(knownNow(),3).forEach(w=>s.push({k:'read',w,score:1}));s.sort(()=>Math.random()-.5);break}
  }
  /* new or shaky words: Sara first builds them sound by sound (بَا + ب = بَاب), then she reads */
  let nb=0;for(let j=0;j<s.length;j++){const x=s[j];if(x.k==='read'&&x.w.v&&x.w.v.includes('|')&&nb<2&&acc(P.w[x.w.t])<.6){s.splice(j,0,{k:'blend',w:x.w});j++;nb++}}
  return s;
}
function startLesson(n,i){
  hush();
  const steps=build(n,i);
  if(!steps.length){P.done[n.id]=3;pushP();drawHome();return}
  LS={n,i,steps,at:-1,ok:0,tot:0,xp:0,combo:0,t0:Date.now(),requeued:new Set()};
  S.tips.started=true;save();
  $('#progI').style.width='0';$('#combo').classList.remove('on');$('#stage').innerHTML='';
  show('lesson');setTimeout(nextStep,350);
  if(HV.ok)setTimeout(()=>PRAISE.forEach(warm),2500);
}
$('#quit').onclick=()=>{sTap();if(!LS||LS.at<1){goHome();return}
  const qs=$('#quitSara');if(!qs.classList.contains('sara'))Sara.mount(qs);hush();$('#quitM').hidden=false;Sara.set('sad');
  const b=BUB;BUB=null;say('تبين توقفين؟ باقي لك شوي!','sad');BUB=b};
$('#stayB').onclick=()=>{sTap();$('#quitM').hidden=true;Sara.set('cando',1500)};
$('#leaveB').onclick=()=>{sTap();$('#quitM').hidden=true;goHome()};
function setProg(){const f=LS?Math.min(1,Math.max(0,LS.at)/LS.steps.length):0;$('#progI').style.width=(f*100)+'%'}

/* each step is one card that slides in; the old one slides out */
let card=null;
function newCard(title,mood){
  const st=$('#stage'),old=card;
  card=h('div','card enter');
  card.innerHTML=(title?`<div class="ttl">${title}</div>`:'')+`<div class="talkrow"><div class="s"></div><div class="bubble"><span class="tx"></span></div></div><div class="body"></div>`;
  const sb=card.querySelector('.s');Sara.mount(sb);
  sb.onclick=()=>{if(G.speaking)return;Sara.set('giggle',900);tone(880,.07,'sine',.1);tone(1100,.09,'sine',.1,.09);if(lastLine)setTimeout(()=>say(lastLine),450)};
  BUB=card.querySelector('.bubble');
  st.appendChild(card);requestAnimationFrame(()=>requestAnimationFrame(()=>card.classList.remove('enter')));
  if(old){old.classList.add('leave');setTimeout(()=>old.remove(),520)}
  if(mood)Sara.set(mood);
  return card.querySelector('.body');
}
/* footer: one big button, like Duolingo */
function foot(btns){const f=$('#foot');f.innerHTML='';btns.forEach(b=>{const e=h('button','b3 '+(b.cls||''),b.html);if(b.dis)e.disabled=true;e.onclick=()=>{if(e.disabled)return;sTap();b.on(e)};f.appendChild(e);b.el=e});return btns}
function nextStep(){
  if(!LS)return;LS.at++;setProg();G.reading=false;
  hideSheet();
  const st=LS.steps[LS.at];
  if(!st){micOff();finish();return}
  G.heard='';
  if(st.k!=='read'&&G.running)micOff();
  const tk=LS.tk=Symbol();
  RUN[st.k](st,tk);setTimeout(prefetch,60);
}
const alive=tk=>LS&&LS.tk===tk;
/* fetch Sara's next lines ahead of time, so she answers instantly (each line is made once, then cached) */
function linesFor(st){const L=st.L;if(!st)return [];
  switch(st.k){
    case 'meet':return ['هذا حرف '+L.name,'صوته: '+L.snd+'، '+L.snd,L.snd+'، مثل '+L.word];
    case 'vowels':{const set=L[st.set],nm=VOWN[st.set];return [st.set==='madd'?'لما يجي بعد الحرف ألف أو واو أو ياء، نمد الصوت':st.set==='tan'?'التنوين مثل نون صغيرة في آخر الحرف':'الحرف يتغير صوته مع الحركة',
      ...set.map((v,i)=>st.set==='madd'?L.vow[i]+'، '+v:nm[i]+': '+v),set.join('، ')]}
    case 'repeat':return ['قولي معي بصوت عالي: '+st.syl,st.syl+'، '+st.syl];
    case 'forms':{const ex=C.POS[L.ch];return ['حرف '+L.name+' يتغير شكله شوي على حسب مكانه',...PLACE.map((p,i)=>p+'، مثل: '+ex[i][0])]}
    case 'find':return ['وين حرف '+L.name+'؟ '+L.snd];
    case 'findV':return ['وين '+L[st.set][st.v]+'؟'];
    case 'spot':return ['هذي كلمة '+C.POS[L.ch][st.place][0]+'. اضغطي على حرف '+L.name+' فيها'];
    case 'read':return [st.w.t];
    case 'pick':return ['اقرئي الكلمة بعيونك، واختاري صورتها'];
    case 'build':return ['هذي '+st.w.t+'. ركّبيها قطعة قطعة'];
  }return []}
function prefetch(){if(!LS||!HV.ok)return;for(let j=LS.at;j<=LS.at+2;j++){const st=LS.steps[j];if(st)linesFor(st).forEach(warm)}}

/* scoring: first try counts; a missed one comes back at the end (once) */
function score(st,ok){
  if(!st.score||st.counted)return;st.counted=true;LS.tot++;
  if(ok){LS.ok++;LS.combo++;LS.xp+=st.k==='read'?2:1;LS.miss=0}else{LS.combo=0;LS.miss=(LS.miss||0)+1}
  LS.cheer=LS.combo===3?['ثلاث صح ورا بعض! ما شاء الله عليكِ','hearts']:LS.combo===5?['خمسة ورا بعض! أنتِ نار','celebrate']:LS.combo===8?['ثمانية! يا بطلة الأبطال','love']:LS.miss===2?['ولا يهمك، أنا معك خطوة بخطوة','cando']:null;
  const c=$('#combo');if(LS.combo>=3){c.textContent=LS.combo+' 🔥';c.classList.add('on')}else c.classList.remove('on');
  const isW=st.k==='read'||st.k==='pick'||st.k==='build';const key=isW?'w':'m',id=isW?st.w.t:st.L.ch;const r=P[key][id]||[0,0];P[key][id]=[r[0]+(ok?1:0),r[1]+1];saveLocal();
  /* a missed question comes back once at the end (never more, so a hard one can't loop forever) */
  if(!ok&&!st.again&&LS.steps.filter(x=>x.again).length<4)LS.steps.push({...st,counted:false,again:true});
}
/* feedback sheet */
function sheet(ok,title,sub,label){
  return new Promise(res=>{
    const s=$('#sheet');s.className='sheet '+(ok?'ok':'no');
    const sb=$('#sheetSara');if(!sb.classList.contains('sara'))Sara.mount(sb);
    $('#sheetT').textContent=title;$('#sheetP').textContent=sub||'';$('#sheetP').hidden=!sub;
    const b=$('#sheetB');b.className='b3 '+(ok?'':'red');b.innerHTML=label?'<span>'+label+'</span>'+BI.go:(ok?LBL.go:LBL.got);
    b.onclick=()=>{sTap();hush();res()};
    requestAnimationFrame(()=>s.classList.add('show'));
  });
}
function hideSheet(){$('#sheet').classList.remove('show');if(LS&&LS.cheer){const c=LS.cheer;LS.cheer=null;say(c[0],c[1])}}

const countUp=(el,to,pre,post)=>{const t0=performance.now(),d=900;el.textContent=pre+0+post;
  const f=t=>{const k=Math.min(1,(t-t0-350)/d);if(k>0)el.textContent=pre+Math.round(to*(1-Math.pow(1-k,3)))+post;if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)};
let RES_AGAIN=null;
async function finish(){
  const n=LS.n;G.reading=false;hush();
  const r=LS.tot?LS.ok/LS.tot:1,stars=r>=.9?3:r>=.7?2:1;
  const wasDone=!!P.done[n.id];
  if(!['free','practice','mix'].includes(n.type)){P.done[n.id]=Math.max(P.done[n.id]||0,stars);P.tries=P.tries||{};P.tries[n.id]=(P.tries[n.id]||0)+1}
  const again=!['free','practice','mix'].includes(n.type)&&!passed(n.id);
  const newDay=!P.days.includes(today());if(newDay)P.days.push(today());
  P.daylog=P.daylog||{};P.daylog[today()]=(P.daylog[today()]||0)+1;const goalHit=P.daylog[today()]===GOAL;
  pushP();
  const unitDone=!wasDone&&n.unit!=null&&!C.PATH.some(x=>x.unit===n.unit&&!P.done[x.id]);
  const rsk=$('#resStreak');rsk.hidden=!newDay&&!goalHit;if(goalHit)rsk.innerHTML='🎯 خلّصتِ هدف اليوم: '+GOAL+' دروس!';else if(newDay)rsk.innerHTML='🔥 '+streak()+(streak()===1?' يوم':' أيام')+' ورا بعض!';
  const xp=LS.xp+(stars===3?3:0);S.score+=Math.max(0,xp-LS.xp);save();
  if(xp>LS.xp)log('درس '+(n.id||''),true,false,false,Date.now()-LS.t0,Math.min(2,xp-LS.xp));
  RES_AGAIN=again?{n,i:LS.i}:null;
  $('#resGo span').textContent=again?'نعيده':'كمّلي';$('#resGo').classList.toggle('gold',again);
  const secs=Math.round((Date.now()-LS.t0)/1000);
  const rs=$('#resSara');if(!rs.classList.contains('sara'))Sara.mount(rs);
  if(unitDone)$('#resT').textContent='خلّصتِ '+C.UNIT_NAMES[n.unit]+'! 🏆';else
  if(again)$('#resT').textContent='نعيده مرة ثانية ونصير أشطر؟';else
  $('#resT').textContent=stars===3?'ممتاز! درس كامل بدون أخطاء':stars===2?'أحسنتِ! خلّصتِ الدرس':'خلّصتِ الدرس! كل مرة تصيرين أشطر';
  countUp($('#resXp'),xp,'+','');countUp($('#resAcc'),Math.round(r*100),'','%');$('#resTime').textContent=Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');
  BUB=null;show('result');Sara.set(again?'cando':stars===3?'love':'celebrate');if(!again)sWin();
  if(!again)setTimeout(()=>confetti(innerWidth/2,innerHeight*.3,90),250);
  if(goalHit&&!again){say('خلّصتِ هدف اليوم! ثلاث دروس، أنتِ بطلة','celebrate')}else
  if(again){say('قربنا! نعيد هذا الدرس مرة وحدة ونفتح اللي بعده','cando')}else
  if(unitDone){setTimeout(()=>confetti(innerWidth*.25,innerHeight*.4,70),900);setTimeout(()=>confetti(innerWidth*.75,innerHeight*.4,70),1300);say('يا سلام! خلّصتِ '+C.UNIT_NAMES[n.unit]+' كاملة! فخورة فيكِ مرة','love')}else
  say(stars===3?'واو! أنتِ بطلة! ثلاث نجوم':stars===2?'برافو عليكِ! فخورة فيكِ':'خلّصتِ الدرس! كل ما نتمرن نصير أشطر',stars===3?'love':'celebrate');
}
$('#resGo').onclick=()=>{sTap();if(RES_AGAIN){const r=RES_AGAIN;RES_AGAIN=null;startLesson(r.n,r.i)}else{FRESH=true;goHome()}};

/* every button shows a picture too, so she knows what it does before she can read */
const BI={go:'<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  check:'<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  skip:'<svg viewBox="0 0 24 24"><path d="M13 6l-6 6 6 6M19 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  ear:'<svg viewBox="0 0 24 24"><path d="M4 9h4l6-5v16l-6-5H4z" fill="currentColor"/><path d="M17 8.5q2.5 3.5 0 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'};
const LBL={go:'<span>كمّلي</span>'+BI.go,check:BI.check+'<span>تحقق</span>',got:'<span>فهمت</span>'+BI.go};
/* ---------- the cards ---------- */
const RUN={};
const VOWN={vow:['الفتحة','الكسرة','الضمة'],madd:['مد بالألف','مد بالواو','مد بالياء'],tan:['تنوين الضم','تنوين الكسر','تنوين الفتح']};
function hlWord(vw,ch){const plain=vw.replace(/[\u064B-\u065F\u0670]/g,'');const k=C.spot(plain,ch,0);let out='',idx=-1;
  for(const c of vw){if(MARK1.test(c)){out+=c;continue}idx++;out+=idx===k?`<span class="hl">${c}`:c;if(idx===k)out+='\u200D</span>\u200D'}return out}
function teachFoot(tk,delay=900){
  return new Promise(res=>{const [b]=foot([{html:LBL.go,dis:true,on:()=>{hush();res()}}]);setTimeout(()=>{if(alive(tk))b.el.disabled=false},delay)});
}
RUN.meet=async(st,tk)=>{
  const L=st.L,body=newCard('حرف جديد!','explain');
  body.innerHTML=`<div class="hero"><button class="tile big">${L.ch}</button><div class="ex" hidden><span class="em">${L.e}</span><span class="w">${hlWord(L.word,L.ch)}</span></div></div>`;
  body.querySelector('.big').onclick=()=>{sSel();hush();say(L.snd,'explain')};
  teachFoot(tk,700).then(()=>{if(alive(tk))nextStep()});
  await say('هذا حرف '+L.name,'explain');if(!alive(tk))return;
  await say('صوته: '+L.snd+'، '+L.snd,'teach');if(!alive(tk))return;
  body.querySelector('.ex').hidden=false;
  await say(L.snd+'، مثل '+L.word,'surprise');if(!alive(tk))return;
  if(!S.tips.tapLetter){S.tips.tapLetter=1;save();await say('اضغطي على الحرف تسمعينه مرة ثانية، والزر الأخضر نكمل','idea')}
  else Sara.set('talk');
};
RUN.vowels=async(st,tk)=>{
  const L=st.L,set=L[st.set],names=VOWN[st.set];
  const body=newCard(st.set==='madd'?'المد: الصوت الطويل':st.set==='tan'?'التنوين':'الحركات','teach');
  body.innerHTML=`<div class="row3">${set.map((v,i)=>`<button class="tile off" data-i="${i}"><span class="g">${v}</span><span class="pl">${names[i]}</span></button>`).join('')}</div>`;
  const tiles=[...body.querySelectorAll('.tile')];tiles.forEach(t=>t.onclick=()=>{sSel();hush();say(set[+t.dataset.i],'explain')});
  teachFoot(tk,700).then(()=>{if(alive(tk))nextStep()});
  const intro=st.set==='madd'?'لما يجي بعد الحرف ألف أو واو أو ياء، نمد الصوت':st.set==='tan'?'التنوين مثل نون صغيرة في آخر الحرف':'الحرف يتغير صوته مع الحركة';
  await say(intro,'teach');
  for(let i=0;i<3;i++){if(!alive(tk))return;tiles.forEach((t,j)=>{t.classList.toggle('on',j===i);t.classList.toggle('off',j>i)});
    if(st.set==='madd'&&L.vow[i])await say(L.vow[i]+'، '+set[i],'explain');else await say(names[i]+': '+set[i],'explain');await wait(150)}
  if(!alive(tk))return;tiles.forEach(t=>t.classList.remove('on','off'));
  await say(set.join('، '),'proud',set.join('   '));
};
RUN.repeat=async(st,tk)=>{
  const body=newCard('قولي معي','chat');
  body.innerHTML=`<div class="say">${st.syl}</div>`;
  teachFoot(tk,700).then(()=>{if(alive(tk))nextStep()});
  await say('قولي معي بصوت عالي: '+st.syl,'chat');if(!alive(tk))return;
  await wait(1800);if(!alive(tk))return;
  await say(st.syl+'، '+st.syl,'explain',st.syl+'   '+st.syl);if(!alive(tk))return;
  Sara.set('clap');
};
const PLACE=['في أول الكلمة','في وسط الكلمة','في آخر الكلمة'];
function markAt(word,k){return [...word].map((c,i)=>i===k?`<span class="hl">${c}</span>`:c).join('')}
RUN.forms=async(st,tk)=>{
  const L=st.L,f=C.forms(L.ch),ex=C.POS[L.ch];
  const body=newCard('شكل الحرف في الكلمة','bulb');
  body.innerHTML=`<div class="row3">${[0,1,2].map(i=>`<button class="tile off" data-i="${i}"><span class="pl">${['أول','وسط','آخر'][i]}</span><span class="g hl">${f[i]}</span><span class="em">${ex[i][1]}</span><span class="w">${markAt(ex[i][0],C.spot(ex[i][0],L.ch,i))}</span></button>`).join('')}</div>`;
  const tiles=[...body.querySelectorAll('.tile')];tiles.forEach(t=>t.onclick=()=>{sSel();hush();say(ex[+t.dataset.i][0],'explain')});
  teachFoot(tk,700).then(()=>{if(alive(tk))nextStep()});
  await say('حرف '+L.name+' يتغير شكله شوي على حسب مكانه','bulb');
  for(let i=0;i<3;i++){if(!alive(tk))return;tiles.forEach((t,j)=>{t.classList.toggle('on',j===i);t.classList.toggle('off',j>i)});await say(PLACE[i]+'، مثل: '+ex[i][0],'teach');await wait(150)}
  if(!alive(tk))return;tiles.forEach(t=>t.classList.remove('on','off'));Sara.set('wink');
};
/* choose-the-answer cards: tap, then check (Duolingo flow) */
async function choice(tk,{title,mood,ask,opts,isRight,label,big,onWrongName,answerText,target,st,head,cls}){
  const body=newCard(title,mood);
  body.innerHTML=(head||`<button class="listen" aria-label="اسمعي">${ICONS.spk}</button>`)+`<div class="tiles n${opts.length} ${cls||''}">${opts.map((o,i)=>`<button class="tile" style="--i:${i}" data-o="${o}">${label?label(o):o}</button>`).join('')}</div>`;
  const lb=body.querySelector('.listen');if(lb)lb.onclick=()=>{sTap();hush();ask()};
  let selected=null,first=true;
  const [chk]=foot([{html:LBL.check,dis:true,on:check}]);
  body.querySelectorAll('.tile').forEach(t=>t.onclick=()=>{if(!alive(tk)||t.classList.contains('good'))return;sSel();
    body.querySelectorAll('.tile').forEach(x=>x.classList.remove('sel','bad'));t.classList.add('sel');selected=t;chk.el.disabled=false;
    if(!S.tips.check){S.tips.check=1;save();hush();say('حلو! الحين اضغطي «تحقق» تحت','idea')}});
  ask();
  let checking=false;
  async function check(){
    if(!selected||!alive(tk)||checking)return;checking=true;hush();
    const right=isRight(selected.dataset.o);
    body.querySelectorAll('.tile').forEach(x=>x.onclick=null);chk.el.disabled=true;
    if(right){selected.classList.remove('sel');selected.classList.add('good');sGood();score(st,first);log(target,first,false,!first,0,first?1:0);if(first){S.score++;save()}
      const k=rnd(0,PRAISE.length-1);say(PRAISE[k],PRAISE_M[k]);await sheet(true,PRAISE[k]);if(alive(tk))nextStep()}
    else{first=false;selected.classList.remove('sel');selected.classList.add('bad');sBad();score(st,false);log(target,false,false,true,0,0);
      const good=[...body.querySelectorAll('.tile')].find(x=>isRight(x.dataset.o));good&&good.classList.add('hint');
      say((onWrongName?onWrongName(selected.dataset.o)+'. ':'')+'الصح هو اللي يلمع','sad');
      await sheet(false,'الجواب الصحيح:',answerText);if(alive(tk))nextStep()}
  }
}
RUN.find=(st,tk)=>{const L=st.L,opts=optionsFor(L.ch);
  choice(tk,{st,target:L.ch,title:'وين حرف '+L.name+'؟',mood:'think',opts,isRight:o=>o===L.ch,answerText:L.ch+'  ('+L.name+')',
    onWrongName:o=>'هذا حرف '+C.letter(o).name,ask:()=>say('وين حرف '+L.name+'؟ '+L.snd,'think')})};
RUN.findV=(st,tk)=>{const L=st.L,set=L[st.set],target=set[st.v],m=P.m[L.ch];
  const opts=m&&m[1]>=4?shuffle(set):shuffle([target,set[(st.v+1)%3]]);
  choice(tk,{st,target,title:'اسمعي واختاري',mood:'explain',opts,isRight:o=>o===target,answerText:target,ask:()=>say('وين '+target+'؟','explain')})};
RUN.pick=(st,tk)=>{const w=st.w,others=shuffle(C.WORDS.filter(x=>x.e!==w.e&&x.t!==w.t)).filter((x,i,a)=>a.findIndex(y=>y.e===x.e)===i).slice(0,2);
  const opts=shuffle([w,...others]).map(x=>x.t);const em=t=>(C.WORDS.find(x=>x.t===t)||{}).e||'⭐';
  choice(tk,{st,target:w.t,title:'وش هذي الكلمة؟',mood:'read',opts,cls:'pics',label:t=>`<span class="pe">${em(t)}</span>`,isRight:o=>o===w.t,answerText:w.t+' '+w.e,
    head:`<div class="pword">${w.t}</div>`,ask:()=>say('اقرئي الكلمة بعيونك، واختاري صورتها','read')})};
/* build the word: tap the pieces in order (like Duolingo's word bank, with sound pieces) */
RUN.build=async(st,tk)=>{
  const w=st.w,parts=w.v.split('|');
  const extra=pick(C.WORDS.filter(x=>x.v.includes('|')&&x.t!==w.t)).v.split('|')[0];
  const bank=shuffle([...parts.map((p,i)=>({p,i})),...(parts.includes(extra)?[]:[{p:extra,i:-1}])]);
  const body=newCard('ركّبي الكلمة','idea');
  body.innerHTML=`<div class="pic sm done"><span class="em">${w.e}</span></div><div class="slots">${parts.map(()=>'<i class="slot"></i>').join('')}</div><div class="bank">${bank.map((b,k)=>`<button class="tile bk" style="--i:${k}" data-k="${k}">${b.p}</button>`).join('')}</div>`;
  const slots=[...body.querySelectorAll('.slot')],bks=[...body.querySelectorAll('.bk')],placed=[];
  const [chk]=foot([{html:LBL.check,dis:true,on:check}]);
  const sync=()=>{slots.forEach((sl,i)=>{const k=placed[i];sl.textContent=k!=null?bank[k].p:'';sl.classList.toggle('full',k!=null)});
    bks.forEach(b=>b.classList.toggle('used',placed.includes(+b.dataset.k)));chk.el.disabled=placed.length!==parts.length};
  bks.forEach(b=>b.onclick=()=>{if(!alive(tk)||checking||b.classList.contains('used')||placed.length>=parts.length)return;sSel();placed.push(+b.dataset.k);sync();say(bank[+b.dataset.k].p,'explain')});
  slots.forEach((sl,i)=>sl.onclick=()=>{if(checking||placed[i]==null)return;sTap();placed.splice(i,1);sync()});
  say('هذي '+w.t+'. ركّبيها قطعة قطعة','idea');
  let checking=false;
  async function check(){if(checking)return;checking=true;hush();
    const ok=placed.every((k,i)=>bank[k].p===parts[i]);chk.el.disabled=true;
    if(ok){slots.forEach(x=>x.classList.add('good'));sGood();score(st,true);log(w.t,true,false,false,0,1);S.score++;save();const p=rnd(0,PRAISE.length-1);say(PRAISE[p]+' '+w.t,PRAISE_M[p]);await sheet(true,PRAISE[p],w.t)}
    else{slots.forEach(x=>x.classList.add('bad'));sBad();score(st,false);log(w.t,false,false,true,0,0);say(pick(SOFT),'sad');await sheet(false,'الصح:',parts.join(' + ')+' = '+w.t)}
    if(alive(tk))nextStep()}
};
RUN.spot=async(st,tk)=>{
  const L=st.L,[w,e]=C.POS[L.ch][st.place],k=C.spot(w,L.ch,st.place);
  const body=newCard('وين حرف '+L.name+'؟','think');
  body.innerHTML=`<div class="pic done"><span class="em">${e}</span></div><div class="spotw">${[...w].map((c,i)=>`<span data-i="${i}">${c}</span>`).join('')}</div>`;
  const spans=[...body.querySelectorAll('.spotw span')];
  let selected=null,first=true;
  const [chk]=foot([{html:LBL.check,dis:true,on:check}]);
  spans.forEach(s=>s.onclick=()=>{if(!alive(tk))return;sSel();spans.forEach(x=>x.classList.remove('sel'));s.classList.add('sel');selected=s;chk.el.disabled=false});
  say('هذي كلمة '+w+'. اضغطي على حرف '+L.name+' فيها','think');
  let checking=false;
  async function check(){
    if(!selected||checking)return;checking=true;hush();const i=+selected.dataset.i,ok=i===k||C.base(w[i])===C.base(L.ch)||(L.ch==='ا'&&'أإآ'.includes(w[i]));
    spans.forEach(x=>x.onclick=null);chk.el.disabled=true;selected.classList.remove('sel');
    if(ok){selected.classList.add('good');sGood();score(st,first);log(w,true,false,false,0,1);S.score++;save();const p=rnd(0,PRAISE.length-1);say(PRAISE[p]+' '+PLACE[st.place],PRAISE_M[p]);await sheet(true,PRAISE[p],PLACE[st.place]);if(alive(tk))nextStep()}
    else{selected.classList.add('bad');spans[k].classList.add('hint');sBad();score(st,false);log(w,false,false,true,0,0);say(pick(SOFT),'sad');await sheet(false,'حرف '+L.name+' هنا:',w);if(alive(tk))nextStep()}
  }
};

/* blend card: the word in pieces, Sara reads each piece, the pieces slide together into the word */
RUN.blend=async(st,tk)=>{
  const w=st.w,parts=w.v.split('|');
  const body=newCard('نركّب الكلمة','teach');
  body.innerHTML=`<div class="pic sm done"><span class="em">${w.e}</span></div><div class="blend">${parts.map((p,i)=>`<button class="tile bp" data-i="${i}">${p}</button>`).join('')}</div>`;
  const ps=[...body.querySelectorAll('.bp')];ps.forEach(b=>b.onclick=()=>{sSel();hush();say(parts[+b.dataset.i],'explain')});
  teachFoot(tk,700).then(()=>{if(alive(tk))nextStep()});
  await say('نقرأها قطعة قطعة','teach');
  for(let i=0;i<ps.length;i++){if(!alive(tk))return;ps.forEach((b,j)=>b.classList.toggle('sel',j===i));await say(parts.slice(0,i+1).join(''),'explain');await wait(200)}
  if(!alive(tk))return;
  ps.forEach(b=>b.classList.remove('sel'));body.querySelector('.blend').classList.add('joined');sGood();
  await wait(450);if(!alive(tk))return;
  const bl=body.querySelector('.blend');bl.classList.remove('joined');bl.innerHTML=`<button class="tile bp whole">${w.v.replace(/\|/g,'')}</button>`;bl.firstChild.onclick=()=>{sSel();hush();say(w.t,'explain')};
  await say(w.t+'! الحين دورك تقرينها','proud');
};
/* ---------- reading a word with the microphone ---------- */
const RD={word:null,pic:null,mic:null};let letters=[],dots=[];
RUN.read=async(st,tk)=>{
  const w=st.w;G.item={t:w.t,v:w.v,e:w.e};G.prog=0;G.done=false;G.hint=false;G.coached=false;G.nudged=false;G.autoTaught=false;G.misses=0;G.heard='';G.alNote=false;G.shown=G.stallAt=performance.now();
  teaching=false;G.step=st;warm(w.t);
  const body=newCard('','read');card.classList.add('compact');
  body.innerHTML=`<div class="pic sm"><span class="q">?</span></div><div class="w0"></div><div class="readtools"><button class="mic off" aria-label="الميكروفون">${ICONS.mic}</button></div>`;
  RD.pic=body.querySelector('.pic');RD.mic=body.querySelector('.mic');
  const wd=h('div');wd.id='word';body.querySelector('.w0').replaceWith(wd);RD.word=wd;
  drawWord();wd.addEventListener('click',tapLetter);new ResizeObserver(()=>fitWord()).observe(body);
  RD.mic.onclick=()=>{sTap();micToggle()};
  G.resFrom=G.resLen;AZ.final='';EL.final='';
  const btns=[];
  if(S.hint)btns.push({cls:'ghost side',html:BI.ear+'<span>ساعديني</span>',on:()=>{if(!G.done&&!teaching&&G.reading)teach(false)}});
  btns.push({cls:'ghost',html:BI.skip+'<span>بعدين</span>',on:skipRead});
  foot(btns);
  micState();
  if(!S.tips.read){S.tips.read=1;save();await say('اقرئي الكلمة بصوت عالي، والحروف تتلون لما تقرينها! وإذا احتجتِ، اضغطي ساعديني','read')}
  else await say(pick(['اقرئي الكلمة بصوت عالي!','يلا، وش هذي الكلمة؟','أنا أسمعك، اقرئي!']),pick(['read','cando','chat']));
  if(!alive(tk))return;
  G.reading=true;G.stallAt=performance.now();
  /* no "I read it" honour button: a word only counts when Sara really hears it */
  micOn().then(ok=>{if(!ok&&alive(tk)&&!G.done)say('ما أقدر أسمعك! خلّي أحد الكبار يسمح للمايك من إعدادات المتصفح','confused')});
};
async function skipRead(){if(G.done||!LS)return;hush();G.done=true;G.reading=false;const tk=LS.tk;score(G.step,false);log(G.item.t,false,true,G.hint,performance.now()-G.shown,0);
  Sara.set('sad');await sheet(false,'الكلمة هي:',G.item.t,'كمّلي');if(alive(tk))nextStep()}
function drawWord(){
  const w=RD.word,t=G.item.t;w.innerHTML='';letters=[];let cur=null,k=0;
  for(const ch of t){
    if(ch===' '){w.appendChild(document.createTextNode(' '));cur=null;continue}
    if(MARK1.test(ch)&&cur){cur.textContent+=ch;continue}
    cur=document.createElement('span');cur.textContent=ch;cur.style.setProperty('--i',k);k++;w.appendChild(cur);letters.push(cur);
  }
  /* letters inside one word must stay joined: inline-block breaks joining, so only words get it */
  letters.forEach(s=>s.style.display='inline');
  fitWord();
}
function fitWord(){
  const w=RD.word;if(!w||!w.isConnected||!G.item)return;const body=w.parentNode;
  const room=body.clientHeight-RD.pic.offsetHeight-RD.mic.offsetHeight-70;
  let fs=Math.max(36,Math.min(room/1.8,body.clientWidth*.28,190));w.style.fontSize=fs+'px';
  const max=body.clientWidth*.9;if(w.scrollWidth>max)w.style.fontSize=(fs*max/w.scrollWidth)+'px';
  placeDots();
}
new ResizeObserver(()=>fitWord()).observe(document.body);
function placeDots(){
  const w=RD.word;if(!w)return;w.querySelectorAll('.dot,.ptr').forEach(d=>d.remove());dots=[];
  const wr=w.getBoundingClientRect(),fs=parseFloat(getComputedStyle(w).fontSize)||80;
  const rs=letters.map(s=>s.getBoundingClientRect());if(!rs.length)return;
  w.style.setProperty('--py',(Math.min(...rs.map(r=>r.top))-wr.top+fs*.1)+'px');
  w.style.setProperty('--sy',(Math.max(...rs.map(r=>r.bottom))-wr.top+fs*.22)+'px');
  rs.forEach((r,i)=>{const d=h('i','dot'+(i<G.prog?' on':''));const gap=Math.min(6,r.width*.12);
    d.style.left=(r.left-wr.left+gap/2)+'px';d.style.width=Math.max(4,r.width-gap)+'px';d.dataset.c=r.left+r.width/2-wr.left;w.appendChild(d);dots.push(d)});
  const p=h('i','ptr','<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" fill="#ffc800" stroke="#e5a000" stroke-width="1.5"/></svg>');w.appendChild(p);movePtr(true);
}
function movePtr(now){const p=RD.word&&RD.word.querySelector('.ptr');if(!p)return;const d=dots[G.prog];
  if(!d||G.done){p.classList.add('gone');return}p.classList.remove('gone');const x=d.dataset.c+'px';
  if(now){p.style.transition='none';p.style.left=x;void p.offsetWidth;p.style.transition=''}else p.style.left=x}
function sparkle(idx){const w=RD.word,d=dots[idx];if(!w||!d)return;const x=+d.dataset.c,cs=['#ffc800','#58cc02','#1cb0f6','#ff9600'];
  for(let j=0;j<6;j++){const s=h('i','spark');s.style.left=x+'px';s.style.background=cs[j%cs.length];w.appendChild(s);const a=Math.PI*2*j/6+Math.random()*.6,r=.3+Math.random()*.2;
    s.animate([{transform:'translate(-50%,-50%) scale(1)',opacity:1},{transform:`translate(calc(-50% + ${Math.cos(a)*r}em),calc(-50% + ${Math.sin(a)*r}em)) scale(.2)`,opacity:0}],{duration:600,easing:'cubic-bezier(.2,.8,.4,1)'}).onfinish=()=>s.remove()}}
function light(k){k=Math.min(k,letters.length);const s0=G.prog;
  for(let i=s0;i<k;i++){const idx=i;setTimeout(()=>{letters[idx]?.classList.add('on');dots[idx]?.classList.add('on');sparkle(idx);sLetter(idx)},(idx-s0)*90)}
  if(k>G.prog){G.prog=k;setTimeout(()=>movePtr(),(k-s0)*90)}}
async function win(){
  if(G.done||!G.item||!LS)return;G.done=true;G.reading=false;const tk=LS.tk,st=G.step;
  light(letters.length);movePtr();hush();teachMark(0);micHear(false);
  const sec=(performance.now()-G.shown)/1000,pts=G.hint?0:G.coached?1:(sec<=8?2:1);
  await wait(Math.min(900,letters.length*90)+120);
  sWin();const w=RD.word;if(w){w.classList.remove('win');void w.offsetWidth;w.classList.add('win')}
  if(RD.pic){RD.pic.className='pic done';RD.pic.innerHTML=`<span class="em">${G.item.e||'⭐'}</span>`}
  const r=RD.pic.getBoundingClientRect();confetti(r.left+r.width/2,r.top+r.height/2,40);
  S.score+=pts;save();log(G.item.t,true,false,G.hint,performance.now()-G.shown,pts);
  score(st,!G.hint&&!G.coached);
  const k=rnd(0,PRAISE.length-1);
  say(PRAISE[k],PRAISE_M[k]).then(()=>say(G.item.t,'proud'));
  await sheet(true,PRAISE[k],G.item.t);if(alive(tk))nextStep();
}

/* teaching inside a word: Sara builds it up sound by sound while those letters glow */
function steps(){const parts=(G.item.v||G.item.t.split(' ').map((w,i,a)=>i<a.length-1?w+' ':w).join('|')).split('|'),out=[];let n=0,acc2='';
  for(const p of parts){acc2+=p;n+=(p.match(/[\u0621-\u064A]/g)||[]).length;out.push({say:acc2.trim(),upto:n})}return out}
function teachMark(n){letters.forEach((s,i)=>s.classList.toggle('teach',i<n));dots.forEach((d,i)=>d.classList.toggle('teach',i<n))}
let teaching=false;
async function teach(auto){
  if(teaching||G.done)return;teaching=true;const tk=LS&&LS.tk;
  if(auto)G.coached=true;else G.hint=true;
  await say(auto?'خلّينا نقرأها مع بعض':'اسمعي معي',auto?'cando':'teach');
  for(const st of steps()){if(!alive(tk)||G.done)break;teachMark(st.upto);await say(st.say,'explain');await wait(220)}
  const reps=Math.max(1,Math.min(5,S.reps||2));
  for(let r=0;r<reps-1&&alive(tk)&&!G.done;r++){teachMark(letters.length);await say(G.item.t,'explain');await wait(200)}
  if(alive(tk)&&!G.done){teachMark(0);await say('الحين دورك!','wink')}
  teachMark(0);teaching=false;G.stallAt=performance.now();
}
function letterVoices(){const v=(G.item.v||G.item.t).replace(/\|/g,''),out=[];
  for(const ch of v){if(/[\u0621-\u064A]/.test(ch))out.push(ch);else if(/[\u064B-\u065F\u0670]/.test(ch)&&out.length)out[out.length-1]+=ch}return out}
function tapLetter(e){const sp=e.target.closest('#word span');if(!sp||G.done||teaching)return;const i=letters.indexOf(sp);if(i<0)return;
  G.coached=true;sparkle(i);if(!G.item.sentence&&G.item.v)say(letterVoices()[i],'explain');else say(G.item.t,'explain')}
setInterval(()=>{
  if(!G.reading||!G.running||G.done||teaching||G.speaking||document.hidden||!G.item)return;
  const idle=performance.now()-G.stallAt;
  if(!G.nudged&&idle>9000){G.nudged=true;G.stallAt=performance.now();say(pick(['أنا أسمعك، اقرئي الكلمة!','يلا يا بطلة، بصوت عالي!']),'chat')}
  else if(G.nudged&&!G.autoTaught&&idle>11000){G.autoTaught=true;teach(true)}
},1000);

/* strict check, zero tolerance: counts only when every word was heard exactly, whole, in order */
function judge(c){const TW=norm(G.item.t).split(' '),Hh=norm(c).split(' ').filter(Boolean);let best=0,full=false;
  for(let s0=0;s0<Hh.length;s0++){let j=0,lit=0;while(j<TW.length&&s0+j<Hh.length&&Hh[s0+j]===TW[j]){lit+=TW[j].length;j++}
    if(j===TW.length){full=true;best=lit;break}const nx=Hh[s0+j];if(nx&&j<TW.length&&nx.length<TW[j].length&&TW[j].startsWith(nx))lit+=nx.length;if(lit>best)best=lit}
  return {lit:best,full}}
function onTexts(cands,isFinal){
  if(!G.reading||G.done||G.speaking||performance.now()<G.ignoreUntil){AZ.final='';EL.final='';return}
  cands=cands.filter(c=>c&&c.trim());if(!cands.length)return;G.heard=cands[0].trim();
  let k=0,full=false;for(const c of cands){const r=judge(c);if(r.full){full=true;k=r.lit;break}k=Math.max(k,r.lit)}
  if(k>G.prog)G.stallAt=performance.now();
  if(full){win();return}
  light(k);
  if(isFinal&&!G.alNote&&!G.item.sentence){const tw=norm(G.item.t);
    if(cands.some(c=>norm(c).split(' ').some(x=>x==='ال'+tw||x==='و'+tw||x==='ب'+tw))){G.alNote=true;G.stallAt=performance.now();
      say('قريبة مرة! اقرئي الكلمة بس، بدون زيادة: '+G.item.t,'wink');return}}
  if(isFinal){const w=RD.word;if(w){w.classList.remove('nudge');void w.offsetWidth;w.classList.add('nudge')}
    if(++G.misses>=2&&!G.autoTaught&&!teaching){G.autoTaught=true;setTimeout(()=>teach(true),500)}}
}

/* ---------- listening: ElevenLabs Scribe v3 Live first, then Azure, then the browser's own ---------- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const AZ={token:'',region:'',exp:0,ok:false,rec:null,final:'',fails:0};
async function azToken(force){if(!force&&AZ.token&&Date.now()<AZ.exp)return true;
  try{const r=await fetch('/api/token',{cache:'no-store'});if(!r.ok)return false;const j=await r.json();if(!j.token)return false;AZ.token=j.token;AZ.region=j.region;AZ.exp=Date.now()+8*60*1000;if(AZ.rec)AZ.rec.authorizationToken=AZ.token;return true}catch(e){return false}}
function azSdk(){if(window.SpeechSDK)return Promise.resolve(true);return new Promise(res=>{const s=document.createElement('script');
  s.src='https://cdn.jsdelivr.net/npm/microsoft-cognitiveservices-speech-sdk@1.52.0/distrib/browser/microsoft.cognitiveservices.speech.sdk.bundle-min.js';s.onload=()=>res(!!window.SpeechSDK);s.onerror=()=>res(false);document.head.appendChild(s)})}
let azTimer=0;
async function azInit(){const t=await Promise.race([azToken(),wait(3000).then(()=>false)]);AZ.ok=!!t&&await azSdk();if(AZ.ok&&!azTimer)azTimer=setInterval(()=>azToken(true),8*60*1000);return AZ.ok}
function azStart(){const sdk=window.SpeechSDK;
  try{const cfg=sdk.SpeechConfig.fromAuthorizationToken(AZ.token,AZ.region);cfg.speechRecognitionLanguage='ar-SA';cfg.outputFormat=sdk.OutputFormat.Detailed;
    cfg.setProperty(sdk.PropertyId.Speech_SegmentationSilenceTimeoutMs,'450');
    const rec=new sdk.SpeechRecognizer(cfg,sdk.AudioConfig.fromDefaultMicrophoneInput());AZ.rec=rec;
    rec.recognizing=(s,e)=>{micHear(true);onTexts([(AZ.final+' '+e.result.text).trim(),e.result.text],false)};
    rec.recognized=(s,e)=>{micHear(false);if(e.result.reason!==sdk.ResultReason.RecognizedSpeech||!e.result.text)return;
      const alts=[e.result.text];try{(JSON.parse(e.result.json).NBest||[]).forEach(n=>alts.push(n.Lexical||n.Display||''))}catch(x){}
      const base=AZ.final;AZ.final=(base+' '+e.result.text).trim();onTexts(alts.map(a=>(base+' '+a).trim()).concat(alts),true)};
    rec.canceled=()=>{azDrop();if(!G.running)return;if(++AZ.fails<=3)setTimeout(async()=>{if(G.running){if(await azToken(true))azStart();else{AZ.ok=false;webStart()}}},600);else{AZ.ok=false;webStart()}};
    rec.startContinuousRecognitionAsync(()=>{AZ.fails=0;micState()},()=>{azDrop();AZ.ok=false;webStart()});
  }catch(e){AZ.ok=false;webStart()}}
function azDrop(){const r=AZ.rec;AZ.rec=null;if(r){try{r.stopContinuousRecognitionAsync(()=>{try{r.close()}catch(x){}},()=>{})}catch(x){}}}
const EL={ok:null,ws:null,ctx:null,node:null,stream:null,final:'',fails:0,want:false};
const PCM_WORKLET=`class P extends AudioWorkletProcessor{
  constructor(){super();this.r=sampleRate/16000;this.a=0;this.s=0;this.n=0;this.b=new Int16Array(1600);this.i=0}
  process(ins){const c=ins[0]&&ins[0][0];if(!c)return true;
    for(let k=0;k<c.length;k++){this.s+=c[k];this.n++;this.a++;
      if(this.a>=this.r){this.a-=this.r;let v=this.s/this.n;this.s=0;this.n=0;v=v<-1?-1:v>1?1:v;this.b[this.i++]=v<0?v*32768:v*32767;
        if(this.i===this.b.length){this.port.postMessage(this.b.buffer,[this.b.buffer]);this.b=new Int16Array(1600);this.i=0}}}
    return true}}
registerProcessor('pcm16k',P);`;
function b64(buf){let s='';const u=new Uint8Array(buf);for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)}
/* the microphone runs on the same sound engine as Sara's voice (already woken by the first tap),
   and is opened only for reading cards, then closed again, so Sara stays loud and clear on iPhone/iPad */
async function elMic(){
  ac=ac||new(window.AudioContext||window.webkitAudioContext)();
  if(!EL.node){
    await ac.audioWorklet.addModule(URL.createObjectURL(new Blob([PCM_WORKLET],{type:'application/javascript'})));
    const node=new AudioWorkletNode(ac,'pcm16k'),mute=ac.createGain();mute.gain.value=0;node.connect(mute);mute.connect(ac.destination);
    node.port.onmessage=e=>{if(!EL.ws||EL.ws.readyState!==1||!G.reading||G.speaking||G.done||document.hidden||performance.now()<G.ignoreUntil)return;
      EL.ws.send(JSON.stringify({message_type:'input_audio_chunk',audio_base_64:b64(e.data)}))};
    EL.node=node;
  }
  if(!EL.stream||!EL.stream.active){
    EL.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});
    EL.src=ac.createMediaStreamSource(EL.stream);EL.src.connect(EL.node);
  }
  EL.ctx=ac;return true}
async function elConnect(){let tok=null;
  try{const r=await fetch('/api/stt-token',{cache:'no-store'});if(r.ok)tok=(await r.json()).token}catch(e){}
  if(!tok)return false;
  const q=new URLSearchParams({model_id:'scribe_v3_live',token:tok,audio_format:'pcm_16000',language_code:'ar',commit_strategy:'vad',vad_silence_threshold_secs:'0.5',min_speech_duration_ms:'80'});
  return new Promise(res=>{let opened=false;const ws=new WebSocket('wss://api.elevenlabs.io/v1/speech-to-text/realtime?'+q);
    const t=setTimeout(()=>{if(!opened){try{ws.close()}catch(e){}res(false)}},6000);
    ws.onmessage=ev=>{let m;try{m=JSON.parse(ev.data)}catch(e){return}const ty=m.message_type||'';
      if(ty==='session_started'){opened=true;clearTimeout(t);EL.ws=ws;EL.fails=0;micState();res(true);return}
      if(ty==='partial_transcript'){if(m.text){micHear(true);onTexts([(EL.final+' '+m.text).trim(),m.text],false)}return}
      if(ty==='committed_transcript'){micHear(false);if(m.text){const base=EL.final;EL.final=(base+' '+m.text).trim();onTexts([EL.final,m.text],true)}return}
      if(/error|exceeded|limited|rejected/i.test(ty)){try{ws.close()}catch(e){}}};
    ws.onclose=()=>{clearTimeout(t);if(EL.ws===ws)EL.ws=null;if(!opened){res(false);return}
      if(EL.want&&G.running&&!document.hidden){if(++EL.fails<=4)setTimeout(()=>{if(EL.want&&!EL.ws)elConnect().then(ok=>{if(!ok&&EL.fails>=4)elGiveUp()})},400*EL.fails);else elGiveUp()}};
    ws.onerror=()=>{}})}
async function elStart(){try{if(!(await elMic()))return false;if(ac.state==='suspended')await ac.resume();EL.want=true;const ok=EL.ws||await elConnect();if(!ok){EL.want=false;return false}EL.ok=true;return true}catch(e){EL.want=false;return false}}
function elStop(){EL.want=false;try{EL.ws&&EL.ws.close()}catch(e){}EL.ws=null}
function elGiveUp(){EL.ok=false;elStop();if(G.running){if(AZ.ok)azStart();else webStart()}}
let rec=null,recOn=false,lastStart=0;
function onResult(e){G.resLen=e.results.length;if(!G.reading||G.done||G.speaking||performance.now()<G.ignoreUntil){G.resFrom=G.resLen;return}
  const from=Math.min(G.resFrom,e.results.length);let joined='';const cands=[];
  for(let i=from;i<e.results.length;i++){const r=e.results[i];joined+=' '+r[0].transcript;for(let a=0;a<r.length;a++)cands.push(r[a].transcript)}
  cands.unshift(joined);onTexts(cands,e.results[e.results.length-1].isFinal)}
function makeRec(){rec=new SR();rec.lang='ar-SA';rec.continuous=true;rec.interimResults=true;rec.maxAlternatives=5;rec.onresult=onResult;
  rec.onstart=()=>{recOn=true;G.resFrom=0;G.resLen=0;micState()};rec.onspeechstart=()=>micHear(true);rec.onspeechend=()=>micHear(false);
  rec.onerror=e=>{if(e.error==='not-allowed'||e.error==='service-not-allowed'){G.running=false;micState()}};
  rec.onend=()=>{recOn=false;micHear(false);if(G.running&&!document.hidden){const d=Math.max(120,700-(Date.now()-lastStart));setTimeout(ensureRec,d)}}}
function webStart(){if(!SR){G.running=false;micState();return}ensureRec()}
function ensureRec(){if(!SR||!G.running||recOn||AZ.ok||EL.ok)return;if(!rec)makeRec();try{lastStart=Date.now();rec.start()}catch(e){}}
function micState(){const b=RD.mic;if(b&&b.isConnected){b.classList.toggle('listen',G.running);b.classList.toggle('off',!G.running)}}
function micHear(on){const b=RD.mic;if(b)b.classList.toggle('hear',!!on&&G.reading)}
let azTried=false;
async function micOn(){
  if(G.running&&(EL.ws||AZ.rec||recOn))return true;
  G.running=true;micState();
  if(EL.ok!==false){if(await elStart())return micState(),true;EL.ok=false}
  if(!azTried){azTried=true;await azInit()}
  if(AZ.ok){if(!AZ.rec)azStart();return true}
  if(SR){ensureRec();return true}
  G.running=false;micState();return false;
}
function micOff(){
  G.running=false;elStop();azDrop();try{rec&&rec.stop()}catch(e){}
  if(EL.src){try{EL.src.disconnect()}catch(e){}EL.src=null}
  if(EL.stream){EL.stream.getTracks().forEach(t=>t.stop());EL.stream=null}
  micState();
}
function micToggle(){if(G.running)micOff();else micOn()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){Q.length?flush():sync();if(G.running){if(EL.ok){EL.want=true;if(EL.ctx&&EL.ctx.state==='suspended')EL.ctx.resume();if(!EL.ws)elConnect().then(ok=>{if(!ok)elGiveUp()})}else if(AZ.ok){if(!AZ.rec)azStart()}else ensureRec()}}});

/* ---------- start: one tap wakes sound + microphone (iPhone/iPad need a tap) ---------- */
Sara.set('wave');Sara.mount($('#startSara'));
Sara.mount($('#homeSara'));
$('#go').onclick=async()=>{
  tone(660,.08,'sine',.12);
  try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume();const b=ac.createBuffer(1,1,22050),x=ac.createBufferSource();x.buffer=b;x.connect(ac.destination);x.start(0)}catch(e){}
  try{const us=ttsUrl('أهلاً');HVA.muted=true;HVA.src=us;const pp=HVA.play();pp&&pp.then(()=>{HVA.pause();HVA.muted=false}).catch(()=>{HVA.muted=false})}catch(e){}
  try{const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u)}catch(e){}
  drawHome();show('home');BUB=$('#homeTx');
  if(!S.greeted){S.greeted=true;save();
    say('هلا والله! أنا سارة، معلمتك. بنتعلم القراءة مع بعض، خطوة بخطوة','wave');
    say('كل دائرة درس صغير. اضغطي على الدائرة اللي تنط ونبدأ!','explain');
  }else{const hr=new Date().getHours();say(hr<12?'صباح الخير يا بطلة!':hr<18?'هلا يا بطلة! اشتقت لك':'مساء الخير يا بطلة!','wave');setTimeout(homeTalk,200)}
};
let idleT=0;const idleReset=()=>{clearTimeout(idleT);idleT=setTimeout(()=>{if(cur==='home'&&!G.speaking){say(pick(['أنا هنا! يلا نكمل الرحلة؟','وش رايك نتعلم شي جديد؟ اضغطي الدائرة اللي تنط']),pick(['wave','idea','chat']))}},25000)};
['pointerdown','keydown'].forEach(t=>document.addEventListener(t,idleReset));
$('#homeSara').onclick=()=>{if(G.speaking)return;Sara.set('giggle',1200);tone(880,.07,'sine',.1);tone(1100,.09,'sine',.1,.09);setTimeout(()=>homeTalk(),600)};
$('#score').textContent=S.score;flush();connectLive();pullP();
/* while she looks at the start screen, get Sara's first words ready */
hvReady.then(()=>{if(!HV.ok)return;const hr=new Date().getHours();
  [hr<12?'صباح الخير يا بطلة!':hr<18?'هلا يا بطلة! اشتقت لك':'مساء الخير يا بطلة!','هلا والله! أنا سارة، معلمتك. بنتعلم القراءة مع بعض، خطوة بخطوة','كل دائرة درس صغير. اضغطي على الدائرة اللي تنط ونبدأ!',...PRAISE].forEach(warm)});
}
