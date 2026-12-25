// Owner-only photo controls. The CG14 text draft and its receipts are untouched.
export const HOMEPAGE_MEDIA_API = '/functions/v1/clinic-homepage-media';
export const HOMEPAGE_PHOTO_LIMIT = 8;
export const HOMEPAGE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value);
const mimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const validRevision = value => Number.isSafeInteger(value) && value >= 0;
const fail = () => { throw new Error('SITE_MEDIA_RESPONSE_INVALID'); };
const copyPhotos = photos => photos.map(({id, caption}) => ({id, caption:caption.trim()}));
const samePhotos = (left, right) => JSON.stringify(copyPhotos(left)) === JSON.stringify(copyPhotos(right));

function metadata(values) {
  if (!Array.isArray(values) || values.length > HOMEPAGE_PHOTO_LIMIT) fail();
  const ids = new Set();
  return values.map(photo => {
    if (!photo || !uuid(photo.id) || ids.has(photo.id) || typeof photo.caption !== 'string' || photo.caption.length > 120 ||
        !mimeTypes.has(photo.mimeType) || !Number.isSafeInteger(photo.size) || photo.size < 1 || photo.size > HOMEPAGE_PHOTO_MAX_BYTES) fail();
    ids.add(photo.id);
    return Object.freeze({id:photo.id, caption:photo.caption, mimeType:photo.mimeType, size:photo.size});
  });
}

export function checkedHomepageMedia(value, scope) {
  if (!scope || ![scope.hospitalId, scope.roomId, scope.siteId].every(uuid) || !value || value.schema !== 'DP_HOMEPAGE_MEDIA_V1' ||
      value.hospitalId !== scope.hospitalId || value.roomId !== scope.roomId || value.siteId !== scope.siteId || !validRevision(value.revision)) fail();
  const publication = value.publication;
  if (!publication || !['NONE', 'PUBLISHED', 'WITHDRAWN'].includes(publication.state) || typeof publication.homepagePublished !== 'boolean' ||
      !(publication.revision === null || validRevision(publication.revision) && publication.revision <= value.revision)) fail();
  return Object.freeze({revision:value.revision, photos:Object.freeze(metadata(value.photos)),
    publication:Object.freeze({state:publication.state, revision:publication.revision, homepagePublished:publication.homepagePublished,
      photos:Object.freeze(metadata(publication.photos))})});
}

export function checkedHomepagePhoto(value, photo) {
  if (!value || value.schema !== 'DP_HOMEPAGE_PHOTO_V1' || value.photoId !== photo.id || value.mimeType !== photo.mimeType ||
      typeof value.base64 !== 'string' || value.base64.length > Math.ceil(HOMEPAGE_PHOTO_MAX_BYTES / 3) * 4 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value.base64)) fail();
  let binary;
  try { binary = atob(value.base64); } catch { fail(); }
  if (binary.length !== photo.size) fail();
  return new Blob([Uint8Array.from(binary, char => char.charCodeAt(0))], {type:photo.mimeType});
}

export function validateHomepagePhotoFile(file) {
  if (!file || !mimeTypes.has(file.type)) throw Object.assign(new Error('사진 형식'), {code:'SITE_MEDIA_FILE_INVALID'});
  if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > HOMEPAGE_PHOTO_MAX_BYTES) {
    throw Object.assign(new Error('사진 크기'), {code:'SITE_MEDIA_FILE_TOO_LARGE'});
  }
  return file;
}

function fileBase64(file, doc) {
  return new Promise((resolve, reject) => {
    const reader = new doc.defaultView.FileReader();
    reader.onerror = () => reject(new Error('사진 파일을 읽지 못했습니다.'));
    reader.onload = () => {
      const result = String(reader.result || '');
      const prefix = 'data:' + file.type + ';base64,';
      if (!result.startsWith(prefix)) return reject(new Error('사진 형식을 확인할 수 없습니다.'));
      resolve(result.slice(prefix.length));
    };
    reader.readAsDataURL(file);
  });
}

