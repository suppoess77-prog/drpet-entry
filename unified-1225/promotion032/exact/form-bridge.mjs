// Partial integration seam, not a replacement UI or standalone app.
// Call only from the existing verified promotion mount after context read succeeds.
export async function connectExactHospitalForm(root,{room,canRequest,client,hospitalOnly=false,isCurrent,createView,createDraft,readFields}){
 const form=root.querySelector('#dp7-hospital-form'),enterprise=root.querySelector('#dp7-enterprise-form');
 if(!form||(!enterprise&&!hospitalOnly))throw Error('EXACT_R2_FORMS_REQUIRED');
 // The enterprise form stays in its original R2 location, but cannot submit.
 if(enterprise){
  for(const input of enterprise.querySelectorAll('input,textarea,select,button'))input.disabled=true;
  enterprise.addEventListener('submit',event=>event.preventDefault());
 }
 const authorized=room?.kind==='hospital'&&room.isOwner===true&&canRequest===true&&client?.signedIn===true&&isCurrent();
 for(const b of root.querySelectorAll('[data-fill]'))b.hidden=true;
 for(const b of form.querySelectorAll('.dp7-submit-row button'))b.hidden=true;
 form.addEventListener('submit',event=>event.preventDefault());
 if(!authorized){for(const input of form.querySelectorAll('input,textarea,select,button'))input.disabled=true;return{connected:false,form,reason:'VERIFIED_HOSPITAL_OWNER_REQUIRED'};}
 const access=Object.freeze({kind:'hospital',subjectId:room.hospitalId,subjectName:room.name,canRequest:true});
 const readDraft=()=>{if(!isCurrent()||client.signedIn!==true)throw Error('SESSION_CHANGED');return createDraft(readFields(form),access);};
 // Exactly the current submit-view, submit-contract and state machine must be injected.
 const view=createView();await view.mount(form,readDraft);
 if(!isCurrent()||client.signedIn!==true)return{connected:false,form,reason:'SESSION_CHANGED'};
 const noticeReady=!!form.querySelector('.if-privacy-review-checkbox');const note=form.querySelector('.dp7-form-privacy p');if(note)note.textContent=noticeReady?'아래 승인된 개인정보 안내를 확인하고 동의한 뒤 신청할 수 있습니다. 서버 접수 결과를 확인해 안내합니다.':'신청 권한과 개인정보 안내 확인 결과는 아래 상태 안내를 확인해 주세요.';
 const disconnected=form.querySelector('#dp7-hospital-disconnected');if(disconnected)disconnected.hidden=true;
 // Style existing live controls only; retain their listener/state/position ownership.
 form.querySelectorAll('.if-submit-panel button').forEach(b=>b.classList.add('dp7-btn','primary'));
 return{connected:true,form};
}
