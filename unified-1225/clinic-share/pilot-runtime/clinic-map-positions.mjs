import {REGISTERED_CLINIC_MAPS} from './clinic-map-registry-20261123.mjs';
// Public street-address locations, not geolocation or private clinic records.
const CLINICS=Object.freeze({
 '310000001019980001':{name:'25시동물병원',phone:'02-935-0075',address:'서울특별시 노원구 한글비석로8길 16, 102호 (중계동, 대림벽산상가)',lat:37.6478019,lng:127.0775991},
 '386000001020110005':{name:'24시 이지동물의료센터',address:'경기도 부천시 원미구 부일로 712, 조양시티프라자 (역곡동)',lat:37.4848354,lng:126.8089132},
 // The building street coordinates were cross-checked against the confirmed Kakao listing and another exact street-address dataset.
 '303000001020040004':{name:'한빛동물병원',address:'서울특별시 성동구 금호산길 58(금호동2가)',lat:37.5533503,lng:127.0195479},
});
const normalize=value=>typeof value==='string'?value.trim().replace(/\s+/g,''):'';
// Accept a road address after harmless spacing, punctuation or floor/subunit differences,
// but require the full municipality, road and building number. Do not fuzzy match names.
const addressKey=value=>{
 if(typeof value!=='string')return '';
 const v=value.trim().replace(/\s+/g,' ');
 const m=/^(.+?[로길])\s+(\d+(?:-\d+)?)(?=\s|[,()]|$)/.exec(v);
 return normalize(m?m[1]+' '+m[2]:v.replace(/,+$/,''));
};
const getRegistered=id=>{
 const record=Object.hasOwn(REGISTERED_CLINIC_MAPS,id)?REGISTERED_CLINIC_MAPS[id]:null;
 return record?{name:record[0],address:record[1],lat:record[2],lng:record[3]}:null;
};
export function knownClinicMap(id){return Object.hasOwn(CLINICS,id)?CLINICS[id]:getRegistered(id);}
const nameMatches=(id,name,expected)=>normalize(name)===normalize(expected)||(id==='386000001020110005'&&normalize(name)==='이지동물의료센터');
export function clinicMapMatches(id,address,name){
 const place=knownClinicMap(id);if(!place||!addressKey(address)||addressKey(address)!==addressKey(place.address))return null;
 if(id==='310000001019980001'||id==='386000001020110005')return !name||nameMatches(id,name,place.name)?place:null;
 return nameMatches(id,name,place.name)?place:null;
}
let byNameAndAddress;
export function clinicMapForPreview(address,name){
 const addr=addressKey(address),clinic=normalize(name);
 if(!addr||!clinic)return null;
 for(const [key,place] of Object.entries(CLINICS)){
  if(nameMatches(key,name,place.name)&&clinicMapMatches(key,address,name))return key;
 }
 if(!byNameAndAddress){
  byNameAndAddress=new Map();
  for(const [id,[name,address]] of Object.entries(REGISTERED_CLINIC_MAPS)){
   const key=normalize(name)+'|'+addressKey(address);
   byNameAndAddress.set(key,byNameAndAddress.has(key)?null:id);
  }
 }
 return byNameAndAddress.get(clinic+'|'+addr)||null;
}
