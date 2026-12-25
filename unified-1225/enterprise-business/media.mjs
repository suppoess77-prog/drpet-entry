const ORIGIN='https://drpet.kr';
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const TYPES={'image/jpeg':['IMAGE',10],'image/png':['IMAGE',10],'image/webp':['IMAGE',10],'image/gif':['IMAGE',10],'video/mp4':['VIDEO',30],'video/webm':['VIDEO',30],'application/pdf':['PDF',20]};
export function enterpriseAssetUrl(id){if(!UUID.test(id||''))throw Error('파일 주소를 확인해 주세요.');return ORIGIN+'/api/enterprise/media/'+id.toLowerCase();}
export function enterpriseFileIssue(file){const type=String(file?.type||'').split(';')[0].toLowerCase();if(!TYPES[type])return 'JPG·PNG·WEBP·GIF 사진, MP4·WEBM 영상, PDF를 선택해 주세요.';if(!file.size||file.size>TYPES[type][1]*1048576)return `이 파일은 ${TYPES[type][1]}MB까지 올릴 수 있어요.`;return '';}
export async function uploadEnterpriseMedia({client,enterpriseId,file,role,alt='',signal,onProgress,requestId=crypto.randomUUID()}){
 const issue=enterpriseFileIssue(file);if(issue)throw Error(issue);if(!UUID.test(enterpriseId||''))throw Error('기업 정보를 확인해 주세요.');
 const mimeType=file.type.split(';')[0].toLowerCase(),kind=TYPES[mimeType][0],roles=kind==='IMAGE'?['LOGO','COVER','PRODUCT']:kind==='VIDEO'?['VIDEO']:['CATALOG'];if(!roles.includes(role))throw Error('파일과 등록 위치를 확인해 주세요.');
 if(typeof alt!=='string'||[...alt].length>300)throw Error('사진 설명은 300자 이내로 적어 주세요.');
 onProgress?.({phase:'reserving'});
 const reservation=await client.communityMembership('enterprise_asset_create',{requestId,enterpriseId,name:String(file.name||'기업 자료').slice(0,180),mimeType,size:file.size,kind},{signal}),asset=reservation?.asset;
 if(!asset||!UUID.test(asset.id||'')||asset.enterpriseId!==enterpriseId||asset.mimeType!==mimeType||asset.size!==file.size||asset.kind!==kind)throw Error('파일 저장 정보를 확인하지 못했습니다.');
 onProgress?.({phase:'uploading'});const saved=await client.communityRequest('enterprise_media_upload',{id:asset.id,file},{signal});
 if(saved?.assetId!==asset.id||saved.enterpriseId!==enterpriseId||saved.ready!==true)throw Error('파일 저장 결과를 확인하지 못했습니다.');
 onProgress?.({phase:'complete'});return {assetId:asset.id,kind,role,name:asset.name,alt:alt.trim(),url:enterpriseAssetUrl(asset.id)};
}
export async function previewEnterpriseMedia({client,assetId,signal}){if(!UUID.test(assetId||''))throw Error('파일 정보를 확인해 주세요.');return client.communityRequest('enterprise_media_download',{id:assetId},{signal});}
