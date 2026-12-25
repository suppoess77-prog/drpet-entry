export const HOMEPAGE_MEDIA_PATH='/functions/v1/clinic-homepage-media';
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const plain=value=>value&&typeof value==='object'&&!Array.isArray(value);
const exact=(value,keys)=>plain(value)&&Object.keys(value).sort().join(',')===[...keys].sort().join(',');
const caption=value=>typeof value==='string'&&value.length<=120&&!/[\u0000-\u001f\u007f]/.test(value);
export function verifyHomepageMediaRequest(path,{method,body,requestKey}={}){
 const bad=()=>{throw Error('INVALID_HOMEPAGE_MEDIA_REQUEST');};
 if(path!==HOMEPAGE_MEDIA_PATH||method!=='POST'||!plain(body)||!uuid(body.hospitalId)||!uuid(body.roomId))bad();
 const base=['operation','hospitalId','roomId'],op=body.operation;
 if(op==='READ'){if(!exact(body,base)||requestKey!==undefined)bad();return body;}
 if(op==='READ_PHOTO'){if(!exact(body,[...base,'photoId'])||!uuid(body.photoId)||requestKey!==undefined)bad();return body;}
 const command=[...base,'requestKey','expectedRevision'];
 if(!uuid(body.requestKey)||requestKey!==undefined&&requestKey!==body.requestKey||!Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<0)bad();
 if(op==='UPLOAD'){
  if(!exact(body,[...command,'file','caption'])||!caption(body.caption)||!exact(body.file,['mimeType','base64'])||!['image/jpeg','image/png','image/webp'].includes(body.file.mimeType)||typeof body.file.base64!=='string'||body.file.base64.length<16||body.file.base64.length>6990508||body.file.base64.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(body.file.base64))bad();
 }else if(op==='SAVE'){
  if(!exact(body,[...command,'photos'])||!Array.isArray(body.photos)||body.photos.length>8||body.photos.some(p=>!exact(p,['id','caption'])||!uuid(p.id)||!caption(p.caption))||new Set(body.photos.map(p=>p.id)).size!==body.photos.length)bad();
 }else if(op==='PUBLISH'||op==='WITHDRAW'){
  if(!exact(body,[...command,'confirmed'])||body.confirmed!==true)bad();
 }else bad();
 return body;
}
