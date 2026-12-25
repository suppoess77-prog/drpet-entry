export function marketMembershipPayload(operation,payload={}){
 const specs={market_feed:["kind","category","region","q","beforeId"],market_mine:[],market_create:["id","kind","category","region","condition","title","description","price","policyAccepted"],market_photo_add:["listingId","id","slot","base64"],market_photo:["id"],market_submit:["listingId"],market_status:["listingId","state"],market_ask:["listingId","id","message"],market_threads:[],market_thread:["threadId"],market_accept:["threadId"],market_decline:["threadId"],market_block:["threadId"],market_message:["threadId","id","message"],market_consent:["threadId","consent"],market_chat:["threadId"],market_report:["listingId","id","reason"],admin_market_queue:[],admin_market_photo:["id"],admin_market_decide:["listingId","decision"]};
 if(!Object.hasOwn(specs,operation))return undefined;
 const invalid=()=>{throw Error("MARKET_INVALID")};
 if(!payload||typeof payload!=="object"||Array.isArray(payload))invalid();
 const keys=specs[operation],actual=Object.keys(payload);
 if(actual.some(k=>!keys.includes(k))||(operation!=="market_feed"&&keys.some(k=>!Object.hasOwn(payload,k))))invalid();
 const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
 for(const k of ["id","listingId","threadId","beforeId"])if(Object.hasOwn(payload,k)&&(typeof payload[k]!=="string"||!uuid.test(payload[k])))invalid();
 const enums={kind:["SELL","BUY","GIVE"],category:["FURNITURE","ELECTRONICS","SUPPLIES","BOOKS"],region:["서울","경기","인천","강원","충북","충남","대전","세종","전북","전남","광주","경북","경남","대구","울산","부산","제주"],condition:["NEW","GOOD","USED","REPAIR","UNSPECIFIED"],state:["OPEN","RESERVED","DONE","WITHDRAWN"],reason:["PROHIBITED","IDENTITY","FRAUD","OTHER"],decision:["HIDE","CLEAR_REPORTS"]};
 for(const [k,values] of Object.entries(enums))if(Object.hasOwn(payload,k)&&!values.includes(payload[k]))invalid();
 for(const [k,n] of [["title",80],["description",1500],["message",600],["q",80]])if(Object.hasOwn(payload,k)&&(typeof payload[k]!=="string"||payload[k].length>n||(k!=="q"&&!payload[k].trim())))invalid();
 if(Object.hasOwn(payload,"price")&&(!Number.isInteger(payload.price)||payload.price<0||payload.price>200000000||(payload.kind==="GIVE"&&payload.price!==0)))invalid();
 if(Object.hasOwn(payload,"slot")&&(!Number.isInteger(payload.slot)||payload.slot<1||payload.slot>3))invalid();
 if(Object.hasOwn(payload,"base64")&&(typeof payload.base64!=="string"||payload.base64.length>400000||payload.base64.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(payload.base64)))invalid();
 if(Object.hasOwn(payload,"policyAccepted")&&payload.policyAccepted!==true)invalid();
 if(Object.hasOwn(payload,"consent")&&typeof payload.consent!=="boolean")invalid();
 return {...payload};
}

export function marketplaceRequestSpec(operation,payload={}){const input=marketMembershipPayload(operation,payload);return input===undefined?undefined:{path:'/api/marketplace/command',method:'POST',json:{operation,payload:input}};}
