// A presentation-only enterprise-room tour. It never opens a customer record,
// changes roles, sends proposals or calls a write endpoint.
export const enterpriseDemoFlows=Object.freeze([
 {key:'matching',label:'병원 지원 매칭',subtitle:'병원이 먼저 올린 필요에 기업이 답합니다.',steps:[
  ['동물병원 원장방','기업에 무료 지원 요청','예시 병원이 입원실 소모품 지원을 요청합니다. 병원 명의 요청은 원장방의 기존 권한을 따릅니다.','병원이 지원을 요청하면'],
  ['닥터펫 운영팀','병원 요청 검토·기업 매칭','운영팀이 기업에 보여줄 요청 요약을 검토하고, 품목과 대상에 맞는 후보 기업에 열람 권한을 줍니다.','닥터펫이 맞는 기업을 연결'],
  ['기업방','병원 요청 보기·제안하기','열람이 허용된 요청에서 제공 품목, 수량, 기간과 조건을 적어 제안합니다.','기업이 지원 조건 제안'],
  ['동물병원 원장방','기업의 지원 제안 · 진행 희망','요청한 병원이 제안 내용을 보고 진행을 희망하면, 운영팀이 최종 연결을 확인합니다.','병원이 제안 확인'],
  ['기업방 · 원장방','병원·수의사 1:1 대화','연결된 담당자끼리 배송·체험 조건을 대화로 조율합니다. 소모임은 별도로 초대하거나 참여합니다.','연결된 담당자와 소통']
 ]},
 {key:'campaign',label:'기업 제품·캠페인 홍보',subtitle:'기업이 올린 제품과 혜택을 병원·수의사가 발견합니다.',steps:[
  ['기업방','기업 홈페이지·제품','기업 소개와 제품·서비스 정보를 정리하고, 사진이나 카탈로그를 등록합니다.','기업과 제품 소개'],
  ['기업방','캠페인 운영','상시·한시 캠페인의 대상과 혜택을 정해 심사를 요청합니다. 승인된 내용만 해당 범위에 노출됩니다.','캠페인 내용과 혜택 설정'],
  ['동물병원 원장방 · 수의사방','기업·제품·혜택 보기','병원·수의사가 승인된 제품이나 캠페인을 확인하고, 가능한 경우 제품 문의나 견적 요청으로 이어집니다.','병원과 수의사에게 노출'],
  ['기업방','광고·스폰서 신청','광고·후원·공동구매는 별도 검토를 거치는 제휴 경로입니다. 신청한다고 바로 게시되거나 결제되지 않습니다.','광고·후원 제휴 검토']
 ]},
 {key:'guardian',label:'보호자 대상 브랜드 소개',subtitle:'병원과 보호자 동선을 활용한 별도 제휴·홍보 예시입니다.',steps:[
  ['기업방','광고·스폰서 신청','기업이 브랜드 영상이나 보호자용 안내 콘텐츠에 대한 제휴를 요청합니다.','제휴 요청'],
  ['공개 병원 홈페이지 · 보호자 화면 예시','브랜드 영상 보기','병원과 닥터펫이 동의한 경우에만 별도 영역에서 브랜드 콘텐츠를 안내하는 예시입니다. 실제 게재가 이미 열렸다는 뜻은 아닙니다.','승인된 제휴 콘텐츠의 위치 예시'],
  ['24시 보호자 건강관리실','우리 병원에 문의하기','건강관리실의 상담과 진료 안내는 기존 병원 전용 경로로 유지합니다. 광고주에게 보호자 정보나 상담 기록을 넘기지 않습니다.','보호자 상담과 브랜드 소개는 분리']
 ]}
]);
export function mountEnterpriseNetworkDemo(main, renderClinicalHome){
 if(!main||main.querySelector('[data-dp-enterprise-demo]'))return;
 const doc=main.ownerDocument;
 if(!doc.querySelector('[data-dp-enterprise-demo-style]')){
   const css=doc.createElement('link');css.rel='stylesheet';css.dataset.dpEnterpriseDemoStyle='';
   css.href=new URL('./styles/enterprise-network-demo.css?v=1',import.meta.url);doc.head.append(css);
 }
 const section=doc.createElement('section');section.className='dp-enterprise-demo-entry';section.dataset.dpEnterpriseDemo='';
 section.innerHTML='<div><p>닥터펫 네트워크 체험</p><h2>우리 기업의 제안이 어디에 보일까요?</h2><span>병원 지원 매칭, 수의사에게 보이는 캠페인, 보호자 대상 브랜드 소개까지.</span></div><button type="button" class="dr-button dr-primary" data-demo-open>병원·수의사·보호자 화면 체험</button>';
 const dialog=doc.createElement('dialog');dialog.className='dp-enterprise-demo';dialog.setAttribute('aria-label','닥터펫 네트워크 시연');
 dialog.innerHTML='<div class="dp-demo-header"><div><span class="dp-demo-tag">시연 · 예시 데이터</span><h2>닥터펫에서 만나는 병원·수의사·보호자</h2></div><form method="dialog"><button type="submit" aria-label="시연 닫기">닫기</button></form></div><nav aria-label="시연 유형" data-demo-types></nav><div data-demo-panel aria-live="polite"></div><details data-demo-preview><summary>실제 홈과 같은 원장방·수의사방 배치 보기</summary><div data-demo-preview-choices><button type="button" data-preview-role="hospital">원장방 홈</button> <button type="button" data-preview-role="vet">수의사방 홈</button></div><div data-demo-preview-content inert></div></details><div class="dp-demo-controls"><button type="button" data-demo-prev>이전 단계</button><button type="button" data-demo-next>다음 단계</button></div><p class="dp-demo-note">체험 중에는 실제 제안·채팅·게시·결제가 실행되지 않습니다.</p>';
 section.append(dialog);
 const typeNav=dialog.querySelector('[data-demo-types]');
 for(const {label,key} of enterpriseDemoFlows){const b=doc.createElement('button');b.type='button';b.textContent=label;b.dataset.demoType=key;typeNav.append(b);}
 const panel=dialog.querySelector('[data-demo-panel]'),prev=dialog.querySelector('[data-demo-prev]'),next=dialog.querySelector('[data-demo-next]');
 let selected=0,step=0;
 const render=()=>{
  const f=enterpriseDemoFlows[selected],s=f.steps[step];
  for(const b of typeNav.children)b.setAttribute('aria-pressed',String(b.dataset.demoType===f.key));
  panel.innerHTML='<p class="dp-demo-progress"></p><div class="dp-demo-screen"><aside><strong>닥터펫</strong><span data-demo-role></span><span data-demo-menu></span></aside><article><p data-demo-sub></p><h3 data-demo-title></h3><p data-demo-copy></p></article></div>';
  const text=(selector,value)=>{panel.querySelector(selector).textContent=value;};
  text('.dp-demo-progress',`단계 ${step+1} / ${f.steps.length} · ${f.subtitle}`);
  text('[data-demo-role]',s[0]);text('[data-demo-menu]',s[1]);text('[data-demo-sub]',s[3]);text('[data-demo-title]',s[1]);text('[data-demo-copy]',s[2]);
  prev.disabled=step===0;next.textContent=step<f.steps.length-1?'다음 단계':'처음부터 다시 보기';
 };
 typeNav.addEventListener('click',e=>{const key=e.target.closest('[data-demo-type]')?.dataset.demoType;const idx=enterpriseDemoFlows.findIndex(f=>f.key===key);if(idx>=0){selected=idx;step=0;render();}});
 prev.addEventListener('click',()=>{if(step>0){step--;render();}});
 next.addEventListener('click',()=>{step=(step+1)%enterpriseDemoFlows[selected].steps.length;render();});
 const preview=dialog.querySelector('[data-demo-preview]'),previewContent=preview.querySelector('[data-demo-preview-content]');
 let previewRole='hospital';
 const updatePreview=()=>{
  if(!preview.open||typeof renderClinicalHome!=='function')return;
  const template=doc.createElement('template');
  template.innerHTML=renderClinicalHome(previewRole);
  const screen=template.content.querySelector('.dr-room-home');
  if(!screen)return;
  // Real presentation with a fixed sample account; never attach application handlers.
  for(const n of screen.querySelectorAll('[href],[id],[aria-labelledby],[data-dr-hero-carousel],script,iframe,form')){
   if(n.matches('[data-dr-hero-carousel],script,iframe,form')){n.remove();continue;}
   n.removeAttribute('href');n.removeAttribute('id');n.removeAttribute('aria-labelledby');
  }
  for(const b of screen.querySelectorAll('button,input,select,textarea'))b.disabled=true;
  screen.inert=true;
  previewContent.replaceChildren(screen);
  for(const b of preview.querySelectorAll('[data-preview-role]'))b.setAttribute('aria-pressed',String(b.dataset.previewRole===previewRole));
 };
 preview.addEventListener('toggle',updatePreview);
 preview.addEventListener('click',e=>{const role=e.target.closest('[data-preview-role]')?.dataset.previewRole;if(role==='hospital'||role==='vet'){previewRole=role;updatePreview();}});
 section.querySelector('[data-demo-open]').addEventListener('click',()=>{selected=0;step=0;render();dialog.showModal();});
 const hero=main.querySelector('.dr-enterprise-hero');if(hero)hero.after(section);else main.prepend(section);
}
