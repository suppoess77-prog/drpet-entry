// Public listing selection only. No member identity or arbitrary return URL is accepted.
export function readEnterpriseHallView(search){
 const query=new URLSearchParams(search);
 const view=query.get('view');
 return query.getAll('view').length===1&&['companies','products','campaigns'].includes(view)?view:'companies';
}
