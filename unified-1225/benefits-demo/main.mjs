const image = name => name.endsWith('.webp') ? '/unified-1225/home/assets/'+name : '/unified-1225/home/home-motion-assets/service-'+name+'.jpg';
const pick = (name, desc, picture, group, steps) => ({name,desc,picture,group,steps});
const step = (name, desc, fields={}) => ({name,desc,fields});
export const ROOMS={
 hospital:{name:'동물병원 원장방',head:'우리 병원에 필요한\n닥터펫 서비스를 한눈에',intro:'무료 홈페이지부터 보호자 소통, 홍보와 기업 지원까지. 실제로 어떤 순서로 쓰는지 먼저 체험해 보세요.',photo:'hero.webp',caption:'동물병원과 보호자를 잇는 닥터펫',cards:[
  pick('무료 동물병원 홈페이지','우리 병원의 진료정보와 소식을 보여주는 공개 페이지를 준비해요.','01','병원 소개',[
   step('병원 정보 확인','승인된 병원에서 기본 정보를 확인하고 고쳐요.',{'병원명':'예시동물병원','진료시간':'평일 09:00–18:00'}),step('소개와 사진 준비','보호자에게 보여줄 병원 소개, 사진과 진료 안내를 정리해요.',{'소개':'진료와 방문 안내를 한곳에','예시 상태':'편집 중'}),step('공개 화면 보기','이 화면에서는 주소가 발급되거나 병원 정보가 공개되지 않아요.')]),
  pick('24시 보호자 건강관리실','보호자의 문의와 건강 기록이 병원에 이어지는 흐름을 살펴봐요.','02','보호자 소통',[
   step('보호자 접수','보호자가 병원 홈페이지에서 반려동물 상태나 질문을 남기는 단계예요.',{'예시 문의':'방문 전에 진료 시간을 확인하고 싶어요.'}),step('병원 확인','권한이 있는 병원 담당자가 접수 목록에서 문의를 확인하는 예시예요.',{'접수 상태':'확인 대기'}),step('보호자 안내','답변이 남으면 보호자는 기존 문의에서 확인해요. 실제 답변은 전송하지 않아요.')]),
  pick('기업에 무료 지원 요청','필요한 샘플과 제품 체험을 병원 명의로 요청하는 방법을 살펴봐요.','06','기업 지원',[
   step('필요한 지원 고르기','병원에 필요한 지원 종류와 사용 목적을 적어요.',{'요청 유형':'샘플·제품 체험','요청 명의':'예시동물병원'}),step('요청 내용 확인','요청을 보내기 전에 내용과 연락 범위를 검토해요.',{'예시 수요':'병원에서 사용할 샘플','체험 상태':'아직 전송 안 됨'}),step('제안 확인','실제 서비스에서는 요건에 맞는 기업의 제안을 확인할 수 있어요. 지원이 보장되지는 않아요.')]),
  pick('우리 동물병원 무료 홍보','병원의 소식이나 강점을 알리는 홍보 신청 흐름을 체험해요.','influencer.webp','병원 홍보',[
   step('홍보 주제 고르기','어떤 병원 소식을 알릴지 정하고 가능한 프로그램을 살펴봐요.',{'주제 예시':'신규 진료 안내'}),step('신청 내용 미리보기','병원 정보와 홍보할 내용을 확인해요.',{'명의':'예시동물병원','예시 상태':'작성 중'}),step('검토 절차 확인','실제 신청은 대상 조건과 승인 절차를 따릅니다. 이 시안에서는 신청이 접수되지 않아요.')])
 ]},
 vet:{name:'수의사방',head:'수의사의 성장,\n좋은 연결에서 시작해요',intro:'채용부터 학술 일정, 동료와의 교류까지. 수의사에게 필요한 화면을 가입 전에 살펴보세요.',photo:'community.webp',caption:'동료와 나누는 배움과 소통',cards:[
  pick('동물병원 구인구직','병원과 업무 조건을 살펴보고 원하는 공고를 찾아요.','11','채용',[
   step('조건으로 찾아보기','수의사 채용을 선택하고 지역과 근무 유형을 살펴봐요.',{'지역 예시':'서울','직종':'수의사'}),step('공고 자세히 보기','공고를 열면 병원 소개와 근무 조건을 확인할 수 있어요. 지원은 체험에서 이루어지지 않아요.',{'예시 제목':'예시동물병원 진료 수의사 모집'})]),
  pick('학술·공동행사 캘린더','학회와 세미나, 공동 행사 일정을 날짜순으로 확인해요.','10','학술 일정',[
   step('일정 살펴보기','월간·주간·목록으로 학술 일정을 살펴보는 예시예요.',{'예시 일정':'수의 임상 세미나','공개 범위':'행사별로 다름'}),step('행사 정보 보기','주최, 날짜, 장소와 참여 방법은 기존 행사 상세에서 확인해요. 이 화면의 일정은 신청할 수 없어요.')]),
  pick('수의사 네트워크','동료 수의사 찾기, 학회·협회·동문 모임을 살펴봐요.','community.webp','동료 연결',[
   step('동료·학회 모임 찾기','진료 분야나 관심 주제에 맞는 동료와 모임의 예시를 확인해요.',{'관심 분야':'임상 스터디','예시 모임':'동료 수의사 스터디'}),step('모임·채팅 흐름 보기','실제 참여나 채팅은 로그인과 접근 권한이 필요해요.')]),
  pick('분야별 Q&A','진료 분야별 질문과 동료의 답변을 보는 흐름을 살펴봐요.','08','수의사 교류',[
   step('분야 고르기','관심 있는 분야의 질문 목록을 찾아보는 예시예요.',{'분야 예시':'병원 운영','질문 예시':'학술 자료는 어디에서 찾나요?'}),step('질문과 답변 보기','글쓰기와 답변은 권한이 있는 계정에서 이용해요. 이 체험에서는 게시되지 않아요.')]),
  pick('무료 동물병원 홈페이지','수의사방에서도 권한이 있는 병원의 원장방으로 이동할 수 있어요.','01','원장 권한 필요',[
   step('병원 권한 확인','해당 병원에서 승인된 원장 권한이 있어야 관리 화면을 열 수 있어요.'),step('동물병원 원장방으로 이동','해당 권한이 있으면 병원 홈페이지 관리로 연결되는 예시예요. 여기에서는 로그인이나 방 이동 없이 체험만 보여드려요.')]),
  pick('24시 보호자 건강관리실','수의사방의 바로가기에서 권한이 있는 원장방으로 연결돼요.','02','원장 권한 필요',[
   step('소속 병원과 원장 권한 확인','승인된 원장방이 있는 경우에만 해당 병원 화면을 열 수 있어요.'),step('병원 접수함 확인','관리실에 접수된 보호자 문의는 해당 권한 범위에서만 확인할 수 있어요.')])
 ]},
 enterprise:{name:'기업방',head:'우리 제품을 소개하고\n동물병원과 연결해 보세요',intro:'병원 수요를 확인하고, 캠페인과 거래처 소통까지 이어지는 흐름을 먼저 체험해 보세요.',photo:'partnership-team.webp',caption:'동물병원과 기업의 협력이 시작되는 곳',cards:[
  pick('병원 지원 요청·매칭','병원이 요청한 제품이나 지원에 기업이 제안하는 과정을 확인해요.','06','병원 연결',[
   step('병원 요청 보기','기업에 공개된 요청을 확인하는 예시예요.',{'요청 예시':'병원 소모품 샘플','상태':'요청 확인'}),step('지원 제안 준비','지원 가능한 품목과 조건을 준비해요.',{'제안 예시':'샘플 제공 여부 검토'}),step('진행 확인','실제 열람 범위와 제안 가능 여부는 승인된 기업 권한에 따릅니다.')]),
  pick('캠페인 운영','병원이나 수의사를 대상으로 상시·한시 캠페인을 준비해요.','07','캠페인',[
   step('상시·한시 캠페인 작성','캠페인 제목, 모집 대상과 제공 혜택을 정하는 예시예요.',{'제목 예시':'병원 제품 체험 캠페인','대상':'동물병원'}),step('초안과 검토 확인','실제 공개는 심사·승인 절차를 따릅니다.',{'예시 상태':'초안 · 모집 시작 전'}),step('참여 신청 확인','공개된 캠페인의 신청 확인 기능을 체험하는 단계예요. 실제 신청 정보는 표시하지 않아요.')]),
  pick('병원·수의사 소통','연결된 거래처와 대화하고 문의·견적을 확인해요.','community.webp','거래처 관리',[
   step('거래처 연결 확인','초대를 수락한 병원이나 수의사를 확인하는 예시예요.',{'거래처 예시':'예시동물병원','상태':'연결됨 · 가상 데이터'}),step('제품 문의·견적 보기','문의와 견적의 다음 단계를 확인하는 흐름이에요. 메시지는 전송하지 않아요.')]),
  pick('광고·스폰서 신청','원하는 광고나 스폰서 방식으로 브랜드 노출을 제안해요.','partnership-team.webp','검토 후 진행',[
   step('홍보 방식 고르기','광고, 스폰서십 또는 공동구매 중 검토받을 운영 방식을 고르는 예시예요.',{'예시 유형':'행사 스폰서십','상태':'검토 전'}),step('검토 절차 확인','신청이 곧 게재를 뜻하지 않으며, 실제 노출은 검토와 승인 뒤 결정돼요.')]),
  pick('기업 홈페이지·제품','회사 소개와 제품 자료를 정리해 동물병원과 수의사에게 알려요.','09','브랜드 소개',[
   step('기업 기본 정보 준비','기업 소개와 보여줄 제품 사진을 정하는 예시예요.',{'예시 기업':'예시반려산업','예시 제품':'병원용 소모품'}),step('기업 홈페이지 미리보기','실제 서비스의 관리 권한과 공개 상태에 따라 방문자가 보는 정보가 정해져요.')])
 ]},
 staff:{name:'병원 직원',head:'초대받은 병원에서\n맡은 업무를 함께 처리해요',intro:'별도 직원방이 아니라 병원 원장이 초대한 업무 공간입니다. 본인 계정으로 참여하고, 부여된 권한 안에서만 이용합니다.',photo:'hero.webp',caption:'권한에 따라 서로의 일을 이어가는 병원 팀',cards:[
  pick('직원 초대·권한 관리','원장이 보낸 초대 링크를 받은 직원의 참여 순서를 살펴봐요.','01','참여는 본인 계정으로',[
   step('초대 링크 열기','원장이 공유한 링크를 열고 본인의 닥터펫 계정으로 로그인해요.',{'계정 예시':'직원 본인 계정','병원':'예시동물병원'}),step('승인과 권한 확인','원장이 가입을 승인한 뒤 맡을 업무를 지정해요.',{'예시 상태':'병원 승인 대기','권한 예시':'공동 업무'}),step('배정된 병원 업무 열기','원장 전용 신청, 설정, 승인 기능은 직원이 직접 사용할 수 없어요.')]),
  pick('공동 업무·운영 수첩','권한이 있으면 맡은 업무와 병원이 공유한 운영 기록을 확인해요.','08','병원 공동 운영',[
   step('내게 배정된 업무 보기','병원에서 공유한 업무와 진행 상태를 확인하는 예시예요.',{'업무 예시':'진료 안내 문구 확인','상태':'확인 필요'}),step('운영 수첩 보기','운영 기록은 병원이 공유하고 현재 직원에게 허용한 범위에서만 열려요.',{'기록 예시':'이번 주 안내 사항'})]),
  pick('모임방·그룹 채팅','초대를 수락한 모임의 대화와 공유 자료를 확인하는 흐름이에요.','community.webp','초대받은 모임만',[
   step('참여 중인 모임 확인','초대가 승인된 모임만 접근할 수 있어요.',{'모임 예시':'병원 운영팀'}),step('대화·공유 자료 보기','모임 권한에 따라 대화와 자료를 볼 수 있어요. 이 시안에서는 메시지가 보내지지 않아요.')]),
  pick('내 자료','개인 자료와 병원이 허용한 공유 자료를 구분해요.','05','부여된 권한 범위만',[
   step('공유 범위 확인','같은 병원에 소속되어 있어도 권한이 없으면 해당 자료를 열 수 없어요.',{'예시 구분':'개인 자료 · 공유 자료'}),step('승인된 자료 보기','예시에서는 실제 직원 정보나 병원 기록을 불러오지 않아요.')]),
  pick('동물병원 구인구직','공개된 병원 직원·접수 채용을 살펴보는 입사 전 체험이에요.','11','입사 전 공개 공고',[
   step('공개 채용 공고 보기','공개된 채용 공고에서 병원 직원 모집 안내를 확인해요.',{'공고 예시':'예시동물병원 접수 직원 모집'}),step('지원 전 확인','근무 조건을 확인하는 예시입니다. 이 화면에서는 지원서나 개인정보를 보내지 않아요.'),step('입사 뒤 병원에 합류','채용 지원과 직원 업무 권한은 별개예요. 입사 후 원장이 보낸 초대를 받아야 병원 업무 공간을 이용할 수 있어요.')])
 ]}
};
// Secondary workflows are still reachable through the same role selector.
ROOMS.hospital.cards.push(
 pick('병원 운영','직원 초대와 권한부터 공동 업무까지 한곳에서 확인해요.','partnership-team.webp','병원 공동 운영',[step('직원 초대·권한 관리','원장이 직원의 소속 신청을 확인하고 볼 수 있는 업무를 정하는 예시예요.'),step('공동 업무·운영 수첩','권한을 받은 구성원과 맡은 업무와 운영 기록을 공유해요.')]),
 pick('모임방·그룹 채팅','동료·학회 모임과 거래처 소통을 구분해서 이용해요.','community.webp','동료·기업 연결',[step('동료·학회 모임','지역·학회·동문 모임과 수의사 네트워크를 확인해요.'),step('거래처 소통','연결된 기업에 문의하거나 견적과 제공 혜택을 확인해요.')]),
 pick('동물병원 구인구직·중고장터','채용 공고와 회원 중고장터의 이용 차이를 살펴봐요.','11','채용·장비',[step('동물병원 구인구직','병원 채용 공고를 작성하고 공개 범위를 확인하는 예시예요.'),step('동물병원 중고장터','회원이 병원 장비와 비품을 찾고 거래 문의를 하는 별도 공간이에요.')]),
 pick('지원사업·학술행사·수의정보','운영에 필요한 공고와 학술·전문 정보를 찾는 경로예요.','10','정보 한눈에',[step('공고와 행사 일정 보기','지역 지원사업과 공개 학술행사를 각각 확인해요.'),step('전국 병원·수의정보 찾기','비슷한 병원이나 필요한 전문 자료를 검색하는 예시예요.')]),
 pick('레이저 치료기 체험 신청','판매가 아니라 병원 대상 체험 신청 흐름입니다.','04','체험 프로그램',[step('체험 안내 확인','대상과 체험 조건을 먼저 확인해요.'),step('신청 내역 확인','승인 절차가 있는 체험 신청과 검토 상태를 살펴봐요.')])
);
ROOMS.vet.cards.push(
 pick('기업·제품·혜택 보기','기업이 공개한 제품과 승인된 체험·지원 혜택을 살펴봐요.','06','기업 혜택',[step('공개 제품·혜택 확인','관심 제품과 공개 혜택의 소개·대상을 확인해요.'),step('이용 가능 범위 확인','지원 신청이나 원장 권한이 필요한 업무는 대상과 자격을 확인해요.')]),
 pick('전국 동물병원·수의정보 검색','근무지와 진료 분야를 살펴보고 필요한 자료를 찾아요.','10','병원·전문 자료',[step('병원과 지역 탐색','전국 병원 목록에서 지역과 병원명을 확인해요.'),step('수의정보·지원사업 확인','전문 자료와 지역 공고를 보되 각 안내의 실제 신청 자격을 확인해요.')])
);
ROOMS.enterprise.cards.push(
 pick('제품·무료 혜택','샘플, 체험, 자료를 준비해 병원에 어떤 조건으로 제공할지 정리해요.','06','제품 지원',[step('제공할 제품 선택','기업이 등록한 제품과 서비스 중 연결할 항목을 고르는 예시예요.'),step('제공 조건 확인','수량·기간·대상은 제안 또는 캠페인별 조건과 검토 결과에 따릅니다.')]),
 pick('기업 소모임·거래처 관리','초대받은 모임과 연결된 병원·수의사와의 관계를 이어가요.','community.webp','협력 관리',[step('참여 중인 기업 소모임','초대나 권한이 있는 모임에서 협력 주제와 자료를 나눠요.'),step('거래처와 다음 업무','연결된 거래처의 상담과 다음 연락을 업무로 정리하는 예시예요.')]),
 pick('보호자 대상 브랜드 소개','공개 병원 홈페이지의 별도 브랜드 콘텐츠 자리를 시연합니다.','hero.webp','제휴 콘텐츠 예시',[step('운영팀에 제휴 제안','브랜드 영상이나 안내 콘텐츠는 병원과 닥터펫의 동의·검토를 거쳐요.'),step('보호자 화면에서 확인','승인된 별도 콘텐츠 자리의 예시입니다. 상담기록은 광고주에게 공유되지 않고 이 시연에서 실제 광고는 게재되지 않습니다.')])
);
const MATCHING={
 hospital:['01','요청하는 쪽','병원 명의로 필요한 제품·지원을 요청해요.'],
 enterprise:['02','제안하는 쪽','공개 범위가 맞는 병원 요청을 보고 제안을 준비해요.'],
 vet:['03','연결을 살펴보는 쪽','기업 혜택을 살펴보고, 병원 명의 요청은 권한이 있는 원장방에서 이용해요.'],
 staff:['04','허용된 업무를 돕는 쪽','공유된 업무는 권한 범위에서 확인하지만 원장 명의 요청을 대신 보내지는 않아요.']
};
export function resolveRole(value){return Object.hasOwn(ROOMS,value)?value:'hospital';}
export function mountDemo(doc,win){
 const get=id=>doc.getElementById(id),cross=get('cross-roles'),dialog=get('example'),cards=get('cards'),tabs=get('roles');
 const make=(tag,txt,cls)=>{const n=doc.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n;};
 let selectedDemo,stepIndex=0,opener;
 const viewStep=index=>{
  stepIndex=index;
  const item=selectedDemo.steps[index],screen=get('example-screen'),steps=get('example-steps');
  steps.replaceChildren(...selectedDemo.steps.map((entry,i)=>{const b=make('button',(i+1)+'. '+entry.name);b.type='button';if(i===index)b.setAttribute('aria-current','step');b.onclick=()=>{viewStep(i);steps.children[i].focus();};return b;}));
  screen.replaceChildren(make('h3',item.name),make('p',item.desc));
  if(Object.keys(item.fields).length){const fields=make('dl');for(const [key,value] of Object.entries(item.fields)){fields.append(make('dt',key),make('dd',value));}screen.append(fields);}
  get('prev').disabled=index===0;get('next').textContent=index===selectedDemo.steps.length-1?'체험 마치기':'다음 단계';
 };
 function openDemo(entry,trigger){selectedDemo=entry;opener=trigger;get('example-title').textContent=entry.name;viewStep(0);dialog.showModal();}
 const render=key=>{
  const role=ROOMS[key];
  const refs=new URL(win.location.href).searchParams.getAll('ref');
  const ref=refs.length===1&&['P01','P02','P03','VM01'].includes(refs[0])?refs[0]:null;
  const apply=get('demo-apply');
  if(apply){
   const destination=new URL('/unified-1225/join/',win.location.href);
   if(ref)destination.searchParams.set('ref',ref);
   if(key!=='staff')destination.searchParams.set('role',key==='hospital'?'owner':key);
   destination.hash='apply';apply.href=destination.pathname+destination.search+destination.hash;
  }
  for(const a of tabs.querySelectorAll('[data-role]')){if(a.dataset.role===key)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
  get('hero-role').textContent=role.name+' 체험';
  const [first,...rest]=role.head.split('\n');get('heading').replaceChildren(doc.createTextNode(first),make('br'),doc.createTextNode(rest.join(' ')));
  get('intro').textContent=role.intro;get('hero-caption').textContent=role.caption;get('hero-img').src=image(role.photo);
  cross.replaceChildren(...Object.entries(MATCHING).map(([roleKey,[number,title,description]])=>{
   const a=make('a',undefined,'cross-card');a.href='?role='+roleKey+'#features';a.dataset.role=roleKey;
   if(key===roleKey)a.setAttribute('aria-current','page');
   a.append(make('span',number,'cross-number'),make('small',ROOMS[roleKey].name),make('strong',title),make('p',description));return a;
  }));
  get('features-heading').textContent=role.name+' 주요 서비스';doc.title=role.name+' 혜택 미리 체험하기 | 닥터펫';
  cards.replaceChildren(...role.cards.map(entry=>{
   const article=make('article',undefined,'card'),photo=make('img',undefined,'card-photo'),body=make('div',undefined,'card-body'),button=make('button','체험 보기 →');photo.src=image(entry.picture);photo.alt='';photo.loading='lazy';button.type='button';button.setAttribute('aria-label',entry.name+' 체험 보기');button.onclick=()=>openDemo(entry,button);
   body.append(make('p',entry.group,'badge'),make('h3',entry.name),make('p',entry.desc),button);article.append(photo,body);return article;
  }));
 };
 const fromURL=()=>resolveRole(new URL(win.location.href).searchParams.get('role'));
 function switchClick(event){const a=event.target.closest('[data-role]');if(!a||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();if(a.dataset.role!==fromURL()){const url=new URL(win.location.href);url.searchParams.set('role',a.dataset.role);if(event.currentTarget===cross)url.hash='features';win.history.pushState({},'',url);render(a.dataset.role);}if(event.currentTarget===cross){get('features-heading').tabIndex=-1;get('features-heading').focus({preventScroll:true});get('features').scrollIntoView?.();}}
 tabs.addEventListener('click',switchClick);cross.addEventListener('click',switchClick);
 win.addEventListener('popstate',()=>render(fromURL()));
 get('prev').onclick=()=>{if(stepIndex>0){viewStep(stepIndex-1);if(get('prev').disabled)get('next').focus();}};
 get('next').onclick=()=>{if(stepIndex===selectedDemo.steps.length-1)dialog.close();else viewStep(stepIndex+1);};
 dialog.addEventListener('close',()=>{opener?.focus();opener=null;});
 render(fromURL());
}
if(typeof document!=='undefined')mountDemo(document,window);
