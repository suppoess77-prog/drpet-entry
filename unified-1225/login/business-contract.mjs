// Additive payload allowlist. Authorization remains in current server membership/reviewer checks.
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const BUSINESS_CAPABILITIES=['PRODUCT_INQUIRY_DIRECT','QUOTE_DIRECT','NEW_CHAT','CAMPAIGN_EVERGREEN','CAMPAIGN_TIMED','GROUP_BUY','ADVERTISING','PRIORITY_LISTING','INFLUENCER','SPONSOR'];
export const BUSINESS_ADMIN_OPERATIONS=['admin_campaign_list','admin_campaign_decide','admin_inquiry_list','admin_inquiry_detail','admin_inquiry_reply','admin_inquiry_route','admin_member_list','admin_member_detail','admin_member_chat','admin_member_note','admin_capability_list','admin_capability_grant','admin_capability_revoke','admin_referral_metrics'];
const TYPES={'image/jpeg':['IMAGE',10485760],'image/png':['IMAGE',10485760],'image/webp':['IMAGE',10485760],'image/gif':['IMAGE',10485760],'video/mp4':['VIDEO',31457280],'video/webm':['VIDEO',31457280],'application/pdf':['PDF',20971520]};
const fail=()=>{throw Object.assign(Error('기업·회원 요청 내용을 확인해 주세요.'),{status:400,code:'COMMUNITY_INVALID_INPUT'});};
const exact=(p,keys)=>{if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!keys.includes(k)))fail();};
const uuid=v=>{if(!UUID.test(v||''))fail();return v.toLowerCase();};
const choice=(v,choices)=>{if(!choices.includes(v))fail();return v;};
const txt=(v,max,empty=false)=>{if(typeof v!=='string'||[...v].length>max||(!empty&&!v.trim())||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(v))fail();return v.trim();};
const filename=v=>{const value=txt(v,180);if(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069/\\]/u.test(value))fail();return value;};
const integer=(v,min=1,max=1000000)=>{if(!Number.isSafeInteger(v)||v<min||v>max)fail();return v;};
const boolean=v=>{if(typeof v!=='boolean')fail();return v;};
const req=p=>({requestId:uuid(p.requestId)}),cur=p=>p.cursor===undefined?{}:{cursor:uuid(p.cursor)};
const optional=(p,key,parse)=>p[key]===undefined?{}:{[key]:parse(p[key])};
const date=v=>{if(typeof v!=='string'||!/^\d{4}-\d\d-\d\dT/.test(v)||!Number.isFinite(Date.parse(v)))fail();return new Date(v).toISOString();};
const https=v=>{if(v==='')return '';txt(v,2048);let url;try{url=new URL(v);}catch{fail();}if(url.protocol!=='https:'||url.username||url.password||/[\u0000-\u0020]/u.test(v))fail();return v;};
const ent=p=>({enterpriseId:uuid(p.enterpriseId)});
export function businessMedia(value){
 if(!Array.isArray(value)||value.length>16)fail();const seen=new Set(),counts={IMAGE:0,VIDEO:0,PDF:0},roles={};
 const result=value.map(item=>{exact(item,['assetId','kind','role','name','alt']);const assetId=uuid(item.assetId),kind=choice(item.kind,['IMAGE','VIDEO','PDF']),role=choice(item.role,['LOGO','COVER','PRODUCT','VIDEO','CATALOG']);if(seen.has(assetId)||kind==='IMAGE'&&!['LOGO','COVER','PRODUCT'].includes(role)||kind==='VIDEO'&&role!=='VIDEO'||kind==='PDF'&&role!=='CATALOG')fail();seen.add(assetId);counts[kind]++;roles[role]=(roles[role]||0)+1;if(['LOGO','COVER'].includes(role)&&roles[role]>1)fail();return {assetId,kind,role,name:filename(item.name),alt:txt(item.alt??'',300,true)};});
 if(counts.IMAGE>12||counts.VIDEO>1||counts.PDF>3)fail();return result;
}
export function businessMembershipPayload(operation,p={}){
 if(operation==='enterprise_profile_save'){
  exact(p,['requestId','enterpriseId','displayName','summary','products','websiteUrl','contactUrl','category','managerName','publicPhone','shopUrl','media']);
  const output={...req(p),...ent(p),displayName:txt(p.displayName,120),summary:txt(p.summary,2000,true),products:txt(p.products,2000,true)};
  for(const key of ['websiteUrl','contactUrl','shopUrl'])Object.assign(output,optional(p,key,https));for(const [key,max]of [['category',80],['managerName',80],['publicPhone',40]])Object.assign(output,optional(p,key,v=>txt(v,max,true)));Object.assign(output,optional(p,'media',businessMedia));return output;
 }
 if(operation==='enterprise_asset_create'){exact(p,['requestId','enterpriseId','name','mimeType','size','kind']);if(!TYPES[p.mimeType]||p.kind!==TYPES[p.mimeType][0])fail();return {...req(p),...ent(p),name:filename(p.name),mimeType:p.mimeType,kind:p.kind,size:integer(p.size,1,TYPES[p.mimeType][1])};}
 if(operation==='enterprise_asset_authorize'){exact(p,['assetId','mode']);return {assetId:uuid(p.assetId),mode:choice(p.mode,['UPLOAD','READ'])};}
 if(['network_overview','enterprise_favorites','network_referral_metrics'].includes(operation)){exact(p,[]);return {};}
 if(operation==='network_campaign_alerts'){exact(p,['cursor']);return cur(p);}
 if(operation==='network_campaign_alert_read'){exact(p,['requestId','campaignId','expectedVersion']);return {...req(p),campaignId:uuid(p.campaignId),expectedVersion:integer(p.expectedVersion,1,1e9)};}
 if(operation==='admin_referral_metrics'){exact(p,['personId']);return optional(p,'personId',uuid);}
 if(operation==='network_referral_link'){exact(p,['requestId']);return req(p);}
 if(operation==='enterprise_inquiry_target'){exact(p,['enterpriseId','productId','campaignId']);return {...ent(p),...optional(p,'productId',uuid),...optional(p,'campaignId',uuid)};}
 if(operation==='inquiry_chat'){exact(p,['requestId','inquiryId']);return {...req(p),inquiryId:uuid(p.inquiryId)};}
 if(operation==='enterprise_workspace'){exact(p,['enterpriseId']);return ent(p);}
 if(operation==='connection_invite'){exact(p,['requestId','enterpriseId']);return {...req(p),...optional(p,'enterpriseId',uuid)};}
 if(['connection_preview','connection_accept'].includes(operation)){exact(p,operation==='connection_preview'?['inviteToken']:['requestId','inviteToken']);if(!/^[a-f0-9]{64}$/.test(p.inviteToken||''))fail();return {...(operation==='connection_accept'?req(p):{}),inviteToken:p.inviteToken};}
 if(operation==='enterprise_product_save'){
  exact(p,['requestId','enterpriseId','productId','expectedVersion','name','description','category','priceText','media','published']);
  if((p.productId===undefined)!==(p.expectedVersion===undefined))fail();
  return {...req(p),...ent(p),...optional(p,'productId',uuid),...optional(p,'expectedVersion',v=>integer(v,1,1e9)),name:txt(p.name,120),description:txt(p.description,5000,true),category:txt(p.category,80),priceText:txt(p.priceText??'',120,true),media:businessMedia(p.media??[]),published:boolean(p.published)};
 }
 if(operation==='enterprise_campaign_save'){
  exact(p,['requestId','enterpriseId','campaignId','expectedVersion','title','type','productId','description','benefits','startsAt','endsAt','capacity']);if((p.campaignId===undefined)!==(p.expectedVersion===undefined))fail();
  const out={...req(p),...ent(p),...optional(p,'campaignId',uuid),...optional(p,'expectedVersion',v=>integer(v,1,1e9)),title:txt(p.title,120),type:choice(p.type,['EVERGREEN','TIMED','SAMPLE','DISCOUNT','GROUP_BUY','INFLUENCER','SPONSOR']),description:txt(p.description,5000),benefits:txt(p.benefits,2000,true),...optional(p,'productId',uuid),...optional(p,'startsAt',date),...optional(p,'endsAt',date),...optional(p,'capacity',v=>integer(v,1,100000))};
  if(out.startsAt&&out.endsAt&&out.endsAt<=out.startsAt)fail();if(out.type==='TIMED'&&(!out.startsAt||!out.endsAt))fail();return out;
 }
 if(operation==='enterprise_campaign_submit'){exact(p,['requestId','enterpriseId','campaignId','expectedVersion']);return {...req(p),...ent(p),campaignId:uuid(p.campaignId),expectedVersion:integer(p.expectedVersion,1,1e9)};}
 if(operation==='enterprise_campaign_apply'){exact(p,['requestId','campaignId','message','quantity']);return {...req(p),campaignId:uuid(p.campaignId),...optional(p,'message',v=>txt(v,2000,true)),...optional(p,'quantity',v=>integer(v,1,10000))};}
 if(operation==='enterprise_campaign_applications'){exact(p,['enterpriseId','campaignId','cursor']);return {...optional(p,'enterpriseId',uuid),...optional(p,'campaignId',uuid),...cur(p)};}
 if(operation==='enterprise_campaign_application_update'){exact(p,['requestId','applicationId','status','reason']);return {...req(p),applicationId:uuid(p.applicationId),status:choice(p.status,['ACCEPTED','DECLINED','CANCELLED']),...optional(p,'reason',v=>txt(v,1000,true))};}
 if(operation==='admin_campaign_list'){exact(p,['status','cursor']);return {...optional(p,'status',v=>choice(v,['DRAFT','PENDING','APPROVED','REJECTED','ENDED','ALL'])),...cur(p)};}
 if(operation==='admin_campaign_decide'){exact(p,['requestId','campaignId','expectedVersion','decision','reason']);return {...req(p),campaignId:uuid(p.campaignId),expectedVersion:integer(p.expectedVersion,1,1e9),decision:choice(p.decision,['APPROVE','REJECT','END']),reason:txt(p.reason,1000)};}
 if(operation==='enterprise_favorite_set'){exact(p,['requestId','kind','targetId','saved']);return {...req(p),kind:choice(p.kind,['ENTERPRISE','PRODUCT','CAMPAIGN']),targetId:uuid(p.targetId),saved:boolean(p.saved)};}
 if(operation==='enterprise_event'){exact(p,['requestId','enterpriseId','productId','campaignId','event']);return {...req(p),...ent(p),...optional(p,'productId',uuid),...optional(p,'campaignId',uuid),event:choice(p.event,['VIEW','INQUIRY','CLICK'])};}
 if(operation==='enterprise_inquiry_create'){exact(p,['requestId','enterpriseId','productId','campaignId','kind','message']);return {...req(p),...ent(p),...optional(p,'productId',uuid),...optional(p,'campaignId',uuid),kind:choice(p.kind,['PRODUCT','QUOTE','CAMPAIGN','AFTER_SALES','ORDER','SAMPLE','DEMO']),message:txt(p.message,5000)};}
 if(operation==='inquiry_list'){exact(p,['enterpriseId','cursor']);return {...optional(p,'enterpriseId',uuid),...cur(p)};}
 if(['inquiry_detail','admin_inquiry_detail'].includes(operation)){exact(p,['inquiryId']);return {inquiryId:uuid(p.inquiryId)};}
 if(['inquiry_reply','admin_inquiry_reply'].includes(operation)){exact(p,['requestId','inquiryId','body']);return {...req(p),inquiryId:uuid(p.inquiryId),body:txt(p.body,5000)};}
 if(operation==='admin_inquiry_list'){exact(p,['status','cursor']);return {...optional(p,'status',v=>choice(v,['OPEN','RELEASED','IN_PROGRESS','CLOSED','ALL'])),...cur(p)};}
 if(operation==='admin_inquiry_route'){exact(p,['requestId','inquiryId','action','reason']);return {...req(p),inquiryId:uuid(p.inquiryId),action:choice(p.action,['RELEASE','HOLD','CLOSE']),reason:txt(p.reason,1000)};}
 if(operation==='admin_member_list'){exact(p,['search','kind','cursor']);return {...optional(p,'search',v=>txt(v,100,true)),...optional(p,'kind',v=>choice(v,['HOSPITAL','VET','ENTERPRISE','STAFF','ALL'])),...cur(p)};}
 if(['admin_member_detail','admin_member_chat'].includes(operation)){exact(p,operation==='admin_member_chat'?['requestId','personId']:['personId']);return {...(operation==='admin_member_chat'?req(p):{}),personId:uuid(p.personId)};}
 if(operation==='admin_member_note'){exact(p,['requestId','personId','body','tags','followupAt']);if(!Array.isArray(p.tags)||p.tags.length>10)fail();return {...req(p),personId:uuid(p.personId),body:txt(p.body,5000),tags:[...new Set(p.tags.map(v=>txt(v,40)))],...optional(p,'followupAt',date)};}
 if(operation==='admin_capability_list'){exact(p,['enterpriseId']);return optional(p,'enterpriseId',uuid);}
 if(operation==='admin_capability_grant'){exact(p,['requestId','enterpriseId','capability','expiresAt','reason','planLabel','feeKrw']);return {...req(p),...ent(p),capability:choice(p.capability,BUSINESS_CAPABILITIES),expiresAt:date(p.expiresAt),reason:txt(p.reason,1000),...optional(p,'planLabel',v=>txt(v,80,true)),...optional(p,'feeKrw',v=>integer(v,0,1e12))};}
 if(operation==='admin_capability_revoke'){exact(p,['requestId','grantId','reason']);return {...req(p),grantId:uuid(p.grantId),reason:txt(p.reason,1000)};}
 return undefined;
}
export function enterpriseMediaRequestSpec(operation,p={}){
 if(operation==='enterprise_media_upload'){
  exact(p,['id','file']);const id=uuid(p.id),file=p.file,type=file?.type?.split(';')[0].toLowerCase();if(!(file instanceof Blob)||!TYPES[type]||file.size<1||file.size>TYPES[type][1])fail();
  return {path:'/api/enterprise/media/'+id,method:'POST',body:file,headers:{'content-type':type,'x-media-bytes':String(file.size)}};
 }
 if(operation==='enterprise_media_download'){exact(p,['id']);return {path:'/api/enterprise/media/'+uuid(p.id),method:'GET',blob:true};}
 return undefined;
}
