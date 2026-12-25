const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const DAY=/^20\d{2}-\d{2}-\d{2}$/;
export function hqDestination(item){
 if(item?.mode==='EVENT'&&UUID.test(item.targetId||''))return '/unified-1225/events/?postId='+encodeURIComponent(item.targetId);
 if(item?.mode==='CAMPAIGN'&&UUID.test(item.targetId||'')&&UUID.test(item.enterpriseId||''))return '/unified-1225/enterprise-business/?'+new URLSearchParams({view:'inquiries',enterpriseId:item.enterpriseId,campaignId:item.targetId,inquiryKind:'CAMPAIGN'});
 if(item?.mode==='NOTICE'&&UUID.test(item.id||''))return '/unified-1225/support-center/?hq='+encodeURIComponent(item.id);
 return null;
}
export function selectHQ(items,{day,onlyDated=false,max=20}={}){
 const seen=new Set();
 return (Array.isArray(items)?items:[]).filter(x=>{
  if(!UUID.test(x?.id||'')||seen.has(x.id)||!hqDestination(x)||typeof x.title!=='string'||!x.title.trim())return false;
  const dated=DAY.test(x.from||'')&&DAY.test(x.to||'')&&x.from<=x.to;
  if((onlyDated||day)&&!dated)return false;
  if(day&&(!DAY.test(day)||day<x.from||day>x.to))return false;
  seen.add(x.id);return true;
 }).slice(0,max);
}
export function renderHQ({host,items,zone='home',day,selectedId}){
 const previous=host.querySelector('[data-dp-hq-panel]');previous?.remove();
 const rows=selectHQ(items,{day,onlyDated:zone==='calendar',max:zone==='home'?3:20});if(!rows.length)return;
 const d=host.ownerDocument,n=(tag,txt)=>{const el=d.createElement(tag);if(txt)el.textContent=txt;return el;};
 const section=n('section');section.dataset.dpHqPanel='';section.className='sc-panel';section.append(n('h3','닥터펫 운영팀 공지·추천'));
 const list=n('ul');for(const row of rows){
   const li=n('li'),badge=n('small',row.mode==='NOTICE'?'닥터펫 운영팀 공지':'닥터펫 추천');
   const label=[row.from&&row.to?' · '+(row.from===row.to?row.from:row.from+' ~ '+row.to):' · 상시'];
   const href=hqDestination(row),link=n('a',row.title);link.href=href;
   li.append(link,n('br'),badge,n('span',label[0]));
   if(row.note)li.append(n('p',row.note));
   if(row.id===selectedId){li.setAttribute('tabindex','-1');li.setAttribute('aria-current','true');}
   list.append(li);
 }section.append(list);host.prepend(section);
}
