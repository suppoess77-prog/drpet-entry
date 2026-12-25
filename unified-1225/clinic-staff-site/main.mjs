import {createOnboardingClient} from '../login/client.mjs?v=20261125-session-recovery1';
import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
import {createStaffPage} from './page.mjs?v=20261128-owner-reading-parity';
const host=document.getElementById('clinic-staff-site');
let storage,page;try{storage=sessionStorage;}catch{storage=null;}
const client=createOnboardingClient({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,storage,onExpire:()=>page?.signIn('로그인이 만료되었습니다. 다시 로그인해 주세요.')});
page=createStaffPage({host,client});void page.start();
