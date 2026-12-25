import {UUID,roomTitle} from './model.mjs?v=20261124-expansion1';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(text,action,cls='small-button')=>{const n=el('button',text,cls);n.type='button';if(action)n.addEventListener('click',action);return n;};
function field(form,label,tag='input',props={}){const l=el('label',label),control=el(tag);Object.assign(control,props);l.append(control);form.append(l);return control;}
const kindName=value=>({GROUP_BUY:'공동구매',ADVERTISING:'광고',SPONSOR:'스폰서'}[value]||'기업 활동');
const dateText=value=>{const date=new Date(value);return Number.isFinite(date.getTime())?new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'numeric',day:'numeric',timeZone:'Asia/Seoul'}).format(date):'';};
const activeGrant=grant=>!grant.revokedAt&&(!grant.expiresAt||Date.parse(grant.expiresAt)>Date.now());
export function mountCommercial({host,client,rooms:roomsFn,isCurrent,isEnterprise=()=>false,onError}){
  let alive=true,generation=0,data=null,controller=null;
  const dialog=el('dialog',undefined,'dialog commercial-dialog'),body=el('div',undefined,'dialog-inner');dialog.append(body);host.append(dialog);
  const current=run=>alive&&isCurrent()&&generation===run&&dialog.open;
  function heading(title,description){body.replaceChildren();const head=el('div',undefined,'dialog-heading');head.append(el('h2',title),button('닫기',()=>dialog.close()));body.append(head,el('p',description));}
  async function open(){
    const run=++generation;controller?.abort();controller=new AbortController();heading('기업 활동 신청','초대받은 방에서 대화와 자료를 나누고, 공동구매·광고는 닥터펫 승인 후 이용하세요.');if(!dialog.open)dialog.showModal();const status=el('p','기업 연결 정보와 신청 내역을 확인하고 있습니다.','workspace-empty');body.append(status);
    if(!isEnterprise()){status.textContent='공동구매·광고 신청은 승인된 기업 계정에서 이용할 수 있습니다. 원장·수의사는 참여한 모임의 혜택·광고에서 승인된 소식을 볼 수 있어요.';return;}
    try{const result=await client.communityMembership('commerce_overview',{}, {signal:controller.signal});if(!current(run))return;if(!Array.isArray(result?.enterprises)||!Array.isArray(result?.requests)||!Array.isArray(result?.grants))throw Error('기업 정보를 확인하지 못했습니다.');data=result;renderOverview();}
    catch(error){if(current(run)&&error.name!=='AbortError'){status.textContent=error.message||'기업 정보를 확인하지 못했습니다.';body.append(button('다시 확인',()=>void open()));if(error.status===401)onError(error);}}
  }
  function renderOverview(){
    heading('기업 활동 신청','대화 참여와 공동구매·광고 권한은 따로 관리됩니다. 닥터펫에서 승인한 범위와 기간 안에서 이용할 수 있어요.');
    const actions=el('div',undefined,'card-actions');
    if(data.enterprises.length){actions.append(button('공동구매 신청',()=>applicationForm('GROUP_BUY'),'primary-button'),button('광고 신청',()=>applicationForm('ADVERTISING')),button('스폰서 신청',()=>applicationForm('SPONSOR')));}
    else body.append(el('p','연결된 기업 회원 정보가 없습니다. 닥터펫 가입·승인 상태와 기업 연결을 먼저 확인해 주세요.','workspace-empty'));
    const profile=el('a','무료 기업 홈페이지','small-button');profile.href='/unified-1225/enterprise-site/';if(data.enterprises.length){const workspace=el('a','기업 상품·캠페인 관리','small-button');workspace.href='/unified-1225/enterprise-business/';actions.append(profile,workspace);}body.append(actions);
    const grants=el('section',undefined,'commercial-section');grants.append(el('h3','내 이용 권한'));
    const valid=data.grants.filter(g=>UUID.test(g?.id||''));
    if(!valid.length)grants.append(el('p','아직 부여된 공동구매·광고 권한이 없습니다.','helper-text'));
    for(const grant of valid){const active=activeGrant(grant),box=el('article',undefined,'commercial-row');box.append(el('strong',(grant.enterpriseName||'기업')+' · '+kindName(grant.kind)),el('p',(grant.scope==='PLATFORM'?'닥터펫 소모임 광고 영역':grant.roomName||'승인된 모임')+' · '+(active?'이용 가능':'종료'),active?'grant-active':'card-meta'));if(grant.expiresAt)box.append(el('small',dateText(grant.expiresAt)+'까지'));if(active&&grant.kind==='GROUP_BUY')box.append(button('공동구매 안내 올리기',()=>publishForm(grant)));grants.append(box);}
    body.append(grants);
    const requests=el('section',undefined,'commercial-section');requests.append(el('h3','신청 내역'));
    if(!data.requests.length)requests.append(el('p','신청한 내역이 없습니다. 원하는 활동을 선택해 첫 신청을 남겨 주세요.','helper-text'));
    for(const row of data.requests){if(!UUID.test(row?.id||''))continue;const box=el('article',undefined,'commercial-row'),status={PENDING:'검토 중',APPROVED:'승인',REJECTED:'반려',REVOKED:'권한 종료'}[row.status]||'확인 중';box.append(el('span',kindName(row.kind)+' · '+status,'content-label'),el('strong',row.title||'기업 활동 신청'),el('p',(row.scope==='PLATFORM'?'여러 소모임 대상':row.roomName||'선택한 모임')+' · '+dateText(row.createdAt),'card-meta'));if(row.reason)box.append(el('p','검토 안내: '+row.reason,'card-body'));requests.append(box);}body.append(requests,button('내역 새로고침',()=>void open()));
  }
  function selectOptions(control,items){for(const [value,label]of items){const option=el('option',label);option.value=value;control.append(option);}}
  function applicationForm(initialKind){
    const run=generation;heading(kindName(initialKind)+' 신청','게시할 내용과 활동할 곳을 알려 주세요. 신청이 접수되면 닥터펫에서 검토합니다.');
    if(document.querySelector('.dp-enterprise-pilot-guide'))body.append(el('p','1. 기업과 게시 범위 선택 → 2. 게시 내용 작성 → 3. 신청 보내기','helper-text'));
    const form=el('form'),target=el('fieldset',undefined,'ei-fields ei-form-block');target.append(el('legend','신청 대상과 게시 범위'));form.append(target);const enterprise=field(target,'신청 기업','select',{required:true});selectOptions(enterprise,data.enterprises.filter(e=>UUID.test(e?.enterpriseId||'')).map(e=>[e.enterpriseId,e.name]));
    const kind=field(target,'신청 서비스','select');selectOptions(kind,[['GROUP_BUY','공동구매'],['ADVERTISING','광고'],['SPONSOR','스폰서']]);kind.value=initialKind;
    const scope=field(target,'게시 범위','select'),room=field(target,'신청할 모임','select'),rooms=roomsFn();selectOptions(room,rooms.map(r=>[r.roomId,roomTitle(r)]));
    const sync=()=>{scope.replaceChildren();selectOptions(scope,['GROUP_BUY','SPONSOR'].includes(kind.value)?[['ROOM','참여 중인 방·모임']]:[['PLATFORM','다른 소모임까지 홍보'],['ROOM','선택한 방·모임']]);room.parentElement.hidden=scope.value!=='ROOM';room.required=scope.value==='ROOM';};kind.addEventListener('change',sync);scope.addEventListener('change',()=>{room.parentElement.hidden=scope.value!=='ROOM';room.required=scope.value==='ROOM';});sync();
    const details=el('fieldset',undefined,'ei-fields ei-form-block');details.append(el('legend','게시할 내용'));form.append(details);const title=field(details,'제목','input',{required:true,maxLength:120,placeholder:initialKind==='GROUP_BUY'?'예: 우리 모임 전용 제품 공동구매':'어떤 소식을 알리고 싶나요?'}),description=field(details,'신청·게시 내용','textarea',{required:true,maxLength:3000,rows:5,placeholder:'제품, 제안 조건, 진행 방식 등을 적어 주세요.'}),destination=field(details,'상세 안내·신청 링크 (선택)','input',{type:'url',maxLength:2048,placeholder:'https://'});
    form.append(el('p','승인 시 이 내용이 해당 광고·혜택 영역에 게시됩니다. 비용과 진행 조건은 별도 협의하며 이 신청으로 자동 결제되지 않습니다.','helper-text'));
    submitForm(form,run,'request_commercial',()=>({enterpriseId:enterprise.value,kind:kind.value,scope:scope.value,...(scope.value==='ROOM'?{roomId:room.value}:{}),title:title.value,description:description.value,...(destination.value.trim()?{destinationUrl:destination.value.trim()}:{})}),'신청 보내기','신청을 접수했습니다. 닥터펫 검토 후 이용 권한과 게시 결과를 확인할 수 있어요.');body.append(form);
  }
  function publishForm(grant){
    const run=generation;heading('공동구매 안내 올리기',(grant.roomName||'승인된 모임')+'에 표시할 안내를 작성해 주세요.');const form=el('form'),title=field(form,'제목','input',{required:true,maxLength:120}),description=field(form,'공동구매 안내','textarea',{required:true,maxLength:3000,rows:5}),destination=field(form,'상세 안내·신청 링크 (선택)','input',{type:'url',maxLength:2048,placeholder:'https://'});
    submitForm(form,run,'publish_commercial',()=>({grantId:grant.id,title:title.value,description:description.value,...(destination.value.trim()?{destinationUrl:destination.value.trim()}:{})}),'게시하기','승인된 모임의 혜택·광고 영역에 공동구매 안내를 게시했습니다.');body.append(form);
  }
  function submitForm(form,run,operation,payloadFn,label,success){
    const status=el('p','','dialog-status'),actions=el('div',undefined,'dialog-actions'),submit=button(label,null,'primary-button');submit.type='submit';actions.append(button('내역으로',renderOverview),submit);form.append(status,actions);let requestId,lastPayload;
    form.addEventListener('submit',async event=>{event.preventDefault();if(!current(run)||submit.disabled)return;
      try{const payload=payloadFn(),serialized=JSON.stringify(payload);if(!requestId||serialized!==lastPayload){requestId=crypto.randomUUID();lastPayload=serialized;}submit.disabled=true;status.dataset.error='false';status.textContent='처리하고 있습니다.';const result=await client.communityMembership(operation,{requestId,...payload});if(!current(run)||!form.isConnected)return;if(operation==='request_commercial'&&!UUID.test(result?.application?.id||'')||operation==='publish_commercial'&&!UUID.test(result?.card?.id||''))throw Error('처리 결과를 확인하지 못했습니다. 같은 버튼으로 다시 확인해 주세요.');heading('처리되었습니다',success);body.append(button('신청·권한 내역 보기',()=>void open(),'primary-button'));}
      catch(error){if(current(run)&&form.isConnected){status.textContent=error.message||'처리하지 못했습니다. 다시 눌러 주세요.';status.dataset.error='true';if(error.status===401)onError(error);}}finally{if(form.isConnected)submit.disabled=false;}
    });
  }
  return {open,dispose(){alive=false;generation++;controller?.abort();dialog.remove();}};
}
