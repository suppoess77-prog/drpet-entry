// Reused from healthroom v15 a154c72c395029cc5a7672919e3bda98d9821aaa; operating context adaptation.
// Explicit basic-photo questionnaire only. No inference, authority or transport.
import {questionnaire,CATEGORIES,PROMPTS} from './photo-contract-r2.mjs';
const fail=code=>{throw Object.assign(Error(code),{code});};
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join()===k.slice().sort().join();
export function createBasicPhotoFieldReader(options={}){
 if(options.enabled!==true)return ()=>fail('BASIC_PHOTO_FIELDS_UNCONNECTED');
 const {noticeVersion=null,readQuestionnaire=null,readConsent=null}=options;
 const ready=typeof noticeVersion==='string'&&noticeVersion.length>0&&noticeVersion.length<=128&&typeof readQuestionnaire==='function'&&typeof readConsent==='function';
 return ()=>{
  if(!ready)fail('BASIC_PHOTO_FIELDS_UNCONNECTED');
  const q=readQuestionnaire(),consent=readConsent();
  if(q?.then||consent?.then){Promise.resolve(q).catch(()=>{});Promise.resolve(consent).catch(()=>{});fail('BASIC_PHOTO_SYNCHRONOUS_FIELDS_REQUIRED');}
  if(!exact(consent,['confirmed','noticeVersion','replyDisclosure'])||consent.confirmed!==true||consent.replyDisclosure!==true||consent.noticeVersion!==noticeVersion)fail('BASIC_PHOTO_EXPLICIT_CONSENT_REQUIRED');
  return {questionnaire:questionnaire(q),consent:structuredClone(consent)};
 };
}

export function mountBasicPhotoQuestionnaire(options={}){
 const blank=()=>Object.freeze({connected:false,readFields:createBasicPhotoFieldReader(),dispose(){}});
 if(options.enabled!==true)return blank();
 const {holder=null,documentTarget=null,noticeVersion=null,noticeText=null,separateConsent=false}=options;
 if(!holder||!documentTarget)return blank();
 if(!separateConsent&&(typeof noticeText!=='string'||!noticeText.trim()||typeof noticeVersion!=='string'||!noticeVersion||noticeVersion.length>128))return blank();
 const doc=documentTarget,section=doc.createElement('section');section.setAttribute('data-basic-photo-questionnaire','');
 const add=(parent,tag,text)=>{const node=doc.createElement(tag);if(text)node.textContent=text;parent.append(node);return node;};
 add(section,'p','사진으로 보이는 부위와 직접 관찰한 내용을 선택해 주세요.');
 const category=add(add(section,'label','관찰 부위'),'select');category.setAttribute('data-photo-field','category');
 for(const [value,label] of [['','선택해 주세요'],...Object.entries(CATEGORIES)]){const item=add(category,'option',label);item.value=value;}
 const duration=add(add(section,'label','변화를 관찰한 기간'),'select');duration.setAttribute('data-photo-field','duration');
 for(const [value,label] of [['','선택해 주세요'],['today','오늘'],['days','며칠'],['weeks','몇 주 이상'],['unknown','잘 모르겠음']]){const item=add(duration,'option',label);item.value=value;}
 const observed=add(section,'fieldset');add(observed,'legend','직접 관찰한 내용');let observationInputs=[];
 const changeCategory=()=>{
  for(const input of observationInputs)input.parentNode.remove();observationInputs=[];
  for(const text of PROMPTS[category.value]??[]){const label=add(observed,'label',text),input=add(label,'input');input.type='checkbox';input.value=text;observationInputs.push(input);}
 };
 category.addEventListener('change',changeCategory);
 const notes=add(add(section,'label','추가 메모'),'textarea');notes.maxLength=1000;notes.setAttribute('data-photo-field','notes');
 const answers=()=>({category:category.value,duration:duration.value,notes:notes.value,observations:observationInputs.filter(x=>x.checked).map(x=>x.value)});
 if(separateConsent){
  holder.append(section);
  return Object.freeze({connected:true,readQuestionnaire:()=>questionnaire(answers()),dispose(){category.removeEventListener('change',changeCategory);section.remove();}});
 }
 add(section,'p',noticeText);
 const confirmed=add(add(section,'label','제공된 안내를 읽고 사진·문진을 선택 병원에 전달하는 데 동의합니다.'),'input');confirmed.type='checkbox';
 const disclosure=add(add(section,'label','병원이 공개한 수동 답변을 내 접수 내역에서 확인하는 데 동의합니다.'),'input');disclosure.type='checkbox';
 let disposed=false;
 const read=createBasicPhotoFieldReader({enabled:true,noticeVersion,readQuestionnaire:answers,readConsent:()=>({confirmed:confirmed.checked===true,noticeVersion,replyDisclosure:disclosure.checked===true})});
 holder.append(section);
 return Object.freeze({connected:true,readFields(){if(disposed)fail('BASIC_PHOTO_FIELDS_DISPOSED');return read();},dispose(){if(disposed)return;disposed=true;category.removeEventListener('change',changeCategory);section.remove();}});
}
