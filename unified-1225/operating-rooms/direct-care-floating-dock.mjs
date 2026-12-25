export function createCareFloatingDock({doc,contextCurrent}){
 let pinned=null,dock=null,timer=null;
 const win=doc.defaultView;
 const stop=()=>{if(timer!==null)win?.clearInterval(timer);timer=null;};
 function clear(){
  const item=pinned;pinned=null;stop();
  item?.onClear();dock?.remove();dock=null;
 }
 function keep(roomId){
  if(pinned&&!contextCurrent(pinned.context,roomId))clear();
 }
 function take(node,css,context,onClear){
  if(pinned?.node===node)return true;
  if(pinned||!node.isConnected||!contextCurrent(context))return false;
  const wrapper=doc.createElement('div');wrapper.className='gcare direct-care-floating-dock';wrapper.style.cssText='position:absolute;width:0;height:0;padding:0;margin:0';
  if(typeof wrapper.moveBefore!=='function')return false;
  const stylesheet=doc.createElement('style');stylesheet.textContent=css;wrapper.append(stylesheet);doc.body.append(wrapper);
  try{wrapper.moveBefore(node,null);}catch{wrapper.remove();return false;}
  pinned={node,context,onClear};dock=wrapper;timer=win?.setInterval(keep,1000)??null;
  return true;
 }
 function giveBack(node,home,next){
  if(pinned?.node!==node)return false;
  if(home?.isConnected&&typeof home.moveBefore==='function'){
   try{home.moveBefore(node,next?.parentNode===home?next:null);}catch{return false;}
   pinned=null;stop();dock?.remove();dock=null;return true;
  }
  clear();return false;
 }
 return {take,giveBack,keep,clear,owns:node=>pinned?.node===node,occupied:()=>!!pinned,current:node=>pinned?.node===node&&contextCurrent(pinned.context)};
}
