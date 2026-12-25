import {element as el,button,field,dateLabel,createModal,UUID,isManager} from './ui.mjs?v=20261124-community3';
const roleName={OWNER:'방장',MODERATOR:'운영진',MEMBER:'회원'};
const actorName={CLINICAL:'수의사',ENTERPRISE:'기업',UNCLASSIFIED:'회원'};
const pair=room=>['CLINICAL_ENTERPRISE_PAIR','MEMBER_PAIR','PLATFORM_SUPPORT_PAIR'].includes(room?.roomKind);
export function mountMembers({host,client,isCurrent,onError,onChanged,onInvite}){
  const modal=createModal(host,'members-dialog');let scope=null,page=null,mode='members',loading=false,controller=null,alive=true;
  const current=run=>alive&&isCurrent()&&modal.current(run);
  async function open(room=null,nextMode='members'){
    scope=room;mode=room?nextMode:'invitations';controller?.abort();controller=new AbortController();loading=false;page=null;
    const run=modal.show(room?'회원·초대 관리':'내 기업 초대 관리',room?room.name+' · '+(roleName[room.role]||'회원'):'내가 만든 기업 초대 링크의 유효기간과 사용 상태를 확인합니다.');
    const tabs=el('div',undefined,'card-actions');
    if(room){tabs.append(button('참여 회원',()=>void open(room,'members')));if(isManager(room)&&!pair(room))tabs.append(button('초대 링크',()=>void open(room,'invitations')));}
    modal.body.append(tabs);await load(run);
  }
  async function load(run,more=false){
    if(!current(run)||loading)return;loading=true;const holder=more?modal.body.querySelector('.member-rows'):el('div',undefined,'member-rows');if(!more)modal.body.append(holder);const status=el('p','확인하고 있습니다.','card-status');modal.body.append(status);
    try{
      const payload=scope?{roomId:scope.roomId,admissionId:scope.admissionId}:{};
      const data=await client.communityMembership(mode==='members'?'group_roster':'invitation_list',{...payload,...(more&&page?.nextCursor?{cursor:page.nextCursor}:{})},{signal:controller.signal});
      if(!current(run))return;
      if(mode==='members'){
        if(data.roomId!==scope.roomId||data.admissionId!==scope.admissionId||!Array.isArray(data.members))throw Error('현재 모임의 회원을 확인하지 못했습니다.');
        for(const member of data.members)if(UUID.test(member?.personId||''))holder.append(memberCard(member,run));page=data;
        if(!holder.children.length)holder.append(el('p','표시할 회원이 없습니다.','workspace-empty'));
        modal.body.querySelector('.roster-more')?.remove();if(UUID.test(data.nextCursor||''))modal.body.append(button('회원 더 보기',()=>void load(run,true),'small-button roster-more'));
      }else{
        if(!Array.isArray(data.invitations))throw Error('초대 목록을 확인하지 못했습니다.');
        for(const invite of data.invitations)if(UUID.test(invite?.id||''))holder.append(inviteCard(invite,run));
        page=data;modal.body.querySelector('.roster-more')?.remove();if(UUID.test(data.nextCursor||''))modal.body.append(button('초대 더 보기',()=>void load(run,true),'small-button roster-more'));
        if(!holder.children.length)holder.append(el('p','만든 초대 링크가 없습니다.','workspace-empty'));
        if(scope&&isManager(scope)&&!pair(scope)&&!modal.body.querySelector('.member-create-invite'))modal.body.append(button('새 초대 링크 만들기',()=>{modal.close();onInvite?.(scope);},'primary-button member-create-invite'));
      }
      status.remove();
    }catch(error){if(current(run)&&error.name!=='AbortError'){status.textContent=error.message||'정보를 확인하지 못했습니다.';status.dataset.error='true';if(error.status===401)onError(error);}}
    finally{if(current(run))loading=false;}
  }
  function memberCard(member,run){
    const card=el('article',undefined,'member-row'),title=el('div',undefined,'member-row-title');title.append(el('strong',member.displayName||'회원'),el('span',(actorName[member.actorKind]||'회원')+' · '+(roleName[member.role]||'회원'),'content-label'));card.append(title,el('p',member.status==='ACTIVE'?'참여 중 · '+dateLabel(member.joinedAt):member.blocked?'참여 제한':'나간 회원','card-meta'));
    if(!scope||pair(scope)||!isManager(scope)||member.personId===scope.personId)return card;
    const actions=[];if(scope.role==='OWNER'&&member.status==='ACTIVE'){if(member.role==='MEMBER')actions.push(['PROMOTE','운영진 지정']);if(member.role==='MODERATOR')actions.push(['DEMOTE','일반 회원으로']);if(member.role!=='OWNER')actions.push(['TRANSFER','방장 위임']);}
    if(member.status==='ACTIVE'&&member.role!=='OWNER'&&(scope.role==='OWNER'||member.role==='MEMBER'))actions.push(['REMOVE','내보내기']);
    if(member.blocked&&(scope.role==='OWNER'||member.role==='MEMBER'))actions.push(['UNBLOCK','참여 제한 해제']);
    if(actions.length){const tools=el('div',undefined,'card-actions');for(const [action,label]of actions)tools.append(button(label,()=>manage(member,action,label)));card.append(tools);}return card;
  }
  function manage(member,action,label){
    const room=scope,run=modal.show(label,(member.displayName||'회원')+' · '+(action==='TRANSFER'?'이 회원에게 방장 권한을 넘깁니다. 내 권한은 변경됩니다.':action==='REMOVE'?'이 모임에서 내보내고 같은 초대로 다시 참여하지 못하게 합니다.':action==='UNBLOCK'?'참여 제한을 해제합니다. 다시 참여하려면 유효한 초대가 필요합니다.':'이 모임에서 담당하는 역할을 변경합니다.'));
    const form=el('form'),reason=field(form,'변경 사유','textarea',{required:true,maxLength:1000,rows:3}),status=el('p','','dialog-status'),submit=button(label,null,'primary-button');submit.type='submit';form.append(status,submit);modal.body.append(form);let requestId=null,last;
    form.addEventListener('submit',async event=>{event.preventDefault();if(!current(run)||submit.disabled)return;const payload={roomId:room.roomId,admissionId:room.admissionId,targetPersonId:member.personId,action,reason:reason.value.trim()},serial=JSON.stringify(payload);if(serial!==last){requestId=crypto.randomUUID();last=serial;}submit.disabled=true;status.textContent='변경하고 있습니다.';
      try{await client.communityMembership('manage_member',{requestId,...payload});if(!current(run))return;await onChanged?.();if(!current(run))return;modal.show('변경되었습니다','최신 회원 권한을 반영했습니다.');modal.body.append(button('닫기',modal.close,'primary-button'));}
      catch(error){if(current(run)){status.textContent=error.message||'변경하지 못했습니다.';status.dataset.error='true';if(error.status===401)onError(error);}}finally{if(current(run))submit.disabled=false;}
    });
  }
  function inviteCard(invite,run){
    const active=!invite.revokedAt&&Date.parse(invite.expiresAt)>Date.now(),kind={GROUP:'회원 초대',CONTACT:'기업 1:1 초대',TRIAL_GROUP:'가입 전 모임 체험',TRIAL_CONTACT:'가입 전 기업 대화 체험'}[invite.kind]||'초대',card=el('article',undefined,'member-row');card.append(el('strong',kind),el('p',active?'사용 가능':invite.revokedAt?'회수됨':'기간 만료','card-meta'),el('p','만든 날 '+dateLabel(invite.createdAt)+' · 만료 '+dateLabel(invite.expiresAt),'card-meta'));
    if(active){const requestId=crypto.randomUUID(),revoke=button('초대 회수',async()=>{if(!current(run)||revoke.disabled)return;revoke.disabled=true;const status=el('p','회수하고 있습니다.','card-status');card.append(status);try{await client.communityMembership('revoke_invitation',{requestId,invitationId:invite.id,...(scope?{roomId:scope.roomId,admissionId:scope.admissionId}:{})});if(!current(run))return;await open(scope,'invitations');}catch(error){if(current(run)){status.textContent=error.message||'회수하지 못했습니다.';revoke.disabled=false;}}});card.append(revoke);}return card;
  }
  return {open,dispose(){alive=false;controller?.abort();modal.dispose();}};
}
