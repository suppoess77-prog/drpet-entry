// The enterprise room and the target community room are distinct identifiers.
export const isAdPage=page=>page==='business:AD'||page==='enterprisePlacement';
const places={MAIN:'메인 광고',TOP:'상단 광고',GROUP:'그룹 광고',SPONSOR:'스폰서 배너'};
const states={PENDING:'심사 대기',APPROVED:'승인',REJECTED:'반려',REVOKED:'권한 종료'};
const uuid=x=>typeof x==='string'&&/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(x);
const scoped=place=>place==='GROUP'||place==='SPONSOR';
const forbidden='승인된 기업방의 서비스 신청 권한이 필요합니다. 기업 관리자에게 소속과 신청 권한을 확인해 주세요.';
const denial=()=>Object.assign(new Error('ENTERPRISE_AD_DENIED'),{status:403});
export function adContext(room,context){
  if(room?.kind!=='enterprise'||!uuid(room.personId)||!uuid(room.roomId)||!uuid(room.organizationId)
     ||context?.personId!==room.personId||!Array.isArray(context.organizations))throw denial();
  const matches=context.organizations.filter(org=>org?.organizationId===room.organizationId);
  const org=matches[0];
  if(matches.length!==1||org.type!=='ENTERPRISE'||!uuid(org.enterpriseId)
     ||!Array.isArray(org.permissions)||!['TEAM_VIEW','SERVICES_APPLY'].every(p=>org.permissions.includes(p)))throw denial();
  return {enterpriseRoomId:room.roomId,enterpriseId:org.enterpriseId};
}

