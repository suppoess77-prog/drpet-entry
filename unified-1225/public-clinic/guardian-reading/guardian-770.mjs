import{labels,normalizedCategory,filterArticles,matchArticle,searchContext}from'./guardian-770-model.mjs?v=public770';
const $=id=>document.getElementById(id),el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
let all=[],state=null,page=1,selected='',loaded=false;const pageSize=12;
// Keep the selected article fragment when jumping to its detail region.
const detailJump=document.querySelector('a[href="#g-detail"]');
detailJump?.addEventListener('click',event=>{if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();const root=$('g-detail');root.focus({preventScroll:true});root.scrollIntoView({block:'start'});});
const narrow=()=>typeof matchMedia==='function'&&matchMedia('(max-width:900px)').matches;
const showList=()=>{
 document.body.classList.remove('reading-article');
 if(location.hash.startsWith('#article='))history.replaceState(history.state,'',location.pathname+location.search);
 if(narrow())window.scrollTo({top:0,behavior:'instant'});
 $('g-query').focus({preventScroll:true});
};
$('g-back-to-list').onclick=showList;
function tags(a){
 const div=el('div',undefined,'g-tags');
 div.append(el('span',a.species.includes('dog')&&a.species.includes('cat')?'강아지·고양이':a.species.includes('dog')?'강아지':'고양이','g-tag'),
 el('span',labels[normalizedCategory(a.category)]||a.category,'g-tag'));
 return div;
}
function current(){return filterArticles(all,state,{query:$('g-query').value,species:$('g-species').value,category:$('g-category').value});}
function renderList(){if(!loaded)return;const filtered=current(),pages=Math.max(1,Math.ceil(filtered.length/pageSize));page=Math.min(page,pages);$('g-result').textContent=`전체 ${all.length}편 중 ${filtered.length}편 · ${page}/${pages}페이지`;$('g-list').replaceChildren();const ctx=searchContext($('g-query').value),help=$('g-search-help');help.textContent=ctx.ambiguous?'어디를 비비나요? 눈·귀·피부처럼 부위를 덧붙이면 더 정확히 찾을 수 있습니다.':ctx.species&&$('g-species').value&&ctx.species!==$('g-species').value?'검색어의 동물 종류와 선택한 대상이 다릅니다. 대상을 바꾸거나 초기화하세요.':'';help.hidden=!help.textContent;if(!filtered.length)$('g-list').append(el('p','검색 결과가 없습니다. 동물 종류와 부위·변화를 짧게 적어 보세요. 예: 고양이 눈곱, 강아지 소변. 선택한 분류를 초기화해도 좋습니다. 결과가 없다고 이상이 없다는 뜻은 아닙니다.','g-empty'));for(const a of filtered.slice((page-1)*pageSize,page*pageSize)){const c=el('article',undefined,'g-item');c.dataset.selected=String(a.id===selected);c.append(tags(a));const h=el('h2'),btn=el('button',a.title);btn.type='button';btn.addEventListener('click',()=>select(a.id,true));h.append(btn);c.append(h,el('p',a.summary));if($('g-query').value.trim())c.append(el('p',matchArticle(a,$('g-query').value).reason,'g-meta'));$('g-list').append(c);}$('g-pagination').replaceChildren();for(const [label,delta]of[['이전',-1],['다음',1]]){const btn=el('button',label);btn.type='button';btn.disabled=delta<0?page===1:page===pages;btn.addEventListener('click',()=>{page+=delta;renderList();$('g-result').scrollIntoView({block:'nearest'});});$('g-pagination').append(btn);}}
function select(id,focus=false){
 const a=all.find(x=>x.id===id);
 if(!a){if(detailJump)detailJump.href='#g-detail';$('g-detail').replaceChildren(el('h2','글을 찾을 수 없습니다'),el('p','목록에서 다른 글을 선택하세요.'));return;}
 selected=id;document.body.classList.add('reading-article');
 if(detailJump)detailJump.href=`#article=${encodeURIComponent(id)}`;
 const root=$('g-detail');root.replaceChildren(tags(a));
 const h=el('h2',a.title);h.id='g-detail-title';root.append(h,el('p',a.summary,'reader-summary'));
 const body=el('div',undefined,'g-body');for(const p of a.body.split(/\n\s*\n/).filter(Boolean))body.append(el('p',p));root.append(body);
 for(const [key,title] of [['observation','살펴볼 변화'],['dailyCare','집에서 주의할 점'],['consult','상담 시점과 질문']]){
  if(!a[key]?.length)continue;
  const section=el('section');section.append(el('h3',title));
  const list=el('ul');for(const item of a[key])list.append(el('li',item));section.append(list);root.append(section);
 }
 if(location.hash!==`#article=${encodeURIComponent(id)}`)history.pushState(null,'',`#article=${encodeURIComponent(id)}`);
 renderList();if(focus){root.scrollTop=0;root.focus({preventScroll:true});if(narrow())window.scrollTo({top:0,behavior:'instant'});}
}
function hashId(){try{return new URLSearchParams(location.hash.slice(1)).get('article')||'';}catch{return'';}}
$('g-filters').addEventListener('submit',e=>e.preventDefault());for(const id of['g-query','g-species','g-category'])$(id).addEventListener(id==='g-query'?'input':'change',()=>{page=1;renderList();});$('g-reset').addEventListener('click',()=>{$('g-filters').reset();page=1;renderList();});addEventListener('popstate',()=>{if(!loaded)return;const id=hashId();if(id){select(id,false);}else{selected='';document.body.classList.remove('reading-article');if(detailJump)detailJump.href='#g-detail';const h=el('h2','읽을 글을 선택하세요');h.id='g-detail-title';$('g-detail').replaceChildren(h,el('p','목록에서 제목을 눌러 건강정보를 읽어보세요.'));renderList();}});
const ids=new URLSearchParams(location.search).getAll('clinic');
if(ids.length===1&&/^\d{18}$/.test(ids[0])){
 const back=$('clinic-back');back.href='/unified-1225/clinic-homepage/?clinic='+ids[0];back.textContent='병원 홈페이지로';
}
try {
 const r=await fetch('./articles.json?v=public770',{credentials:'omit'});
 if(!r.ok)throw Error('건강정보 로딩 실패');
 const data=await r.json();
 if(!Array.isArray(data.articles)||data.articleCount!==770||data.articles.length!==770||new Set(data.articles.map(a=>a.id)).size!==770||data.articles.some(a=>!a.body||!a.title||!a.species?.length||!labels[normalizedCategory(a.category)]))throw Error('건강정보 자료 확인 실패');
 all=data.articles;
 for(const key of Object.keys(labels)){const count=all.filter(x=>normalizedCategory(x.category)===key).length;const option=el('option',`${labels[key]} (${count})`);option.value=key;$('g-category').append(option);}
 loaded=true;renderList();if(hashId())select(hashId(),true);
}catch{$('g-result').textContent='건강정보를 불러오지 못했습니다. 새로고침해 주세요.';$('g-list').replaceChildren();}
