const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const KEY=/^(ROOM|CARD|ENTERPRISE|PRODUCT|CAMPAIGN|FILE|EVENT|JOB|CASE|SUPPORT|SUPPORT_COMPANY|INVITE|HOSPITAL_TASK|HOSPITAL_NOTE|DEMAND|VET_POST|VET_PROFILE|ASSOCIATION|SALES|CONTACT):[a-f0-9-]{36}(?::[a-f0-9-]{36})?$/;
export const HUB_KINDS=['ROOM','CARD','ENTERPRISE','PRODUCT','CAMPAIGN','FILE','EVENT','JOB','CASE','SUPPORT','SUPPORT_COMPANY','INVITE','HOSPITAL_TASK','HOSPITAL_NOTE','DEMAND','VET_POST','VET_PROFILE','ASSOCIATION','SALES','CONTACT'];
export const HUB_SHORTCUTS=['today','notifications','search','saved','assistant','chat','events','jobs','files','card','support','hospital-work','hospital-demand','vet-network','enterprise-sales','crm'];
export const PRODUCTIVITY_OPERATIONS=['hub_context','hub_list','hub_read','hub_save_set','hub_preferences_save'];
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const fail=()=>{throw Object.assign(Error('선택한 업무와 입력 내용을 확인해 주세요.'),{status:400,code:'HUB_INVALID_INPUT'});};
function exact(p,allowed,required=[]){if(!object(p)||Object.keys(p).some(k=>!allowed.includes(k))||required.some(k=>!Object.hasOwn(p,k)))fail();}
function key(v){if(typeof v!=='string'||!KEY.test(v)||v.split(':').slice(1).some(id=>!UUID.test(id)))fail();return v;}
export function productivityMembershipPayload(op,p={}){
 if(!PRODUCTIVITY_OPERATIONS.includes(op))return undefined;
 if(op==='hub_context'){exact(p,[]);return {};}
 if(op==='hub_list'){
  exact(p,['view','query','kind','cursor','unreadOnly'],['view']);if(!['today','notifications','search','saved'].includes(p.view))fail();
  const out={view:p.view};if(p.query!==undefined){if(typeof p.query!=='string'||[...p.query.trim()].length>100||/[\u0000-\u001f]/.test(p.query))fail();out.query=p.query.trim();}if(p.view==='search'&&[...(out.query||'')].length<2)fail();
  if(p.kind!==undefined){if(!HUB_KINDS.includes(p.kind))fail();out.kind=p.kind;}if(p.unreadOnly!==undefined){if(typeof p.unreadOnly!=='boolean')fail();out.unreadOnly=p.unreadOnly;}
  if(p.cursor!==undefined){exact(p.cursor,['at','key'],['at','key']);if(typeof p.cursor.at!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(p.cursor.at)||!Number.isFinite(Date.parse(p.cursor.at)))fail();out.cursor={at:p.cursor.at,key:key(p.cursor.key)};}
  return out;
 }
 if(!UUID.test(p?.requestId||''))fail();
 if(op==='hub_read'){exact(p,['requestId','items'],['requestId','items']);if(!Array.isArray(p.items)||p.items.length>50)fail();return{requestId:p.requestId,items:p.items.map(x=>{exact(x,['key','stamp'],['key','stamp']);if(typeof x.stamp!=='string'||!/^[a-f0-9]{32}$/.test(x.stamp))fail();return{key:key(x.key),stamp:x.stamp};})};}
 if(op==='hub_save_set'){exact(p,['requestId','key','saved'],['requestId','key','saved']);if(typeof p.saved!=='boolean')fail();return{requestId:p.requestId,key:key(p.key),saved:p.saved};}
 exact(p,['requestId','shortcuts','expectedVersion'],['requestId','shortcuts','expectedVersion']);if(!Number.isSafeInteger(p.expectedVersion)||p.expectedVersion<0||!Array.isArray(p.shortcuts)||p.shortcuts.length>12||new Set(p.shortcuts).size!==p.shortcuts.length||p.shortcuts.some(x=>!HUB_SHORTCUTS.includes(x)))fail();return{requestId:p.requestId,shortcuts:[...p.shortcuts],expectedVersion:p.expectedVersion};
}