export function mountEnterpriseAds({host,room,client,page,isCurrent}){
  const doc=host.ownerDocument, account=client.accountId;
  let alive=true, generation=0;
  const current=n=>alive&&generation===n&&isCurrent()&&host.isConnected&&client.signedIn===true&&account===client.accountId;
  const node=(tag,text)=>{const el=doc.createElement(tag);el.textContent=text??'';return el;};
  const status=node('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const retry=node('button','다시 확인');retry.type='button';retry.onclick=()=>void load();
  const context=async()=>adContext(room,await client.communityMembership('org_context',{}));
  const failure=(error,n,receipt='')=>{
    if(!current(n))return;
    const message=error?.status===403?forbidden:error?.status===401?'다시 로그인해 주세요.':'신청 내역을 불러오지 못했습니다.';
    status.textContent=receipt+message;host.replaceChildren(status,retry);
  };
  async function load(receipt=''){
    const n=++generation;
    if(!current(n))return;
    status.textContent=receipt+'신청 권한과 내역을 확인하고 있습니다.';host.replaceChildren(status);
    try{
      if(!isAdPage(page)||room?.kind!=='enterprise')throw denial();
      const ids=await context();if(!current(n))return;
      const data=await client.enterpriseAds('list',ids);if(!current(n))return;
      if(data?.enterpriseId!==ids.enterpriseId||data.enterpriseRoomId!==ids.enterpriseRoomId
         ||!Array.isArray(data.groups)||!Array.isArray(data.requests)
         ||!data.requests.every(row=>row?.enterpriseId===ids.enterpriseId&&uuid(row.id)&&Object.hasOwn(places,row.placement))
         ||!data.groups.every(row=>uuid(row?.roomId)&&typeof row.name==='string'))throw denial();
      render(n,ids,data,receipt);
    }catch(error){failure(error,n,receipt);}
  }
  function render(n,ids,{groups,requests},receipt){
    status.textContent=receipt;
    const form=node('form');form.className='form-panel';form.setAttribute('aria-label','광고·스폰서 배너 신청');
    const fields=node('fieldset');fields.style.cssText='display:grid;gap:14px;border:0;padding:12px 0;min-width:0';
    const field=(name,label,tag='input',props={})=>{
      const wrap=node('label',label),control=node(tag);
      wrap.style.cssText='display:grid;gap:6px;min-width:0;font-weight:650';
      Object.assign(control,{name,required:true},props);
      control.style.cssText='box-sizing:border-box;width:100%;min-width:0;max-width:100%;padding:12px;font:inherit;font-weight:400;border:1px solid #a8c5fb;border-radius:9px;background:white;color:#1e3a8a';
      wrap.append(control);fields.append(wrap);return control;
    };
    const option=(select,value,label)=>{const o=node('option',label);o.value=value;select.append(o);};
    const place=field('placement','희망 게재 위치','select');
    for(const [value,label] of Object.entries(places))option(place,value,label);
    place.value=page==='enterprisePlacement'?'SPONSOR':'MAIN';
    const target=field('roomId','신청할 모임','select');
    option(target,'','참여 중인 모임을 선택하세요');
    for(const group of groups)option(target,group.roomId,group.name);
    const help=node('small');fields.append(help);
    const title=field('title','제목','input',{maxLength:120});
    const details=field('description','신청 내용','textarea',{rows:5,maxLength:3000,placeholder:'광고 문안과 희망 기간, 제안 조건을 적어 주세요.'});
    const url=field('destinationUrl','연결 주소 (선택)','input',{type:'url',required:false,maxLength:2048,placeholder:'https://'});
    const submit=node('button','심사 신청');submit.type='submit';submit.className='primary';fields.append(submit);
    const sync=()=>{
      const needsGroup=scoped(place.value);
      target.required=needsGroup;target.disabled=!needsGroup;target.parentElement.hidden=!needsGroup;
      target.parentElement.style.display=needsGroup?'grid':'none';
      submit.disabled=needsGroup&&!groups.length;
      help.textContent=submit.disabled?'신청 가능한 모임이 없습니다. 먼저 모임에 참여해 주세요.':
        needsGroup?'선택한 모임에만 신청됩니다.':'소모임 공통 광고 영역에 신청합니다. 실제 게재 위치와 기간은 별도 협의합니다.';
    };
    place.onchange=sync;sync();
    const refresh=node('button','내역 새로고침');refresh.type='button';refresh.onclick=()=>void load();
    const feedback=node('p');feedback.setAttribute('role','alert');
    form.append(fields,node('p','신청 내용은 운영팀과 기존 제휴 내역을 볼 수 있는 기업 담당자가 확인할 수 있습니다. 개인·진료 정보는 입력하지 마세요.'),feedback);
    let requestId,last;
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      if(!current(n)||fields.disabled||submit.disabled)return;
      const payload={...ids,placement:place.value,title:title.value.trim(),description:details.value.trim()};
      if(!payload.title||!payload.description){feedback.textContent='제목과 신청 내용을 입력해 주세요.';return;}
      if(scoped(place.value)){
        if(!groups.some(g=>g.roomId===target.value)){feedback.textContent='신청할 모임을 선택해 주세요.';return;}
        payload.roomId=target.value;
      }
      if(url.value.trim()){
        try{
          const u=new URL(url.value.trim());
          if(u.protocol!=='https:'||u.username||u.password||u.href.length>2048)throw Error();
          payload.destinationUrl=u.href;
        }catch{feedback.textContent='로그인 정보가 없는 https 주소를 입력해 주세요.';return;}
      }
      fields.disabled=true;refresh.disabled=true;feedback.textContent='접수 중입니다.';
      try{
        const verified=await context();if(!current(n))return;
        if(verified.enterpriseId!==ids.enterpriseId||verified.enterpriseRoomId!==ids.enterpriseRoomId)throw denial();
        const signature=JSON.stringify(payload);
        if(signature!==last){requestId=crypto.randomUUID();last=signature;}
        const result=await client.enterpriseAds('submit',{...payload,requestId});if(!current(n))return;
        const app=result?.application;
        if(!uuid(app?.id)||app.enterpriseId!==ids.enterpriseId||app.placement!==payload.placement)throw Error();
        await load(result.replayed?'이미 접수한 신청입니다. ':'신청이 접수되었습니다. ');
      }catch(error){
        if(!current(n))return;
        if(error?.status===401||error?.status===403){failure(error,n);return;}
        feedback.textContent=error?.status===400?'신청 내용과 연결 주소를 확인해 주세요.':
          error?.status===409?'기존 신청 정보와 다릅니다. 내역을 새로고침해 주세요.':
            '접수 결과를 확인하지 못했습니다. 같은 내용으로 다시 누르면 중복 접수되지 않습니다.';
        fields.disabled=false;refresh.disabled=false;
      }
    });
    const history=node('section'),heading=node('h3','내 광고 신청 내역');
    history.style.overflowWrap='anywhere';history.append(heading,refresh,node('p',requests.length?'이 기업방에서 신청한 최근 100건까지 표시됩니다.':'이 기업방에서 신청한 광고가 없습니다.'));
    for(const row of requests){
      const item=node('article'),date=new Date(row.createdAt);
      const stamp=Number.isFinite(date.valueOf())?date.toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'}):'날짜 확인 필요';
      item.append(node('strong',row.title),node('p',[places[row.placement],row.roomName,states[row.status]||'확인 필요',stamp].filter(Boolean).join(' · ')));
      if(row.reason)item.append(node('p','검토 의견 · '+row.reason));history.append(item);
    }
    host.replaceChildren(status,form,history);
  }
  void load();
  return ()=>{alive=false;generation++;host.replaceChildren();};
}
