// Preserve an explicitly chosen company. Selection never substitutes for server authorization.
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function readEnterpriseSelection(search){
 const query=new URLSearchParams(search);
 if(!query.has('enterpriseId'))return null;
 if(query.getAll('enterpriseId').length!==1||!uuid.test(query.get('enterpriseId')||''))throw Error('기업 선택 정보를 확인하지 못했습니다. 기업방에서 다시 열어 주세요.');
 return query.get('enterpriseId').toLowerCase();
}
export function selectCurrentEnterprise(enterprises,requestedId){
 if(!Array.isArray(enterprises))throw Error('현재 기업 소속을 확인하지 못했습니다.');
 if(requestedId===null)return enterprises[0]||null;
 const matches=enterprises.filter(item=>item?.enterpriseId===requestedId);
 if(!uuid.test(requestedId||'')||matches.length!==1)throw Error('선택한 기업의 현재 소속과 권한을 확인하지 못했습니다. 기업방에서 다시 열어 주세요.');
 return matches[0];
}
export function enterpriseSiteLoginLink(search){
 const enterpriseId=readEnterpriseSelection(search),query=new URLSearchParams({community:'1',view:'enterprise-site'});
 if(enterpriseId)query.set('enterpriseId',enterpriseId);
 return '/unified-1225/login/?'+query;
}
