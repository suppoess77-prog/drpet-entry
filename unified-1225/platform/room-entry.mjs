import {mountOperatingCampaigns} from './campaign-view.mjs?v=20261225-campaign';
import {mountLocalGroup} from '../operating-rooms/group-local-entry.mjs';
import {mountProductRequest} from '../product-request/view.mjs?v=20261201-petcuray-labels';
import {mountEnterpriseCampaignDraft} from '../operating-rooms/enterprise-campaign-draft.mjs?v=20261120-campaign-draft-only';
import {PLATFORM_RUNTIME_ENABLED,campaignPermission} from './release-policy.mjs?v=20261225-campaign';

const empty=()=>({dispose(){}});

export async function mountGroupEntry(args){
 if(!args.isCurrent()||!args.client.signedIn)return empty();
 // The new chat uses the existing operating session and its own server authority.

 if(new URLSearchParams(args.search??globalThis.location?.search??'').get('localGroups')==='1')return mountLocalGroup(args);
 const communityRoom=await args.bridge.select(args.roomId);
 if(!args.isCurrent()||!args.client.signedIn)return empty();
 if(!['hospital','vet','enterprise'].includes(communityRoom.kind))return empty();
 (args.navigate??(url=>location.assign(url)))('/unified-1225/community/?fromRoomId='+encodeURIComponent(communityRoom.roomId));
 return empty();
}

export async function mountBenefitsEntry(args){
 if(!args.isCurrent()||!args.client.signedIn)return empty();
 // Product applications keep their dedicated channel even during a campaign outage.
 return mountProductRequest(args);
}

export async function mountEnterpriseCampaignEntry({host,client,room,page='business:CAMPAIGN',isCurrent=()=>true}){
 const current=()=>isCurrent()&&client.signedIn===true;
 if(!current())return empty();
 const d=host.ownerDocument,scope=d.createElement('section'),notice=d.createElement('p');
 notice.setAttribute('role','status');
 notice.textContent='기업 소속과 캠페인 권한을 확인하고 있습니다.';
 scope.append(notice);host.replaceChildren(scope);
 let alive=true,view=null,cleanup=null;
 const live=()=>alive&&current();
 const handle={dispose(){alive=false;view?.dispose();cleanup?.();scope.remove();}};
 let permission;
 try{
  permission=campaignPermission(room,await client.communityMembership('org_context',{}));
 }catch(error){
  if(live())notice.textContent=error?.status===401?'다시 로그인한 뒤 기업방을 열어 주세요.':'기업 소속을 확인할 수 없습니다. 잠시 후 캠페인 운영 메뉴를 다시 열어 주세요.';
  return handle;
 }
 if(!live()){handle.dispose();return empty();}
 if(!permission){
  notice.textContent='선택한 기업의 팀 조회·캠페인 관리 권한이 필요합니다. 기업 담당자에게 소속 승인과 캠페인 관리 권한을 요청해 주세요.';
  return handle;
 }
 if(!PLATFORM_RUNTIME_ENABLED||typeof client.platformRequest!=='function'){
  notice.textContent='캠페인 서버에 연결할 수 없습니다. 잠시 후 다시 열어 주세요.';
  return handle;
 }
 const panel=d.createElement('div'),legacy=d.createElement('details'),summary=d.createElement('summary'),oldHost=d.createElement('div');
 summary.textContent='이전에 작성한 별도 초안 확인';
 legacy.append(summary,oldHost);scope.replaceChildren(panel);
 view=await mountOperatingCampaigns({host:panel,client,room,permission,isCurrent:live,initialKind:page==='business:APPLICATION'?'APPLICATION':'CAMPAIGN'});
 if(!live()){handle.dispose();return empty();}
 // Separate legacy drafts never become reviewed campaigns automatically.
 if(view.authorized()&&typeof client.enterpriseCampaignDraftList==='function'){
  scope.append(legacy);
  legacy.addEventListener('toggle',()=>{
   if(legacy.open&&live()&&view.authorized()&&!cleanup)cleanup=mountEnterpriseCampaignDraft(oldHost,client,room.roomId);
  });
 }
 return handle;
}

export {mountOperatingCampaigns};
