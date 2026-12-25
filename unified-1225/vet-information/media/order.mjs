export function restoreOrder(saved, defaults) {
  if (!Array.isArray(saved)) return [...defaults];
  const allowed = new Set(defaults), seen = new Set();
  const valid = saved.filter(id => typeof id === 'string' && allowed.has(id) && !seen.has(id) && seen.add(id));
  return [...valid, ...defaults.filter(id => !seen.has(id))];
}
export function moveItem(order, id, direction) {
  const next = [...order], from = next.indexOf(id), to = from + direction;
  if (from < 0 || ![-1, 1].includes(direction) || to < 0 || to >= next.length) return next;
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
export function restoreHidden(saved, defaults) {
  const allowed = new Set(defaults);
  return new Set(Array.isArray(saved) ? saved.filter(id => typeof id === 'string' && allowed.has(id)) : []);
}
export function moveVisibleItem(order, id, direction, hidden) {
  const visible = order.filter(item => !hidden.has(item));
  const from = visible.indexOf(id), to = from + direction;
  if (from < 0 || ![-1, 1].includes(direction) || to < 0 || to >= visible.length) return [...order];
  const next = [...order], a = next.indexOf(id), b = next.indexOf(visible[to]);
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}
export function validateSite(name, url) {
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 80) return { error: '사이트 이름을 1~80자로 입력해 주세요.' };
  if (typeof url !== 'string' || url.length > 2048 || /[\u0000-\u0020\u007f]/.test(url.trim())) return { error: '공백 없는 http:// 또는 https:// 주소를 입력해 주세요.' };
  let parsed;
  try { parsed = new URL(url.trim()); } catch { return { error: 'http:// 또는 https://로 시작하는 올바른 주소를 입력해 주세요.' }; }
  if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password) return { error: '로그인 정보가 포함되지 않은 http:// 또는 https:// 주소만 추가할 수 있습니다.' };
  return { name: name.trim(), url: parsed.href };
}
export function restoreCustom(saved, officialIds) {
  if (!Array.isArray(saved)) return [];
  const seen = new Set(officialIds), urls = new Set();
  return saved.flatMap(item => {
    if (!item || typeof item.id !== 'string' || !/^custom-[a-z0-9-]+$/.test(item.id) || seen.has(item.id)) return [];
    const valid = validateSite(item.name, item.url);
    if (valid.error || urls.has(valid.url)) return [];
    seen.add(item.id); urls.add(valid.url);
    return [{ id: item.id, name: valid.name, url: valid.url, category: 'custom', region: 'world' }];
  }).slice(0, 200);
}
export function restorePersonalState(saved, officialIds, customIds, initialIds) {
  const defaults = [...officialIds, ...customIds];
  const order = restoreOrder(saved?.order, defaults);
  const hidden = restoreHidden(saved?.hidden, defaults);
  if (Array.isArray(saved?.order)) {
    const known = new Set(saved.order);
    officialIds.forEach(id => { if (!known.has(id)) hidden.add(id); });
  } else {
    const initial = new Set(initialIds);
    officialIds.forEach(id => { if (!initial.has(id)) hidden.add(id); });
  }
  return { order, hidden };
}
export function addToPersonal(order, hidden, selected) {
  const allowed = new Set(order);
  const ids = [...new Set(selected)].filter(id => allowed.has(id));
  const nextHidden = new Set(hidden);
  ids.forEach(id => nextHidden.delete(id));
  return { order: [...ids, ...order.filter(id => !ids.includes(id))], hidden: nextHidden };
}

export function prioritizeCategories(order, selected) {
 const chosen=new Set(Array.isArray(selected)?selected:[]);
 return [...order.filter(id=>chosen.has(id)),...order.filter(id=>!chosen.has(id))];
}
export function matchesDevice(item, selected) {
 if(selected==='all'||selected==='web')return true;
 const platforms=(item.apps||[]).map(link=>link.platform);
 if(selected==='pc')return platforms.some(x=>['pc','windows','macos'].includes(x));
 if(selected==='mobile')return platforms.some(x=>['ios','android'].includes(x));
 return platforms.includes(selected);
}

export function verificationKind(item){
 if(item.access_status==='failed')return 'failed';
 if(item.access_status==='unverified')return 'unverified';
 if(item.access_status==='readable'||item.source_observed_status==='readable')return 'readable';
 return 'unverified';
}
export function matchesVerification(item,selected){return selected==='all'||verificationKind(item)===selected;}

export function itemCategories(item){return [...new Set([item.category,...(Array.isArray(item.additional_categories)?item.additional_categories:[])])];}
export function belongsToCategory(item,category){return category==='all'||itemCategories(item).includes(category);}
export function itemCategoryRank(item,order){const ranks=itemCategories(item).map(id=>order.indexOf(id)).filter(index=>index>=0);return ranks.length?Math.min(...ranks):order.length;}