function errorMessage(error) {
  return ({
    SITE_MEDIA_REVISION_CONFLICT:'다른 화면에서 사진 구성이 변경됐습니다. 서버 사진을 다시 읽고 편집해 주세요.',
    SITE_MEDIA_HOME_REQUIRED:'동물병원 기본 정보를 먼저 저장하면 사진을 등록할 수 있습니다.',
    SITE_MEDIA_HOME_NOT_PUBLISHED:'동물병원 홈페이지를 먼저 공개한 뒤 사진을 공개해 주세요.',
    SITE_MEDIA_PHOTO_LIMIT:'사진은 최대 8장까지 등록할 수 있습니다.',
    SITE_MEDIA_FILE_INVALID:'사진 파일을 확인할 수 없습니다. JPG·PNG·WebP로 저장하거나 사진 크기를 줄여 다시 선택해 주세요.',
    SITE_MEDIA_FILE_TOO_LARGE:'사진 한 장의 크기는 5MB 이하로 준비해 주세요.',
    SITE_MEDIA_SCOPE_DENIED:'현재 동물병원의 원장 권한을 다시 확인해 주세요.',
    SITE_MEDIA_REQUEST_KEY_REUSED:'사진 요청을 확인하지 못했습니다. 서버 사진을 다시 읽어 주세요.',
  })[error?.code] || ((error?.status === 401 && error.authRequired !== false) ? '다시 로그인한 뒤 사진을 확인해 주세요.' :
    '사진 요청 결과를 확인하지 못했습니다. 서버 사진 다시 읽기로 저장된 상태를 확인해 주세요.');
}

