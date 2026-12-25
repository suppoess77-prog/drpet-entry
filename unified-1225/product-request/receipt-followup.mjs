// This follow-up never loads or saves a delivery address until the owner separately consents.
export function mountShippingFollowup({host,receipt,call,hospitalName='',isCurrent=()=>true,onSaved=()=>{}}){
 const d=host.ownerDocument;
 const el=(tag,text='',className='')=>{const n=d.createElement(tag);n.textContent=text;if(className)n.className=className;return n;};
 const button=(text,kind='secondary')=>{const n=el('button',text,'dp-shipping-button '+kind);n.type='button';return n;};
 const disclosure=el('details','','dp-shipping'),summary=el('summary','배송지 안내');
 const body=el('div','','dp-shipping-body'),intro=el('p','배송지 확인은 선택 사항입니다. 확인하지 않아도 기존 신청은 유지됩니다.');
 const status=el('p','','dp-shipping-status');status.setAttribute('role','status');
 const retry=button('배송지 안내 다시 불러오기');retry.hidden=true;
 body.append(intro,status,retry);disclosure.append(summary,body);host.append(disclosure);
 let alive=true,checking=false,checked=false;
 const live=()=>alive&&isCurrent();

 async function showContext(){
  if(!disclosure.open||!live()||checking||checked)return;
  checking=true;retry.hidden=true;status.textContent='배송지 안내를 확인하고 있습니다.';
  try{
   const context=(await call('/shipping/context')).data;if(!live())return;
   checked=true;
   if(!context?.enabled||!context.notice?.approved){status.textContent='아직 배송지 확인을 진행할 수 없습니다.';return;}
   status.textContent='';
   const steps=el('div','','dp-shipping-steps');
   const stepOne=el('section','','dp-shipping-step');
   const notice=el('details','','dp-shipping-notice');
   notice.append(el('summary','개인정보 수집·이용 안내 전문'),el('p',context.notice.text,'dp-shipping-notice-text'));
   const agree=d.createElement('input');agree.type='checkbox';
   const consent=el('label','','dp-shipping-consent');
   consent.append(agree,el('span','배송지 확인을 위한 개인정보 수집·이용에 동의합니다.'));
   const load=button('병원 주소 불러오기');load.disabled=true;
   stepOne.append(el('h2','1. 배송지 확인에 동의'),notice,consent,load);
   const stepTwo=el('section','','dp-shipping-step');stepTwo.hidden=true;steps.append(stepOne,stepTwo);body.append(steps);
   let addressReady=false,addressBusy=false,saveBusy=false,saved=false,fields=null,save=null;
   function update(){
    load.disabled=!agree.checked||addressBusy||addressReady;
    if(fields)fields.disabled=!agree.checked||saveBusy||saved;
    if(save)save.disabled=!agree.checked||saveBusy||saved;
   }
   agree.addEventListener('change',update);
   load.addEventListener('click',async()=>{
    if(!agree.checked||!live()||addressBusy||addressReady)return;
    addressBusy=true;update();status.textContent='병원 주소를 불러오고 있습니다.';
    try{
     const p=(await call('/shipping/preview',{method:'POST',body:{requestId:receipt.id,noticeVersion:context.notice.version,consent:true}})).data;
     if(!live())return;
     const form=el('form','','dp-shipping-form');fields=el('fieldset','','dp-shipping-fields');
     const address=d.createElement('textarea');address.maxLength=400;address.value=p.address;address.rows=3;address.required=true;address.autocomplete='shipping street-address';
     const addressLabel=el('label','','dp-shipping-field');addressLabel.append(el('span','받으실 주소'),address);
     const phone=d.createElement('input');phone.type='tel';phone.inputMode='tel';phone.maxLength=20;phone.autocomplete='shipping tel';phone.placeholder='010-1234-5678';phone.required=true;
     const phoneLabel=el('label','','dp-shipping-field');phoneLabel.append(el('span','수령 연락처'),phone,el('small','제품을 받으실 분의 연락처를 입력해 주세요.'));
     save=button('배송지 저장','primary');save.type='submit';
     if(typeof hospitalName==='string'&&hospitalName.trim()){
      const hospital=el('div','','dp-shipping-field');
      hospital.append(el('span','병원명'),el('strong',hospitalName.trim()));fields.append(hospital);
     }
     fields.append(addressLabel,phoneLabel,save);form.append(fields);
     stepTwo.append(el('h2','2. 주소와 수령 연락처 확인'),form,status);stepTwo.hidden=false;addressReady=true;load.hidden=true;status.textContent='';
     form.addEventListener('submit',async event=>{
      event.preventDefault();
      if(!agree.checked||!address.value.trim()||!live()||saveBusy||saved)return;
      if(!/^0[0-9]{8,10}$/.test(phone.value.replace(/[ -]/g,''))){status.textContent='수령 연락처를 확인해 주세요.';phone.focus();return;}
      saveBusy=true;update();status.textContent='배송지를 저장하고 있습니다.';
      try{
       const r=(await call('/shipping/confirm',{method:'POST',body:{requestId:receipt.id,sourceRevision:p.sourceRevision,address:address.value,recipientPhone:phone.value,noticeVersion:context.notice.version,consent:true}})).data;
       if(!live())return;
       if(r.requestId!==receipt.id)throw Error('RECEIPT_MISMATCH');
       saved=true;onSaved();disclosure.remove();
      }catch{if(live())status.textContent='배송지 저장을 확인하지 못했습니다. 기존 신청은 그대로 유지됩니다.';}
      finally{saveBusy=false;if(live())update();}
     });
    }catch{if(live())status.textContent='병원 주소를 불러오지 못했습니다. 다시 시도해 주세요.';}
    finally{addressBusy=false;if(live())update();}
   });
  }catch{if(live()){status.textContent='배송지 안내를 불러오지 못했습니다. 기존 신청은 그대로 유지됩니다.';retry.hidden=false;}}
  finally{checking=false;}
 }
 disclosure.addEventListener('toggle',()=>void showContext());retry.addEventListener('click',()=>void showContext());
 return()=>{alive=false;disclosure.remove();};
}
