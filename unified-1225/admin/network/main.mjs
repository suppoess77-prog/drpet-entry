import {ready,hasAdminAccess,communityAdminRequest,communityAdminMediaRequest,adminCareQualityRequest,adminOperatingRosterExport} from '../access-gate.mjs?v=20261206-roster2';
import {mountNetworkAdmin,rosterKind} from './view.mjs?v=20261206-roster3';
const host=document.getElementById('network-admin');
const shell=document.getElementById('admin-network-shell');
const validSections=new Set(['METRICS','MEMBERS','INQUIRIES','CAPABILITIES','CAMPAIGNS']);
let view=null;
function route(url){
  const q=url.searchParams;
  const section=q.getAll('section').length===1&&validSections.has(q.get('section'))?q.get('section'):'MEMBERS';
  return {section,kind:section==='MEMBERS'&&q.getAll('kind').length===1?rosterKind(q.get('kind')):'ALL'};
}
function openUrl(url,{push=false}={}){
  if(!view||!hasAdminAccess())return;
  if(push&&url.href!==location.href)history.pushState(null,'',url);
  const {section,kind}=route(url);
  const member=section==='MEMBERS'?/^#member=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(url.hash)?.[1]:null;
  for(const a of shell.querySelectorAll('.dp-admin-workspace-sidebar a[href]')){
    const dest=new URL(a.href,location.href);
    if(dest.pathname===location.pathname&&dest.searchParams.has('section')&&route(dest).section===section)a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  void view.open(section,kind);
  if(member)void view.openMember(member);
}
function clear(){view?.dispose();view=null;host.replaceChildren();}
function start(){
  if(!hasAdminAccess()||view)return;
  view=mountNetworkAdmin({host,request:communityAdminRequest,allowed:hasAdminAccess,mediaRequest:communityAdminMediaRequest,careQualityRequest:adminCareQualityRequest,memberExportRequest:adminOperatingRosterExport,
    onNavigate:section=>openUrl(new URL('/unified-1225/admin/network/?section='+section,location.href),{push:true})});
  openUrl(new URL(location.href));
}
shell.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||!view||!hasAdminAccess())return;
  const a=event.target.closest?.('a[href]');if(!a||a.hasAttribute('download')||(a.target&&a.target!=='_self'))return;
  const dest=new URL(a.href,location.href);
  if(dest.origin!==location.origin||dest.pathname!==location.pathname||!validSections.has(dest.searchParams.get('section')))return;
  event.preventDefault();openUrl(dest,{push:true});
});
window.addEventListener('popstate',()=>openUrl(new URL(location.href)));
window.addEventListener('doctorpet-admin-access',event=>{if(event.detail?.allowed)start();else clear();});
window.addEventListener('pagehide',clear);void ready.then(allowed=>{if(allowed)start();});
