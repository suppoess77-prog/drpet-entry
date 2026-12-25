// Only the server may select the assignee. Never put the receipt or personal data into navigation state.
export async function review({call,first,surface,gate,lock,expired}){
  let version=0,clearTimer;
  const list=document.getElementById('assigned'), detail=document.getElementById('detail');
  const el=(tag,content)=>{const n=document.createElement(tag);n.textContent=content;return n};
  const button=(title,fn)=>{const b=el('button',title);b.type='button';b.addEventListener('click',fn);return b};
  const forget=()=>{version++;clearTimeout(clearTimer);detail.replaceChildren()};
  const conceal=()=>{forget();list.replaceChildren();lock('명단을 닫았습니다. 다시 열려면 이 페이지를 새로고침해 주세요.')};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)conceal()});
  window.addEventListener('pagehide',conceal);
  async function display(r){
    forget();const current=version;
    try{
      const res=await call('read_one',{receiptId:r.receiptId});
      if(expired()||current!==version||document.hidden)return;
      if(res?.ok!==true||res.receiptId!==r.receiptId||!Array.isArray(res.people)||res.people.length!==r.count||
          !Array.isArray(res.sender)||res.sender.length!==5)return conceal();
      detail.append(button('명단 닫기',forget),el('h2','소개 명단 '+res.people.length+'명'),
        el('p','제출자 · '+res.sender.slice(0,3).join(' · ')),
        el('p','최초 전략 파트너 · '+res.sender[3]),el('p','직접 전달자 · '+(res.sender[4]||'미기입')+' (관계 미확정)'));
      const rows=document.createElement('ol');
      for(const p of res.people) rows.append(el('li',[p.name,p.role,p.organization,p.region,p.phone].join(' · ')));
      detail.append(rows);detail.focus();clearTimer=setTimeout(forget,60000);
    }catch{if(current===version)conceal()}
  }
  async function load(cursor,initial){
    forget();const current=version;list.replaceChildren();
    const page=initial??await call('assigned',cursor?{before:cursor}:{});
    if(expired()||current!==version||document.hidden)return;
    if(page?.ok!==true||!Array.isArray(page.receipts)||page.receipts.length>25)return conceal();
    if(!page.receipts.length)list.append(el('p','표시할 접수증이 없습니다.'));
    page.receipts.forEach((r,index)=>{
      list.append(button((index+1)+' · '+new Date(r.at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})+' · '+r.count+'명 보기',()=>display(r)));
    });
    if(cursor)list.append(button('처음으로',()=>load().catch(conceal)));
    if(page.receipts.length===25)list.append(button('다음 접수증',()=>load(page.receipts.at(-1).receiptId).catch(conceal)));
    gate.hidden=true;surface.hidden=false;
  }
  await load(null,first);
}
