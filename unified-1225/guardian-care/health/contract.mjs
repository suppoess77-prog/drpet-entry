import {questionnaire} from './photo-contract-r2.mjs';
export const CLINIC_ROOT='/functions/v1/doctorpet-health02-clinic/api/health02/clinic-intake';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
const sha=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const keys=(x,names)=>object(x)&&Object.keys(x).sort().join()===names.slice().sort().join();
const rev=x=>Number.isSafeInteger(x)&&x>0&&x<2147483647;
const photo=p=>keys(p,['sha256','mimeType','byteSize'])&&sha(p.sha256)&&['image/jpeg','image/png'].includes(p.mimeType)&&Number.isSafeInteger(p.byteSize)&&p.byteSize>0&&p.byteSize<=1048576;
const bad=()=>{throw new TypeError('HEALTH02_REQUEST_CONTRACT_INVALID');};
function query(url,required,optional=[]){
  const names=[...url.searchParams.keys()];if(names.some(k=>!required.includes(k)&&!optional.includes(k))||required.some(k=>url.searchParams.getAll(k).length!==1)||names.some(k=>url.searchParams.getAll(k).length!==1))bad();
  for(const name of names){const value=url.searchParams.get(name);if(name==='role'){if(!['guardian','owner'].includes(value))bad();}else if(name==='limit'){if(!/^(?:[1-9]|[1-4][0-9]|50)$/.test(value))bad();}else if(!uuid(value))bad();}
}
export function verifyClinicRequest(path,{method='GET',body,requestKey}={}){
  const url=new URL(path,'https://mabvxdcpmfdzrqlgkxqn.supabase.co');
  if(url.origin!=='https://mabvxdcpmfdzrqlgkxqn.supabase.co'||url.hash||!url.pathname.startsWith(CLINIC_ROOT+'/'))bad();
  const action=url.pathname.slice(CLINIC_ROOT.length+1);
  const methods={context:'GET',admission:'POST',withdraw:'POST',preview:'POST',prepare:'POST',upload:'POST',submit:'POST',command:'POST',own:'GET',inbox:'GET',record:'GET',attachment:'GET'};
  if(methods[action]!==method)bad();
  if(method==='GET'&&(body!==undefined||requestKey!==undefined))bad();
  if(action==='context')query(url,[],['role','hospitalId','roomId']);
  else if(action==='admission'){
    query(url,[]);if(!keys(body,['hospitalId','petId','requestKey'])||!Object.values(body).every(uuid)||requestKey!==undefined)bad();
  }else if(action==='withdraw'){
    query(url,[]);if(!keys(body,['admissionId'])||!uuid(body.admissionId)||requestKey!==undefined)bad();
  }else if(['preview','prepare'].includes(action)){
    query(url,['admissionId']);
    const names=['hospitalId','petId','questionnaire','photo',...(action==='prepare'?['displayedManifestSha256','noticeSha256','accepted','replyDisclosure']:[])];
    if(!keys(body,names)||!uuid(body.hospitalId)||!uuid(body.petId)||!photo(body.photo)||requestKey!==undefined)bad();
    questionnaire(body.questionnaire);
    if(action==='prepare'&&(!sha(body.displayedManifestSha256)||!sha(body.noticeSha256)||body.accepted!==true||body.replyDisclosure!==true))bad();
  }else if(action==='upload'){
    query(url,['admissionId','intakeId','photoId']);
    if(!(body instanceof Blob)||!['image/jpeg','image/png'].includes(body.type)||body.size<1||body.size>1048576||requestKey!==undefined)bad();
  }else if(action==='submit'){
    query(url,['admissionId']);if(!keys(body,['intakeId'])||!uuid(body.intakeId)||!uuid(requestKey))bad();
  }else if(action==='command'){
    query(url,[]);if(!uuid(requestKey)||!uuid(body?.caseId)||!rev(body?.revision))bad();
    const extras={ACKNOWLEDGE:[],REPLY_DRAFT:['text'],REPLY_APPROVE:['replyId','reviewedText','confirmed'],REPLY_PUBLISH:['replyId','confirmed']}[body.type];
    if(!extras||!keys(body,['type','caseId','revision',...extras]))bad();
    if(extras.includes('replyId')&&(!uuid(body.replyId)||body.confirmed!==true))bad();
    for(const key of ['text','reviewedText'])if(extras.includes(key)&&(typeof body[key]!=='string'||!body[key].trim()||body[key].length>4000))bad();
  }else if(action==='own')query(url,[],['limit','beforeId']);
  else if(action==='inbox')query(url,['hospitalId','roomId'],['limit','beforeId']);
  else query(url,['caseId']);
  return {upload:action==='upload',blob:action==='attachment'};
}

