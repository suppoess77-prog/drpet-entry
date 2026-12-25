const link=document.querySelector('a[data-care-share-destination]');
if(link){
 const url=new URL(link.href), q=new URLSearchParams(location.search);
 if(url.origin===location.origin&&url.pathname==='/unified-1225/care/welcome/'&&/^\?clinic=[0-9]{18}$/.test(url.search)&&!url.hash){
  if(q.get('action')==='previsit'&&/^[0-9a-f-]{36}$/.test(q.get('appointment'))&&/^[1-9][0-9]{0,14}$/.test(q.get('revision'))){
    for(const key of ['action','appointment','revision'])url.searchParams.set(key,q.get(key));
  }
  if(['booking','news'].includes(q.get('action')))url.searchParams.set('action',q.get('action'));
  if(q.get('from')==='chat')url.searchParams.set('from','chat');
  location.replace(url.href);
 }
}
