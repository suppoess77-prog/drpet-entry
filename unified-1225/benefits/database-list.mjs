const states={all:'전체 상태',open:'접수 기간 중',upcoming:'접수 예정',closed:'종료',unknown:'확인 필요',service:'상시 안내'};
const provinces=['서울특별시','부산광역시','대구광역시','인천광역시','광주광역시','대전광역시','울산광역시','세종특별자치시','경기도','강원특별자치도','충청북도','충청남도','전북특별자치도','전라남도','경상북도','경상남도','제주특별자치도'];
export function mountBenefits(host){
 const d=host.ownerDocument,win=d.defaultView;
 const el=(tag,text)=>{const n=d.createElement(tag);if(text)n.textContent=text;return n;};
 if(!d.querySelector('link[data-benefits-sheet]')){
  const sheet=el('link');sheet.rel='stylesheet';sheet.href='/unified-1225/benefits/database-list.css?v=20261225';sheet.dataset.benefitsSheet='';d.head.append(sheet);
 }
 const root=el('section'),form=el('form'),list=el('ul'),summary=el('p'),submit=el('button','조회'),more=el('button','더 보기');
 root.className='dp-benefits-db';root.setAttribute('aria-label','지역별 공고 조회');
 const input=(key,placeholder,options)=>{
  const n=el(options?'select':'input');n.name=key;n.setAttribute('aria-label',placeholder);
  if(options)for(const [value,label] of options){const o=el('option',label);o.value=value;n.append(o);}
  else{n.placeholder=placeholder;n.maxLength=80;n.type='search';}
  form.append(n);return n;
 };
 const province=input('province','시·도',[['','전국 전체'],...provinces.map(p=>[p,p])]);
 const district=input('district','시·군·구');district.disabled=true;
 province.onchange=()=>{district.value='';district.disabled=!province.value;};
 const q=input('q','공고명·기관 검색'),state=input('status','모집 상태',Object.entries(states));
 submit.type='submit';form.append(submit);more.type='button';more.hidden=true;
 summary.setAttribute('role','status');root.append(form,summary,list,more);host.replaceChildren(root);
 let cursor=null,epoch=0,query,controller;
 async function load(reset){
  const version=++epoch;
  controller?.abort();controller=new win.AbortController();
  if(reset){
   query=new URLSearchParams({limit:'10'});cursor=null;list.replaceChildren();
   for(const n of [province,district,q,state])if(!n.disabled&&n.value.trim())query.set(n.name,n.value.trim());
  }else if(cursor!==null)query.set('offset',String(cursor));
  more.hidden=true;summary.textContent='공고를 조회하고 있습니다.';
  try{
   const r=await win.fetch('/api/benefits?'+query,{signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'});
   if(!r.ok)throw Error();
   const data=await r.json();
   if(version!==epoch)return;
   if(!Array.isArray(data.items))throw Error();
   for(const row of data.items){
    let url;
    try{url=new URL(row.url);}catch{continue;}
    if(url.protocol!=='https:'||url.username||url.password||!Object.hasOwn(states,row.status)||!row.title)continue;
    const card=el('li'),tag=el('span',states[row.status]),link=el('a',row.title+' ↗');
    link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';link.dataset.standalonePublicSearch='';
    tag.dataset.state=row.status;
    const period=[row.from,row.through].filter(Boolean).join(' ~ ');
    card.append(tag,link,el('small',[row.agency||row.region,period].filter(Boolean).join(' · ')));
    list.append(card);
   }
   cursor=data.next;more.hidden=!Number.isSafeInteger(cursor);
   summary.textContent=list.children.length?data.asOf+' 한국 시간 기준 · 신청 자격과 마감은 공식 원문에서 확인하세요.':'조건에 맞는 공고가 없습니다. 지역이나 검색어를 바꿔 보세요.';
  }catch{
   if(version!==epoch)return;
   summary.textContent='공고를 불러올 수 없습니다. 다시 조회하거나 아래 공식 기관에서 확인하세요.';
   more.hidden=cursor===null;
  }
 }
 form.onsubmit=e=>{e.preventDefault();void load(true);};more.onclick=()=>void load(false);
 void load(true);
 return {dispose(){epoch++;controller?.abort();root.remove();}};
}
