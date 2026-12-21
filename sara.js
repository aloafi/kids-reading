/* Sara: Eman's drawn character with many expressions. One Sara on screen at a time;
   her face changes with what she says (cross-fade), she breathes softly, and bounces gently while she talks. */
(()=>{
const MOODS=['talk','explain','cheer','love','think','sad','surprise','confused','proud','correct','read','teach','celebrate','shy','wow','oops','wave','wink','clap','idea','star','giggle','cando','bulb','chat','hearts'];
const src=m=>'/img/sara/'+m+'.webp?v=1';
/* load every face once, so switching is instant */
const cache={};MOODS.forEach(m=>{const i=new Image();i.decoding='async';i.src=src(m);cache[m]=i});
const boxes=new Set();let mood='talk',back=0;
function paint(box,m){
  const cur=box.querySelector('img.on'),nxt=box.querySelector('img:not(.on)');
  if(cur&&cur.dataset.m===m)return;
  nxt.dataset.m=m;nxt.src=src(m);
  const go=()=>{nxt.classList.add('on');if(cur)cur.classList.remove('on')};
  if(nxt.complete)requestAnimationFrame(go);else nxt.onload=go;
}
window.Sara={
  MOODS,
  mount(box){box.classList.add('sara');box.innerHTML='<div class="sara-in"><img alt="" draggable="false"><img alt="" draggable="false"></div>';boxes.add(box);
    const a=box.querySelectorAll('img');a[0].src=src(mood);a[0].dataset.m=mood;a[0].classList.add('on');return box},
  unmount(box){boxes.delete(box)},
  /* show a feeling; after ms, go back to the calm talking face */
  set(m,ms){if(!MOODS.includes(m))m='talk';mood=m;clearTimeout(back);
    boxes.forEach(b=>{if(document.body.contains(b))paint(b,m);else boxes.delete(b)});
    boxes.forEach(b=>{b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop')});
    if(ms)back=setTimeout(()=>this.set('talk'),ms)},
  talk(on){boxes.forEach(b=>b.classList.toggle('talking',!!on))},
  get mood(){return mood}
};
})();
