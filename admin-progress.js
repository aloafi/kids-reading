/* Admin: her journey with Sara — lessons done, the current stage, and how well she knows every letter.
   (The old "level" picker is hidden: the journey now sets the level by itself.) */
(()=>{
const API='https://lsvzudrcmjxeerarfevw.supabase.co/rest/v1/',KEY='sb_publishable_z_jlpq7Ox_UXZWcQ0xNE8w_qg19YKP6';
const css=`.jp{padding:18px;display:flex;flex-direction:column;gap:14px}
.jp h2{margin:0;font-size:22px}
.jp .row{display:flex;flex-wrap:wrap;gap:10px}
.jp .kp{flex:1;min-width:120px;border:3px solid var(--ink);border-radius:18px;padding:8px 12px;background:#f7f4ff}
.jp .kp b{display:block;font-size:26px;line-height:1.2}.jp .kp span{color:var(--mut);font-size:14px}
.jp .bar{height:16px;border:3px solid var(--ink);border-radius:99px;background:#fff;overflow:hidden}
.jp .bar i{display:block;height:100%;background:var(--grn)}
.jp .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(54px,1fr));gap:8px}
.jp .lt{aspect-ratio:1;border:3px solid var(--ink);border-radius:14px;display:grid;place-items:center;font-size:26px;background:#eee;color:#999;position:relative}
.jp .lt small{position:absolute;bottom:1px;font-size:10px;font-weight:700}
.jp .lt.learn{background:#dff3ff;color:#1899d6}.jp .lt.good{background:#d7ffb8;color:#58a700}.jp .lt.weak{background:#ffe7cc;color:#e08600}
.jp .lg{display:flex;flex-wrap:wrap;gap:12px;color:var(--mut);font-size:14px}.jp .lg i{display:inline-block;width:14px;height:14px;border-radius:4px;border:2px solid var(--ink);vertical-align:-2px;margin-inline-end:4px}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
function init(){
  const dash=document.getElementById('dash');if(!dash||dash.hidden){setTimeout(init,600);return}
  const lv=document.querySelector('.card.lvls');if(lv)lv.style.display='none';
  if(document.getElementById('journey'))return;
  const box=document.createElement('div');box.className='card jp';box.id='journey';
  const anchor=document.querySelector('.card.verd');(anchor||dash.firstElementChild).insertAdjacentElement('afterend',box);
  load(box);setInterval(()=>{if(!document.hidden)load(box)},20000);
}
async function load(box){
  let P=null;
  try{const r=await fetch(API+'rpc/reading_progress_get',{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:'{}'});P=await r.json()}catch(e){}
  const C=window.COURSE_ADMIN;if(!C){return}
  P=P&&P.done?P:{done:{},m:{},w:{},days:[]};
  const done=C.PATH.filter(n=>P.done[n.id]).length,total=C.PATH.length;
  const cur=C.PATH.find(n=>!P.done[n.id]);
  const acc=x=>x&&x[1]?x[0]/x[1]:0;
  const days=new Set(P.days||[]);let sk=0;const d=new Date();const key=x=>x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');
  if(!days.has(key(d)))d.setDate(d.getDate()-1);while(days.has(key(d))){sk++;d.setDate(d.getDate()-1)}
  const words=Object.entries(P.w||{}).filter(([k,v])=>v[0]>0).length;
  const stars=Object.values(P.done).reduce((a,b)=>a+b,0);
  box.innerHTML=`<h2>رحلتها مع سارة</h2>
   <div class="row">
    <div class="kp"><b>${done} / ${total}</b><span>درس خلّصته</span></div>
    <div class="kp"><b>${cur?C.UNIT_NAMES[cur.unit]:'خلّصت كل شي 🏆'}</b><span>${cur?'المرحلة الحالية':''}</span></div>
    <div class="kp"><b>🔥 ${sk}</b><span>أيام ورا بعض</span></div>
    <div class="kp"><b>${words}</b><span>كلمة قرأتها صح</span></div>
    <div class="kp"><b>⭐ ${stars}</b><span>نجوم الدروس</span></div>
   </div>
   <div class="bar"><i style="width:${Math.round(done/total*100)}%"></i></div>
   <h2>الحروف</h2>
   <div class="grid">${C.LETTERS.map(L=>{const m=P.m[L.ch];const n=m?m[1]:0,a=acc(m);
     const cls=!n?'':n>=4&&a>=.85?'good':n>=4&&a<.7?'weak':'learn';return `<div class="lt ${cls}" title="${L.name}">${L.ch}${n?`<small>${Math.round(a*100)}%</small>`:''}</div>`}).join('')}</div>
   <div class="lg"><span><i style="background:#d7ffb8"></i>متقنة</span><span><i style="background:#dff3ff"></i>تتعلمها</span><span><i style="background:#ffe7cc"></i>تحتاج تمرين</span><span><i style="background:#eee"></i>ما وصلت لها</span></div>`;
}
/* load the course data without starting the app */
const s=document.createElement('script');s.src='/course.js?v=2';s.onload=()=>{window.COURSE_ADMIN=window.COURSE;init()};document.head.appendChild(s);
})();
