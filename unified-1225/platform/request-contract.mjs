export const PLATFORM_PATH='/functions/v1/doctorpet-platform';
const fields=Object.freeze({
 'platform.availability':[],
 'campaign.context':['roomId'],
 'campaign.view':['roomId','kind','recordId','parentId','target'],
 'campaign.command':['roomId','input'],
 'group.list-own':[],
 'group.read-detail':['groupId'],
 'referral.read-own':[],
 'group.command':['commandType','payload'],
 'group.chat':['roomId','operation','payload'],
});
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
export function verifyPlatformRequest(body,requestKey){
 if(!object(body)||Object.keys(body).some(k=>!['operation','payload'].includes(k))||!Object.hasOwn(fields,body.operation))throw Error('INVALID_PLATFORM_OPERATION');
 const payload=body.payload??{};
 if(!object(payload)||Object.keys(payload).some(k=>!fields[body.operation].includes(k)))throw Error('INVALID_PLATFORM_PAYLOAD');
 if(body.operation==='group.chat'&&!['list','send','read_marker','mark_read','ready'].includes(payload.operation))throw Error('INVALID_GROUP_CHAT_OPERATION');
 const write=['campaign.command','group.command'].includes(body.operation)||body.operation==='group.chat'&&!['list','read_marker','ready'].includes(payload.operation);
 if(write?!/^[A-Za-z0-9._:-]{8,128}$/.test(requestKey||''):requestKey!==undefined)throw Error('INVALID_PLATFORM_REQUEST_KEY');
 if(body.operation==='group.chat'&&payload.operation==='send'&&payload.payload?.requestId!==requestKey)throw Error('GROUP_REQUEST_KEY_MISMATCH');
 return{write};
}
