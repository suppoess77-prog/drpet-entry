/* Convert an explicitly recognized HEIF/HEIC still image locally in an isolated worker. */
importScripts('/unified-1225/vendor/heif-1.23.5.js');
self.onmessage=async ({data})=>{
 let decoder;
 try{
  if(!(data instanceof ArrayBuffer)||data.byteLength===0||data.byteLength>50*1024*1024)throw Error();
  const heif=await libheif();
  decoder=new heif.HeifDecoder();
  const items=decoder.decode(new Uint8Array(data));
  const photo=items?.[0];
  if(!photo)throw Error();
  const width=photo.get_width(),height=photo.get_height();
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>26e6||width>9000||height>9000)throw Error();
  const pixels=await new Promise((resolve,reject)=>photo.display({width,height,data:new Uint8ClampedArray(width*height*4)},p=>p?resolve(p):reject(Error())));
  const fit=Math.min(1,4096/Math.max(width,height)),w=Math.max(1,Math.round(width*fit)),h=Math.max(1,Math.round(height*fit));
  if(typeof OffscreenCanvas==='function'){
   const source=new OffscreenCanvas(width,height);
   const inCtx=source.getContext('2d');if(!inCtx)throw Error();
   inCtx.putImageData(new ImageData(pixels.data,width,height),0,0);
   const target=new OffscreenCanvas(w,h),outCtx=target.getContext('2d',{alpha:false});if(!outCtx)throw Error();
   outCtx.fillStyle='#fff';outCtx.fillRect(0,0,w,h);
   outCtx.drawImage(source,0,0,w,h);
   const jpeg=await target.convertToBlob({type:'image/jpeg',quality:.93});
   if(!jpeg.size||jpeg.type!=='image/jpeg')throw Error();
   self.postMessage({jpeg});
  }else{
   self.postMessage({width,height,w,h,pixels:pixels.data.buffer},[pixels.data.buffer]);
  }
 }catch{self.postMessage({error:'HEIF'});}
 finally{try{decoder?.free?.();}catch{}}
};
