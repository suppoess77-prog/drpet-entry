// UI cohort, not an authorization rule. Never used to decide data access.
const key='doctorpet.enterprise-ux-pilot';
const ownerDigest='9e3bf339e941cb79c364ca5ef6d1054c35cfab1a5307b084e82ab2e41c590711';
const lifetime=2*60*60*1000;
const isKongi=value=>typeof value==='string'&&/^콩이(?:\s*기업(?:방|\s*회원))?$/u.test(value.normalize('NFKC').trim());
export async function isEnterpriseUxPilot(room,name,rooms,email){
 if(room?.source!=='OPERATING_STATUS'||room.kind!=='enterprise'||!isKongi(name)||typeof email!=='string'||!email.trim()||rooms.filter(r=>r.kind==='enterprise'&&isKongi(r.name)).length>1)return false;
 try{const digest=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(email.trim().toLowerCase()));
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')===ownerDigest;
 }catch{return false;}
}
export function setEnterpriseUxPilot(storage,on){
 try{if(on)storage?.setItem(key,String(Date.now()+lifetime));else storage?.removeItem(key);}catch{}
}
export function enterpriseUxPilotActive(win){
 try{const end=Number(win.sessionStorage.getItem(key)),now=Date.now();return end>now&&end<=now+lifetime;}catch{return false;}
}
export const enterpriseGuides={
 '/unified-1225/enterprise-site/':{default:['회사 소개와 사진을 넣어 보세요','기업 소개와 공개 연락처를 확인하고 저장하세요. 공개한 주소를 병원에 공유할 수 있어요.']},
 '/unified-1225/enterprise-business/':{
  products:['첫 제품을 등록해 볼까요?','제품·서비스 등록에서 사진과 설명을 넣으세요. 비공개 저장과 공개 저장을 고를 수 있어요.'],
  campaigns:['어떤 병원을 모집할까요?','캠페인 작성에서 상시·한시를 고르고 초안을 저장하세요. 목록에서 심사 요청을 보낼 수 있어요.'],
  applications:['들어온 참여 신청을 확인하세요','우리 기업 캠페인의 신청 내역과 상태를 확인하세요. 새 캠페인을 만들려면 ‘캠페인’ 탭으로 가세요.'],
  benefits:['현재 이용할 수 있는 혜택을 확인하세요','체험·광고·공동구매는 기업에 승인된 범위 안에서 진행돼요.'],
  default:['제품과 캠페인을 관리하세요','제품을 먼저 등록해 두면 캠페인에서 연결할 수 있어요.']},
 '/unified-1225/support-center/':{default:['병원의 요청에 제안해 보세요','병원 요청을 열어 조건을 읽고, 제안 버튼이 보이는 건에 제품·샘플·시연 등 제공 가능한 내용을 적으세요.']},
 '/unified-1225/community/':{
  contacts:['병원·수의사와 대화를 이어가세요','왼쪽에서 대화를 고르세요. 처음 연락하는 거래처는 상대가 초대를 수락한 후 대화할 수 있어요.'],
  network:['새 거래처에 연결을 요청하세요','초대할 병원이나 수의사를 확인하고 기존 초대 절차를 이용하세요.'],
  groups:['기업 소모임을 열어 보세요','참여 중인 모임을 선택하면 기존 메시지와 자료를 확인할 수 있어요.'],
  inquiries:['제품 문의와 견적을 한곳에서','문의 건을 열어 기존 대화와 진행 상태를 확인하세요.'],
  commerce:['광고·스폰서 신청을 준비하세요','신청할 기업과 게시 범위를 고르고 내용을 적으세요. 신청만으로 게시되거나 결제되지 않아요.'],
  services:['홍보 지원과 서비스 문의','기존 서비스 신청을 열거나 접수한 문의의 상태를 확인하세요.'],
  default:['받은 대화와 문의를 이어가세요','대화 상대를 고르고 회사 소개나 제품 자료를 공유해 보세요.']},
 '/unified-1225/work-hub/':{default:['오늘 확인할 일부터 보세요','일정, 알림과 저장 자료를 확인하세요. 필요한 일만 남겨 다음에 바로 이어갈 수 있어요.']},
 '/unified-1225/organization/':{default:['함께 일하는 팀을 확인하세요','현재 기업의 담당자와 역할을 확인하세요. 권한 관리는 승인된 담당자가 할 수 있어요.']},
 '/unified-1225/enterprise-sales/':{default:['거래처의 다음 연락을 챙기세요','거래처를 고르고 연락·방문 기록과 다음 일정을 남기세요.']},
 '/unified-1225/network-workspace/':{card:['전자명함을 만들어 볼까요?','공유할 이름과 회사·연락처를 확인하고 내 명함을 저장하세요.'],crm:['거래처를 한곳에 정리하세요','내 기업의 거래처를 선택하고 연락 기록을 이어가세요.'],default:['필요한 자료를 찾아보세요','내게 열람 권한이 있는 자료를 고르세요.']},
 '/unified-1225/events/':{default:['학회와 행사를 살펴보세요','관심 있는 일정에서 주최와 참여 방법을 확인하세요.']},
 '/unified-1225/jobs/':{default:['채용과 구직 정보를 살펴보세요','기존 공고를 고르고 상세 조건을 확인하세요.']}
};
export function enterprisePilotSupportEntry(entry,active){
 if(!active||['enterprise','admin'].includes(entry?.view))return entry;
 return {view:'enterprise',...(entry?.enterpriseId?{enterpriseId:entry.enterpriseId}:{})};
}
export function updateEnterprisePilotGuide(win,view){
 const guide=win.document.querySelector('.dp-enterprise-pilot-guide'),url=new URL(win.location.href),data=enterpriseGuides[url.pathname];
 if(!guide||!data)return;
 const [title,note]=data[view??url.searchParams.get('view')]??data.default;
 guide.querySelector('strong').textContent=title;
 guide.querySelector('p').textContent=note;
}
