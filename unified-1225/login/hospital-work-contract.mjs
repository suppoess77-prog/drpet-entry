// Payload validation only; current identity and hospital duties are checked by the server.
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const fields={
 hw_context:[],
 hw_task_list:['hospitalId','status','query','cursor','assignedToMe'],
 hw_task_detail:['taskId','eventCursor'],
 hw_task_save:['requestId','hospitalId','taskId','expectedVersion','title','description','assigneePersonId','dueAt','priority'],
 hw_task_state:['requestId','taskId','expectedVersion','status','reason'],
 hw_note_list:['hospitalId','category','query','cursor','archived'],
 hw_note_detail:['noteId','eventCursor'],
 hw_note_save:['requestId','hospitalId','noteId','expectedVersion','category','title','body','quantity','unit','checkAt'],
 hw_note_archive:['requestId','noteId','expectedVersion','archived','reason'],
 hw_demand_list:['view','query','cursor','status'],
 hw_demand_detail:['demandId'],
 hw_demand_save:['requestId','hospitalId','demandId','expectedVersion','title','publicSummary','categoryCode','unit','region','desiredAt'],
 hw_demand_publish:['requestId','demandId','expectedVersion','confirmPublicSummary'],
 hw_demand_join:['requestId','demandId','hospitalId','expectedVersion','quantity'],
 hw_demand_withdraw:['requestId','demandId','hospitalId','expectedVersion','reason'],
 hw_demand_submit:['requestId','demandId','expectedVersion'],
 hw_demand_close:['requestId','demandId','expectedVersion','reason']
};
export const HOSPITAL_WORK_OPERATIONS=Object.freeze(Object.keys(fields));
const fail=()=>{throw Object.assign(Error('병원 업무 요청 내용을 확인해 주세요.'),{status:400,code:'COMMUNITY_INVALID_INPUT'});};
const uuid=v=>{if(typeof v!=='string'||!UUID.test(v))fail();return v.toLowerCase();};
const text=(v,max,empty=false)=>{if(typeof v!=='string'||[...v].length>max||(!empty&&!v.trim())||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(v))fail();return v.trim();};
const num=(v,min=1,max=1e9)=>{if(!Number.isSafeInteger(v)||v<min||v>max)fail();return v;};
const bool=v=>{if(typeof v!=='boolean')fail();return v;};
const choice=(v,choices)=>{if(!choices.includes(v))fail();return v;};
const time=v=>{if(v===null)return null;if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(v)||!Number.isFinite(Date.parse(v)))fail();const [y,m,d]=v.slice(0,10).split('-').map(Number);if(m<1||m>12||d<1||d>new Date(Date.UTC(y,m,0)).getUTCDate())fail();return new Date(v).toISOString();};
const optional=(p,k,fn)=>p[k]===undefined?{}:{[k]:fn(p[k])};
const taskStatuses=['OPEN','IN_PROGRESS','DONE','CANCELLED','ARCHIVED'];
const noteCategories=['EQUIPMENT','INVENTORY','HANDOVER','GENERAL'];
const demandStatuses=['DRAFT','OPEN','SUBMITTED','CLOSED'];
const update=(p,k)=>{if((p[k]===undefined)!==(p.expectedVersion===undefined))fail();return {...optional(p,k,uuid),...optional(p,'expectedVersion',num)};};
export function hospitalWorkMembershipPayload(operation,p={}){
 if(!Object.hasOwn(fields,operation))return undefined;
 const allowed=fields[operation];if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!allowed.includes(k)))fail();
 let out={};for(const key of ['requestId','hospitalId','taskId','noteId','demandId','cursor'])if(p[key]!==undefined)out[key]=uuid(p[key]);
 for(const key of ['query','reason'])Object.assign(out,optional(p,key,v=>text(v,key==='query'?100:1000,true)));
 const mutation=allowed.includes('requestId');if(mutation)out.requestId=uuid(p.requestId);
 if(allowed.includes('hospitalId')&&operation!=='hw_demand_list')out.hospitalId=uuid(p.hospitalId);
 if(operation.endsWith('_save')){const id=operation==='hw_task_save'?'taskId':operation==='hw_note_save'?'noteId':'demandId';out={...out,...update(p,id)};}
 else if(allowed.includes('expectedVersion'))out.expectedVersion=num(p.expectedVersion);
 for(const key of ['taskId','noteId','demandId'])if(allowed.includes(key)&&!operation.endsWith('_save'))out[key]=uuid(p[key]);
 if(allowed.includes('eventCursor'))Object.assign(out,optional(p,'eventCursor',v=>{if(typeof v!=='string'||!/^[1-9][0-9]{0,17}$/.test(v))fail();return v;}));
 if(operation==='hw_task_list'){Object.assign(out,optional(p,'status',v=>choice(v,['ACTIVE','ALL',...taskStatuses])),optional(p,'assignedToMe',bool));}
 if(operation==='hw_task_save')Object.assign(out,{title:text(p.title,160)},optional(p,'description',v=>text(v,5000,true)),optional(p,'assigneePersonId',v=>v===null?null:uuid(v)),optional(p,'dueAt',time),optional(p,'priority',v=>choice(v,['NORMAL','HIGH'])));
 if(operation==='hw_task_state')out.status=choice(p.status,taskStatuses);
 if(operation==='hw_note_list')Object.assign(out,optional(p,'category',v=>choice(v,['ALL',...noteCategories])),optional(p,'archived',bool));
 if(operation==='hw_note_save')Object.assign(out,{title:text(p.title,160),body:text(p.body,10000),category:choice(p.category,noteCategories)},optional(p,'quantity',v=>v===null?null:num(v,0,1e9)),optional(p,'unit',v=>text(v,30,true)),optional(p,'checkAt',time));
 if(operation==='hw_note_archive')out.archived=bool(p.archived);
 if(operation==='hw_demand_list')Object.assign(out,optional(p,'view',v=>choice(v,['all','mine'])),optional(p,'status',v=>choice(v,['ALL',...demandStatuses])));
 if(operation==='hw_demand_save')Object.assign(out,{title:text(p.title,120),publicSummary:text(p.publicSummary,4000),categoryCode:choice(p.categoryCode,['MEDICAL_DEVICE','MEDICINE','NUTRITION','CARE','SERVICE','OTHER']),unit:text(p.unit,30)},optional(p,'region',v=>text(v,80,true)),optional(p,'desiredAt',time));
 if(operation==='hw_demand_publish'){if(p.confirmPublicSummary!==true)fail();out.confirmPublicSummary=true;}
 if(operation==='hw_demand_join')out.quantity=num(p.quantity,1,1e6);
 if(operation==='hw_demand_close')out.reason=text(p.reason,1000);
 return out;
}
