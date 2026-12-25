export const SUPPORT_ENTRY='/unified-1225/community/?view=operating-support';
export const FAQ=[
  ['비밀번호를 잊으셨나요?', '로그인 화면에서 비밀번호 찾기를 열고 가입 이메일을 입력하면 운영팀에 재설정을 요청하는 방법을 안내해 드립니다.'],
  ['어떤 문의를 할 수 있나요?','가입·승인, 원장방·수의사방·기업방 이용, 신청 상태 등 닥터펫 서비스 이용을 문의할 수 있어요.'],
  ['운영 상담은 어떻게 이용하나요?','로그인한 뒤 기존 운영 상담을 이어갈 수 있어요. 연결된 상담방이 없다면 이용 문의를 남길 수 있어요.'],
  ['반려동물의 진료나 예약이 궁금해요.','다니는 동물병원 홈페이지의 24시 보호자 건강관리실을 이용해 주세요. 급한 문의는 병원에 전화해 주세요.'],
];
export function mountHelpCenter(doc){
  if(!doc?.body||doc.getElementById('dp-help-center'))return;
  const el=(name,text,cls)=>{const e=doc.createElement(name);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
  const root=el('aside',null,'dp-help-center'+(doc.location?.pathname==='/unified-1225/login/'?' dp-help-center-member':''));root.id='dp-help-center';root.setAttribute('aria-label','닥터펫 고객센터');
  const trigger=el('button','고객센터','dp-help-trigger');trigger.type='button';trigger.setAttribute('aria-label','닥터펫 고객센터');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls','dp-help-panel');
  const panel=el('section',null,'dp-help-panel');panel.id='dp-help-panel';panel.hidden=true;panel.setAttribute('aria-labelledby','dp-help-title');
  const head=el('header',null,'dp-help-header'),title=el('strong','닥터펫 고객센터'),close=el('button','×','dp-help-close');title.id='dp-help-title';close.type='button';close.setAttribute('aria-label','고객센터 닫기');head.append(title,close);
  const support=el('a','운영 상담','dp-help-action');support.href=SUPPORT_ENTRY;
  const faq=el('details',null,'dp-help-faq');faq.append(el('summary','자주 묻는 질문'));
  const list=el('dl');for(const [question,answer] of FAQ)list.append(el('dt',question),el('dd',answer));faq.append(list);
  panel.append(head,support,faq);root.append(panel,trigger);
  const setOpen=(open,focus=true)=>{panel.hidden=!open;trigger.setAttribute('aria-expanded',String(open));if(focus)(open?close:trigger).focus();};
  trigger.addEventListener('click',()=>setOpen(panel.hidden));close.addEventListener('click',()=>setOpen(false));
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();setOpen(false);}});
  const stylesheet=el('link');stylesheet.rel='stylesheet';stylesheet.href='/unified-1225/shared/help-center.css?v=20261218-owner-room';doc.head.append(stylesheet);
  doc.body.append(root);return {root,trigger,panel,faq,support,close};
}
if(typeof document!=='undefined')mountHelpCenter(document);
