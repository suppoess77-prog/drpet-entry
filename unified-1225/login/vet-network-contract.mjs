const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const VET_FIELDS=Object.freeze({GENERAL:'일반 진료',INTERNAL:'내과',SURGERY:'외과',REHAB:'재활',DENTAL:'치과',DERMATOLOGY:'피부',OPHTHALMOLOGY:'안과',IMAGING:'영상',EMERGENCY:'응급',EXOTIC:'특수동물',BEHAVIOR:'행동',MANAGEMENT:'병원 운영',OTHER:'기타'});
const schemas={vn_context:[],vn_profile_save:['requestId','expectedVersion','headline?','fields','region?','bio?','published'],vn_directory_list:['query?','field?','region?','cursor?'],vn_directory_detail:['personId'],vn_post_list:['query?','field?','roomId?','mine?','cursor?'],vn_post_detail:['postId','cursor?'],vn_post_save:['requestId','postId?','expectedVersion?','roomId?','field','title','body'],vn_post_state:['requestId','postId','expectedVersion','status'],vn_post_resolve:['requestId','postId','expectedVersion','replyId'],vn_reply_save:['requestId','postId','replyId?','expectedVersion?','body'],vn_reply_state:['requestId','postId','replyId','expectedVersion','status'],vn_report:['requestId','postId','replyId?','reason'],vn_association_list:['query?','cursor?'],vn_association_detail:['associationId'],vn_association_create:['requestId','name','description?','kind','websiteUrl?','listed','requestOfficial'],vn_association_save:['requestId','associationId?','expectedVersion?','roomId?','description?','kind','websiteUrl?','listed','requestOfficial'],admin_vn_association_list:['query?','status?','cursor?'],admin_vn_association_review:['requestId','associationId','expectedVersion','decision','reason'],admin_vn_reports:['status?','cursor?'],admin_vn_review:['requestId','reportId','decision','reason']};
export const VET_NETWORK_OPERATIONS=Object.freeze(Object.keys(schemas));
export const VET_NETWORK_ADMIN_OPERATIONS=Object.freeze(VET_NETWORK_OPERATIONS.filter(x=>x.startsWith('admin_')));
const fail=()=>{throw Object.assign(Error('수의사 네트워크의 입력 내용을 확인해 주세요.'),{code:'VN_INVALID_INPUT',status:400});};
const text=(v,n)=>{if(typeof v!=='string'||[...v].length>n||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v))fail();};
export function vetNetworkMembershipPayload(op,input={}){
 const schema=schemas[op];if(!schema)return undefined;
 if(!input||typeof input!=='object'||Array.isArray(input)||JSON.stringify(input).length>100000)fail();
 const allowed=schema.map(x=>x.replace(/\?$/,''));if(Object.keys(input).some(k=>!allowed.includes(k))||schema.some(k=>!k.endsWith('?')&&(input[k]===undefined||input[k]===null)))fail();
 for(const[k,v]of Object.entries(input)){
  if(v===undefined)continue;
  if(k.endsWith('Id')||k==='cursor'){if(typeof v!=='string'||!UUID.test(v))fail();}
  else if(['published','listed','requestOfficial','mine'].includes(k)){if(typeof v!=='boolean')fail();}
  else if(k==='expectedVersion'){if(!Number.isSafeInteger(v)||v<0||v>999999999)fail();}
  else if(k==='fields'){if(!Array.isArray(v)||v.length>8||new Set(v).size!==v.length||v.some(x=>!Object.hasOwn(VET_FIELDS,x)))fail();}
  else{const limit={name:80,title:160,body:10000,headline:120,region:100,bio:2000,query:100,field:40,description:op==='vn_association_create'?500:2000,websiteUrl:2048,reason:2000}[k]??40;text(v,limit);}
 }
 if(input.field&&!Object.hasOwn(VET_FIELDS,input.field))fail();
 if(input.websiteUrl){let u;try{u=new URL(input.websiteUrl);}catch{fail();}if(u.protocol!=='https:'||u.username||u.password||/[\r\n\t]/.test(input.websiteUrl))fail();}
 if(input.kind&&!['ASSOCIATION','ACADEMY','ALUMNI','REGIONAL','RESEARCH'].includes(input.kind))fail();
 if(op==='vn_post_save'&&((input.postId!==undefined)!==(input.expectedVersion!==undefined)||!input.title.trim()||!input.body.trim()))fail();
 if(op==='vn_reply_save'&&((input.replyId!==undefined)!==(input.expectedVersion!==undefined)||!input.body.trim()))fail();
 if(op==='vn_association_save'&&((input.associationId!==undefined)!==(input.expectedVersion!==undefined)||!input.associationId&&!input.roomId))fail();
 if(op==='vn_profile_save'&&input.published&&!input.fields.length)fail();
 if(op==='vn_post_state'&&!['OPEN','RESOLVED','ARCHIVED'].includes(input.status))fail();
 if(op==='vn_reply_state'&&!['ACTIVE','ARCHIVED'].includes(input.status))fail();
 if(op==='admin_vn_association_review'&&!['VERIFIED','DECLINED','REVOKED'].includes(input.decision))fail();
 if(op==='admin_vn_review'&&!['HIDE','RESTORE','DISMISS'].includes(input.decision))fail();
 if(input.reason!==undefined&&!input.reason.trim())fail();
 return JSON.parse(JSON.stringify(input));
}
