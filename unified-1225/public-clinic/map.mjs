import {map as createMap,tileLayer,circleMarker} from '../vendor/leaflet/leaflet-src.esm.js';
import {knownClinicMap} from '../clinic-map-positions.mjs?v=20261128-national-map';
const values=new URLSearchParams(location.search).getAll('clinic'),place=values.length===1?knownClinicMap(values[0]):null;
const status=document.getElementById('map-state');
if(!place){status.hidden=false;status.textContent='확인된 동물병원 주소를 선택해 주세요.';}
else{
 const view=createMap('clinic-map',{scrollWheelZoom:false,zoomControl:true,attributionControl:true,minZoom:14,maxZoom:19}).setView([place.lat,place.lng],17);
 const tiles=tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,keepBuffer:0,updateWhenIdle:true,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'}).addTo(view);
 tiles.on('tileerror',()=>{status.hidden=false;status.textContent='지도를 불러오지 못하면 아래 카카오맵 버튼을 이용해 주세요.';});
 const label=document.createElement('span');label.textContent=place.name;
 circleMarker([place.lat,place.lng],{radius:10,weight:4,color:'#fff',fillColor:'#2563eb',fillOpacity:1}).addTo(view).bindTooltip(label,{permanent:true,direction:'top',offset:[0,-12]});
}
