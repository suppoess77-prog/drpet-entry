// 읽기 전용 출시 후보. 계정·브라우저 저장소/DB/API를 읽거나 쓰지 않습니다.
(()=>{
  'use strict';
  const pack=window.DOCTORPET_READONLY_CATALOG;
  const catalogView=window.DOCTORPET_CATALOG_VIEW;
  const ids=['search','category','cards','count','total','load-more','filters'];
  const nodes=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
  if(!pack||!catalogView||!Array.isArray(pack.items)||!pack.items.length||pack.items.length!==pack.link_count||ids.some(id=>!nodes[id])){
    if(nodes.count)nodes.count.textContent='목록 자료를 확인할 수 없습니다.';
    return;
  }
  const perPage=48;
  let limit=perPage;
  const safeUrl=(item)=>{
    try{
      const u=new URL(item.url);
      if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.port||
        !u.hostname.includes('.')||/(^localhost$|\.localhost$|\.local$|\.internal$|\.onion$)/i.test(u.hostname)||
        /^(\d+\.){3}\d+$/.test(u.hostname))return null;
      return u;
    }catch{return null}
  };
  // R14: 공식 기관·대학이 공개한 별도 HTTPS 안내 경로입니다.
  // 대표 홈페이지를 대체했다고 주장하지 않으며 기존 HTTP 원문과 경고를 유지합니다.
  const secureAlternatives=Object.freeze({
    dot143:{label:'KCI 학회 등록정보',url:'https://www.kci.go.kr/kciportal/po/search/poInsiSearSoceViewPopup.kci?insiGeneInfoBean.insiId=INS000001667&isPop=Y'},
    dot223:{label:'WSAVA 회원단체 안내',url:'https://wsava.org/updates/member-association/bjsava-beijing-small-animal-veterinary-association/'},
    dot230:{label:'FASAVA 회원단체 안내',url:'https://fasava.org/membership/member-associations/'},
    dot263:{label:'경인교대 입학본부',url:'https://ipsi.ginue.ac.kr/ipsi/Main.do'},
    dot273:{label:'국립군산대 입학처',url:'https://www.kunsan.ac.kr/iphak/index.kunsan'},
    dot303:{label:'루터대 교육포털',url:'https://luniverse.ltu.ac.kr/cc/lms/front/nonSubject/doListProgram.dunet'},
    dot351:{label:'우송대 입학종합서비스',url:'https://ent.wsu.ac.kr/main/'},
    dot355:{label:'을지대 학술정보원',url:'https://lib.eulji.ac.kr/eul/information/intro/IntroHistory.csp'},
    dot361:{label:'전남대 미디어포털',url:'https://today.jnu.ac.kr/IndexMain.aspx'},
    dot417:{label:'UNIST STAR-MOOC 공식 안내',url:'https://edu.unist.ac.kr/edu/star-mooc.do'}
  });
  const entries=catalogView.uniqueItems(pack.items);
  const categoryCounts=catalogView.counts(entries,pack.categories);
  let filtered=entries;
  if(nodes.category.options?.[0]){
    nodes.category.options[0].textContent=`전체 분야 (${entries.length.toLocaleString('ko-KR')})`;
  }
  for(const cat of pack.categories.filter(x=>x!=='전체')){
    const option=document.createElement('option');option.value=cat;
    option.textContent=`${cat} (${categoryCounts.get(cat).toLocaleString('ko-KR')})`;
    nodes.category.append(option);
  }
  nodes.total.textContent=String(entries.length);
  function makeTile(item){
    const article=document.createElement('article');article.className='tile';
    const type=document.createElement('span');type.className='type';type.textContent=item.category;
    const title=document.createElement('h3');title.textContent=(item.icon?item.icon+' ':'')+item.name;
    const desc=document.createElement('p');desc.textContent=item.desc||'공식·참고 사이트로 연결';
    article.append(type,title,desc);
    const status=document.createElement('small');status.className='link-review';
    status.textContent=catalogView.reviewText(item);
    if(item.link_review?.detail) status.title=item.link_review.detail;
    article.append(status);
    if(item.aliases.length){
      const aliases=document.createElement('small');aliases.className='aliases';
      aliases.textContent=`같은 주소의 다른 이름: ${item.aliases.join(', ')}`;
      article.append(aliases);
    }
    const link=safeUrl(item);
    if(item.link_review?.state==='broken'){
      const blocked=document.createElement('span');blocked.className='muted';
      blocked.textContent='주소 오류 확인 · 이동 중지';article.append(blocked);
      const official=safeUrl({url:item.link_review.alternative_url});
      if(official){
        const alternate=document.createElement('a');alternate.className='alternative';
        alternate.textContent='공식 안내 열기';alternate.href=official.href;alternate.target='_blank';alternate.rel='noopener noreferrer';
        article.append(alternate);
      }
    }else if(!link){
      const blocked=document.createElement('span');blocked.className='muted';blocked.textContent='주소 확인 후 제공 예정';article.append(blocked);
    }else if(link.protocol==='https:'&&item.transport==='https'){
      const open=document.createElement('a');open.className='open';open.textContent='↗ 사이트 열기';
      open.href=link.href;open.target='_blank';open.rel='noopener noreferrer';article.append(open);
    }else if(link.protocol==='http:'&&item.transport==='http-warning'){
      const details=document.createElement('details');details.className='warning';
      const summary=document.createElement('summary');summary.textContent='HTTP 주소 · 주의 후 열기';
      const note=document.createElement('p');note.textContent='암호화되지 않은 외부 사이트입니다. 로그인 정보나 개인정보를 입력하지 않도록 주의하세요.';
      const open=document.createElement('a');open.href=link.href;open.target='_blank';open.rel='noopener noreferrer';
      open.textContent='주의사항 확인 후 원문 이동';details.append(summary,note,open);article.append(details);
      const alternative=secureAlternatives[item.id];
      const secure=alternative&&safeUrl({url:alternative.url});
      if(secure?.protocol==='https:'){
        const safeOpen=document.createElement('a');safeOpen.className='alternative';
        safeOpen.textContent=`↗ ${alternative.label} (HTTPS)`;
        safeOpen.href=secure.href;safeOpen.target='_blank';safeOpen.rel='noopener noreferrer';
        safeOpen.setAttribute('aria-label',`${alternative.label}, 원 기관의 별도 공식 페이지 새 창 열기`);
        article.append(safeOpen);
        const altNote=document.createElement('small');altNote.className='alternative-note';
        altNote.textContent='공식 별도 페이지 · 원래 대표 홈페이지와 다를 수 있습니다.';
        article.append(altNote);
      }
    }else{
      const blocked=document.createElement('span');blocked.className='muted';blocked.textContent='주소 재검증 필요';article.append(blocked);
    }
    return article;
  }
  function render(){
    nodes.cards.replaceChildren();
    const subset=filtered.slice(0,limit);
    if(!subset.length){const empty=document.createElement('p');empty.className='empty';empty.textContent='검색 결과가 없습니다.';nodes.cards.append(empty)}
    else{const frag=document.createDocumentFragment();subset.forEach(item=>frag.append(makeTile(item)));nodes.cards.append(frag)}
    nodes.count.textContent=`${filtered.length}개 중 ${subset.length}개 표시`;
    nodes['load-more'].hidden=subset.length>=filtered.length;
  }
  function update(){
    filtered=catalogView.search(entries,nodes.category.value,nodes.search.value);
    limit=perPage;render();
  }
  nodes.search.addEventListener('input',update);
  nodes.category.addEventListener('change',update);
  nodes.filters.addEventListener('reset',event=>{
    event.preventDefault();
    nodes.search.value='';
    nodes.category.value='전체';
    update();
  });
  nodes['load-more'].addEventListener('click',()=>{limit+=perPage;render()});
  update();
})();
