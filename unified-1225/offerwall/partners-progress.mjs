const int = n => Number.isSafeInteger(n) && n >= 0;

export function readPartnersProgress(value) {
  if (!value || value.target !== 10000 || !int(value.elapsedDays) || value.elapsedDays > 100 ||
      !["scheduled","active","closed"].includes(value.state) || !Array.isArray(value.tiers) ||
      value.tiers.length !== 4 || !value.tiers.every((t,i) => t?.level === i+1 && int(t.members))) return null;
  const total=value.tiers.reduce((n,t)=>n+t.members,0);
  if (!int(total)) return null;
  return {total, target:value.target, remaining:Math.max(0,value.target-total),
    elapsedDays:value.elapsedDays, state:value.state,
    tiers:value.tiers.map(({level,members})=>({level,members}))};
}

export function createPartnersProgressPanel(doc) {
  const host=doc.createElement("section");
  host.setAttribute("aria-label","파트너스 100일 도전");
  host.setAttribute("data-partners100d","");
  const fmt=(n)=>n.toLocaleString("ko-KR");
  function reset() { host.hidden=true; host.style.display="none"; host.replaceChildren(); }
  reset();
  return {host,reset,render(value) {
    reset();
    const data=readPartnersProgress(value);
    if (!data) return;
    const el=(name,s)=>{const node=doc.createElement(name);node.textContent=s;return node;};
    if (data.state==="scheduled") {
      host.append(el("h2","파트너스 100일 도전"),el("p","시작 예정"));
    } else {
      const state=data.state==="closed"?"도전 종료":`100일 중 ${data.elapsedDays}일 경과`;
      const list=doc.createElement("ul");
      list.append(...data.tiers.map(t=>el("li",`${t.level}차: ${fmt(t.members)}명`)));
      host.append(el("h2","파트너스 100일 도전"),
        el("p",`${state} · ${fmt(data.total)}명 / 목표 ${fmt(data.target)}명`),
        el("p",data.remaining===0?"목표 달성":`목표까지 ${fmt(data.remaining)}명`),list);
    }
    host.style.removeProperty("display");
    host.hidden=false;
  }};
}
