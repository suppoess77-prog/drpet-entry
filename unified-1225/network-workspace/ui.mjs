export const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text??'');if(cls)n.className=cls;return n;};
export function button(text,action,cls=''){const b=el('button',text,'nw-button '+cls);b.type='button';if(action)b.addEventListener('click',action);return b;}
export function link(text,href,cls=''){const a=el('a',text,'nw-button '+cls);a.href=href;return a;}
export function field(host,name,label,{type='text',value='',required=false,max=2000,options,help,wide=false}={}){const l=el('label',undefined,wide?'nw-wide':''),t=el('span',label+(required?' *':'')),c=el(options?'select':type==='textarea'?'textarea':'input');c.name=name;c.required=required;if(!options&&type!=='textarea')c.type=type;c.maxLength=max;if(options)for(const[k,v]of Object.entries(options)){const o=el('option',v);o.value=k;c.append(o);}c.value=String(value??'');l.append(t,c);if(help)l.append(el('small',help,'nw-muted'));host.append(l);return c;}
export function check(host,text,checked=false){const l=el('label',undefined,'nw-check'),input=el('input');input.type='checkbox';input.checked=checked;l.append(input,el('span',text));host.append(l);return input;}
export function status(host,text=''){const p=el('p',text,'nw-status');p.setAttribute('role','status');host?.append(p);return p;}
export function empty(host,title,text){const n=el('section',undefined,'nw-empty');n.append(el('h2',title),el('p',text));host.replaceChildren(n);return n;}
export function panel(title){const n=el('section',undefined,'nw-panel');if(title)n.append(el('h2',title));return n;}
export function row(title,note){const n=el('article',undefined,'nw-row');n.append(el('h3',title));if(note)n.append(el('p',note,'nw-muted'));return n;}
export const actions=(...items)=>{const n=el('div',undefined,'nw-actions');n.append(...items);return n;};
export function requestKey(previous,op,payload){const signature=JSON.stringify({op,payload});return previous?.signature===signature?previous:{signature,id:crypto.randomUUID()};}
export function date(value){const d=new Date(value);return Number.isFinite(d.valueOf())?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'}).format(d):'미정';}
export function bytes(value){return value>1048576?(value/1048576).toFixed(1)+' MB':Math.ceil(value/1024)+' KB';}
export const tags=value=>String(value??'').split(/[,;|]/).map(x=>x.trim()).filter(Boolean);
export function safeUrl(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}}
export function errorText(error){const codes={WORKSPACE_VERSION_CHANGED:'다른 화면에서 변경되었습니다. 최신 내용을 다시 확인해 주세요.',WORKSPACE_FORBIDDEN:'현재 회원·소속·공개 권한으로 이 내용을 이용할 수 없습니다.',WORKSPACE_NOT_FOUND:'현재 확인할 수 없는 항목입니다.',BUSINESS_VERSION_CHANGED:'다른 화면에서 내용이 변경되었습니다. 목록을 다시 확인해 주세요.'};return codes[error?.code]||error?.message||'잠시 후 다시 확인해 주세요.';}
export function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=String(name||'doctorpet-file').replace(/[\/\\]/g,'_');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function pageEntry(href){const q=new URL(href).searchParams,out={};if(q.getAll('view').length===1&&['card','saved','crm','files','cases'].includes(q.get('view')))out.view=q.get('view');for(const key of ['enterpriseId','roomId','assetId','contactId','caseId'])if(q.getAll(key).length===1&&UUID.test(q.get(key)||''))out[key]=q.get(key);if(q.getAll('cardSlug').length===1&&/^[a-f0-9]{24}$/.test(q.get('cardSlug')||''))out.cardSlug=q.get('cardSlug');return out;}
