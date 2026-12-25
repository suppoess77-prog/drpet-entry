const form = '/unified-1225/partner-intro/';
const review = '/unified-1225/partner-intro/review/';
const receipt = x => typeof x === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
const keys = (x, names) => !!x && typeof x === 'object' && !Array.isArray(x) &&
  Object.keys(x).length === names.length && names.every(k => Object.hasOwn(x,k));
const fail = () => { throw Error('UNCONFIRMED'); };
const text = (value, max, min=1) => typeof value === 'string' && value.length >= min && value.length <= max;
export function failureMessage(path, err) {
  if (err?.code === 'PT503' || err?.code === 'CLOSED' || err?.code === 'PGRST202')
    return path === review ? '현재 명단 열람이 열려 있지 않습니다.' : '현재 소개 접수를 받지 않습니다. 이름과 연락처를 입력할 수 없습니다.';
  if (err?.status === 403) return '이 계정은 이용 대상이 아닙니다.';
  return '이용 가능 여부를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.';
}
function checkedPage(page) {
  if (!keys(page,['ok','receipts']) || page.ok !== true || !Array.isArray(page.receipts) ||
      page.receipts.length > 25 || !page.receipts.every(r => keys(r,['receiptId','count','at']) &&
      receipt(r.receiptId) && Number.isInteger(r.count) && r.count > 0 && r.count <= 200 &&
      typeof r.at === 'string' && Number.isFinite(Date.parse(r.at))) ||
      new Set(page.receipts.map(r=>r.receiptId)).size !== page.receipts.length) fail();
  return page;
}
function checkedDetail(x,id,n) {
  if (!keys(x,['ok','receiptId','sender','people']) || x.ok !== true || x.receiptId !== id ||
      !Array.isArray(x.sender) || x.sender.length !== 5 ||
      !x.sender.every((v,i)=>text(v,[40,80,32,40,40][i],i===4?0:1)) ||
      !Array.isArray(x.people) || x.people.length !== n ||
      !x.people.every(p => keys(p,['name','role','organization','region','phone']) &&
        text(p.name,40) && text(p.role,32) && text(p.organization,80) &&
        text(p.region,40) && typeof p.phone === 'string' && /^010[0-9]{8}$/.test(p.phone))) fail();
  return x;
}
export async function openPage(path, call) {
  if (path === form) {
    const notice = await call('prepare',{});
    if (!keys(notice,['policyId','noticeSha256','text']) || !text(notice.policyId,96) ||
        !text(notice.text,8192) || !notice.text.trim() || !text(notice.noticeSha256,64,64) ||
        !/^[a-f0-9]{64}$/.test(notice.noticeSha256)) fail();
    const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(notice.text));
    if (Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('') !== notice.noticeSha256) fail();
    return {view:'form',notice,send: envelope => call('submit',envelope)};
  }
  if (path !== review) fail();
  let page = checkedPage(await call('assigned',{}));
  return {view:'review',first:page,async call(op,args) {
    if (op === 'assigned') {
      if (!keys(args,[]) && !(keys(args,['before']) && page.receipts.length === 25 &&
          page.receipts.at(-1).receiptId === args.before)) fail();
      return page = checkedPage(await call(op,args));
    }
    if (op !== 'read_one' || !keys(args,['receiptId'])) fail();
    const item = page.receipts.find(r => r.receiptId === args.receiptId);
    if (!item) fail();
    return checkedDetail(await call(op,args),item.receiptId,item.count);
  }};
}
