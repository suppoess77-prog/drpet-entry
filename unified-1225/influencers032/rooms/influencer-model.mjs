// Presentation/local draft contract only. No fetch, storage, provider or permissions changes.
export const INFLUENCER_ROUTE = 'influencers';
export const PROMOTION_STEPS = Object.freeze(['신청 초안', '닥터펫 접수·검토', '인플루언서 모집', '닥터펫 최종 선정', '홍보 활동·결과 확인']);
const active = row => row?.status === 'ACTIVE';
export function roomInfluencerAccess({state, room, kind} = {}) {
  const me = state?.me;
  if (!['hospital', 'vet', 'enterprise'].includes(kind) || !state?.roomVerified || state.busy || state.sessionExpired || !state.session?.user?.id || !Number.isFinite(state.session.expires_at) || state.session.expires_at * 1000 <= Date.now() || me?.state !== 'ACTIVE' || me.status !== 'ACTIVE' || !me.permissions?.includes('ROOM_READ') || !active(room)) return null;
  const type = {hospital:'HOSPITAL_PRIVATE', vet:'VET_PRIVATE', enterprise:'ENTERPRISE_PRIVATE'}[kind];
  if (room.room_type !== type || !me.rooms?.some(r => r.id === room.id && active(r) && r.room_type === type)) return null;
  if (kind === 'vet' && !me.roles?.includes('VET')) return null;
  if (kind === 'enterprise' && !me.roles?.includes('ENTERPRISE_USER')) return null;
  const field = kind === 'hospital' ? 'hospital_id' : 'enterprise_id';
  if (kind !== 'vet' && (!room[field] || !me.affiliations?.some(a => a[field] === room[field] && active(a) && a.verification_status === 'VERIFIED'))) return null;
  return Object.freeze({kind, expiresAt:state.session.expires_at * 1000, canRequest:kind !== 'vet', subjectId:kind === 'vet' ? me.id : room[field], subjectName:room.name || ({hospital:'현재 병원',vet:'개인 수의사',enterprise:'현재 기업'}[kind]), key:JSON.stringify([state.session.user.id, me.id, room.id, kind, state.loadGeneration])});
}
export function ownerInfluencerAccess(context) {
  if (context?.active !== true || !['authId','personId','hospitalId','roomId','contextId'].every(k => typeof context[k] === 'string' && context[k]) || !Number.isSafeInteger(context.generation)) return null;
  // Input comes ONLY from the existing verified owner-context port, not a URL or form.
  return Object.freeze({kind:'hospital', canRequest:true, subjectId:context.hospitalId, subjectName:'현재 병원 · 원장 관리영역', key:JSON.stringify([context.authId,context.personId,context.hospitalId,context.roomId,context.contextId,context.generation])});
}
const RESERVED = new Set(['p','reel','reels','stories','explore','accounts','direct','about','developer','legal']);
export function instagramProfile(value) {
  const raw = String(value ?? '').trim();
  let handle = raw.replace(/^@/, '');
  if (/^https?:\/\//i.test(raw)) {
    let u; try {u = new URL(raw);} catch {throw Error('인스타그램 프로필 주소를 확인해 주세요.');}
    if (u.protocol !== 'https:' || !['instagram.com','www.instagram.com'].includes(u.hostname) || u.username || u.password || u.port || u.search || u.hash) throw Error('HTTPS 인스타그램 프로필 주소만 사용할 수 있습니다.');
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length !== 1) throw Error('게시물·릴스가 아닌 프로필 주소가 필요합니다.');
    handle = parts[0];
  }
  if (!/^[a-zA-Z0-9._]{1,30}$/.test(handle) || RESERVED.has(handle.toLowerCase()) || handle.endsWith('.') || handle.includes('..')) throw Error('인스타그램 ID를 확인해 주세요.');
  return Object.freeze({handle, url:`https://www.instagram.com/${handle}/`});
}
const clean = (v, max = 100) => String(v ?? '').trim().slice(0,max);
export function naverBlogProfile(value) {
  let url; try { url = new URL(value); } catch { throw Error('블로그 프로필 주소를 확인해 주세요.'); }
  if (url.protocol !== 'https:' || url.hostname !== 'blog.naver.com' || url.username || url.password || url.port || url.search || url.hash || !/^\/[a-z0-9_-]{2,50}\/?$/i.test(url.pathname)) throw Error('네이버 블로그 프로필 주소만 사용할 수 있습니다.');
  return `https://blog.naver.com/${url.pathname.split('/')[1].toLowerCase()}`;
}
export function supporterCohortLabel(value) {
  if (/^[1-8]기$/.test(value)) return `닥터펫 서포터즈 ${value}`;
  if (value === '네이버 인플루언서') return value;
  return '기수 미확인';
}
export function normalizeInfluencers(records = []) {
  if (!Array.isArray(records) || records.length > 10000) throw Error('명단 형식을 확인해 주세요.');
  const seen = new Set();
  return records.map(row => {
    if (!row || typeof row !== 'object') throw Error('명단 항목을 확인해 주세요.');
    const profile = instagramProfile(row.instagramUrl || row.instagramId || row.handle);
    const id = profile.handle.toLowerCase();
    if (seen.has(id)) return null;
    seen.add(id);
    return Object.freeze({id, ...profile, displayName:clean(row.maskedName || row.displayName) || profile.handle, region:clean(row.region), locality:clean(row.locality), cohorts:Object.freeze((row.cohorts || []).filter(x=>/^[1-8]기$/.test(x)||x==='네이버 인플루언서')), blogUrls:Object.freeze([...new Set((row.blogUrls || []).map(naverBlogProfile))]), category:clean(row.category), introduction:clean(row.introduction,300)});
  }).filter(Boolean);
}
// Future explicit import boundary: parsing only, never uploads/saves or invents profiles.
export function parseInfluencerCSV(text) {
  if (typeof text !== 'string' || text.length > 1000000) throw Error('CSV는 1MB 이내여야 합니다.');
  const rows = []; let row = [], cell = '', quote = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '"') {if (quote && src[i+1] === '"') {cell += '"'; i++;} else quote = !quote;}
    else if (c === ',' && !quote) {row.push(cell); cell = '';}
    else if ((c === '\n' || c === '\r') && !quote) {if(c === '\r' && src[i+1] === '\n') i++; row.push(cell); if(row.some(x=>x.trim()))rows.push(row);row=[];cell='';}
    else cell += c;
  }
  if (quote) throw Error('CSV 따옴표가 닫히지 않았습니다.');
  row.push(cell); if(row.some(x=>x.trim()))rows.push(row);
  if(!rows.length)return [];
  const headings = rows.shift().map(s=>s.trim()), allowed = ['instagramId','instagramUrl','handle','displayName','region','category','introduction'];
  if (!headings.some(s=>['instagramId','instagramUrl','handle'].includes(s)) || new Set(headings).size !== headings.length || headings.some(s=>!allowed.includes(s))) throw Error('CSV 헤더: instagramId 또는 instagramUrl, displayName, region, category, introduction');
  return normalizeInfluencers(rows.map(cells=>{if(cells.length!==headings.length)throw Error('CSV 열 개수를 확인해 주세요.');return Object.fromEntries(headings.map((h,i)=>[h,cells[i]]));}));
}
export function createPromotionDraft(input, access) {
  if (!access?.canRequest || !['hospital','enterprise'].includes(access.kind)) throw Error('병원 또는 기업 명의에서 작성할 수 있습니다.');
  const title = clean(input.title,120), description = clean(input.description,4000);
  if (!title || !description) throw Error('홍보 제목과 소개를 입력해 주세요.');
  const capacity = Number(input.capacity);
  if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 10000) throw Error('희망 모집 인원은 1~10,000명으로 입력해 주세요.');
  const startsAt = clean(input.startsAt,10), endsAt = clean(input.endsAt,10);
  const validDate = value => {if(!value)return true;if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const date=new Date(value+'T00:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;};
  if (!validDate(startsAt) || !validDate(endsAt) || startsAt && endsAt && startsAt > endsAt) throw Error('희망 활동 기간을 확인해 주세요.');
  return Object.freeze({schema:'INFLUENCER_PROMOTION_LOCAL_DRAFT_V1',state:'DRAFT',delivery:'UNCONNECTED',subjectType:access.kind === 'hospital'?'HOSPITAL':'ENTERPRISE',subjectId:access.subjectId,body:{title,description,capacity,startsAt,endsAt,benefits:clean(input.benefits,2000),region:clean(input.region),requestedBudget:clean(input.requestedBudget,100),supportNeeds:['협찬·홍보가 필요해요']},broker:'DOCTORPET',recruitment:'NOT_PUBLISHED',selection:'NOT_STARTED'});
}
