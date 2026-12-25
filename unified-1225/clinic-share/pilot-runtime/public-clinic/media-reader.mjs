import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
export async function readPublishedClinicMedia(managementId,fetchImpl=fetch,signal){
 if(!/^\d{18}$/.test(managementId||''))return null;
 try{
  const url=new URL('/functions/v1/clinic-homepage-media/public',OPERATING_ORIGIN);url.searchParams.set('clinic',managementId);
  const response=await fetchImpl(url,{headers:{apikey:PUBLISHABLE_KEY,accept:'application/json'},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(6000)]):AbortSignal.timeout(6000)});
  if(response.status===404){
   const reason=await response.json();
   // This is an empty published album, not a generic HTTP, firewall or network failure.
   if(reason?.code==='SITE_MEDIA_NOT_FOUND')return{photos:[],representativePhotoId:null};
   return null;
  }
  if(!response.ok)return null;const value=await response.json();
  if(value?.schema!=='DP_HOMEPAGE_PUBLIC_MEDIA_V1'||value.managementId!==managementId||!Array.isArray(value.photos)||value.photos.length>8)return null;
  const photos=[];
  for(const photo of value.photos){
   if(!uuid(photo?.id)||typeof photo.url!=='string'||typeof photo.caption!=='string'||photo.caption.length>120)return null;
   const image=new URL(photo.url);if(image.origin!==OPERATING_ORIGIN||image.pathname!=='/functions/v1/clinic-homepage-media/image'||image.searchParams.get('clinic')!==managementId||image.searchParams.get('photo')!==photo.id||image.username||image.password||image.hash||[...image.searchParams.keys()].sort().join(',')!=='clinic,photo')return null;
   photos.push({id:photo.id,url:image.href,caption:photo.caption});
  }
  if(new Set(photos.map(p=>p.id)).size!==photos.length)return null;
  return{photos,representativePhotoId:photos[0]?.id||null};
 }catch{return null;}
}
