// Fixed requests only. Current server identity and scope remain authoritative.
import {WORKSPACE_FILE_TYPES,workspaceMimeType} from '../network-workspace/media.mjs?v=20261124-workspace2';
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const fail=()=>{throw Object.assign(Error('등록할 내용과 선택한 공간을 확인해 주세요.'),{status:400,code:'NETWORK_INVALID_INPUT'});};
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,keys)=>{if(!object(x)||Object.keys(x).some(k=>!keys.includes(k)))fail();};
const id=x=>{if(typeof x!=='string'||!UUID.test(x))fail();return x.toLowerCase();};
const str=(x,max,empty=false)=>{if(typeof x!=='string'||[...x.trim()].length>max||!empty&&!x.trim()||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(x))fail();return x.trim();};
const int=(x,min=1,max=1e9)=>{if(!Number.isSafeInteger(x)||x<min||x>max)fail();return x;};
const bool=x=>{if(typeof x!=='boolean')fail();return x;};
const choice=(x,values)=>{if(!values.includes(x))fail();return x;};
const opt=(p,k,fn)=>p[k]===undefined?{}:{[k]:fn(p[k])};
const nullable=(p,k,fn=id)=>p[k]===undefined?{}:{[k]:p[k]===null?null:fn(p[k])};
const req=p=>({requestId:id(p.requestId)});
const cur=p=>p.cursor===undefined||p.cursor===null?{}:{cursor:id(p.cursor)};
const eventCursor=x=>{if(typeof x!=='string'||!/^[1-9][0-9]{0,18}$/.test(x)||BigInt(x)>9223372036854775807n)fail();return x;};
const ids=(x,max)=>{if(!Array.isArray(x)||x.length>max)fail();const values=x.map(id);if(new Set(values).size!==values.length)fail();return values;};
const tags=x=>{if(!Array.isArray(x)||x.length>12)fail();return [...new Set(x.map(t=>str(t,50)))];};
const https=x=>{const text=str(x,2048,true);if(!text)return text;let u;try{u=new URL(text);}catch{fail();}if(u.protocol!=='https:'||u.username||u.password)fail();return u.href;};
const filename=x=>{const text=str(x,180);if(/[\r\n\t\\/\u202a-\u202e\u2066-\u2069]/.test(text))fail();return text;};
const scopeKeys=['scope','enterpriseId','roomId'];
function scope(p){const s=choice(p.scope,['PERSONAL','ENTERPRISE','GROUP']);if(s==='PERSONAL'&&('enterpriseId'in p||'roomId'in p)||s==='ENTERPRISE'&&'roomId'in p||s==='GROUP'&&'enterpriseId'in p)fail();return {scope:s,...(s==='ENTERPRISE'?{enterpriseId:id(p.enterpriseId)}:s==='GROUP'?{roomId:id(p.roomId)}:{})};}
const CARD_FIELDS=['displayName','title','organizationName','phone','email','websiteUrl','bio','region','products','avatarAssetId'];
const CONTACT_TEXT={name:120,organizationName:160,phone:40,email:254,region:80,notes:5000};
const CONTACT_IDS=['personId','hospitalId','linkedEnterpriseId','assignedPersonId'];
const CASE_KINDS=['PRODUCT','QUOTE','CAMPAIGN','AFTER_SALES','ORDER','SAMPLE','DEMO'];
function contactFields(p){let result={name:str(p.name,120),productTags:tags(p.productTags??[])};for(const[k,n]of Object.entries(CONTACT_TEXT))if(k!=='name')Object.assign(result,opt(p,k,x=>str(x,n,true)));for(const k of CONTACT_IDS)Object.assign(result,nullable(p,k));return result;}
export const NETWORK_ADMIN_OPERATIONS=['admin_workspace_metrics','admin_case_list','admin_case_detail','admin_case_update'];
export function networkMembershipPayload(operation,p={}){
 if(['workspace_overview','room_index','card_list','admin_workspace_metrics'].includes(operation)){exact(p,[]);return {};}
 if(operation==='room_scopes'){exact(p,['roomIds']);return {roomIds:ids(p.roomIds,60)};}
 if(operation==='room_readers'){exact(p,['roomId']);return {roomId:id(p.roomId)};}
 if(operation==='group_update'){exact(p,['requestId','roomId','expectedVersion','name','description','photoAssetId']);return {...req(p),roomId:id(p.roomId),expectedVersion:int(p.expectedVersion),name:str(p.name,80),description:str(p.description??'',1000,true),...nullable(p,'photoAssetId')};}
 if(operation==='library_scope_authorize'){exact(p,scopeKeys);return scope(p);}
 if(operation==='library_asset_create'){
  exact(p,['requestId',...scopeKeys,'name','mimeType','size','kind']);if(!Object.hasOwn(WORKSPACE_FILE_TYPES,p.mimeType)||p.kind!==WORKSPACE_FILE_TYPES[p.mimeType][0])fail();
  return {...req(p),...scope(p),name:filename(p.name),mimeType:p.mimeType,size:int(p.size,1,WORKSPACE_FILE_TYPES[p.mimeType][1]*1048576),kind:p.kind};
 }
 if(operation==='library_asset_authorize'){exact(p,['assetId','mode','shareId']);if(p.mode==='UPLOAD'&&p.shareId!==undefined)fail();return {assetId:id(p.assetId),mode:choice(p.mode,['UPLOAD','READ']),...opt(p,'shareId',id)};}
 if(operation==='card_save'){
  exact(p,['requestId','cardId','owner','enterpriseId','expectedVersion','fields','publicFields']);exact(p.fields,CARD_FIELDS);if((p.cardId===undefined)!==(p.expectedVersion===undefined))fail();
  const fields={};for(const k of CARD_FIELDS){if(p.fields[k]===undefined)continue;fields[k]=k==='avatarAssetId'?(p.fields[k]===null?null:id(p.fields[k])):k==='websiteUrl'?https(p.fields[k]):str(p.fields[k],({phone:40,email:254,bio:2000,products:1000})[k]||160,true);}
  const publicKeys=[...CARD_FIELDS,'recommendation'];
  if(!Array.isArray(p.publicFields)||p.publicFields.length>publicKeys.length||p.publicFields.some(k=>!publicKeys.includes(k))||new Set(p.publicFields).size!==p.publicFields.length)fail();
  const owner=choice(p.owner,['PERSONAL','ENTERPRISE']);if(owner==='ENTERPRISE'&&!p.enterpriseId)fail();return {...req(p),owner,...opt(p,'cardId',id),...opt(p,'enterpriseId',id),...opt(p,'expectedVersion',int),fields,publicFields:[...p.publicFields]};
 }
 if(operation==='card_publish'){exact(p,['requestId','cardId','expectedVersion','publish']);return {...req(p),cardId:id(p.cardId),expectedVersion:int(p.expectedVersion),publish:bool(p.publish)};}
 if(operation==='card_favorite_set'){exact(p,['requestId','cardId','saved']);return {...req(p),cardId:id(p.cardId),saved:bool(p.saved)};}
 if(operation==='card_favorites'){exact(p,['cursor','search']);return {...cur(p),...opt(p,'search',x=>str(x,100,true))};}
 if(operation==='professional_invite_create'){
  const keys=['targetPersonId','targetCardId','enterpriseId','targetEnterpriseId','hospitalId','targetHospitalId'];exact(p,['requestId',...keys,'message']);if(p.targetPersonId&&p.targetCardId)fail();let out=req(p);for(const k of keys)Object.assign(out,opt(p,k,id));return {...out,...opt(p,'message',x=>str(x,500,true))};
 }
 if(operation==='professional_invite_list'){exact(p,['direction','status','cursor']);return {direction:choice(p.direction,['SENT','RECEIVED']),...opt(p,'status',x=>choice(x,['ALL','PENDING','ACCEPTED','DECLINED','CANCELLED','EXPIRED'])),...cur(p)};}
 if(operation==='professional_invite_accept'){exact(p,['requestId','invitationId','inviteToken']);if((p.invitationId===undefined)===(p.inviteToken===undefined))fail();let out=req(p);if(p.invitationId!==undefined)out.invitationId=id(p.invitationId);else{if(typeof p.inviteToken!=='string'||!/^[a-f0-9]{64}$/.test(p.inviteToken))fail();out.inviteToken=p.inviteToken;}return out;}
 if(['professional_invite_decline','professional_invite_cancel'].includes(operation)){exact(p,['requestId','invitationId']);return {...req(p),invitationId:id(p.invitationId)};}
 if(operation==='crm_list'){exact(p,['enterpriseId','search','region','productTag','status','cursor']);return {enterpriseId:id(p.enterpriseId),...opt(p,'search',x=>str(x,100,true)),...opt(p,'region',x=>str(x,80,true)),...opt(p,'productTag',x=>str(x,50,true)),...opt(p,'status',x=>choice(x,['ACTIVE','ARCHIVED','ALL'])),...cur(p)};}
 if(operation==='crm_contact_candidates'){exact(p,['enterpriseId','phone','email','organizationName']);return {enterpriseId:id(p.enterpriseId),...opt(p,'phone',x=>str(x,40,true)),...opt(p,'email',x=>str(x,254,true)),...opt(p,'organizationName',x=>str(x,160,true))};}
 if(operation==='crm_contact_save'){exact(p,['requestId','enterpriseId','contactId','expectedVersion',...Object.keys(CONTACT_TEXT),'productTags',...CONTACT_IDS]);if((p.contactId===undefined)!==(p.expectedVersion===undefined))fail();return {...req(p),enterpriseId:id(p.enterpriseId),...opt(p,'contactId',id),...opt(p,'expectedVersion',int),...contactFields(p)};}
 if(operation==='crm_contact_archive'){exact(p,['requestId','enterpriseId','contactId','expectedVersion','archive']);return {...req(p),enterpriseId:id(p.enterpriseId),contactId:id(p.contactId),expectedVersion:int(p.expectedVersion),archive:bool(p.archive)};}
 if(operation==='crm_contact_detail'){exact(p,['enterpriseId','contactId','eventCursor']);return {enterpriseId:id(p.enterpriseId),contactId:id(p.contactId),...opt(p,'eventCursor',eventCursor)};}
 if(operation==='crm_import_preview'){
  exact(p,['requestId','enterpriseId','rows']);if(!Array.isArray(p.rows)||!p.rows.length||p.rows.length>100)fail();const rows=p.rows.map(row=>{exact(row,[...Object.keys(CONTACT_TEXT),'productTags']);return contactFields(row);});return {...req(p),enterpriseId:id(p.enterpriseId),rows};
 }
 if(operation==='crm_import_commit'){
  exact(p,['requestId','enterpriseId','previewId','selections']);let out={...req(p),enterpriseId:id(p.enterpriseId),previewId:id(p.previewId)};
  if(p.selections!==undefined){if(!Array.isArray(p.selections)||p.selections.length>100)fail();const seen=new Set();out.selections=p.selections.map(row=>{exact(row,['index',...CONTACT_IDS]);const index=int(row.index,0,99);if(seen.has(index))fail();seen.add(index);const result={index};for(const k of CONTACT_IDS)Object.assign(result,nullable(row,k));return result;});}return out;
 }
 if(operation==='library_list'){exact(p,[...scopeKeys,'folderId','assetId','search','tag','cursor']);return {...scope(p),...nullable(p,'folderId'),...opt(p,'assetId',id),...opt(p,'search',x=>str(x,100,true)),...opt(p,'tag',x=>str(x,50,true)),...cur(p)};}
 if(operation==='library_folder_save'){exact(p,['requestId',...scopeKeys,'folderId','name','parentId']);return {...req(p),...scope(p),...opt(p,'folderId',id),name:str(p.name,80),...nullable(p,'parentId')};}
 if(operation==='library_item_save'){exact(p,['requestId','itemId','assetId','title','description','folderId','tags']);return {...req(p),...opt(p,'itemId',id),assetId:id(p.assetId),...opt(p,'title',x=>str(x,180,true)),...opt(p,'description',x=>str(x,2000,true)),...nullable(p,'folderId'),tags:tags(p.tags??[])};}
 if(operation==='library_item_archive'){exact(p,['requestId','itemId','archive']);return {...req(p),itemId:id(p.itemId),archive:bool(p.archive)};}
 if(operation==='library_share_create'){exact(p,['requestId','itemId','roomId']);return {...req(p),itemId:id(p.itemId),roomId:id(p.roomId)};}
 if(operation==='library_share_revoke'){exact(p,['requestId','shareId']);return {...req(p),shareId:id(p.shareId)};}
 if(operation==='library_share_list'){exact(p,['itemId','cursor']);return {itemId:id(p.itemId),...cur(p)};}
 if(operation==='library_refs_authorize'){exact(p,['roomId','shareIds','action']);return {roomId:id(p.roomId),shareIds:ids(p.shareIds,100),action:choice(p.action,['READ','WRITE'])};}
 if(['case_list','admin_case_list'].includes(operation)){exact(p,['enterpriseId','search','status','kind','assigneePersonId','cursor']);return {...opt(p,'enterpriseId',id),...opt(p,'search',x=>str(x,100,true)),...opt(p,'status',x=>choice(x,['OPEN','IN_PROGRESS','RESOLVED','CLOSED'])),...opt(p,'kind',x=>choice(x,CASE_KINDS)),...opt(p,'assigneePersonId',id),...cur(p)};}
 if(['case_detail','admin_case_detail'].includes(operation)){exact(p,['inquiryId','eventCursor']);return {inquiryId:id(p.inquiryId),...opt(p,'eventCursor',eventCursor)};}
 if(['case_update','admin_case_update'].includes(operation)){exact(p,['requestId','inquiryId','expectedVersion','status','assignedPersonId','reason']);return {...req(p),inquiryId:id(p.inquiryId),expectedVersion:int(p.expectedVersion),...opt(p,'status',x=>choice(x,['OPEN','IN_PROGRESS','RESOLVED','CLOSED'])),...nullable(p,'assignedPersonId'),reason:str(p.reason,1000)};}
 if(operation==='case_link_files'){exact(p,['requestId','inquiryId','itemIds']);return {...req(p),inquiryId:id(p.inquiryId),itemIds:ids(p.itemIds,10)};}
 if(operation==='case_unlink_file'){exact(p,['requestId','inquiryId','shareId']);return {...req(p),inquiryId:id(p.inquiryId),shareId:id(p.shareId)};}
 return undefined;
}
export function workspaceMediaRequestSpec(operation,p={}){
 if(operation==='workspace_media_usage'){exact(p,scopeKeys);return {path:'/api/workspace/media/usage',method:'POST',json:scope(p)};}
 if(operation==='workspace_media_upload'){
  exact(p,['id','file']);const assetId=id(p.id),file=p.file;if(!(file instanceof Blob)||!file.size)fail();const type=workspaceMimeType(file);if(!Object.hasOwn(WORKSPACE_FILE_TYPES,type)||file.size>WORKSPACE_FILE_TYPES[type][1]*1048576)fail();return {path:'/api/workspace/media/'+assetId,method:'POST',body:file,headers:{'content-type':type,'x-media-bytes':String(file.size)}};
 }
 if(operation==='workspace_media_download'){exact(p,['id','shareId']);const share=opt(p,'shareId',id);return {path:'/api/workspace/media/'+id(p.id)+(share.shareId?'?'+new URLSearchParams(share):''),method:'GET',blob:true};}
 return undefined;
}
