export const labels={eyes:'눈',skin_ears:'피부·귀',oral:'구강·치아',joints:'관절·이동',prevention:'예방관리',nutrition:'영양·급식',senior:'노령관리',behavior:'행동·환경',clinic_visit:'병원·검사',emergency:'응급·안전',digestive:'소화기',urinary:'비뇨기',cardiorespiratory:'심장·호흡',neuroendocrine:'신경·내분비',growth:'성장',recovery:'회복·만성관리',other_medical:'추가 질환'};
export const normalizedCategory=x=>({skin:'skin_ears',joint:'joints',visit:'clinic_visit'}[x]||x);
export const normalizeSearch=x=>String(x||'').normalize('NFKC').toLocaleLowerCase('ko').replace(/[\s\p{P}]/gu,'');
const concepts=[
 {name:'눈을 감거나 비비는 변화',q:['눈못떠','눈을못떠','눈못뜨','한쪽눈감','한쪽눈을감','눈감아요','눈비벼','눈을비벼','눈비비','눈을비비','찡그','실눈'],terms:['눈을감','눈을뜨','눈비','눈을비','눈꺼풀','각막','눈통증'],category:'eyes'},
 {name:'눈 분비물·눈물',q:['눈곱','눈꼽','눈물','눈이빨','눈충혈'],terms:['눈곱','분비물','눈물','충혈'],category:'eyes'},
 {name:'구토',q:['토해','토했','토하','게워','구토','오바이트'],terms:['구토','토하는','토할'],category:'digestive'},
 {name:'설사·변 변화',q:['설사','묽은똥','물똥','피똥','혈변'],terms:['설사','묽은변','혈변','대변'],category:'digestive'},
 {name:'배뇨 변화',q:['오줌','쉬가','쉬를','소변','혈뇨'],terms:['소변','배뇨','혈뇨'],category:'urinary'},
 {name:'호흡·기침',q:['숨가','숨을못','숨쉬기','헐떡','기침','켁켁'],terms:['호흡','기침','숨','헐떡'],category:'cardiorespiratory'},
 {name:'피부·귀 가려움',q:['긁어','긁는','가려','귀비벼','귀를비벼','귀냄새','탈모','털빠'],terms:['가려','긁','피부','귀','탈모'],category:'skin_ears'},
 {name:'걷기·다리 변화',q:['절뚝','쩔뚝','다리절','다리를절','못걸','못걷','산책싫'],terms:['절뚝','다리','걷','관절','보행'],category:'joints'},
 {name:'입·치아 변화',q:['입냄새','이빨','잇몸','치아','침흘'],terms:['치아','잇몸','구강','입냄새','침'],category:'oral'},
 {name:'식욕 변화',q:['밥안먹','밥을안먹','안먹어','안먹는','식욕','사료거부'],terms:['식욕','먹지','거부','급식'],category:'nutrition'}
];
export function searchContext(query=''){const q=normalizeSearch(query);let species='';if(/고양이|냥이|냥냥/.test(q))species='cat';if(/강아지|댕댕|멍멍|반려견/.test(q))species=species?'': 'dog';return{q,species,concepts:concepts.filter(c=>c.q.some(t=>q.includes(t))),ambiguous:/비벼|비비/.test(q)&&!(/눈|귀|얼굴/.test(q))};}
function searchable(a){return normalizeSearch([a.title,a.summary,a.body,...a.observation,...a.dailyCare,...a.consult].join(' '));}
export function matchArticle(a,query=''){const c=searchContext(query);if(!c.q)return{score:1,reason:''};if(c.species&&!a.species.includes(c.species))return{score:0,reason:''};const title=normalizeSearch(a.title),summary=normalizeSearch(a.summary),body=searchable(a);let score=title.includes(c.q)?120:summary.includes(c.q)?70:body.includes(c.q)?25:0;const matches=[];for(const concept of c.concepts){const hit=concept.terms.filter(t=>body.includes(t));if(!hit.length)continue;const cat=normalizedCategory(a.category)===concept.category;const n=concept.terms.filter(t=>title.includes(t)).length;score+=cat?18:0;score+=n*14+concept.terms.filter(t=>summary.includes(t)).length*5;if(cat||n)matches.push(concept.name);}
const words=String(query).normalize('NFKC').split(/\s+/).map(normalizeSearch).filter(x=>x.length>1&&!['강아지','고양이','우리','왜','어떻게'].includes(x));if(!c.concepts.length&&!score&&words.length&&words.every(w=>body.includes(w)))score=words.reduce((n,w)=>n+(title.includes(w)?20:summary.includes(w)?8:2),0);
if(c.ambiguous&&!score&&(normalizedCategory(a.category)==='eyes'||normalizedCategory(a.category)==='skin_ears')&&/비비|비벼/.test(body))score=12;
return{score,reason:matches.length?'관련 표현: '+[...new Set(matches)].join(' · '):score?'검색어 또는 관련 표현을 포함한 글입니다.':''};}
export function filterArticles(articles,_state,{query='',species='',category=''}={}){return articles.filter(a=>(!species||a.species.includes(species))&&(!category||normalizedCategory(a.category)===category)).map((a,i)=>({a,i,...matchArticle(a,query)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.i-b.i).map(x=>x.a);}
