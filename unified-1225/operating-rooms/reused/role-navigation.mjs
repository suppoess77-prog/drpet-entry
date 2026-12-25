// V65: presentation destinations only; existing routes and runtime guards remain authoritative.
import {enterprisePrimary,enterpriseActivePage} from './workspace-navigation.mjs';
import {roomFeatureCatalog} from './room-feature-catalog.mjs';
import {visibleV1Route} from './internal-business-ui.mjs';
export const integratedRoles=['hospital','vet','enterprise','admin'];
export const rolePrimary={
 hospital:[['home','동물병원 홈','home'],['jobs','구인구직','users'],['communityEvents','공동 행사 캘린더','calendar'],['influencers','홍보체험단','users'],['business:CAMPAIGN','혜택·캠페인','campaign'],['business:directory','입점기업·제품','business'],['business:publicIndustry','기업·반려산업 정보관','grid'],['business:SUPPORT','필요한 지원 요청','support'],['business:requests','내 신청·진행','check'],['vetNewsExternal','닥터펫 수의계 뉴스','grid']],
 vet:[['home','수의사 홈','home'],['vetHub','수의통합관','grid'],['influencers','홍보체험단','users'],['business:CAMPAIGN','혜택·캠페인','campaign'],['business:publicIndustry','기업·반려산업 정보관','grid'],['business:requests','내 신청·활동','check'],['vetNewsExternal','닥터펫 수의계 뉴스','grid']],
 enterprise:[...enterprisePrimary,['influencers','홍보체험단','users']],
 admin:[['home','관리자 홈','home'],['members','회원가입·소속 승인','users'],['communityEvents','공유 행사 심사','calendar'],['organizations','병원·수의사·기업','business'],['business:CAMPAIGN','캠페인 심사·운영','campaign'],['business:APPLICATION','신청자·배송·결과','check'],['business:LISTING','입점·제품·서비스 심사','business'],['business:SUPPORT','지원 요청·기업 매칭','support'],['business:AD','광고·스폰서십','grid']]
};
const extras={
 hospital:[['business:APPLICATION','캠페인 신청·결과','check'],['business:benefits','무료 혜택','campaign']],
 vet:[['business:APPLICATION','개인 신청·결과','check'],['business:benefits','무료 혜택','campaign'],['vetDemand','공동수요 · 준비 안내','grid']],
 enterprise:[['business:APPLICATION','신청·참여·결과','check'],['business:products','제품 관리','business'],['business:SERVICE','서비스 관리','business'],['business:PROPOSAL','기업 제안·진행','support'],['business:credits','제안권 계약·이용 내역','business'],['business:benefits','상시 무료 혜택','campaign'],['enterpriseInquiry','문의·제안 접수','support']],
 admin:[['business:operations','오늘 처리할 업무','grid'],['business:benefits','상시 무료 혜택 심사·제공','campaign'],['business:PRODUCT','제품 심사','business'],['business:SERVICE','서비스 심사','business'],['business:PROPOSAL','기업 제안·연결','users'],['business:finance','계약·청구·입금','business'],['business:ANNOUNCEMENT','전체 공지 관리','bell'],['referralNetwork','그룹·추천 네트워크','users']]
};
const common=[['communityEvents','공동 행사 캘린더','calendar'],['business:assistant','내 개인비서','calendar'],['business:notifications','공지·알림','bell'],['space','소속·그룹·초대·추천','users'],['account','계정·설정','user']];
const groupRoutes=[['business:GROUP_NOTICE','그룹 공지','users'],['business:GROUP_EVENT','그룹 일정','calendar'],['business:groupManagement','그룹 관리','users']];
export function roleMenuEntries(kind,legacy=[],me){
 const catalog=roomFeatureCatalog.filter(f=>f.context===kind&&(!me||!f.permission||me.permissions?.includes(f.permission))).map(f=>[f.page,f.title+(f.status==='NOW'?'':' · 준비 안내'),'grid']);
 const seen=new Set();return [...(rolePrimary[kind]||[]),...(extras[kind]||[]),...catalog,...legacy,...common,...(kind==='enterprise'?[]:groupRoutes)].filter(x=>!(kind==='vet'&&['business:directory'].includes(x[0]))&&(x[0]==='vetNewsExternal'||visibleV1Route(kind,x[0]))&&!['more','allFeatures'].includes(x[0])&&!seen.has(x[0])&&seen.add(x[0])).filter(x=>!me||x[0]!=='members'||me.permissions?.includes('MEMBER_MANAGE'));
}
export function primaryNavigation(kind,me){return (rolePrimary[kind]||[]).filter(x=>!me||x[0]!=='members'||me.permissions?.includes('MEMBER_MANAGE'));}
export function roleActivePage(kind,page){
 if(kind==='enterprise')return enterpriseActivePage(page);
 if(kind==='vet'&&['jobs','communityEvents'].includes(page))return 'vetHub';
 if(['hospital','vet'].includes(kind))return ({'business:benefits':'business:CAMPAIGN','business:benefitHistory':'business:CAMPAIGN','business:APPLICATION':'business:requests',matching:'business:requests',hospitalRequests:'business:requests','business:PROPOSAL':'business:SUPPORT',campaign:'business:CAMPAIGN',support:'business:SUPPORT'})[page]||page;
 return ({admin:'home','business:PRODUCT':'business:LISTING','business:SERVICE':'business:LISTING','business:PROPOSAL':'business:SUPPORT',adminMatching:'business:SUPPORT'})[page]||page;
}
export function menuGroup(kind,page){
 const active=roleActivePage(kind,page);const primary=(rolePrimary[kind]||[]).find(x=>x[0]===active);
 if(primary)return primary[1];
 if(/campaign|benefit/i.test(page))return '캠페인·기존 기록';
 if(/matching|support|proposal|Requests/i.test(page))return '지원·제안·매칭';
 if(/enterprise(Product|Contract|Placement)|business:(products|PRODUCT|SERVICE|credits|finance)/.test(page))return '기업·제품·계약';
 if(/space|group|referral|Network|Affiliation|hospitalTeam/i.test(page))return '소속·그룹·추천';
 if(/admin|operations|organizations/.test(page))return '운영·관리 기록';
 return '개인·보조 메뉴';
}
export function groupedMenu(kind,entries){const groups=new Map();for(const item of entries){const label=menuGroup(kind,item[0]);if(!groups.has(label))groups.set(label,[]);groups.get(label).push(item);}return [...groups];}
