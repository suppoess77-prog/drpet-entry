import {readSignupReferral,clearSignupReferral,applySignupReferral,REFERRAL_GROUP_NOTICE} from './referral-context.mjs?v=20261124-business2';
import {captureReferralVisit} from '../shared/referral-visit.mjs?v=20261209-signup-referral';
import {readSignupCampaign} from './campaign-entry.mjs';
import {pendingView} from './pending-state.mjs';
import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
import {createOnboardingClient,isCanonicalUuid} from './client.mjs?v=20261124-business2';
import {mountHospitalSearch} from './hospital-search-connection.mjs';
import {buildApplicationInput} from './application-input.mjs?v=20261128-vetaff1';
import {ROLE_FIELDS,assertSupportedSubmission} from './role-fields.mjs?v=20261128-vetaff1';
const $=id=>document.getElementById(id), form=$('owner-flow-form'), f=form.elements;
let referralStorage;try{referralStorage=sessionStorage;}catch{}
const referralVisitAddress=location.href;
const campaign=readSignupCampaign(referralVisitAddress);
let referralContext=campaign?{token:null,error:null}:readSignupReferral(referralVisitAddress,referralStorage);
const referralBox=document.createElement('section');referralBox.className='signup-referral-notice';referralBox.style.cssText='padding:14px;margin:14px 0;border:1px solid #a8c5fb;border-radius:12px;background:#f1f5ff;line-height:1.7';
const referralText=document.createElement('p'),clearReferral=document.createElement('button');clearReferral.type='button';clearReferral.className='secondary';clearReferral.textContent='추천 없이 가입하기';referralBox.append(referralText,clearReferral);form.before(referralBox);
function updateReferralNotice(){referralBox.hidden=!referralContext.token&&!referralContext.error;referralText.textContent=referralContext.error||REFERRAL_GROUP_NOTICE;if(referralContext.token){f.referralMethod.value='none';f.referralMethod.disabled=true;f.referralMethod.closest('label').hidden=true;}}
clearReferral.addEventListener('click',()=>{clearSignupReferral(referralStorage);referralContext={token:null,error:null};for(const a of document.querySelectorAll('#role-choices a')){const u=new URL(a.href);u.searchParams.delete('ref');a.href=u.pathname+u.search;}if(role!=='ENTERPRISE_USER'){f.referralMethod.disabled=false;f.referralMethod.closest('label').hidden=false;}updateReferralNotice();});
updateReferralNotice();
const params=new URLSearchParams(location.search);const role=params.get('role')||'HOSPITAL_OWNER';const fixed=params.get('fixed')==='1'&&Boolean(ROLE_FIELDS[role]);
if(params.has('ref')){const clean=new URL(location.href);clean.searchParams.delete('ref');if(campaign)clean.searchParams.set('campaign_ref',campaign);history.replaceState(history.state,'',clean.pathname+clean.search+clean.hash);}
for(const a of document.querySelectorAll('#role-choices a'))if(referralContext.token||campaign){const u=new URL(a.href);if(referralContext.token)u.searchParams.set('ref',referralContext.token);else u.searchParams.set('campaign_ref',campaign);a.href=u.pathname+u.search;}
document.body.classList.toggle('fixed-role',fixed);for(const a of document.querySelectorAll('#role-choices a')){if(new URL(a.href).searchParams.get('role')===role)a.setAttribute('aria-current','true');}
let step=1,mode='signup',busy=false,notice=null,unknown=false,epoch=0;
const status=(text)=>{$('flow-status').textContent=text;};
const client=createOnboardingClient({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,storage:sessionStorage,role,onExpire:()=>reset('로그인이 만료됐습니다. 다시 로그인해 주세요.')});
if(!campaign)void captureReferralVisit({url:referralVisitAddress,record:(token,eventId)=>client.recordReferralVisit(token,eventId),storage:referralStorage});
const picker=mountHospitalSearch({form,root:$('review-search')});
function reset(message){normalStatusParent.insertBefore(statusNode,form);clearConsentError();$('role-choices').hidden=fixed;$('role-choice-title').hidden=fixed;epoch++;busy=false;notice=null;unknown=false;form.reset();picker.cancel();form.hidden=true;$('pending-card').hidden=true;document.body.classList.remove('show-pending');$('auth-card').hidden=false;$('entry-mode-tabs').hidden=false;$('entry-form-intro').hidden=false;status(message);}
const statusNode=$('flow-status');
const normalStatusParent=statusNode.parentNode;
function clearConsentError(){
 for (const field of [f.privacyConsent,f.affiliationConsent,$('home-public-ack')]) {
   field.removeAttribute('aria-invalid');
   field.removeAttribute('aria-describedby');
 }
}
function consentError(input,message){
 clearConsentError();
 input.closest('label').before(statusNode);
 status(message);
 input.setAttribute('aria-invalid','true');
 input.setAttribute('aria-describedby','flow-status');
 input.focus({preventScroll:true});
 statusNode.scrollIntoView({block:'center',behavior:'instant'});
}
for(const input of [f.privacyConsent,f.affiliationConsent,$('home-public-ack')])input.addEventListener('change',()=>{
 if(input.checked&&input.hasAttribute('aria-invalid')){status('');clearConsentError();}
});
function show(n){
 status('');clearConsentError();normalStatusParent.insertBefore(statusNode,form);
 const owner=n===3 && role==='HOSPITAL_OWNER';
 $('home-public-notice').hidden=!owner;
 $('home-public-ack').disabled=!owner;
 $('home-public-ack').checked=false;
 step=n;$('role-choices').hidden=fixed||n!==1;$('role-choice-title').hidden=fixed||n!==1;for(const el of form.querySelectorAll('[data-stage]'))el.hidden=Number(el.dataset.stage)!==n;$('flow-back').hidden=n===1;$('flow-next').hidden=n===3;$('flow-submit').hidden=n!==3;f.privacyConsent.checked=false;}
