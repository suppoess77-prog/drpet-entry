import {mountBenefits} from './database-list.mjs?v=20261225';
export function mountPortal(doc){
 const buttons=[...doc.querySelectorAll('[data-provider]')],inline=doc.getElementById('inline-notices'),status=doc.getElementById('notice-status');
 if(!buttons.length||!inline||!status)return false;
 const frames={
  sbiz:{title:'소상공인24 공식 지원사업 공고',url:'https://www.sbiz24.kr/#/pbanc'},
  mss:{title:'중소벤처기업부 공식 사업공고',url:'https://www.mss.go.kr/site/smba/ex/bbs/List.do?cbIdx=310'}
 };
 const officialLink=doc.getElementById('notice-source');
 const external={
  bizinfo:{title:'기업마당',url:'https://www.bizinfo.go.kr/',description:'기업마당에서 ‘정책정보’ 메뉴의 ‘지원사업 공고’를 선택해 주세요.'},
  kstartup:{title:'K-Startup 모집 중인 공고',url:'https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do',description:'K-Startup 창업지원포털에서 현재 모집 중인 지원사업과 신청 조건을 확인하세요.'}
 };
 const compact=doc.defaultView?.matchMedia?.('(max-width: 760px)');
 function select(selected){
  for(const button of buttons)button.setAttribute('aria-pressed',String(button===selected));
  const key=selected.dataset.provider,presentation=frames[key],show=!!presentation&&!compact?.matches;
  const source=presentation||external[key];
  if(!source)return;
  if(officialLink){
   officialLink.href=source.url;
   officialLink.textContent=source.title+' 새 창에서 열기';
  }
  if(show){
   const frame=inline.querySelector('iframe');
   if(frame?.getAttribute('src')!==presentation.url){
    const next=doc.createElement('iframe');
    next.title=presentation.title;
    next.referrerPolicy='no-referrer';
    next.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms');
    next.src=presentation.url;
    inline.replaceChildren(next);
   }
  }
  inline.hidden=!show;
  if(!show&&compact?.matches)inline.replaceChildren();
  status.textContent=show?'':(source.description||source.title+'에서 지역과 신청 기간을 확인하세요. 위 링크를 누르면 공식 공고가 새 창에서 열립니다.');
  status.hidden=show;
 }
 const refresh=()=>select(buttons.find(b=>b.getAttribute?.('aria-pressed')==='true')||buttons[0]);
 for(const button of buttons)button.addEventListener('click',()=>select(button));
 compact?.addEventListener?.('change',refresh);
 refresh();
 return true;
}
if(typeof document!=='undefined'){
 mountPortal(document);
 const slot=document.getElementById('db-benefits');
 if(slot)mountBenefits(slot);
}
