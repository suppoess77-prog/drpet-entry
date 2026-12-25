import {el,check} from '../network-workspace/ui.mjs?v=20261124-workspace2';
import {PERMISSIONS,PRESETS,selectedPermissions} from './model.mjs?v=20261124-productivity2';

const HOSPITAL_DEFERRED=new Set(['PROFILE_EDIT','PROFILE_PUBLISH']);
const HOSPITAL_WORK=new Set(['WORK_READ','WORK_EDIT','WORK_ASSIGN','NOTEBOOK_READ','NOTEBOOK_EDIT']);
export const HOSPITAL_HOMEPAGE_NOTICE='병원 홈페이지는 원장님이 직원별 ‘홈페이지 편집·공개 위임’에서 업무와 종료 시각을 지정합니다. 기본 권한 설정과 별도로 위임이 필요합니다.';

export function organizationPermissionLabel(key,type){
 if(type==='HOSPITAL'&&HOSPITAL_DEFERRED.has(key))return key==='PROFILE_EDIT'?'홈페이지 편집 위임 · 별도 위임 필요':'홈페이지 공개 위임 · 별도 위임 필요';
 return PERMISSIONS[key]||key;
}

export function permissionsForm(parent,initial=[],allowed=Object.keys(PERMISSIONS),{manager=false,organizationType}={}){
 const hospital=organizationType==='HOSPITAL',preserved=hospital?initial.filter(k=>HOSPITAL_DEFERRED.has(k)):[];
 const fs=el('fieldset',undefined,'org-permissions'),legend=el('legend','함께 맡길 업무'),grid=el('div',undefined,'org-grid'),checks=new Map();fs.append(legend);
 if(hospital){fs.append(el('p',HOSPITAL_HOMEPAGE_NOTICE,'org-note'));if(preserved.length)fs.append(el('p','아래의 기존 홈페이지 위임 설정은 보존됩니다. 현재 이 화면에서는 새로 부여하거나 변경하지 않습니다.','nw-muted'));}
 const preset=el('select');preset.setAttribute('aria-label','업무별 기본 권한');const first=el('option','업무별 기본 권한 선택');first.value='';preset.append(first);
 for(const[k,v]of Object.entries(PRESETS)){const option=el('option',v.name);option.value=k;preset.append(option);}preset.value='';fs.append(preset,grid);
 for(const key of Object.keys(PERMISSIONS)){
  const deferred=hospital&&HOSPITAL_DEFERRED.has(key),keep=preserved.includes(key);
  if(!hospital&&HOSPITAL_WORK.has(key)||deferred&&!keep||!allowed.includes(key)&&!keep||key==='TEAM_MANAGE'&&!manager)continue;
  const c=check(grid,organizationPermissionLabel(key,organizationType)+(keep?' · 기존 설정 유지':''),initial.includes(key)||key==='TEAM_VIEW');
  c.dataset.permission=key;c.disabled=key==='TEAM_VIEW'||deferred;checks.set(key,c);
 }
 preset.addEventListener('change',()=>{const p=PRESETS[preset.value];if(p)for(const[key,c]of checks)if(!c.disabled)c.checked=p.permissions.includes(key);});
 parent.append(fs);
 // Keep previously stored, currently unsupported grants unchanged. The server
 // remains authoritative if the editor lacks authority to retain a target grant.
 return()=>selectedPermissions([...checks].filter(([,c])=>c.checked).map(([key])=>key),[...new Set([...allowed,...preserved])]);
}
