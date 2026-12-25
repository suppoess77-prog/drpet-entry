const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const schemas={
 es_context:[],es_staff_list:['enterpriseId','search?','cursor?'],
 es_activity_list:['enterpriseId','contactId?','assignedPersonId?','status?','view?','search?','cursor?','from?','to?'],
 es_activity_detail:['enterpriseId','activityId','eventCursor?'],
 es_activity_save:['requestId','enterpriseId','activityId?','expectedVersion?','contactId','kind','title','notes?','outcome?','status','assignedPersonId?','dueAt?','occurredAt?'],
 es_activity_archive:['requestId','enterpriseId','activityId','expectedVersion','archive'],
 es_metrics:['enterpriseId'],es_demand_summary:['enterpriseId'],
};
const fail=()=>{throw Object.assign(Error('기업·거래처와 입력한 업무 내용을 확인해 주세요.'),{status:400,code:'SALES_INVALID_REQUEST'});};
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const dates=new Set(['dueAt','occurredAt','from','to']),nullable=new Set(['assignedPersonId','dueAt','occurredAt','from','to','cursor']);
const textLimits={search:100,title:160,notes:5000,outcome:2000};
export const ENTERPRISE_SALES_OPERATIONS=Object.freeze(Object.keys(schemas));
export function enterpriseSalesMembershipPayload(op,p={}){
 const spec=schemas[op];if(!spec)return undefined;
 if(!object(p)||JSON.stringify(p).length>32768)fail();
 const keys=spec.map(k=>k.replace(/\?$/,''));
 if(Object.keys(p).some(k=>!keys.includes(k))||spec.some(k=>!k.endsWith('?')&&(p[k]===undefined||p[k]===null)))fail();
 for(const[k,v]of Object.entries(p)){
  if(v===undefined)continue;if(v===null){if(!nullable.has(k))fail();continue;}
  if(k.endsWith('Id')||k==='cursor'){if(typeof v!=='string'||!UUID.test(v))fail();}
  else if(k==='expectedVersion'){if(!Number.isSafeInteger(v)||v<1||v>999999999)fail();}
  else if(k==='archive'){if(typeof v!=='boolean')fail();}
  else if(k==='eventCursor'){if(typeof v!=='string'||!/^[1-9][0-9]{0,17}$/.test(v))fail();}
  else if(dates.has(k)){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(v)||!Number.isFinite(Date.parse(v))||Date.parse(v)<Date.parse('2000-01-01T00:00:00Z')||Date.parse(v)>Date.parse('2100-01-01T00:00:00Z'))fail();}
  else if(typeof v!=='string'||[...v].length>(textLimits[k]||40)||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v))fail();
 }
 if(p.kind&&!['CALL','VISIT','MEETING','FOLLOWUP','OTHER'].includes(p.kind))fail();
 if(p.status&&!['PLANNED','DONE','CANCELLED',...(op==='es_activity_list'?['ALL']:[])].includes(p.status))fail();
 if(p.view&&!['ACTIVE','ARCHIVED','ALL'].includes(p.view))fail();
 if(op==='es_activity_save'&&(!p.title.trim()||(p.activityId!==undefined)!==(p.expectedVersion!==undefined)))fail();
 if(p.from&&p.to&&Date.parse(p.to)<Date.parse(p.from))fail();
 return JSON.parse(JSON.stringify(p));
}
