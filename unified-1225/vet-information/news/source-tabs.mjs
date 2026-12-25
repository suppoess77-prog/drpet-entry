import {readArchive} from '../archive-2026.mjs?v=20261220';
import {mountLoadedControls} from '../loaded-controls.mjs?v=20261220-month-option';
import {checkedContent,dateKey} from '../main.mjs?v=5';
import {readPublicFeed,feedArticles} from '../public-feed.mjs?v=2';
import {mediaSnapshot} from './source-snapshot.mjs';
export const media=Object.freeze({
 dailyvet:{label:'데일리벳',hosts:['dailyvet.co.kr','www.dailyvet.co.kr'],url:'https://www.dailyvet.co.kr/category/news'},
 happypet:{label:'해피펫',hosts:['news1.kr','www.news1.kr','happypet.co.kr','www.happypet.co.kr'],url:'https://www.news1.kr/life-culture/pet'},
 dailygaewon:{label:'데일리개원',hosts:['dailygaewon.com','www.dailygaewon.com','m.dailygaewon.com'],url:'https://www.dailygaewon.com/news/articleList.html'}
});
export const selectedMedia=(params)=>{const keys=params.getAll('source');return keys.length===1&&Object.hasOwn(media,keys[0])?keys[0]:'dailyvet';};
export function latestFor(key,items){
 const config=media[key];if(!config)return [];
 const found=new Map();
 for(const item of items??[]){
  try{
   const u=new URL(item.url);if(u.protocol!=='https:'||u.username||u.password||!config.hosts.includes(u.hostname)||!String(item.title||'').trim())continue;
   // The source feed is the provenance for News1-hosted HappyPet coverage, not all News1 content.
   if(key==='happypet'&&u.hostname.endsWith('news1.kr')&&!/해피펫/i.test(item.source||''))continue;
   if(key==='dailyvet'){const id=u.pathname.match(/^\/news\/(?:[^/]+\/)*(\d+)\/?$/)?.[1];if(id){if(!found.has('dailyvet:'+id))found.set('dailyvet:'+id,item);continue;}}
   if(key==='dailygaewon'&&u.pathname==='/news/articleView.html'){const id=u.searchParams.get('idxno');if(id&&/^\d+$/.test(id)){const normalized='gaewon:'+id;if(!found.has(normalized))found.set(normalized,item);continue;}}
   u.hash='';if(!found.has(u.href))found.set(u.href,item);
  }catch{}
 }
 return [...found.values()].sort((a,b)=>dateKey(b.date)-dateKey(a.date));
}
export async function startNewsTabs(document,win){
 const panel=document.querySelector('[data-news-sources]');if(!panel)return;
 const buttons=[...panel.querySelectorAll('[data-source]')],list=panel.querySelector('[data-content]'),heading=panel.querySelector('#news-heading'),empty=panel.querySelector('[data-empty]'),original=panel.querySelector('[data-source-original]');
 list.before(original);original.target='_blank';original.rel='noopener noreferrer';
 let current=selectedMedia(new URL(win.location.href).searchParams),live=[],archive=null;
 function draw(rows){
  const s=media[current];
  list.replaceChildren();
  for(const item of rows){const li=document.createElement('li'),a=document.createElement('a'),meta=document.createElement('p');a.textContent=item.title;a.href=item.url;a.rel='noreferrer';meta.textContent=[item.date,s.label].filter(Boolean).join(' · ');li.append(a,meta);list.append(li);}
  empty.hidden=rows.length>0;
 }
 const pagination=mountLoadedControls(document,list.parentElement,list,draw,15,{showMonth:false});
 function render(reset=false){
  const s=media[current];heading.textContent=s.label+' 최신 뉴스';original.href=s.url;original.textContent=s.label+' 원문 사이트에서 전체 기사 보기 (새 창)';
  for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.source===current));
  const latest=checkedContent('news',Infinity,[...live,...mediaSnapshot]);
  const rows=latestFor(current,[...latest,...(current==='dailyvet'?(archive??[]):[])]);
  pagination(rows,reset);
  if(current==='dailyvet'&&archive===null){archive=[];void readArchive('dailyvet').then(items=>{if(items.length){archive=items;if(current==='dailyvet')render();}});}
 }
 for(const b of buttons)b.addEventListener('click',()=>{
  const next=b.dataset.source;if(!Object.hasOwn(media,next)||current===next)return;
  current=next;const url=new URL(win.location.href);if(current==='dailyvet')url.searchParams.delete('source');else url.searchParams.set('source',current);win.history.pushState(null,'',url);render(true);
 });
 win.addEventListener('popstate',()=>{current=selectedMedia(new URL(win.location.href).searchParams);render(true);});
 render();live=feedArticles(await readPublicFeed('news'));if(live.length)render();
}
if(typeof document!=='undefined')void startNewsTabs(document,window);
