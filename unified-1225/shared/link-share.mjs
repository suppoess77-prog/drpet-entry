import {customerLink,legacyOrigin,legacyCareOrigin,publicOrigin} from './customer-links.mjs';
import qrcode from './qrcode-generator-1.4.4.mjs?v=20261124-business2';
const ORIGINS=new Set([publicOrigin,legacyOrigin,legacyCareOrigin]);
export function safeShareUrl(value){
 const invalid=()=>{throw Error('닥터펫에서 만든 공유 주소를 사용해 주세요.');};
 let url;try{url=new URL(value);}catch{return invalid();}
 if(!ORIGINS.has(url.origin)||url.username||url.password||url.href.length>1500)return invalid();
 const canonical=customerLink(url);
 if(canonical)return canonical;
 const path=url.href.slice(url.origin.length);
 if(/^\/care\/welcome\/\?clinic=[0-9]{18}$/.test(path))return publicOrigin+path;
 if(url.origin===legacyCareOrigin)return invalid();
 if(/^\/member-card\/\?id=[a-f0-9]{24}$/.test(path)||/^\/organization\/#invite=[a-f0-9]{48}$/.test(path))return publicOrigin+path;
 // Old registration callbacks have a different verifier. Do not rewrite or forward session material.
 if(url.origin===legacyOrigin&&(['/unified-1225/login/','/register/'].includes(path)
     ||/^\/onboarding\/\?(?:mode=signup&ref=[a-fA-F0-9]{64}|ref=[a-fA-F0-9]{64}&mode=signup)$/.test(path)))return url.href;
 return invalid();
}
export function linkQrMatrix(value){const code=qrcode(0,'M');code.addData(safeShareUrl(value),'Byte');code.make();const size=code.getModuleCount();return Array.from({length:size},(_,y)=>Array.from({length:size},(_,x)=>code.isDark(y,x)));}
export function renderLinkQr(host,value,{label='닥터펫 공유 링크 QR코드'}={}){
 const matrix=linkQrMatrix(value),d=host.ownerDocument,ns='http://www.w3.org/2000/svg',svg=d.createElementNS(ns,'svg'),n=matrix.length;
 svg.setAttribute('viewBox',`0 0 ${n+8} ${n+8}`);svg.setAttribute('width','224');svg.setAttribute('height','224');svg.setAttribute('role','img');svg.setAttribute('aria-label',label);svg.setAttribute('shape-rendering','crispEdges');svg.style.maxWidth='100%';svg.style.background='#fff';
 const background=d.createElementNS(ns,'rect');background.setAttribute('width',String(n+8));background.setAttribute('height',String(n+8));background.setAttribute('fill','#fff');svg.append(background);
 const path=d.createElementNS(ns,'path');path.setAttribute('fill','#0b1324');path.setAttribute('d',matrix.flatMap((row,y)=>row.flatMap((dark,x)=>dark?[`M${x+4},${y+4}h1v1h-1z`]:[])).join(''));svg.append(path);host.replaceChildren(svg);return svg;
}
export async function shareLink({url,title='닥터펫',navigator=globalThis.navigator}){const safe=safeShareUrl(url);if(typeof navigator?.share==='function'){try{await navigator.share({title,url:safe});return 'shared';}catch(e){if(e.name==='AbortError')return 'cancelled';}}if(navigator?.clipboard?.writeText){await navigator.clipboard.writeText(safe);return 'copied';}return safe;}
export async function downloadLinkQr(value,{filename='doctorpet-qr.png',size=768,document=globalThis.document}={}){
 const safe=safeShareUrl(value),pixels=Math.max(224,Math.min(2048,Math.round(Number(size)||768))),host=document.createElement('div'),svg=renderLinkQr(host,safe);svg.setAttribute('width',String(pixels));svg.setAttribute('height',String(pixels));
 const source=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'}));let image;
 try{image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('QR 이미지를 만들지 못했습니다.'));image.src=source;});const canvas=document.createElement('canvas');canvas.width=canvas.height=pixels;const context=canvas.getContext('2d');if(!context)throw Error('이미지 저장을 지원하지 않는 브라우저입니다.');context.imageSmoothingEnabled=false;context.drawImage(image,0,0,pixels,pixels);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('QR 이미지 저장을 준비하지 못했습니다.');const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=String(filename).replace(/[^\w가-힣.-]/g,'_').slice(0,100).replace(/(?:\.png)?$/,'.png');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return true;}finally{URL.revokeObjectURL(source);if(image){image.onload=image.onerror=null;}}
}
