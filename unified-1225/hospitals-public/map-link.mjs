import {verifiedKakaoPlace} from '../clinic-kakao-place.mjs?v=20261203-place-checks';
const clean=value=>typeof value==='string'?value.trim():'';
const kakaoSearch=value=>'https://map.kakao.com/link/search/'+encodeURIComponent(value);

export function hospitalMapDestination(row={}){
 const address=clean(row.road_address)||clean(row.lot_address);
 if(!address)return null;
 const name=clean(row.hospital_name),exact=verifiedKakaoPlace(address,name);
 if(exact)return {url:exact.details,label:'카카오맵 상세 보기',address,exact:true};
 const [province='',first='',second='']=address.split(/\s+/u);
 const district=/(?:시|군|구)$/u.test(first)?[first,first.endsWith('시')&&second.endsWith('구')?second:''].filter(Boolean).join(' '):'';
 const keyword=name?[province,district,name].filter(Boolean).join(' '):address;
 return {url:kakaoSearch(keyword),addressUrl:kakaoSearch(address),label:name?'카카오맵에서 병원 찾기':'카카오맵 주소 찾기',address,exact:false};
}
