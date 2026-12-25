export const STAFF_SITE_ROOT='/functions/v1/clinic-staff-site';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
const keys=(x,required,optional=[])=>x&&typeof x==='object'&&!Array.isArray(x)&&required.every(k=>Object.hasOwn(x,k))&&Object.keys(x).every(k=>[...required,...optional].includes(k));
const rev=x=>Number.isSafeInteger(x)&&x>=0&&x<2147483647;
const bad=()=>{throw new TypeError('INVALID_STAFF_SITE_PATH');};
function query(url,required,optional=[]){const names=[...url.searchParams.keys()];if(required.some(k=>url.searchParams.getAll(k).length!==1)||names.some(k=>!required.includes(k)&&!optional.includes(k)||url.searchParams.getAll(k).length!==1))bad();for(const key of names)if(key==='publication'?url.searchParams.get(key)!=='1':!uuid(url.searchParams.get(key)))bad();}
export function verifyStaffHomepageRequest(path,{method='GET',body,requestKey}={}){
  const u=new URL(path,'https://clgpzcjmchuingefjqfy.supabase.co');
  if(u.origin!=='https://clgpzcjmchuingefjqfy.supabase.co'||u.hash||requestKey!==undefined||!['GET','POST'].includes(method))bad();
  if(method==='GET'){
    if(body!==undefined)bad();
    if(u.pathname===STAFF_SITE_ROOT+'/site/context'){
      query(u,[],['hospitalId','roomId']);if(u.searchParams.has('hospitalId')!==u.searchParams.has('roomId'))bad();
    }else if(u.pathname===STAFF_SITE_ROOT+'/site')query(u,['hospitalId','roomId','approvalId'],['publication']);
    else if(u.pathname===STAFF_SITE_ROOT+'/delegations')query(u,['hospitalId','roomId']);
    else bad();return;
  }
  if(u.search)bad();
  if(u.pathname===STAFF_SITE_ROOT+'/site'){
    const common=['operation','approvalId','hospitalId','roomId','requestKey'];
    const fields={SAVE:['expectedRevision','content'],PUBLISH:['expectedRevision','confirmed'],WITHDRAW:['expectedRevision','confirmed'],RECONCILE_SAVE:[],RECONCILE_PUBLICATION:[]}[body?.operation];
    if(!fields||!keys(body,[...common,...fields])||!common.slice(1).every(k=>uuid(body[k])))bad();
    if(fields.includes('expectedRevision')&&!rev(body.expectedRevision))bad();
    if(fields.includes('confirmed')&&body.confirmed!==true)bad();
    if(body.operation==='SAVE'&&(!body.content||typeof body.content!=='object'||Array.isArray(body.content)||new TextEncoder().encode(JSON.stringify(body)).byteLength>34000))bad();
  }else if(u.pathname===STAFF_SITE_ROOT+'/delegations'){
    const common=['operation','hospitalId','roomId','requestKey'];
    const fields={GRANT:['personId','permissions','expiresAt','expectedApprovalId'],REVOKE:['approvalId']}[body?.operation];
    if(!fields||!keys(body,[...common,...fields],['reason'])||!common.slice(1).every(k=>uuid(body[k])))bad();
    if(body.reason!==undefined&&(typeof body.reason!=='string'||body.reason.length>500))bad();
    if(body.operation==='REVOKE'){if(!uuid(body.approvalId))bad();}
    else if(!uuid(body.personId)||body.expectedApprovalId!==null&&!uuid(body.expectedApprovalId)||!Array.isArray(body.permissions)||!body.permissions.length||body.permissions.length>2||new Set(body.permissions).size!==body.permissions.length||body.permissions.some(k=>!['PROFILE_EDIT','PROFILE_PUBLISH'].includes(k))||typeof body.expiresAt!=='string'||!Number.isFinite(Date.parse(body.expiresAt)))bad();
  }else bad();
}