export function mountHomepageMediaEditor(host, {client, active, onChange=()=>{}, onBusy=()=>{}, readFile=fileBase64, compact=false}={}) {
  const doc = host.ownerDocument;
  host.classList.add('homepage-photos');
  host.innerHTML = `<header class="photo-heading"><div><p class="photo-eyebrow">OUR CLINIC</p><h3>사진으로 전하는 우리 동물병원</h3></div><span class="photo-count" data-photo-count>0 / 8</span></header>
    <p class="photo-intro">첫 번째 사진이 홈페이지의 대표 사진이 됩니다. 실제 동물병원과 의료진 사진을 직접 올려 주세요.</p>
    <div class="photo-upload"><span class="photo-upload-symbol" aria-hidden="true">＋</span><strong>우리 동물병원 사진 등록</strong><p>JPG · PNG · WebP / 한 장당 5MB 이하 / 최대 8장</p><button type="button" data-photo-pick>사진 선택하기</button><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="등록할 동물병원 사진 선택" data-photo-file hidden></div>
    <p class="photo-status" role="status" aria-live="polite" data-photo-status>동물병원 정보를 확인한 뒤 사진을 불러옵니다.</p>
    <div class="photo-grid" data-photo-grid></div>
    <div class="photo-empty" data-photo-empty hidden><strong>사진을 등록하면 홈페이지의 첫인상이 달라집니다.</strong><p>등록 전에는 공용 대표 이미지가 표시됩니다. 동물병원 내부, 외관, 원장님 사진으로 바꿔 보세요.</p></div>
    <div class="photo-edit-actions"><button type="button" class="primary" data-photo-save>사진 구성 저장</button><button type="button" data-photo-reset>사진 편집 취소</button><button type="button" data-photo-reload>서버 사진 다시 읽기</button></div>
    <p class="photo-storage-note">사진 업로드와 구성 저장은 비공개입니다. 홈페이지에 보이게 하려면 아래에서 사진을 공개해 주세요. 사진 목록에서 빼도 현재 공개된 사진은 새 구성을 공개하기 전까지 유지됩니다.</p>
    <section class="photo-publication"><div><span class="photo-eyebrow">공개 상태</span><h4 data-photo-publication-title>사진 공개 전</h4><p data-photo-publication-note>동물병원 홈페이지 공개 상태를 함께 확인합니다.</p></div><div class="photo-publication-actions"><button type="button" class="primary" data-photo-publish>저장한 사진 공개하기</button><button type="button" data-photo-withdraw>공개 사진 내리기</button></div>
      <div class="photo-confirm" data-photo-confirm hidden><label><input type="checkbox" data-photo-ack><span data-photo-confirm-text></span></label><div><button type="button" class="primary" data-photo-confirm-action>확인하고 적용</button><button type="button" data-photo-confirm-cancel>취소</button></div></div>
    </section>`;
  const find = selector => host.querySelector(selector);
  if(compact){
    host.classList.add('photo-compact');
    find('.photo-heading h3').textContent='병원 사진';
    find('.photo-upload strong').textContent='사진 선택';
    find('.photo-upload p').textContent='JPG · PNG · WebP, 5MB 이하';
    find('[data-photo-pick]').textContent='사진 선택';
    find('[data-photo-publish]').textContent='홈페이지에 올리기';
    find('[data-photo-withdraw]').textContent='기본 사진으로';
    const advanced=doc.createElement('details'),summary=doc.createElement('summary');
    advanced.className='photo-advanced';summary.textContent='사진 관리';
    const actions=find('.photo-edit-actions');actions.before(advanced);advanced.append(summary,actions);
  }
  const list = find('[data-photo-grid]'), status = find('[data-photo-status]'), file = find('[data-photo-file]');
  const urls = new Map();
  let scope = null, snapshot = null, edits = [], busy = false, locked = true, alive = true, generation = 0;
  let hasHomepage = false, needsRefresh = false, confirmation = null;
  const current = () => alive && active() && Boolean(scope);
  const dirty = () => Boolean(snapshot && !samePhotos(edits, snapshot.photos));
  const message = text => { if (alive && active()) status.textContent = text; };
  const available = () => current() && hasHomepage && !busy && !locked && !needsRefresh;
  const request = async (operation, extra={}) => {
    if (!current()) throw new Error('SITE_MEDIA_SCOPE_INACTIVE');
    const captured = scope;
    const result = await client.request(HOMEPAGE_MEDIA_API, {method:'POST', body:{operation, hospitalId:captured.hospitalId, roomId:captured.roomId, ...extra}});
    if (!current() || scope !== captured) throw new Error('SITE_MEDIA_SCOPE_INACTIVE');
    return result;
  };
  const media = () => {
    const photos = edits.filter(photo => urls.has(photo.id)).map(photo => ({id:photo.id, url:urls.get(photo.id), alt:photo.caption}));
    return {photos, representativePhotoId:edits[0]?.id ?? null};
  };
  const changed = () => { if (alive && active()) onChange(media()); };
  function closeConfirmation() {
    confirmation = null; find('[data-photo-confirm]').hidden = true; find('[data-photo-ack]').checked = false;
  }
  function controls() {
    if (!alive) return;
    const enabled = available();
    host.setAttribute('aria-busy', String(busy));
    find('[data-photo-count]').textContent = edits.length + ' / ' + HOMEPAGE_PHOTO_LIMIT;
    find('[data-photo-pick]').disabled = !enabled || !snapshot || dirty() || edits.length >= HOMEPAGE_PHOTO_LIMIT;
    file.disabled = find('[data-photo-pick]').disabled;
    find('[data-photo-save]').disabled = !enabled || !dirty();
    find('[data-photo-reset]').disabled = !enabled || !dirty();
    find('[data-photo-reload]').disabled = !current() || !hasHomepage || busy || locked || dirty() && !needsRefresh;
    for (const input of list.querySelectorAll('input')) input.disabled = !enabled;
    for (const button of list.querySelectorAll('button')) button.disabled = !enabled || button.dataset.unavailable === 'true';
    const publication = snapshot?.publication;
    find('[data-photo-publish]').disabled = !enabled || (!compact && dirty()) || !snapshot || !edits.length || !publication?.homepagePublished;
    find('[data-photo-withdraw]').disabled = !enabled || dirty() || publication?.state !== 'PUBLISHED';
    find('[data-photo-withdraw]').hidden = publication?.state !== 'PUBLISHED';
    find('[data-photo-ack]').disabled = !enabled;
    find('[data-photo-confirm-action]').disabled = !enabled || !confirmation || !find('[data-photo-ack]').checked;
    find('[data-photo-confirm-cancel]').disabled = busy;
    find('[data-photo-empty]').hidden = compact || !snapshot || edits.length > 0;
    if(compact && needsRefresh){const advanced=find('.photo-advanced');if(advanced)advanced.open=true;}
    const published = publication?.state === 'PUBLISHED';
    find('[data-photo-publication-title]').textContent = published ? '사진 ' + publication.photos.length + '장 공개 설정됨' : publication?.state === 'WITHDRAWN' ? '사진 공개를 내렸습니다' : '사진 공개 전';
    find('[data-photo-publication-note]').textContent = !hasHomepage ? '기본 정보를 먼저 저장한 뒤 사진을 등록해 주세요.' :
      !publication?.homepagePublished ? '동물병원 홈페이지가 공개되면 사진도 공개할 수 있습니다.' :
      published && publication.revision === snapshot.revision ? '지금 저장된 사진 구성이 보호자 홈페이지에 표시됩니다.' :
      published ? '저장된 사진 구성과 공개된 구성이 다릅니다. 내용을 확인한 뒤 새로 공개해 주세요.' :
      '사진을 공개하면 보호자 홈페이지에 반영됩니다. 공용 이미지는 첫 번째 사진으로 바뀝니다.';
  }
  function renderList() {
    list.replaceChildren();
    edits.forEach((photo, index) => {
      const card = doc.createElement('article'); card.className = 'photo-card'; card.dataset.photoId = photo.id;
      const imageFrame = doc.createElement('div'); imageFrame.className = 'photo-frame';
      if (urls.has(photo.id)) {
        const image = doc.createElement('img'); image.src = urls.get(photo.id); image.alt = photo.caption || '등록한 동물병원 사진 ' + (index + 1); image.loading = 'lazy'; imageFrame.append(image);
      } else {
        const loading = doc.createElement('span'); loading.textContent = '사진 불러오는 중'; imageFrame.append(loading);
      }
      if (index === 0) {const badge=doc.createElement('span'); badge.className='photo-hero-badge'; badge.textContent='대표 사진'; imageFrame.append(badge);}
      const content = doc.createElement('div'); content.className = 'photo-card-content';
      const label = doc.createElement('label'); label.textContent = '사진 설명';
      const caption = doc.createElement('input'); caption.type='text'; caption.maxLength=120; caption.value=photo.caption; caption.placeholder='예: 동물병원 입구, 진료실, 대표원장'; caption.setAttribute('aria-label',(index+1)+'번째 사진 설명');
      caption.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing)event.preventDefault();});
      caption.addEventListener('input', () => {
        if (!available()) return;
        photo.caption = caption.value; closeConfirmation(); controls(); changed();
      }); label.append(caption); content.append(label);
      const actions = doc.createElement('div'); actions.className='photo-card-actions';
      const button = (text, action, unavailable=false) => {
        const item=doc.createElement('button'); item.type='button'; item.textContent=text; item.dataset.unavailable=String(unavailable); item.setAttribute('aria-label',(index+1)+'번째 사진 '+text);
        item.addEventListener('click', () => {if(!available()||unavailable)return;action();closeConfirmation();renderList();controls();changed();}); actions.append(item);
      };
      button('대표로', () => {edits.unshift(edits.splice(index,1)[0]);}, index===0);
      button('앞으로', () => {[edits[index-1],edits[index]]=[edits[index],edits[index-1]];}, index===0);
      button('뒤로', () => {[edits[index+1],edits[index]]=[edits[index],edits[index+1]];}, index===edits.length-1);
      button('목록에서 빼기', () => {edits.splice(index,1);});
      content.append(actions);
      if(compact){
        const detail=doc.createElement('details'),summary=doc.createElement('summary');summary.textContent='사진 편집';
        detail.className='photo-item-detail';detail.append(summary,content);card.append(imageFrame,detail);
      }else card.append(imageFrame,content);
      list.append(card);
    });
    controls();
  }
  function adopt(value) {
    snapshot = checkedHomepageMedia(value, scope); edits=copyPhotos(snapshot.photos); needsRefresh=false; closeConfirmation();
    const keep=new Set(snapshot.photos.map(photo=>photo.id));
    for(const [id,url] of urls){if(!keep.has(id)){URL.revokeObjectURL(url);urls.delete(id);}}
    renderList(); changed();
  }
  async function readImages() {
    const captured = generation;
    for (const photo of snapshot?.photos || []) {
      if (!current() || captured !== generation) return;
      if (urls.has(photo.id)) continue;
      try {
        const value = await request('READ_PHOTO', {photoId:photo.id});
        if (!current() || captured !== generation || !edits.some(item=>item.id===photo.id)) return;
        const blob = checkedHomepagePhoto(value, photo);
        urls.set(photo.id, URL.createObjectURL(blob));
        const frame=[...list.querySelectorAll('[data-photo-id]')].find(item=>item.dataset.photoId===photo.id)?.querySelector('.photo-frame');
        if(frame){
          frame.querySelector(':scope > span:not(.photo-hero-badge)')?.remove();
          const image=doc.createElement('img');image.src=urls.get(photo.id);image.alt=edits.find(item=>item.id===photo.id)?.caption||'등록한 동물병원 사진';image.loading='lazy';frame.prepend(image);
        }
        changed();
      } catch {
        if (!current() || captured !== generation) return;
        const target=[...list.querySelectorAll('[data-photo-id]')].find(item=>item.dataset.photoId===photo.id)?.querySelector('.photo-frame > span');
        if(target)target.textContent='사진을 다시 불러와 주세요';
      }
    }
  }
  async function work(callback) {
    if (busy || !current()) return;
    busy=true; controls(); onBusy(true);
    try {await callback();}
    catch(error){if(current())message(errorMessage(error));}
    finally{busy=false; if(alive&&active()){controls();onBusy(false);}}
  }
  async function load() {
    if (!current() || !hasHomepage || dirty() && !needsRefresh || busy) return;
    await work(async()=>{
      message('서버에 저장된 사진을 확인하고 있습니다.');
      const result=await request('READ');
      if(!current())return;
      generation++; adopt(result); message(compact?'':'서버의 비공개 사진 목록을 확인했습니다.');
      void readImages();
    });
  }
  async function transact(operation, extra={}) {
    const before=snapshot, requestKey=crypto.randomUUID();
    const result=await request(operation,{requestKey,expectedRevision:before.revision,...extra});
    if(!current()||snapshot!==before)return false;
    const expected=before.revision+1;
    if(result?.receipt?.requestKey!==requestKey||result?.receipt?.operation!==operation||result?.receipt?.revision!==expected||result.revision!==expected)fail();
    if(operation==='SAVE'&&!samePhotos(result.photos,extra.photos))fail();
    generation++;adopt(result);return true;
  }
  async function mutate(operation, extra={}) {
    if(!available()||!snapshot)return;
    let prepared=false;
    await work(async()=>{
      message(operation==='UPLOAD'?'사진을 비공개로 저장하고 있습니다.':'사진 구성을 적용하고 있습니다.');
      try{
        if(compact&&operation==='PUBLISH'){
          if(!snapshot.publication.homepagePublished||!edits.length)return;
          if(dirty()){
            const chosen=copyPhotos(edits);
            if(!await transact('SAVE',{photos:chosen}))return;
            prepared=true;
            if(!current()||locked||!snapshot.publication.homepagePublished||!samePhotos(snapshot.photos,chosen))return;
          }
        }
        if(!await transact(operation,extra))return;
        const regular={UPLOAD:'사진을 서버에 비공개로 저장했습니다. 대표 사진과 순서를 확인해 주세요.',SAVE:'사진 구성을 비공개로 저장했습니다. 공개할 준비가 되면 사진 공개하기를 눌러 주세요.',PUBLISH:'저장한 사진 구성을 홈페이지에 공개했습니다.',WITHDRAW:'공개 사진을 내렸습니다. 등록한 사진은 비공개 목록에 보관됩니다.'};
        const simple={UPLOAD:'사진을 선택했어요. 올리기를 누르면 홈페이지에 보여요.',SAVE:'사진 구성을 저장했어요.',PUBLISH:'홈페이지에 사진을 올렸어요.',WITHDRAW:'기본 사진으로 되돌렸어요.'};
        message((compact?simple:regular)[operation]);
        void readImages();
      }catch(error){
        // Keep any verified private SAVE, but never retry or claim an uncertain publication.
        needsRefresh=!error?.status||error.status>=500||error.status===409;
        closeConfirmation();
        if(prepared){message('사진 구성은 저장했지만 공개 상태를 확인하지 못했어요. 서버 사진을 다시 읽어 주세요.');needsRefresh=true;return;}
        throw error;
      }
    });
  }
  find('[data-photo-pick]').addEventListener('click',()=>{if(!file.disabled)file.click();});
  file.addEventListener('change',async()=>{
    const chosen=file.files?.[0];file.value='';if(!chosen||!available()||dirty())return;
    try{
      validateHomepagePhotoFile(chosen);
      const captured=scope;
      busy=true;controls();onBusy(true);message('사진 파일을 준비하고 있습니다.');
      let base64;
      try{base64=await readFile(chosen,doc);}
      finally{busy=false;if(alive&&active()){controls();onBusy(false);}}
      if(!current()||scope!==captured||!available())return;
      await mutate('UPLOAD',{file:{mimeType:chosen.type,base64},caption:''});
    }catch(error){message(errorMessage(error));}
  });
  find('[data-photo-save]').addEventListener('click',()=>{if(dirty())void mutate('SAVE',{photos:copyPhotos(edits)});});
  find('[data-photo-reset]').addEventListener('click',()=>{
    if(!available()||!snapshot)return;edits=copyPhotos(snapshot.photos);closeConfirmation();renderList();changed();message('이번 사진 구성 편집을 취소했습니다. 서버의 저장 목록을 유지합니다.');
  });
  find('[data-photo-reload]').addEventListener('click',()=>{void load();});
  const review=operation=>{
    if(!available()||!snapshot||(dirty()&&(!compact||operation!=='PUBLISH')))return;
    if(operation==='PUBLISH'&&(!snapshot.publication.homepagePublished||!edits.length))return;
    if(operation==='WITHDRAW'&&snapshot.publication.state!=='PUBLISHED')return;
    if(compact){void mutate(operation,{confirmed:true});return;}
    confirmation=operation;find('[data-photo-confirm]').hidden=false;find('[data-photo-ack]').checked=false;
    find('[data-photo-confirm-text]').textContent=operation==='PUBLISH'?'저장한 사진과 설명을 보호자 홈페이지에 공개합니다.':'홈페이지의 공개 사진을 내리고 공용 대표 이미지로 표시합니다. 비공개 사진은 보관합니다.';
    controls();
  };
  find('[data-photo-publish]').addEventListener('click',()=>review('PUBLISH'));
  find('[data-photo-withdraw]').addEventListener('click',()=>review('WITHDRAW'));
  find('[data-photo-ack]').addEventListener('change',controls);
  find('[data-photo-confirm-cancel]').addEventListener('click',()=>{closeConfirmation();controls();});
  find('[data-photo-confirm-action]').addEventListener('click',()=>{
    if(confirmation&&find('[data-photo-ack]').checked)void mutate(confirmation,{confirmed:true});
  });
  controls();
  return {
    get media(){return media();},
    get savedMedia(){const photos=(snapshot?.photos||[]).filter(photo=>urls.has(photo.id)).map(photo=>({id:photo.id,url:urls.get(photo.id),alt:photo.caption}));return {photos,representativePhotoId:snapshot?.photos[0]?.id??null};},
    get busy(){return busy;},
    setContext(value,{saved=false}={}){
      if(!alive)return;
      if(!value||![value.hospitalId,value.roomId,value.siteId].every(uuid))fail();
      if(scope&&['hospitalId','roomId','siteId'].some(key=>value[key]!==scope[key]))fail();
      if(!scope)scope=Object.freeze({...value});hasHomepage=saved;
      if(!saved)message('동물병원 기본 정보를 먼저 저장하면 사진을 등록할 수 있습니다.');
      controls();
    },
    setLocked(value){locked=Boolean(value);controls();},
    load,
    dispose(){alive=false;generation++;for(const url of urls.values())URL.revokeObjectURL(url);urls.clear();host.replaceChildren();},
  };
}
