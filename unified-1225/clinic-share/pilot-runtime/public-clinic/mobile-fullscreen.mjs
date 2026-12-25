export function bindMobileFullView(doc,button,hint,surface=doc.body){
 const win=doc.defaultView,root=doc.documentElement;
 if(!button||!hint||!surface||!win?.matchMedia)return ()=>{};
 const mobile=win.matchMedia('(max-width: 760px), (pointer: coarse)');
 let waiting=false;
 const active=()=>doc.fullscreenElement===root;
 const sync=()=>{
  surface.setAttribute('data-mobile-expanded','true');
  button.hidden=!mobile.matches;
  button.textContent=active()?'화면 작게':'전체 화면';
  button.setAttribute('aria-pressed',String(active()));
  if(active())hint.hidden=true;
 };
 const click=async()=>{
  if(waiting||!mobile.matches)return;
  waiting=true;hint.hidden=true;
  try{
   if(active())await doc.exitFullscreen();
   else if(doc.fullscreenEnabled!==false&&typeof root.requestFullscreen==='function')await root.requestFullscreen({navigationUI:'hide'});
   else throw Error('fullscreen not supported');
  }catch{
   hint.textContent='이 앱에서는 위아래 막대를 숨길 수 없어요. 앱 메뉴에서 다른 브라우저로 열어 주세요.';
   hint.hidden=false;
  }finally{waiting=false;sync();}
 };
 button.addEventListener('click',click);
 mobile.addEventListener?.('change',sync);
 doc.addEventListener('fullscreenchange',sync);
 sync();
 return ()=>{button.removeEventListener('click',click);mobile.removeEventListener?.('change',sync);doc.removeEventListener('fullscreenchange',sync);};
}
