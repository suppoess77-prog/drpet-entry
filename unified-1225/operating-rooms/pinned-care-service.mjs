const paths=new Set(['/unified-1225/community/','/unified-1225/marketplace/','/unified-1225/work-hub/','/unified-1225/hospital-work/','/unified-1225/jobs/','/unified-1225/events/','/unified-1225/support-center/','/unified-1225/organization/','/unified-1225/enterprise-hall/','/unified-1225/network-workspace/']);
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const scopedIds={
 '/unified-1225/community/':['roomId','messageId','shareId','organizationId'],
 '/unified-1225/hospital-work/':['hospitalId','taskId','noteId','demandId'],
 '/unified-1225/support-center/':['supportId','enterpriseId','hospitalId'],
 '/unified-1225/events/':['postId','roomId'],'/unified-1225/jobs/':['postId','roomId'],
 '/unified-1225/organization/':['organizationId'],
 '/unified-1225/network-workspace/':['enterpriseId','roomId','assetId','contactId','caseId']
};
const view=/^[a-z][a-z0-9-]{0,39}$/;
export function careServiceRoute(input,origin,roomId){
 if(!uuid.test(roomId||'')||typeof input!=='string'||input.length>300)return null;
 let url;try{url=new URL(input,origin);}catch{return null;}
 if(url.origin!==origin||url.username||url.password||url.hash||!paths.has(url.pathname))return null;
 for(const [key,value] of url.searchParams){
  if(url.searchParams.getAll(key).length!==1)return null;
  if(key==='view'&&view.test(value))continue;
  if(key==='fromRoomId'&&['/unified-1225/community/','/unified-1225/marketplace/'].includes(url.pathname)&&value===roomId)continue;
  if(scopedIds[url.pathname]?.includes(key)&&uuid.test(value))continue;
  if(key==='cardSlug'&&url.pathname==='/unified-1225/network-workspace/'&&/^[a-f0-9]{24}$/.test(value))continue;
  return null;
 }
 return url.pathname+url.search;
}
export function pinnedCareClick(event,{origin,roomId}){
 if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return null;
 const link=event.target?.closest?.('a[href]');
 if(!link||link.hasAttribute('download')||!['','_self'].includes(link.target||''))return null;
 return careServiceRoute(link.getAttribute('href'),origin,roomId);
}
export function ownerJobsFrameHeight(top,viewport,footerTop){
 const bottom=Number.isFinite(footerTop)&&footerTop>top?Math.min(viewport,footerTop):viewport;
 return Math.max(288,Math.floor(bottom-Math.max(top,0)));
}
export function mountPinnedCareService({host,path,roomId,accountId,onHome,onCloseSearch,onNavigate,onApplications,signal}){
 const doc=host.ownerDocument,win=doc.defaultView;
 const section=doc.createElement('section'),back=doc.createElement('button'),frame=doc.createElement('iframe');
 section.dataset.pinnedCareService='';
 const jobs=path.startsWith('/unified-1225/jobs/'),community=path.startsWith('/unified-1225/community/'),url=new URL(path,doc.location.href),alerts=url.pathname==='/unified-1225/work-hub/'&&url.searchParams.get('view')==='notifications',alignedOwnerService=['/unified-1225/marketplace/','/unified-1225/support-center/'].includes(url.pathname),insideHome=jobs||community||alerts||alignedOwnerService;
 if(alignedOwnerService)section.dataset.ownerAlignedService='';
 if(jobs)section.dataset.ownerJobsWide='';
 back.type='button';back.textContent='원장방 홈';back.onclick=onHome;
 back.className='owner-service-home';
 frame.title=alerts?'통합 알림':community?'모임방·그룹 채팅':path.startsWith('/unified-1225/marketplace/')?'동물병원 중고장터':path.startsWith('/unified-1225/work-hub/')?'내 업무':jobs?'동물병원 구인구직':'병원 서비스';
 frame.referrerPolicy='no-referrer';frame.dataset.ownerRoomService='true';frame.dataset.ownerRoomId=roomId||'';frame.dataset.ownerRoomAccountId=accountId||'';
 frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-downloads allow-popups');
 frame.allow="microphone 'self'; clipboard-write 'self'";
 frame.style.cssText='display:block;width:100%;height:calc(100dvh - 5.5rem);min-height:18rem;border:0;border-radius:12px;background:white';
 const shellMain=host.closest?.('.dp-main');
 const sourceFooter=shellMain?.nextElementSibling?.matches('[data-dr-owner-category-source]')?shellMain.nextElementSibling:null;
 let resizeObserver,settle,first=true,disposed=false;
 function sizeJobs(){
  if(!jobs||disposed||!frame.isConnected)return;
  const box=frame.getBoundingClientRect();
  if(!box.width)return;
  const footer=sourceFooter?.getBoundingClientRect();
  const height=ownerJobsFrameHeight(box.top,win.innerHeight,footer?.height?footer.top:undefined)+'px';
  if(frame.style.height!==height)frame.style.height=height;
 }

 const ready=new Promise(resolve=>{settle=resolve;});
 function finish(ok){if(first){first=false;win.clearTimeout(timer);settle(ok);}}
 function unavailable(){
  if(disposed)return;
  frame.remove();const note=doc.createElement('p');note.setAttribute('role','status');note.textContent='이 메뉴에 연결하지 못했습니다.';
  section.replaceChildren(...(insideHome?[note]:[back,note]));finish(false);
 }
 const timer=win.setTimeout(unavailable,30000);
 function receive(event){
  if(disposed||event.source!==frame.contentWindow||event.origin!==win.location.origin||event.data?.type!=='doctorpet:owner-service')return;
  switch(event.data.action){
   case 'ready':finish(true);sizeJobs();break;
   case 'home':onHome?.();break;
   case 'close-search':if(new URL(path,doc.location.href).searchParams.get('view')==='search')onCloseSearch?.();break;
   case 'owner-applications':{
    const source=new URL(path,doc.location.href);
    if(source.pathname==='/unified-1225/work-hub/'&&(source.searchParams.get('view')||'today')==='today')onApplications?.();
    break;
   }
   case 'navigate':{
    const next=careServiceRoute(event.data.path,win.location.origin,roomId);if(next)onNavigate?.(next);break;
   }
  }
 }
 win.addEventListener('message',receive);
 const desktop=win.matchMedia?.('(min-width:901px)');
 function syncWidth(){
  try{
   const child=frame.contentWindow;
   if(child.location.origin===win.location.origin&&paths.has(child.location.pathname))child.document.documentElement.toggleAttribute('data-owner-room-wide',desktop?.matches===true);
  }catch{/* Embedded navigation remains subject to the frame origin check. */}
 }
 desktop?.addEventListener?.('change',syncWidth);
 frame.addEventListener('load',()=>{
  try{
   const url=frame.contentWindow.location;
   if(url.href==='about:blank')return;
   if(url.origin===win.location.origin&&paths.has(url.pathname)){syncWidth();sizeJobs();return;}
  }catch{}
  unavailable();
 });
 frame.addEventListener('error',unavailable);
 function dispose(){if(disposed)return;disposed=true;finish(false);resizeObserver?.disconnect();if(jobs)win.removeEventListener('resize',sizeJobs);win.removeEventListener('message',receive);desktop?.removeEventListener?.('change',syncWidth);signal?.removeEventListener('abort',dispose);section.remove();}
 signal?.addEventListener('abort',dispose,{once:true});
 if(community)frame.style.height='calc(100dvh - 2.5rem)';
 frame.src=path;if(!insideHome)section.append(back);section.append(frame);host.replaceChildren(section);
 if(jobs){
  win.addEventListener('resize',sizeJobs);
  if(typeof win.ResizeObserver==='function'){
   resizeObserver=new win.ResizeObserver(sizeJobs);resizeObserver.observe(host);
   if(sourceFooter)resizeObserver.observe(sourceFooter);
  }
  sizeJobs();
 }
 return {ready,dispose};
}
