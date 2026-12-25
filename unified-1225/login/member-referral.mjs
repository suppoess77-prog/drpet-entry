const TOKEN=/^[a-f0-9]{64}$/i;
const PUBLIC_ORIGIN='https://drpet.kr';
export function memberReferralUrl(value){
  if(!value || typeof value.referralToken!=='string' || !TOKEN.test(value.referralToken)) throw Error('REFERRAL_INVALID_RESPONSE');
  const url=new URL('/unified-1225/signup-review/',PUBLIC_ORIGIN);
  url.searchParams.set('ref',value.referralToken.toLowerCase());
  return url.href;
}
export function eligibleToShowReferral(status){
  return status?.emailVerified===true && status.personStatus==='ACTIVE' && status.membershipState==='ACTIVE' &&
    Array.isArray(status.rooms) && status.rooms.some(r=>r?.room_type==='HOSPITAL_PRIVATE'||r?.room_type==='VET_PRIVATE');
}
export function mountMemberReferral({client,host,status}){
  if(!host || !eligibleToShowReferral(status) || client.signedIn!==true)return {dispose(){}};
  const d=host.ownerDocument, view=d.defaultView;
  const section=d.createElement('section'), button=d.createElement('button'), notice=d.createElement('p'), field=d.createElement('input');
  section.setAttribute('aria-label','내 추천 링크');
  button.type='button';button.textContent='내 추천 링크 복사';
  notice.setAttribute('role','status');field.type='url';field.readOnly=true;field.hidden=true;field.setAttribute('aria-label','내 추천 링크 복사 주소');
  section.hidden=true;section.append(button,field,notice);host.append(section);
  let closed=false, running=false, version=0;
  const alive=()=>!closed && client.signedIn===true && section.isConnected;
  const hide=()=>{version++;field.value='';field.hidden=true;notice.textContent='';};
  view.addEventListener('pagehide',hide);
  Promise.resolve().then(()=>alive()?client.referralAvailability():null)
    .then(x=>{if(alive() && x?.intakeEnabled===true && x?.signupReferralLinkEnabled===true)section.hidden=false;}).catch(()=>{});
  button.addEventListener('click',async()=>{
    if(!alive()||running||section.hidden)return;
    hide(); const generation=version;
    running=true;button.disabled=true;
    try{
      const result=await client.ensureMemberReferralLink();
      if(!alive() || generation!==version)return;
      const url=memberReferralUrl(result);
      try{
        await view.navigator.clipboard.writeText(url);
        if(alive() && generation===version)notice.textContent='추천 링크를 복사했습니다.';
      }catch{
        if(alive()&&generation===version){field.value=url;field.hidden=false;field.focus();field.select();notice.textContent='주소를 직접 복사해 주세요.';}
      }
    }catch{
      if(alive()&&generation===version)notice.textContent='추천 링크를 발급할 수 없습니다. 승인된 회원 계정인지 확인해 주세요.';
    }finally{running=false;button.disabled=false;}
  });
  return {dispose(){closed=true;hide();view.removeEventListener('pagehide',hide);section.remove();}};
}
