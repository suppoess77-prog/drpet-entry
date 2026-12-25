// Mount privately in the same document so the previous page and its scroll position
// survive async reads. Never reparent a loaded iframe: doing so reloads its document.
export function createOwnerPageSwitch({main,roomId,isAuthorized,onVisible}) {
 const doc=main.ownerDocument,win=doc.defaultView;
 const home={route:{roomId,page:'home'},nodes:[...main.children]};
 let active=home,pending=null,behindSearch=null,closed=false;
 const matches=(a,b)=>a?.page===b?.page&&a?.path===b?.path&&a?.category===b?.category;
 function showNodes(pane,visible){
  for(const node of pane.nodes){
   if(!visible){node.hidden=true;node.style.setProperty('display','none','important');}
   else{node.style.removeProperty('display');node.hidden=false;}
  }
 }
 function release(pane){
  if(!pane||pane===home)return;
  pane.controller.abort();pane.view?.dispose?.();
  for(const node of pane.nodes)node.remove();
 }
 function cancelPending(){const pane=pending;pending=null;delete main.dataset.roomNavigating;release(pane);}
 function present(pane,restore=false){
  active=pane;showNodes(pane,true);main.dataset.currentPage=pane.route.page;
  onVisible(pane.route);
  if(restore){win.scrollTo({top:pane.top||0,behavior:'instant'});if(pane.focus?.isConnected)pane.focus.focus({preventScroll:true});}
 }
 function switchToHome(route){
  cancelPending();release(active);if(behindSearch!==active)release(behindSearch);behindSearch=null;
  home.route=route;present(home);
 }
 async function show(route,build,{search=false,force=false}={}){
  if(closed||!isAuthorized())return;
  if(!force&&pending&&matches(pending.route,route))return;
  cancelPending();
  if(!force&&matches(active.route,route))return;
  if(behindSearch&&matches(behindSearch.route,route)){
   release(active);const previous=behindSearch;behindSearch=null;present(previous,true);return;
  }
  if(route.page==='home'||route.page==='category'){switchToHome(route);return;}
  const node=doc.createElement('div');node.dataset.ownerView='';node.style.minWidth='0';
  const pane={route,nodes:[node],controller:new win.AbortController()};
  const current=()=>!closed&&!pane.controller.signal.aborted&&isAuthorized();
  pending=pane;main.dataset.roomNavigating='';node.inert=true;node.setAttribute('aria-hidden','true');
  node.style.cssText='position:absolute;inset-inline:0;top:0;visibility:hidden;pointer-events:none;min-width:0';main.append(node);
  // A service may present its real, non-private layout before its authorised reads finish.
  function reveal(){
   if(pending!==pane||!current())return;
   pending=null;delete main.dataset.roomNavigating;
   if(search&&!behindSearch&&!matches(active.route,route)){
    behindSearch=active;active.top=win.scrollY;active.focus=doc.activeElement;showNodes(active,false);
   }else{
    if(active===home)showNodes(active,false);else release(active);
    if(!search){release(behindSearch);behindSearch=null;}
   }
   node.style.cssText='min-width:0';node.inert=false;node.removeAttribute('aria-hidden');present(pane);
  }
  try{
   const view=await build(node,current,pane.controller.signal,reveal);
   if(!current()){view?.dispose?.();release(pane);return;}
   pane.view=view;
  }catch{
   if(!current()){release(pane);return;}
   const notice=doc.createElement('p'),retry=doc.createElement('button');
   notice.setAttribute('role','alert');notice.textContent='이 메뉴를 열지 못했습니다.';
   retry.type='button';retry.textContent='다시 열기';retry.onclick=()=>show(route,build,{search,force:true});
   node.replaceChildren(notice,retry);
  }finally{
   reveal();
   if(pending===pane){pending=null;delete main.dataset.roomNavigating;}
  }
 }
 function dispose(){closed=true;cancelPending();release(active);if(behindSearch!==active)release(behindSearch);behindSearch=null;}
 return {show,dispose,visible:()=>active.route};
}
