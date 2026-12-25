// The iframe cannot read its cross-origin parent’s keyboard or visual viewport.
export const OWNER_HANDHELD_QUERY='(max-width:1024px), (pointer:coarse), (hover:none), (max-width:1100px) and (any-pointer:coarse)';
export function mountOwnerMobileChatKeyboard({win,host,dialog,frame,active,handheld=win.matchMedia(OWNER_HANDHELD_QUERY)}){
 let focused=false,pinned=false,raf=0;
 const vv=win.visualViewport,virtualKeyboard=win.navigator?.virtualKeyboard;
 let baseline=Math.max(win.innerHeight,Math.round(vv?.height??0)),width=Math.round(vv?.width??win.innerWidth);
 function showKeyboard(value){
  const op=value?'add':'remove';
  dialog.classList[op]('gc-owner-keyboard');host.classList[op]('gc-owner-keyboard');frame.classList[op]('gc-owner-keyboard-frame');
 }
 function clean(){
  pinned=false;showKeyboard(false);
  dialog.style.removeProperty('--gc-mobile-viewport-top');dialog.style.removeProperty('--gc-mobile-viewport-height');
 }
 function layout(){
  if(!active()||!dialog.open||!handheld.matches||Math.abs((vv?.scale??1)-1)>.025){clean();return;}
  const top=Math.max(0,Math.round(vv?.offsetTop??0));
  const visible=Math.round(vv?.height??win.innerHeight),w=Math.round(vv?.width??win.innerWidth);
  const kb=virtualKeyboard?.boundingRect;
  const h=kb?.height>0&&kb.y>top?Math.min(visible,Math.round(kb.y-top)):visible;
  if(h<=0)return;
  if(!baseline||Math.abs(w-width)>72){baseline=Math.max(h,win.innerHeight);width=w;}
  const gap=Math.max(baseline,win.innerHeight)-h;
  pinned=(focused||pinned)&&gap>=Math.max(85,baseline*.12);
  if(!focused&&!pinned){baseline=Math.max(h,win.innerHeight);width=w;}
  showKeyboard(pinned);
  dialog.style.setProperty('--gc-mobile-viewport-top',top+'px');
  dialog.style.setProperty('--gc-mobile-viewport-height',h+'px');
 }
 const schedule=()=>{if(!raf)raf=win.requestAnimationFrame(()=>{raf=0;layout();});};
 win.addEventListener('resize',schedule,{passive:true});
 virtualKeyboard?.addEventListener('geometrychange',schedule,{passive:true});
 vv?.addEventListener('resize',schedule,{passive:true});vv?.addEventListener('scroll',schedule,{passive:true});
 layout();
 return {layout,setFocused(value){focused=value;schedule();},destroy(){if(raf)win.cancelAnimationFrame(raf);win.removeEventListener('resize',schedule);virtualKeyboard?.removeEventListener('geometrychange',schedule);vv?.removeEventListener('resize',schedule);vv?.removeEventListener('scroll',schedule);clean();}};
}
