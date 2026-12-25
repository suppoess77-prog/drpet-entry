import {PILOT_OWNER_ROOM} from '../login/owner-homepage-entry.mjs?v=20261201-25si-editor';
export const use25siCareOwnerLanding=({room,roomId,clinic,published})=>
 room?.kind==='hospital'&&room.isOwner===true&&typeof roomId==='string'&&/^[a-f0-9-]{36}$/i.test(roomId)&&room.roomId===roomId&&typeof clinic==='string'&&/^\d{18}$/.test(clinic)&&published===true;
const look=`
.gcare[data-care-pilot-layout]{width:100%;max-width:none;min-width:0;padding:clamp(9px,1.5vw,22px);word-break:keep-all}
.gcare[data-care-pilot-layout]>.gc-pilot-landing{display:grid;grid-template-columns:minmax(0,1.22fr) minmax(0,1fr);gap:clamp(10px,1.15vw,16px);align-items:stretch}
.gcare[data-care-pilot-layout] .gc-pilot-landing .gc-hero{display:grid;grid-template-columns:minmax(0,1.04fr) minmax(0,1fr);align-items:center;gap:clamp(11px,1.3vw,20px);border:1px solid #d6e4ff;border-radius:18px;margin:0;padding:clamp(15px,1.55vw,24px);background:linear-gradient(130deg,#f1f6ff,#eef4ff)}
.gcare[data-care-pilot-layout] .gc-pilot-landing :is(.gc-copy,.gc-pilot-share){min-width:0}.gcare[data-care-pilot-layout] .gc-pilot-landing .gc-copy{display:block;padding:0}
.gcare[data-care-pilot-layout] .gc-pilot-landing :is(.gc-kicker,.gc-lead,.gc-image){display:block}
.gcare[data-care-pilot-layout] .gc-pilot-landing .gc-kicker{margin:0 0 8px;font-size:.9rem;color:#2563eb}
.gcare[data-care-pilot-layout] .gc-owner-greeting{margin:0;color:#2563eb;font-size:clamp(1rem,1.45vw,1.25rem);font-weight:850}
.gcare[data-care-pilot-layout] .gc-pilot-landing h1{font-size:clamp(1.32rem,2.15vw,2rem);line-height:1.28;margin:7px 0 3px}
.gcare[data-care-pilot-layout] .gc-pilot-landing .gc-lead{margin:7px 0 0;font-size:.96rem}
.gcare[data-care-pilot-layout] .gc-pilot-landing .gc-actions{margin-top:10px}
.gcare[data-care-pilot-layout] .gc-pilot-landing .gc-image{min-height:0;max-height:none;border-radius:12px;overflow:hidden;background:#e8f0ff}
.gcare[data-care-pilot-layout] .gc-pilot-landing .gc-image img{display:block;width:100%;height:auto;aspect-ratio:3/2;object-fit:contain}
.gcare[data-care-pilot-layout] .gc-pilot-share .gc-panel{height:100%;box-sizing:border-box;margin:0;border-radius:18px;padding:clamp(15px,1.55vw,24px)}
.gcare[data-care-pilot-layout] .gc-pilot-share .gc-panel>p[role=status]{font-size:.88rem;margin-top:7px}
.gcare[data-care-pilot-layout] .gc-pilot-share h2{display:flex;align-items:center;gap:7px;font-size:clamp(1.12rem,1.55vw,1.45rem);letter-spacing:-.045em;margin:0}
.gcare[data-care-pilot-layout] .gc-pilot-share-copy .gc-actions{margin-top:8px}
.gcare[data-care-pilot-layout] .gc-pilot-share-copy p{margin:0}
.gcare[data-care-pilot-layout] .gc-pilot-share [role=status]{margin:6px 0 0;font-size:.88rem}
.gcare[data-care-pilot-layout] .gc-pilot-share [role=status]:empty{display:none}
.gcare[data-care-pilot-layout] .gc-pilot-share-copy{background:#f1f6ff;border:1px solid #d6e4ff;border-radius:12px;padding:10px 12px;font-size:.94rem;line-height:1.55;margin:6px 0!important}
.gcare[data-care-pilot-layout] .gc-pilot-callout{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 22px;margin:0 0 14px}
.gcare[data-care-pilot-layout] .gc-pilot-callout h2{margin:0 0 4px;font-size:clamp(1.12rem,1.55vw,1.45rem)}.gcare[data-care-pilot-layout] .gc-pilot-callout p{margin:0}
.gcare[data-care-pilot-layout] .gc-owner-greeting{display:flex;align-items:center;gap:7px}
.gcare[data-care-pilot-layout] .gc-owner-mark{display:inline-grid;place-items:center;flex:none;width:25px;height:25px;border-radius:8px;background:#e8f0ff;color:#2563eb;font-size:15px;line-height:1}
.gcare[data-care-pilot-layout] .gc-pilot-guide{flex:1 1 22rem;min-width:0;color:#1e3a8a;font-size:.98rem;line-height:1.6;background:#f1f6ff;border:1px solid #d6e4ff;border-radius:12px;padding:9px 12px}
.gcare[data-care-pilot-layout] .gc-pilot-guide strong{color:#1d4ed8;margin-inline-end:8px;font-weight:850}
.gcare[data-care-pilot-layout] .gc-pilot-share label[hidden]{display:none!important}
@media(max-width:950px){.gcare[data-care-pilot-layout]>.gc-pilot-landing{grid-template-columns:minmax(0,1fr)}}
@media(max-width:530px){.gcare[data-care-pilot-layout] .gc-pilot-landing .gc-hero{grid-template-columns:minmax(0,1fr)}.gcare[data-care-pilot-layout] .gc-pilot-landing .gc-image img{max-height:190px}}
`;
export function mount25siCareOwnerLanding(view,{hospitalName,roomId,clinic}={}){
 const name=typeof hospitalName==='string'&&hospitalName.trim()?hospitalName.trim():'우리 동물병원';
 const director=roomId===PILOT_OWNER_ROOM&&clinic==='310000001019980001'?'오상혁 원장님':'원장님';
 const hero=view.querySelector('.gc-hero'),inbox=view.querySelector('[data-ezi-inbox]');
 const share=inbox?.nextElementSibling,box=share?.querySelector('.gc-panel');
 const welcomeButtons=hero?.querySelector('.gc-actions');
 const shareButtons=[...(box?.querySelectorAll('.gc-actions>button')??[])];
 const copyLink=shareButtons.find(b=>b.textContent==='링크 복사'),copyGuide=shareButtons.find(b=>b.textContent==='안내 문구 복사'),open=shareButtons.find(b=>b.textContent==='공개 건강관리실 열기');
 if(!hero||!box||!welcomeButtons||!copyLink||!copyGuide||!open)return false;
 const doc=view.ownerDocument,make=(tag,cls,label)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(label!==undefined)e.textContent=label;return e;};
 const style=make('style','',look);view.append(style);view.dataset.carePilotLayout='';view.classList.remove('gc-ezi-desktop');
 hero.querySelector('[data-clinic]').textContent=name+' · 24시 보호자 건강관리실';
 const greeting=make('p','gc-owner-greeting'),mark=make('span','gc-owner-mark','✚');mark.setAttribute('aria-hidden','true');
 greeting.append(mark,make('span','',director+' 💜'));hero.querySelector('[data-clinic]').after(greeting);
 hero.querySelector('h1').textContent='24시 보호자 건강관리실이 준비됐어요!';
 hero.querySelector('.gc-lead').textContent='우리 병원 건강관리실을 한번 보러 갈까요?';
 for(const v of view.querySelectorAll('[data-how],[data-ezi-how],[data-public-status],[data-how-section],.gc-grid'))v.hidden=true;
 view.querySelector('#gc-chat-title')?.closest('.gc-panel')?.setAttribute('hidden','');
 open.textContent='건강관리실 보기';open.classList.add('gc-main');welcomeButtons.append(open);
 const layout=make('div','gc-pilot-landing');hero.before(layout);share.classList.add('gc-pilot-share');layout.append(hero,share);
 box.querySelector('small')?.setAttribute('hidden','');
 const shareTitle=box.querySelector('h2'),bubble=make('span','','💬');
 bubble.setAttribute('aria-hidden','true');shareTitle.replaceChildren(bubble,make('span','','보호자에게 알려주세요'));
 box.querySelector('label')?.setAttribute('hidden','');
 copyLink.remove();
 const shareActions=copyGuide.parentElement,shareCard=make('div','gc-pilot-share-copy');
 const guidePreview=box.querySelector('[data-gc-share-preview]');
 shareTitle.after(make('p','gc-share-instructions','아래 안내를 복사해서 카카오톡이나 문자로 보내 주세요.'));
 if(guidePreview)shareCard.append(guidePreview);
 shareCard.append(shareActions);
 box.querySelector('.gc-share-instructions').after(shareCard);
 copyGuide.textContent='보호자 안내 복사';
 view.querySelector(':scope > .gc-note')?.remove();
 const intro=make('div','gc-pilot-callout'),words=make('div');
 const sparkle=make('span','','✨');sparkle.setAttribute('aria-hidden','true');
 const heading=make('h2');heading.append(sparkle,make('span','',' '+director+', 보호자와 이야기해 볼까요?'));
 words.append(heading,make('p','','보호자 질문에 답하고, 진료·예약 문의도 한곳에서 이어가세요.'));
 const guide=make('p','gc-pilot-guide');
 guide.append(make('strong','','이용 안내'),make('span','','보호자와 대화하고, 사진·영상·음성 메시지와 진료·예약 문의를 확인해요. 이전 대화와 보호자·반려동물 정보도 볼 수 있어요.'));
 intro.append(words,guide);inbox.prepend(intro);
 return true;
}
