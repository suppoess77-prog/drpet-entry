export const TWO_DAYS_MS=2*24*60*60*1000;
function requested(row){
 const raw=row?.requestedAt;
 if(typeof raw!=='string'||!/^\d{4}-\d\d-\d\dT/.test(raw))return null;
 const value=Date.parse(raw);
 return Number.isFinite(value)?value:null;
}
export function needsFollowupAttention(row,now=Date.now()){
 const time=requested(row);
 return row?.status==='received'&&time!==null&&Number.isFinite(now)&&now-time>=TWO_DAYS_MS;
}
export function orderFollowupRows(rows,now=Date.now()){
 return rows.map((row,index)=>({row,index})).sort((a,b)=>
  Number(needsFollowupAttention(b.row,now))-Number(needsFollowupAttention(a.row,now))||
  (requested(a.row)??Infinity)-(requested(b.row)??Infinity)||a.index-b.index).map(x=>x.row);
}
