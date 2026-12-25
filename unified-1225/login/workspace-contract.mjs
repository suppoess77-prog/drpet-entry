const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const fail=()=>{throw Object.assign(Error('모임에 등록할 내용을 확인해 주세요.'),{status:400,code:'COMMUNITY_INVALID_INPUT'});};
function exact(value,keys){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!keys.includes(k)))fail();}
function string(value,max,{optional=false}={}){if(optional&&value===undefined)return '';if(typeof value!=='string')fail();const clean=value.trim();if((!optional&&!clean)||[...clean].length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(clean))fail();return clean;}
function uuid(value){if(!UUID.test(value||''))fail();return value.toLowerCase();}
function date(value,{optional=false}={}){if(optional&&(value===undefined||value===null||value===''))return null;if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))fail();return new Date(value).toISOString();}
export function safeExternalUrl(value){try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.hostname==='localhost'||/[\u0000-\u0020]/u.test(value))return null;return u.href;}catch{return null;}}
function url(value){if(value===undefined||value==='')return '';if(typeof value!=='string'||value.length>2048)fail();const normalized=safeExternalUrl(value);if(!normalized)fail();return normalized;}
export function workspaceCommandPayload(operation,payload){
  if(operation==='notice_create'){exact(payload,['title','body']);return {title:string(payload.title,120),body:string(payload.body,5000)};}
  if(['notice_archive','event_cancel','poll_close'].includes(operation)){exact(payload,['itemId','version']);if(!Number.isSafeInteger(payload.version)||payload.version<1)fail();return {itemId:uuid(payload.itemId),version:payload.version};}
  if(operation==='event_create'){
    exact(payload,['title','description','startsAt','endsAt','place','mapUrl','reservationUrl']);
    const startsAt=date(payload.startsAt),endsAt=date(payload.endsAt,{optional:true});if(endsAt&&Date.parse(endsAt)<=Date.parse(startsAt))fail();
    return {title:string(payload.title,120),description:string(payload.description,3000,{optional:true}),startsAt,...(endsAt?{endsAt}:{}),place:string(payload.place,300,{optional:true}),mapUrl:url(payload.mapUrl),reservationUrl:url(payload.reservationUrl)};
  }
  if(operation==='event_rsvp'){exact(payload,['itemId','response']);if(!['GOING','MAYBE','DECLINED','NONE'].includes(payload.response))fail();return {itemId:uuid(payload.itemId),response:payload.response};}
  if(operation==='poll_create'){
    exact(payload,['title','kind','options','closesAt']);if(!['GENERAL','MEAL'].includes(payload.kind)||!Array.isArray(payload.options)||payload.options.length<2||payload.options.length>10)fail();
    const options=payload.options.map(x=>string(x,120));if(new Set(options).size!==options.length)fail();const closesAt=date(payload.closesAt,{optional:true});
    return {title:string(payload.title,120),kind:payload.kind,options,...(closesAt?{closesAt}:{})};
  }
  if(operation==='poll_vote'){exact(payload,['itemId','optionId']);return {itemId:uuid(payload.itemId),optionId:uuid(payload.optionId)};}
  fail();
}
