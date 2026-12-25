const ORIGIN='https://drpet.kr';
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const WORKSPACE_FILE_TYPES={
 'image/jpeg':['IMAGE',10],'image/png':['IMAGE',10],'image/webp':['IMAGE',10],'image/gif':['IMAGE',10],
 'video/mp4':['VIDEO',90],'video/webm':['VIDEO',90],
 'audio/webm':['AUDIO',12],'audio/ogg':['AUDIO',12],'audio/mpeg':['AUDIO',12],'audio/mp4':['AUDIO',12],'audio/wav':['AUDIO',12],
 'application/pdf':['PDF',20],'text/plain':['DOCUMENT',20],'text/csv':['DOCUMENT',20],
 'application/msword':['DOCUMENT',20],'application/vnd.ms-excel':['DOCUMENT',20],'application/vnd.ms-powerpoint':['DOCUMENT',20],
 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':['DOCUMENT',20],
 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':['DOCUMENT',20],
 'application/vnd.openxmlformats-officedocument.presentationml.presentation':['DOCUMENT',20],
};
const EXTENSIONS={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',mp4:'video/mp4',webm:'video/webm',mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav',ogg:'audio/ogg',pdf:'application/pdf',txt:'text/plain',csv:'text/csv',doc:'application/msword',xls:'application/vnd.ms-excel',ppt:'application/vnd.ms-powerpoint',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'};
export function workspaceMimeType(file){const type=String(file?.type||'').split(';')[0].trim().toLowerCase();if(Object.hasOwn(WORKSPACE_FILE_TYPES,type))return type;if(!type||type==='application/octet-stream')return EXTENSIONS[String(file?.name||'').split('.').pop().toLowerCase()]||'';return '';}
export function workspaceFileIssue(file){const type=workspaceMimeType(file);if(!Object.hasOwn(WORKSPACE_FILE_TYPES,type))return '사진, MP4·WEBM 영상, 음성, PDF·텍스트·워드·엑셀·파워포인트 파일을 선택해 주세요.';if(!Number.isSafeInteger(file?.size)||file.size<1)return '빈 파일은 올릴 수 없습니다.';if(file.size>WORKSPACE_FILE_TYPES[type][1]*1048576)return `이 파일은 ${WORKSPACE_FILE_TYPES[type][1]}MB까지 올릴 수 있어요.`;return '';}
export function workspaceMediaUrl(id){if(!UUID.test(id||''))throw Error('자료 주소를 확인해 주세요.');return ORIGIN+'/api/workspace/media/'+id.toLowerCase();}
export function workspaceScopePayload({scope,enterpriseId,roomId}){
 if(!['PERSONAL','ENTERPRISE','GROUP'].includes(scope)||scope==='PERSONAL'&&(enterpriseId||roomId)||scope==='ENTERPRISE'&&(!UUID.test(enterpriseId||'')||roomId)||scope==='GROUP'&&(!UUID.test(roomId||'')||enterpriseId))throw Error('자료를 저장할 공간을 확인해 주세요.');
 return {scope,...(scope==='ENTERPRISE'?{enterpriseId}:scope==='GROUP'?{roomId}:{})};
}
export async function uploadWorkspaceMedia({client,scope,enterpriseId,roomId,file,signal,onProgress,requestId=crypto.randomUUID()}){
 const issue=workspaceFileIssue(file);if(issue)throw Error(issue);
 const context=workspaceScopePayload({scope,enterpriseId,roomId}),mimeType=workspaceMimeType(file),kind=WORKSPACE_FILE_TYPES[mimeType][0];
 const name=String(file.name||'자료').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069/\\]/g,'').trim().slice(0,180)||'자료';
 onProgress?.({phase:'reserving'});
 const result=await client.communityMembership('library_asset_create',{requestId,...context,name,mimeType,size:file.size,kind},{signal}),asset=result?.asset;
 if(!asset||!UUID.test(asset.id||'')||!UUID.test(asset.scopeId||'')||asset.scope!==scope||asset.mimeType!==mimeType||asset.size!==file.size||asset.kind!==kind||scope==='ENTERPRISE'&&asset.scopeId!==enterpriseId||scope==='GROUP'&&asset.scopeId!==roomId)throw Error('자료 저장 정보를 확인하지 못했습니다.');
 onProgress?.({phase:'uploading',assetId:asset.id,requestId});
 try{
  const uploadFile=file.type.split(';')[0].toLowerCase()===mimeType?file:new File([file],name,{type:mimeType});
  const saved=await client.communityRequest('workspace_media_upload',{id:asset.id,file:uploadFile},{signal});
  if(saved?.assetId!==asset.id||saved.scope!==asset.scope||saved.scopeId!==asset.scopeId||saved.ready!==true)throw Error('자료 저장 결과를 확인하지 못했습니다.');
  onProgress?.({phase:'complete',assetId:asset.id});
  return {assetId:asset.id,id:asset.id,scope:asset.scope,scopeId:asset.scopeId,kind,name:asset.name,mimeType,size:file.size,url:workspaceMediaUrl(asset.id)};
 }catch(error){error.assetId=asset.id;error.requestId=requestId;throw error;}
}
export async function fetchWorkspaceMedia({client,assetId,shareId,signal}){if(!UUID.test(assetId||'')||shareId!==undefined&&!UUID.test(shareId||''))throw Error('자료 정보를 확인해 주세요.');return client.communityRequest('workspace_media_download',{id:assetId,...(shareId?{shareId}:{})},{signal});}
export async function fetchWorkspaceUsage({client,scope,enterpriseId,roomId,signal}){return client.communityRequest('workspace_media_usage',workspaceScopePayload({scope,enterpriseId,roomId}),{signal});}
