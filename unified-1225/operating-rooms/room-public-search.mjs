import {mountBenefits} from '../benefits/database-list.mjs?v=20261225';
export const roomPublicSearch=Object.freeze({
 regionalBenefits:Object.freeze({label:'지역 지원사업·혜택',url:'/unified-1225/benefits/'}),
 hospitalDirectory:Object.freeze({label:'전국 동물병원 검색',url:'/unified-1225/hospitals-public/'}),
 vetInfoSearch:Object.freeze({label:'수의정보 검색',personalUrl:'/unified-1225/vet-information/',url:'/unified-1225/vet-information/search/'})
});
export function publicSearchPage(href,base='https://drpet.kr'){
 let u,origin;try{u=new URL(href,base);origin=new URL(base).origin;}catch{return null;}
 if(u.origin!==origin||u.username||u.password||u.search||u.hash)return null;
 return Object.keys(roomPublicSearch).find(key=>roomPublicSearch[key].url===u.pathname)??null;
}
export function clickPublicSearch(event,base){
 if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return null;
 const a=event.target?.closest?.('a[href]');
 if(!a||a.hasAttribute('download')||a.hasAttribute('data-standalone-public-search'))return null;
 return publicSearchPage(a.getAttribute('href'),base);
}
const regionalSources=Object.freeze([
 ['소상공인24','소상공인 지원사업 공고','https://www.sbiz24.kr/#/pbanc'],
 ['중소벤처기업부','분야별 지원사업 공고와 신청 기간','https://www.mss.go.kr/site/smba/ex/bbs/List.do?cbIdx=310'],
 ['기업마당','중소기업 지원사업과 정책 정보','https://www.bizinfo.go.kr/'],
 ['K-Startup','현재 모집 중인 창업지원 사업','https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do']
]);
function mountRegionalSources(host,{onLayoutReady}){
 const d=host.ownerDocument,section=d.createElement('section'),heading=d.createElement('h2'),intro=d.createElement('p'),cards=d.createElement('div');
 section.style.cssText='width:100%;max-width:100%;min-width:0;box-sizing:border-box';
 section.dataset.roomPublicSearch='regionalBenefits';section.setAttribute('aria-labelledby','dp-regional-source-heading');
 heading.id='dp-regional-source-heading';heading.textContent=roomPublicSearch.regionalBenefits.label;
 intro.textContent='지원을 받고 싶은 분야를 선택해 공식 공고를 확인하세요. 공고는 새 탭에서 열립니다.';
 cards.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:.75rem;margin:1rem 0';
 function addLink(label,url,description,parent){
  const a=d.createElement('a'),title=d.createElement('strong');
  a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';a.href=url;a.dataset.standalonePublicSearch='';
  a.style.cssText='display:flex;min-height:44px;min-width:0;flex-direction:column;justify-content:center;gap:.3rem;padding:.75rem;border:1px solid currentColor;border-radius:.75rem;color:inherit;overflow-wrap:anywhere;text-underline-offset:.15em';
  title.textContent=label;a.append(title);
  if(description){const sub=d.createElement('span');sub.textContent=description;a.append(sub);}
  parent.append(a);
 }
 const container=d.createElement('div');
 section.append(heading,container,intro,cards);
 const databaseList=mountBenefits(container);
 for(const [name,description,url] of regionalSources)addLink(name,url,description,cards);
 // The original desktop portal is a separate navigation, not a nested room frame.
 // Intentionally do not add a media-change listener; resizing never initiates a request.
 addLink('닥터펫 지원사업 포털 새 탭에서 열기',roomPublicSearch.regionalBenefits.url,'지역·분야별 지원사업 전체 보기',section);
 host.replaceChildren(section);onLayoutReady?.();
 return {dispose(){databaseList.dispose();section.remove();}};
}
export function mountRoomPublicSearch(host,page,{onLayoutReady}={}){
 const service=roomPublicSearch[page];
 if(!service)throw Error('UNKNOWN_PUBLIC_SEARCH');
 if(page==='regionalBenefits')return mountRegionalSources(host,{onLayoutReady});
 const d=host.ownerDocument,section=d.createElement('section'),frame=d.createElement('iframe'),link=d.createElement('a');
 section.dataset.roomPublicSearch=page;section.setAttribute('aria-label',service.label);
 frame.title=service.label;frame.src=service.url;frame.referrerPolicy='no-referrer';
 frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
 frame.style.cssText='display:block;width:100%;height:calc(100dvh - 6rem);min-height:27rem;border:0;border-radius:12px;background:white';
 link.href=service.url;link.target='_blank';link.rel='noopener noreferrer';link.dataset.standalonePublicSearch='';link.textContent=service.label+' 새 탭에서 열기';
 link.style.cssText='display:inline-block;margin:.65rem .25rem;color:inherit;font-size:.88rem';
 section.append(frame);
 if(service.personalUrl){
  const personal=d.createElement('a');
  personal.href=service.personalUrl;personal.target='_blank';personal.rel='noopener noreferrer';personal.dataset.standalonePublicSearch='';
  personal.textContent='기본 목록 · 내 바로가기 열기';
  personal.style.cssText='display:inline-block;margin:.75rem .4rem .75rem 0;padding:.65rem .9rem;border:1px solid currentColor;border-radius:.65rem;color:inherit;font-weight:700';
  section.append(personal);
 }
 section.append(link);host.replaceChildren(section);onLayoutReady?.();
 return {dispose(){section.remove();}};
}
