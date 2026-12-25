// Preserve the previous home page and scroll position for direct visits from home.
export function isHomeReferrer(referrer,origin){
 try {
  const url=new URL(referrer);
  return url.origin===origin&&['/','/unified-1225/home/'].includes(url.pathname);
 } catch {return false;}
}
export function mountJobsHomeReturn({doc,win}){
 const link=doc.querySelector('[data-jobs-return]');
 if(!link)return;
 link.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||win.top!==win)return;
  if(win.history.length>1&&isHomeReferrer(doc.referrer,win.location.origin)){
   event.preventDefault();win.history.back();
  }
 });
}
if(typeof document!=='undefined')mountJobsHomeReturn({doc:document,win:window});