const hashBytes=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',value)),b=>b.toString(16).padStart(2,'0')).join('');
export async function verifyHospitalNotice(value){
  if(typeof value?.noticeText!=='string'||!value.noticeText.trim()||value.noticeText.length>20000||!sha(value.noticeSha256)||
    await hashBytes(new TextEncoder().encode(value.noticeText))!==value.noticeSha256)bad();return value;
}

// Keeps the existing login owner and session lifetime; no bearer is exported.
export function createClinicClient(client){
  if(typeof client?.featureRequest!=='function')bad();
  async function call(action,{query:params={},method='GET',body,requestKey,signal}={}){
    const q=new URLSearchParams();for(const [key,value]of Object.entries(params))if(value!==undefined)q.set(key,String(value));
    const path=CLINIC_ROOT+'/'+action+(q.size?'?'+q:'');verifyClinicRequest(path,{method,body,requestKey});
    const response=await client.featureRequest('healthClinic',path,{method,body,requestKey,signal});
    if(action==='attachment'){if(!(response instanceof Blob)||!['image/jpeg','image/png'].includes(response.type)||response.size<1||response.size>1048576)bad();return response;}
    if(!object(response)||!Object.hasOwn(response,'data'))bad();return response.data;
  }
  return Object.freeze({
    context({role='guardian',hospitalId,roomId,signal}={}){return call('context',{query:{role,hospitalId,roomId},signal});},
    admit({hospitalId,petId,requestKey,signal}){return call('admission',{method:'POST',body:{hospitalId,petId,requestKey},signal});},
    withdraw({admissionId,signal}){return call('withdraw',{method:'POST',body:{admissionId},signal});},
    async preview({admissionId,petId,hospitalId,questionnaire:answers,file,signal}){
      if(!(file instanceof Blob)||!['image/jpeg','image/png'].includes(file.type)||file.size<1||file.size>1048576)throw Error('HEALTH02_PHOTO_FORMAT_OR_SIZE');
      signal?.throwIfAborted();const photo={sha256:await hashBytes(await file.arrayBuffer()),mimeType:file.type,byteSize:file.size};
      return call('preview',{method:'POST',query:{admissionId},body:{petId,hospitalId,questionnaire:answers,photo},signal});
    },
    prepare({admissionId,shown,accepted,replyDisclosure,signal}){
      const {petId,hospitalId,questionnaire,photo,manifestSha256,noticeSha256}=shown;
      return call('prepare',{method:'POST',query:{admissionId},body:{petId,hospitalId,questionnaire,photo,displayedManifestSha256:manifestSha256,noticeSha256,accepted,replyDisclosure},signal});
    },
    upload({admissionId,slot,file,signal}){return call('upload',{method:'POST',query:{admissionId,intakeId:slot.intakeId,photoId:slot.photoReservationId},body:file,signal});},
    submit({admissionId,intakeId,key,signal}){return call('submit',{method:'POST',query:{admissionId},body:{intakeId},requestKey:key,signal});},
    command({value,key,signal}){return call('command',{method:'POST',body:value,requestKey:key,signal});},
    own({beforeId,limit,signal}={}){return call('own',{query:{beforeId,limit},signal});},
    inbox({hospitalId,roomId,beforeId,limit,signal}={}){return call('inbox',{query:{hospitalId,roomId,beforeId,limit},signal});},
    record(caseId,{signal}={}){return call('record',{query:{caseId},signal});},
    attachment(caseId,{signal}={}){return call('attachment',{query:{caseId},signal});},
  });
}
