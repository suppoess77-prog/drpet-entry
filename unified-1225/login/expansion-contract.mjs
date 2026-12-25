// Fixed operations for organization work, shared boards and mediated support.
// The authenticated server derives every identity, organization and permission.
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const fail=()=>{throw Object.assign(Error('입력한 내용과 선택한 업무를 확인해 주세요.'),{status:400,code:'EXPANSION_INVALID_INPUT'});};
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const schemas={
 org_context:[],org_roster:['organizationId','search?','cursor?'],org_invite_create:['requestId','organizationId','title?','permissions','expiresInDays?','targetPersonId?'],
 org_invite_preview:['inviteToken'],org_invite_list:['organizationId','cursor?'],org_invite_cancel:['requestId','organizationId','invitationId'],
 org_invite_accept:['requestId','inviteToken','title?'],org_join_decide:['requestId','organizationId','joinId','expectedVersion','action','permissions','title?','reason?'],org_join_cancel:['requestId','joinId'],
 org_member_update:['requestId','organizationId','personId','expectedVersion','permissions','title?','reason'],org_member_revoke:['requestId','organizationId','personId','expectedVersion','reason'],org_audit:['organizationId','eventCursor?'],
 org_enroll_request:['requestId','inviteToken','displayName','title?','consent','consentVersion'],org_enroll_status:['cursor?'],org_enroll_cancel:['requestId','enrollmentId'],
 org_enroll_list:['organizationId','cursor?'],org_enroll_decide:['requestId','organizationId','enrollmentId','expectedVersion','action','permissions','reason?'],
 admin_org_enroll_list:['organizationId?','cursor?'],admin_org_enroll_decide:['requestId','enrollmentId','expectedVersion','action','reason'],
 admin_org_list:['search?','cursor?'],admin_org_roster:['organizationId','search?','cursor?'],admin_org_audit:['organizationId','eventCursor?'],admin_org_bootstrap:['requestId','organizationId','personId','expectedVersion','title?','reason'],
 board_context:[],board_list:['kind','view?','search?','category?','region?','from?','to?','cursor?','roomId?'],board_detail:['postId'],
 board_save:['requestId','postId?','expectedVersion?','kind','organizationId?','roomId?','audience','body','assetIds?'],
 board_submit:['requestId','postId','expectedVersion'],board_state:['requestId','postId','expectedVersion','action'],
 board_favorite_set:['requestId','postId','saved'],board_report:['requestId','postId','reason'],board_asset_authorize:['assetId','shareId'],
 admin_board_list:['kind?','status?','enterpriseId?','search?','cursor?','reported?'],admin_board_review:['requestId','postId','expectedVersion','action','reason'],
 admin_board_grant:['requestId','enterpriseId','postId?','capability','expiresAt','quota','feeKrw','planLabel','reason'],admin_board_revoke:['requestId','grantId','reason'],
 admin_board_grants:['enterpriseId?'],admin_board_limit:['requestId','personId','until','dailyLimit','reason'],admin_board_metrics:[],
 support_context:[],support_request_list:['view?','enterpriseId?','status?','query?','cursor?'],admin_support_request_list:['status?','query?','cursor?'],
 support_request_detail:['supportId','enterpriseId?','eventCursor?'],admin_support_request_detail:['supportId','eventCursor?'],
 support_request_save:['requestId','supportId?','expectedVersion?','subjectType','hospitalId?','title','description','categoryCode','legacyCategoryCode?','programType','needs','region?','desiredAt?'],
 support_request_submit:['requestId','supportId','expectedVersion'],support_request_cancel:['requestId','supportId','expectedVersion','reason'],
 admin_support_cancel:['requestId','supportId','expectedVersion','reason'],admin_support_enterprises:['query?','cursor?'],
 admin_support_review:['requestId','supportId','expectedVersion','decision','summary?','enterpriseIds?','reason'],
 admin_support_grant:['requestId','supportId','enterpriseId','capabilities','mode','feeKrw','startsAt?','expiresAt','reason'],
 admin_support_revoke:['requestId','grantId','reason'],support_proposal_save:['requestId','supportId','enterpriseId','proposalId?','expectedVersion?','title','description','quantity','period','possibleAt','activityConditions','executionConditions','productId?','campaignId?'],
 support_proposal_submit:['requestId','proposalId','expectedVersion'],support_proposal_choose:['requestId','proposalId','expectedVersion','accepted','reason'],
 admin_support_connect:['requestId','supportId','expectedVersion','proposalId','agentPersonId','reason'],support_chat:['requestId','supportId'],
 support_proposal_provided:['requestId','proposalId','expectedVersion','reason'],support_receipt:['requestId','supportId','expectedVersion','reason'],
 admin_support_complete:['requestId','supportId','expectedVersion','reason'],support_file_link:['requestId','supportId','proposalId?','enterpriseId?','itemIds'],
 support_file_unlink:['requestId','supportId','shareId','enterpriseId?'],admin_support_metrics:[],
};
const BODY_KEYS=new Set(['title','description','category','region','organizer','contactName','phone','email','officialUrl','detailUrl','applyUrl','onlineUrl','location','address','startAt','endAt','allDay','mode','audienceNote','feeLabel','applicationDeadline','seriesKey','employmentType','headcount','workHours','salary','qualifications','benefits','deadline','listingType']);
const PERMISSIONS=['TEAM_VIEW','TEAM_MANAGE','PROFILE_EDIT','PROFILE_PUBLISH','PRODUCTS_EDIT','CAMPAIGNS_EDIT','SERVICES_APPLY','CHAT_CONNECT','EVENTS_CREATE','EVENTS_PUBLISH','JOBS_CREATE','JOBS_PUBLISH','CRM_READ','CRM_EDIT','FILES_READ','FILES_EDIT','CASES_READ','CASES_REPLY','SUPPORT_READ','SUPPORT_REQUEST','SUPPORT_PROPOSE','WORK_READ','WORK_EDIT','WORK_ASSIGN','NOTEBOOK_READ','NOTEBOOK_EDIT'];
const nullableKeys=new Set(['organizationId','roomId','hospitalId','productId','campaignId','desiredAt','startsAt','cursor']);
const textLimits={title:160,description:6000,query:100,search:100,region:80,reason:1000,summary:3000,planLabel:160,quantity:3000,period:3000,possibleAt:3000,activityConditions:3000,executionConditions:3000,legacyCategoryCode:100};
const timestampKeys=new Set(['from','to','startsAt','expiresAt','desiredAt','until','startAt','endAt','applicationDeadline','deadline']);
function timestamp(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)&&Number.isFinite(Date.parse(value));}
function text(value,max=6000){if(typeof value!=='string'||[...value].length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))fail();return value;}
function url(value){text(value,2048);if(!value)return;let u;try{u=new URL(value);}catch{fail();}if(!['https:','http:'].includes(u.protocol)||u.username||u.password||/[\r\n\t]/.test(value))fail();}
function validateBody(value){
 if(!object(value)||Object.keys(value).some(key=>!BODY_KEYS.has(key)))fail();
 for(const [key,v]of Object.entries(value)){
  if(v===null&&['endAt','applicationDeadline','deadline'].includes(key))continue;
  if(key==='allDay'){if(typeof v!=='boolean')fail();}
  else if(key==='headcount'){if(!Number.isSafeInteger(v)||v<1||v>1000)fail();}
  else if(timestampKeys.has(key)){if(!timestamp(v))fail();}
  else if(key.endsWith('Url'))url(v);
  else text(v,({title:160,description:6000,region:80,organizer:160,contactName:100,phone:40,email:254,location:200,address:300,audienceNote:1000,feeLabel:300,seriesKey:80,workHours:2000,salary:2000,qualifications:2000,benefits:2000})[key]??100);
 }
 if(typeof value.title!=='string'||!value.title.trim())fail();
}
function array(value,max,fn){if(!Array.isArray(value)||value.length>max||new Set(value).size!==value.length)fail();for(const v of value)fn(v);}
function choice(value,values){if(!values.includes(value))fail();}
export const EXPANSION_OPERATIONS=Object.freeze(Object.keys(schemas));
export const EXPANSION_ADMIN_OPERATIONS=Object.freeze(EXPANSION_OPERATIONS.filter(op=>op.startsWith('admin_')));
export function expansionMembershipPayload(operation,payload={}){
 const definition=schemas[operation];if(!definition)return undefined;
 if(!object(payload))fail();
 const keys=definition.map(key=>key.replace(/\?$/,''));
 if(Object.keys(payload).some(key=>!keys.includes(key))||definition.some(key=>!key.endsWith('?')&&(payload[key]===undefined||payload[key]===null)))fail();
 if(JSON.stringify(payload).length>262144)fail();
 for(const [key,value]of Object.entries(payload)){
  if(value===undefined)continue;
  if(value===null){if(!nullableKeys.has(key))fail();continue;}
  if(key==='body'){validateBody(value);continue;}
  if(key.endsWith('Id')||key==='cursor'){if(typeof value!=='string'||!UUID.test(value))fail();}
  else if(['assetIds','itemIds','enterpriseIds'].includes(key))array(value,key==='enterpriseIds'?30:10,v=>{if(typeof v!=='string'||!UUID.test(v))fail();});
  else if(['saved','accepted','reported','consent'].includes(key)){if(typeof value!=='boolean')fail();}
  else if(['expectedVersion','quota','feeKrw','dailyLimit','expiresInDays'].includes(key)){if(!Number.isSafeInteger(value)||value<(key==='expectedVersion'&&!operation.includes('org_')?1:0)||value>1000000000000)fail();if(key==='expiresInDays'&&(value<1||value>30))fail();}
  else if(timestampKeys.has(key)){if(!timestamp(value))fail();}
  else if(key==='eventCursor'){if(typeof value!=='string'||!/^[1-9][0-9]{0,17}$/.test(value))fail();}
  else if(key==='audience')array(value,6,v=>choice(v,['HOSPITAL','VET','ENTERPRISE','STAFF','GUARDIAN','GROUP']));
  else if(key==='needs')array(value,6,v=>choice(v,['CONSULT','SAMPLE','DEMO','QUOTE','SPONSOR','OPERATIONS']));
  else if(key==='capabilities')array(value,3,v=>choice(v,['READ','PROPOSE','MATCH']));
  else if(key==='permissions')array(value,PERMISSIONS.length,v=>choice(v,PERMISSIONS));
  else if(key==='inviteToken'){if(typeof value!=='string'||!/^[a-f0-9]{48}$/.test(value))fail();}
  else text(value,textLimits[key]??100);
 }
 if(operation==='board_save'){
  choice(payload.kind,['EVENT','JOB']);if(!payload.audience.length)fail();
  if(payload.audience.includes('GROUP')&&(payload.audience.length!==1||!payload.roomId))fail();
  if((payload.postId!==undefined)!==(payload.expectedVersion!==undefined))fail();
  if(payload.kind==='EVENT'&&!timestamp(payload.body.startAt))fail();
  if(payload.kind==='JOB'){choice(payload.body.category,['VET','HOSPITAL_STAFF','ENTERPRISE']);if(payload.body.listingType!==undefined)choice(payload.body.listingType,['HIRING','SEEKING']);}
 }
 if(operation==='board_list')choice(payload.kind,['EVENT','JOB']);
 if(operation==='board_state')choice(payload.action,['CANCEL','CLOSE','DRAFT']);
 if(operation==='admin_board_review')choice(payload.action,['PUBLISH','HIDE','CLOSE']);
 if(operation==='admin_board_grant')choice(payload.capability,['EVENT_POST','JOB_POST','FEATURED_EVENT','FEATURED_JOB']);
 if(operation==='support_request_save'){
  text(payload.title,120);text(payload.description,5000);if(payload.legacyCategoryCode!==undefined)text(payload.legacyCategoryCode,80);choice(payload.subjectType,['PERSON','HOSPITAL']);if(payload.subjectType==='HOSPITAL'&&!payload.hospitalId||!payload.needs.length)fail();
  if((payload.supportId!==undefined)!==(payload.expectedVersion!==undefined))fail();
  choice(payload.categoryCode,['MEDICAL_DEVICE','MEDICINE','NUTRITION','CARE','SERVICE','OTHER']);
  choice(payload.programType,['PRODUCT_DEMO','PRODUCT_SAMPLE','SPONSORSHIP','HOSPITAL_PROMOTION','SOCIAL_CONTRIBUTION','OPERATING_ADVICE','QUOTE_COMPARISON','OTHER_SUPPORT']);
 }
 if(operation==='support_proposal_save'){text(payload.title,120);text(payload.description,3000);if((payload.proposalId!==undefined)!==(payload.expectedVersion!==undefined))fail();}
 if(operation==='admin_support_review')choice(payload.decision,['REVIEW','CHANGES_REQUESTED','REJECT']);
 if(operation==='admin_support_grant'){
  choice(payload.mode,['FREE','PAID']);if(!payload.capabilities.length||payload.mode==='FREE'&&payload.feeKrw!==0||payload.mode==='PAID'&&payload.feeKrw<=0)fail();
 }
 if(['org_join_decide','org_enroll_decide','admin_org_enroll_decide'].includes(operation))choice(payload.action,['APPROVE','DECLINE']);
 if(operation==='org_enroll_request'&&(payload.consent!==true||payload.consentVersion!=='STAFF_INVITE_20261124_1'))fail();
 return JSON.parse(JSON.stringify(payload));
}
