// 닥터펫 통일 미리보기 연결 화면용 4개 방 메뉴 정의.
// 출처: 통일 릴리스 room-service/accounts.mjs menus() (room-experience.mjs 모델 포함) 그대로 계산한 값.
// 서버(room-service) 없이도 방의 메뉴 구조를 그대로 보여 주기 위한 정적 정의입니다.
export const ROOMS = [
  {
    role: "owner",
    label: "병원 원장방",
    who: "동물병원 원장",
    description: "동물병원 원장(병원방)·직원 공동운영 공간입니다. room-service/accounts.mjs 의 menus(owner) 정의 그대로 23개 메뉴입니다.",
    total: 23,
    groups: [
      {label: "병원 운영", items: [{id:"clinic",title:"병원 홈페이지"}, {id:"organization-team",title:"소속·직원 권한 관리"}, {id:"seminars",title:"세미나"}, {id:"regional",title:"지역 지원사업"}, {id:"applications",title:"내 신청"}, {id:"campaign",title:"정규 캠페인"}, {id:"benefits",title:"내 혜택"}]},
      {label: "소통", items: [{id:"enterprise-hall",title:"기업·제품 찾아보기"}, {id:"shared-demand",title:"공용 수요판"}, {id:"shared-support",title:"제품·지원 요청"}, {id:"inquiries",title:"문의/견적"}, {id:"services",title:"서비스 신청·내 문의"}, {id:"contacts",title:"1:1 대화"}, {id:"network",title:"추천·거래처 초대"}, {id:"associations",title:"모임과 채팅"}, {id:"workspace-card",title:"전자명함"}, {id:"workspace-saved",title:"받은 명함"}, {id:"notifications",title:"알림"}]},
      {label: "개인 업무", items: [{id:"assistant",title:"내 개인비서"}, {id:"work-hub",title:"오늘의 업무"}, {id:"workspace-files",title:"자료 라이브러리"}, {id:"saved",title:"저장한 항목"}, {id:"shared-events",title:"학술·공동행사 캘린더"}]},
    ],
  },
  {
    role: "vet",
    label: "수의사방",
    who: "수의사",
    description: "수의사방입니다. room-service/accounts.mjs 의 menus(vet) 정의(room-experience 모델 27 + 추가 3) 그대로 30개 메뉴입니다.",
    total: 30,
    groups: [
      {label: "내 홈페이지·소속", items: [{id:"vet-personal-home",title:"내 수의사 홈페이지"}, {id:"vet-personal-care",title:"수의사 홈페이지 24시 건강관리실"}, {id:"organization-team",title:"내 소속·권한 확인"}]},
      {label: "기업 혜택·동물병원 홍보", items: [{id:"enterprise-hall",title:"기업·제품 찾아보기"}, {id:"shared-support",title:"제품·지원 요청"}, {id:"inquiries",title:"제품 문의·견적 내역"}, {id:"benefits",title:"내 이용 혜택"}]},
      {label: "대화·소모임·네트워크", items: [{id:"shared-demand",title:"공용 수요판"}, {id:"contacts",title:"내 연결·1:1 대화"}, {id:"network",title:"추천·거래처 초대"}, {id:"vet-network",title:"수의사 Q&A"}, {id:"vet-directory",title:"동료 수의사 찾기"}, {id:"associations",title:"모임과 채팅"}, {id:"desk",title:"소모임 일정·저장 자료"}, {id:"workspace-card",title:"내 전자명함"}, {id:"workspace-saved",title:"받은 명함"}, {id:"services",title:"서비스 신청·내 문의"}, {id:"workspace-cases",title:"문의·A/S·업무 관리"}]},
      {label: "정보·행사·구인구직", items: [{id:"vet-hub",title:"수의통합관"}, {id:"pubmed-research",title:"PubMed 논문"}, {id:"news",title:"수의계 뉴스"}, {id:"shared-events",title:"학술·공동행사 캘린더"}]},
      {label: "내 업무·자료", items: [{id:"applications",title:"내 신청"}, {id:"work-hub",title:"오늘의 업무"}, {id:"assistant",title:"내 개인비서"}, {id:"saved",title:"저장한 항목"}, {id:"workspace-files",title:"자료 라이브러리"}]},
      {label: "추가 서비스", items: [{id:"campaign",title:"정규 캠페인"}, {id:"seminars",title:"세미나"}, {id:"notifications",title:"알림"}]},
    ],
  },
  {
    role: "enterprise",
    label: "기업방",
    who: "기업 담당자",
    description: "기업방입니다. room-service/accounts.mjs 의 menus(enterprise) 정의 그대로 18개 메뉴입니다.",
    total: 18,
    groups: [
      {label: "기업 운영", items: [{id:"enterprise-hall",title:"기업·제품 찾아보기"}, {id:"ad",title:"광고 신청"}, {id:"banner",title:"스폰서 배너"}, {id:"campaign",title:"정규 캠페인"}, {id:"seminars",title:"세미나"}, {id:"benefits",title:"내 이용 혜택"}]},
      {label: "소통", items: [{id:"contacts",title:"내 동물병원·수의사 연결"}, {id:"associations",title:"모임과 채팅"}, {id:"network",title:"추천·거래처 초대"}, {id:"notifications",title:"알림"}, {id:"inquiries",title:"제품 문의·견적 내역"}, {id:"shared-support",title:"동물병원 지원 요청·매칭"}, {id:"workspace-card",title:"내 전자명함"}, {id:"workspace-saved",title:"받은 명함"}]},
      {label: "개인 업무", items: [{id:"assistant",title:"내 개인비서"}, {id:"work-hub",title:"오늘의 업무"}, {id:"workspace-files",title:"자료 라이브러리"}, {id:"saved",title:"저장한 항목"}]},
    ],
  },
  {
    role: "admin",
    label: "관리자방",
    who: "관리자",
    description: "관리자방입니다. room-service/accounts.mjs 의 menus(admin) 정의 그대로 7개 메뉴입니다.",
    total: 7,
    groups: [
      {label: "관리자 심사", items: [{id:"approvals",title:"가입 심사"}, {id:"ad",title:"광고 신청"}, {id:"banner",title:"스폰서 배너"}, {id:"campaign",title:"정규 캠페인"}, {id:"services",title:"서비스 문의"}, {id:"workspace-cases",title:"후속 업무"}, {id:"notifications",title:"알림"}]},
    ],
  },
];
