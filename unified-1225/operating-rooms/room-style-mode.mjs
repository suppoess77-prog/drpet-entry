const hospitalShellStyles=new Set(['hospital-zip-shell','room-entry','account-identity']);
export function roomStyleEnabled(name,kind,page='home'){
 // The owner editor carries its own shadow stylesheet. Keep the same outer
 // room styles as home instead of enabling the unrelated role skins.
 if(page==='homepage')return kind==='hospital'&&hospitalShellStyles.has(name);
 if(page!=='home')return true;
 if(name==='enterprise-room')return kind==='enterprise';
 return kind!=='hospital'||hospitalShellStyles.has(name);
}
