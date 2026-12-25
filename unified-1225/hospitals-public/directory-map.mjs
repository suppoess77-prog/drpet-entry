import {clinicMapForPreview} from '../clinic-map-positions.mjs';
import {hospitalMapDestination} from './map-link.mjs?v=20261203-place-checks';
export function hospitalRegion(row={}){
 const address=String(row.road_address??'').trim()||String(row.lot_address??'').trim();
 const [province='',first='',second='']=address.split(/\s+/u);
 const district=/(?:시|군|구)$/u.test(first)?[first,first.endsWith('시')&&second.endsWith('구')?second:''].filter(Boolean).join(' '):'';
 return {province,district};
}
export function regionKakaoSearch(province='',district='',query=''){
 const keyword=[province,district,query.trim()||'동물병원'].filter(Boolean).join(' ');
 return 'https://map.kakao.com/link/search/'+encodeURIComponent(keyword);
}
export function hospitalMapPreview(row){
 const map=hospitalMapDestination(row);
 const id=map?clinicMapForPreview(map.address,row.hospital_name):null;
 return map?{...map,frame:id?'/unified-1225/public-clinic/map.html?'+new URLSearchParams({clinic:id}):null}:null;
}
