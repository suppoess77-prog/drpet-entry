// Choosing a provider changes the card, not the browser location.
export function mountOfficialHub(root){
 const sources=[...root.querySelectorAll('[data-official-source]')];
 const panel=root.querySelector('[data-official-selected]'),caption=root.querySelector('[data-official-caption]'),open=root.querySelector('[data-official-open]');
 if(!panel||!caption||!open||!sources.length)return;
 function select(item){
  for(const source of sources){
   if(source===item)source.setAttribute('aria-current','true');
   else source.removeAttribute('aria-current');
  }
  const title=item.querySelector('strong').textContent;
  const description=item.querySelector('span').textContent;
  caption.textContent=title+' · '+description+' 관련 공식 공고';
  open.textContent=title+' 공식 목록 열기';
  open.href=item.href;panel.hidden=false;
 }
 for(const item of sources)item.addEventListener('click',event=>{
  if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();select(item);
 });
 select(sources[0]);
}
if(typeof document!=='undefined'){
 const root=document.querySelector('[data-official-hub]');
 if(root)mountOfficialHub(root);
}
