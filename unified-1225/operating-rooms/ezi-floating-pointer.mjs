export function eziEdgeGeometry(r,side,dx,dy,w,h){
 let x=r.left,y=r.top,ex=x+r.width,ey=y+r.height;
 const c=(v,a,b)=>Math.max(a,Math.min(Math.max(a,b),v));
 if(side==='left')x=c(x+dx,6,ex-360);
 if(side==='right')ex=c(ex+dx,x+360,w-6);
 if(side==='top')y=c(y+dy,6,ey-360);
 if(side==='bottom')ey=c(ey+dy,y+360,h-6);
 return {left:x,top:y,width:ex-x,height:ey-y};
}
export function mountEziEdgeHandles({surface,win,active,read,apply}){
 const doc=surface.ownerDocument,parts=[];
 for(const side of ['top','bottom','left','right']){
  const e=doc.createElement('div');e.dataset.eziEdge=side;e.setAttribute('aria-hidden','true');
  const vertical=side==='left'||side==='right';
  e.style.cssText='position:absolute;z-index:90;touch-action:none;cursor:'+(vertical?'ew':'ns')+'-resize;'+side+':0;'+(vertical?'width:7px;top:13px;bottom:28px':'height:7px;left:13px;right:28px');
  e.hidden=true;surface.append(e);parts.push(e);let drag;
  e.onpointerdown=ev=>{
   if(ev.button!==0||!active())return;
   drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,r:read()};e.setPointerCapture(ev.pointerId);ev.preventDefault();
  };
  e.onpointermove=ev=>{if(drag?.id===ev.pointerId&&active())apply(eziEdgeGeometry(drag.r,side,ev.clientX-drag.x,ev.clientY-drag.y,win.innerWidth,win.innerHeight));};
  e.onpointerup=e.onpointercancel=e.onlostpointercapture=()=>{drag=null;};
 }
 return open=>{for(const part of parts)part.hidden=!open;};
}
export function isEziHeaderBlank(target,zone){
 return target===zone||!target?.closest?.('button,a,input,select,textarea,summary,label,[role=button],.chat-brand,.brand-slot,.welcome-copy,[contenteditable],.dp-chat-copy-status');
}
