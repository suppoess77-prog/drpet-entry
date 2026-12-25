import {createClinicClient,verifyHospitalNotice} from './contract.mjs';
import {checkContext,add,button,uuid,errorText} from './view.mjs?v=20261125-session-recovery1';
import {mountGuardianForm} from './guardian.mjs?v=20261125-session-recovery1';
import {mountCasePanel} from './cases.mjs?v=20261125-session-recovery1';

export function mountClinicCare({host,client,role='guardian',scope=null,isCurrent=()=>true,onExpired=()=>{},onReady=()=>{}}){
  if(!host?.ownerDocument||!['guardian','owner'].includes(role)||role==='owner'&&(!uuid(scope?.hospitalId)||!uuid(scope?.roomId)))throw new TypeError('HEALTH02_SCOPE_INVALID');
  const root=add(host,'section'),api=createClinicClient(client);root.className='clinic-care';
  const heading=add(root,'h2',role==='owner'?'우리 병원 건강관리 접수':'병원 문진·사진 접수');
  add(root,'p','직접 관찰한 내용과 사진을 선택한 병원에 보내고, 병원이 공개한 답변을 확인합니다.');
  const status=add(root,'p','현재 회원과 병원 접수 상태를 확인하고 있습니다.');status.setAttribute('role','status');
  const choices=add(root,'div'),formHost=add(root,'div'),casesHost=add(root,'div');
  let alive=true,epoch=0,controller=null,formDispose=null,cases=null,context=null;
  const active=()=>alive&&client.signedIn&&isCurrent();
  function clear(){epoch++;controller?.abort();controller=new AbortController();formDispose?.();formDispose=null;cases?.dispose();cases=null;choices.replaceChildren();formHost.replaceChildren();casesHost.replaceChildren();context=null;return epoch;}
  function fail(e){if(!active())return;if((e?.status===401 && e.authRequired !== false)){dispose();onExpired();}else status.textContent=errorText(e);}
  function makeForm(ctx,signal){
    formDispose?.();formHost.replaceChildren();
    const panel=add(formHost,'section');
    add(panel,'div').id='questionnaireHolder';const photo=add(panel,'div');photo.id='photoHolder';
    const label=add(photo,'label','사진 첨부');label.htmlFor='guardianInquiryFiles';
    const file=add(photo,'input');file.id='guardianInquiryFiles';file.type='file';file.accept='image/jpeg,image/png';
    const note=add(photo,'p','JPEG 또는 PNG 사진 한 장, 최대 1MB');note.setAttribute('data-dp04-caption','');
    const formScope={role:'guardian',hospitalId:ctx.hospital.id,hospitalName:ctx.hospital.name,pets:ctx.pets,petIds:ctx.pets.map(p=>p.id),intakeState:'EMPTY'};
    const restart=button(formHost,'새 접수 작성',()=>makeForm(ctx,signal));restart.hidden=true;
    formDispose=mountGuardianForm(panel,api,formScope,{signal,onExpired,onSubmitted:caseId=>{restart.hidden=false;void cases?.refresh(caseId);}});
  }
  async function start(hospitalId=scope?.hospitalId){
    if(!active())return;const run=clear(),signal=controller.signal;
    status.textContent='현재 회원과 병원 접수 상태를 확인하고 있습니다.';
    try{
      context=checkContext(await api.context({role,hospitalId,...(role==='owner'?{roomId:scope.roomId}:{}),signal}),role);
      if(!active()||signal.aborted||run!==epoch)return;
      if(role==='guardian'){
        const label=add(choices,'label','접수할 병원'),select=add(label,'select');add(select,'option','병원을 선택해 주세요').value='';
        for(const h of context.hospitals)add(select,'option',h.name).value=h.id;
        if(hospitalId&&context.hospitals.some(h=>h.id===hospitalId))select.value=hospitalId;
        select.addEventListener('change',()=>void start(select.value||undefined));
      }
      const selected=context.hospital;
      if(!context.ready||!uuid(selected?.id)||selected.id!==hospitalId||!context.policy){
        status.textContent=hospitalId?'선택한 병원의 접수 연결을 준비하고 있습니다. 기존 병원 문의방은 그대로 이용할 수 있습니다.':context.hospitals.length?'접수할 병원을 선택해 주세요.':'병원 문진·사진 접수를 준비하고 있습니다.';
        onReady(false);return;
      }
      if(role==='owner'&&selected.id!==scope.hospitalId)throw new TypeError('HEALTH02_SCOPE_INVALID');
      await verifyHospitalNotice(context.policy);if(!active()||signal.aborted||run!==epoch)return;
      if(!(Date.parse(context.policy.expiresAt)>Date.now())||context.capabilities.photo!==true||context.capabilities.reply!==true)throw new TypeError('HEALTH02_CONTEXT_NOT_READY');
      status.textContent=selected.name+'의 접수와 답변을 확인합니다.';
      const caseScope={role,hospitalId:selected.id,...(role==='owner'?{roomId:scope.roomId}:{petIds:context.pets.map(p=>p.id)})};
      cases=mountCasePanel(casesHost,api,caseScope,{signal,onExpired});
      if(role==='guardian'&&context.pets.length)makeForm(context,signal);
      else if(role==='guardian')add(formHost,'p','접수하려면 개인 건강수첩에서 본인의 반려동물을 먼저 등록해 주세요.');
      const loaded=await cases.refresh();if(active()&&run===epoch)onReady(loaded===true);
    }catch(e){if(e.name!=='AbortError')fail(e);}
  }
  function dispose(){if(!alive)return;alive=false;clear();root.remove();}
  void start();return{dispose,refresh:()=>start(context?.hospital?.id??scope?.hospitalId)};
}