function validStage(n){const search=document.querySelector('[data-hospital-query]');if(n===2&&role==='VET'&&search.value.trim()&&!f.hospitalManagementId.value){status('소속 병원을 검색 결과에서 선택하거나 선택을 지워 주세요.');search.focus();return false;}if(n===2&&role==='HOSPITAL_OWNER'&&(!f.hospitalManagementId.value||!f.organizationName.value.trim()||!f.address.value.trim())){status('병원 이름을 검색하고 결과에서 선택해 주세요.');document.querySelector('[data-hospital-query]').focus();return false;}for(const input of form.querySelectorAll(`[data-stage="${n}"] input`)){if(input.disabled||input.type==='hidden'||input.closest('label')?.hidden||input.closest('#owner-fields')?.hidden)continue;if(!input.reportValidity())return false;}return true;}
function summary(){const affiliate=role==='VET'&&/^\d{18}$/.test(f.hospitalManagementId.value);const field=$('vet-affiliation-consent');field.hidden=!affiliate;f.affiliationConsent.disabled=!affiliate;f.affiliationConsent.required=affiliate;f.affiliationConsent.checked=false;const items=[['가입 유형',role==='ENTERPRISE_USER'?'기업':role==='VET'?'수의사':'동물병원 원장'],['이름',f.displayName.value],['휴대전화',f.phone.value],['이메일',f.email.value]];if(role!=='ENTERPRISE_USER')items.push(['면허번호',f.licenseNumber.value]);if(role==='ENTERPRISE_USER')items.push(['기업명',f.organizationName.value]);if(role==='HOSPITAL_OWNER')items.push(['병원명',f.organizationName.value],['병원 주소',f.address.value]);if(affiliate)items.push(['소속 병원(심사용)',f.organizationName.value]);$('flow-summary').replaceChildren(...items.flatMap(([k,v])=>{const a=document.createElement('dt'),b=document.createElement('dd');a.textContent=k;b.textContent=v;return[a,b];}));}
function payload(){
 const values=Object.fromEntries(new FormData(form));
 assertSupportedSubmission(values,role,notice?.manualReferralEnabled===true);
 const data=buildApplicationInput(values,{role,notice,consented:f.privacyConsent.checked});
 if(role==='HOSPITAL_OWNER' && $('home-public-ack').checked)data.homePublicNotice='HOSPITAL_PUBLIC_NOTICE_V2';
 if(referralContext.token||referralContext.error)return applySignupReferral(data,referralContext,notice?.signupReferralLinkEnabled===true);
 if(role==='ENTERPRISE_USER'||values.referralMethod!=='name')return data;
 const hospital=values.referrerHospital?.trim();
 return {...data,referrerName:values.referrerName.trim(),...(hospital?{referrerHospital:hospital}:{})};
}
function receipt(result){clearSignupReferral(referralStorage);referralContext={token:null,error:null};updateReferralNotice();const view=pendingView(result);$('role-choices').hidden=true;$('role-choice-title').hidden=true;form.hidden=true;$('auth-card').hidden=true;$('entry-mode-tabs').hidden=true;$('entry-form-intro').hidden=true;document.body.classList.add('show-pending');$('pending-card').hidden=false;$('pending-badge').textContent=view.badge;$('pending-title').textContent=view.title;$('pending-state').textContent=view.text;$('pending-id').textContent='신청 ID · '+result.applicationId;$('pending-login').hidden=view.status!=='APPROVED';$('pending-login').href='../login/?role='+encodeURIComponent(role)+'&fixed=1';$('pending-progress').hidden=false;[...$('pending-progress').children].forEach((el,i)=>{el.classList.toggle('is-current',i===view.stage);el.classList.toggle('is-done',i<view.stage);if(i===view.stage)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');});status('');unknown=false;}
async function refresh(){if(busy)return;busy=true;const run=epoch;try{const result=await client.status();if(run!==epoch)return;if(result?.application)receipt({applicationId:result.application.id,...result.application});else status('접수된 신청을 확인하지 못했습니다. 중복 제출하지 말고 운영팀에 확인해 주세요.');}catch{if(run===epoch)status('상태를 확인하지 못했습니다. 자동으로 재제출하지 않습니다.');}finally{if(run===epoch)busy=false;}}
function setMode(next){if(busy||client.signedIn)return;mode=next;f.password.value='';f.password.autocomplete=mode==='signup'?'new-password':'current-password';for(const k of ['displayName','phone'])f[k].closest('label').hidden=mode==='login';$('flow-next').textContent=mode==='login'?'로그인':'다음';$('signup-tab').setAttribute('aria-pressed',String(mode==='signup'));$('login-tab').setAttribute('aria-pressed',String(mode==='login'));status(mode==='login'?'기존 계정으로 로그인한 뒤 가입 신청을 이어갑니다.':'');}
$('signup-tab').addEventListener('click',()=>setMode('signup'));$('login-tab').addEventListener('click',()=>{location.href='../login/?role='+encodeURIComponent(role)+(fixed?'&fixed=1':'');});
$('flow-next').addEventListener('click',async()=>{if(busy||!validStage(step))return;if(step===1&&mode==='login'&&!client.signedIn){busy=true;const run=epoch;try{await client.login(f.email.value.trim(),f.password.value);f.password.value='';const found=await client.status();if(run!==epoch)return;if(found?.application){receipt({applicationId:found.application.id,...found.application});return;}if(found?.personId){status('기존 회원 계정입니다. 기존 닥터펫 로그인 경로를 이용해 주세요.');return;}mode='profile';for(const k of ['displayName','phone'])f[k].closest('label').hidden=false;f.password.required=false;f.password.closest('label').hidden=true;f.email.readOnly=true;$('flow-next').textContent='다음';status('기존 계정으로 로그인했습니다. 가입 정보를 작성해 주세요.');}catch(error){if(run===epoch)status(error.message);}finally{if(run===epoch)busy=false;}return;}if(step===2&&role==='HOSPITAL_OWNER'&&!/^\d{18}$/.test(f.hospitalManagementId.value)){status('병원을 검색하고 결과에서 선택해 주세요.');return;}if(step===2){try{assertSupportedSubmission(Object.fromEntries(new FormData(form)),role,notice?.manualReferralEnabled===true);}catch(error){status(error.message);return;}summary();}show(step+1);});$('flow-back').addEventListener('click',()=>{if(!busy)show(Math.max(1,step-1));});
form.addEventListener('submit',async event=>{event.preventDefault();if(busy||unknown||step!==3||!notice)return;
 if(!f.privacyConsent.checked)return consentError(f.privacyConsent,'개인정보 수집·이용 안내에 동의해 주세요.');
 if(role==='HOSPITAL_OWNER' && !$('home-public-ack').checked)
   return consentError($('home-public-ack'),'병원 홈페이지 공개 안내를 확인하고 동의해 주세요.');
 if(f.affiliationConsent.required&&!f.affiliationConsent.disabled&&!f.affiliationConsent.checked)
   return consentError(f.affiliationConsent,'소속 병원 정보 수집·이용에 동의해 주세요. 소속을 등록하지 않으려면 이전 단계에서 병원 선택을 지워 주세요.');
 clearConsentError();status('');normalStatusParent.insertBefore(statusNode,form);
 busy=true;const run=epoch;$('flow-submit').disabled=true;let submitting=false;try{const sent=payload();const current=await client.enable();if(run!==epoch)return;if(current.policyVersionId!==notice.policyVersionId||current.noticeSha256!==notice.noticeSha256){notice=current;$('notice-text').textContent=current.noticeText;f.privacyConsent.checked=false;$('home-public-ack').checked=false;throw Error('가입 안내가 변경됐습니다. 새 안내를 다시 확인하고 동의해 주세요.');}if(!client.signedIn){if(mode==='signup')await client.register({email:f.email.value.trim(),password:f.password.value,role,policyVersionId:notice.policyVersionId,noticeSha256:notice.noticeSha256});else await client.login(f.email.value.trim(),f.password.value);f.password.value='';}if(run!==epoch)return;if(role==='HOSPITAL_OWNER')await client.hospital(sent.hospitalManagementId);submitting=true;const result=await client.submit(sent);if(run!==epoch)return;receipt(result);}catch(error){if(run!==epoch)return;unknown=submitting;status(unknown?'접수 결과가 불명확합니다. 다시 제출하지 말고 접수 상태를 확인해 주세요.':error.message);if(unknown){$('pending-card').hidden=false;$('pending-title').textContent='접수 여부 확인 필요';$('pending-badge').textContent='상태 확인 필요';$('pending-progress').hidden=true;$('pending-state').textContent='접수 결과를 확인하지 못했습니다. 승인 상태 확인을 눌러 주세요.';}}finally{if(run===epoch){busy=false;$('flow-submit').disabled=unknown;}}});
$('check-status').addEventListener('click',refresh);$('entry-logout').addEventListener('click',async()=>{clearSignupReferral(referralStorage);referralContext={token:null,error:null};updateReferralNotice();reset('로그아웃했습니다.');await client.logout();});
if(!ROLE_FIELDS[role]){reset('가입 유형을 선택해 주세요.');}else{const spec=ROLE_FIELDS[role];$('member-name-label').textContent=spec.nameLabel;$('organization-name-label').textContent=spec.organizationLabel;f.organizationName.required=spec.organizationRequired;f.address.required=spec.addressRequired;f.licenseNumber.required=spec.licenseRequired;$('license-label').hidden=!spec.licenseRequired;f.licenseNumber.disabled=!spec.licenseRequired;form.querySelector('[data-stage="2"] h2').textContent=spec.stage2;document.querySelector('#flow-steps li:nth-child(2)').textContent='2 '+spec.stage2;f.referralMethod.addEventListener('change',()=>{const use=f.referralMethod.value==='name';$('flow-referrer-name').hidden=!use;$('flow-referrer-hospital').hidden=!use;f.referrerName.required=use;});if(role==='ENTERPRISE_USER'){$('review-search').hidden=true;f.organizationName.type='text';f.organizationName.setAttribute('aria-label','기업명');$('organization-name-label').hidden=false;f.address.closest('label').hidden=true;f.address.disabled=true;f.referralMethod.closest('label').hidden=true;f.referralMethod.disabled=true;$('visual-role').textContent='기업 담당자';$('visual-form-title').textContent='기업 회원가입';$('visual-description').textContent='기업명과 담당자 정보를 입력해 가입을 신청하세요. 관리자 승인 후 자기 기업방을 이용할 수 있습니다.';}else if(role==='VET'){$('organization-address-label').textContent='병원 주소 (선택)';$('visual-role').textContent='수의사';$('visual-form-title').textContent='수의사 회원가입';}try{notice=await client.enable();$('notice-text').textContent=notice.noticeText;$('notice-version').textContent=`가입 안내 버전 ${notice.version}`;form.hidden=false;show(1);setMode('signup');}catch{reset(role==='ENTERPRISE_USER'?'기업 회원가입을 준비하고 있습니다. 아직 신청할 수 없습니다.':'현재 회원가입을 준비하고 있습니다. 아직 신청할 수 없습니다.');}}
