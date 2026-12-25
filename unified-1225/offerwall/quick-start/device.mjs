const deviceKey = 'doctorpet.offerwall.browser-member.v1';
const authOrigin = 'https://clgpzcjmchuingefjqfy.supabase.co';
const credential = /^[0-9a-f]{64}$/u;

export function createQuickStartClient({origin, publishableKey, storage, fetcher=fetch, random=crypto}) {
  if (origin!==authOrigin || !/^sb_publishable_[A-Za-z0-9_-]+$/u.test(publishableKey??'')) throw Error('INVALID_QUICK_START_ORIGIN');
  const saved = ()=>storage.getItem(deviceKey);
  function createToken() {
    const value=Array.from(random.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join('');
    storage.setItem(deviceKey,value);
    return value;
  }
  async function request(method, token, body, signal) {
    const headers = {apikey:publishableKey,authorization:'Bearer '+token};
    if (body!==undefined) headers['content-type']='application/json';
    const timeout = AbortSignal.timeout(12000);
    const response = await fetcher(authOrigin+'/functions/v1/offerwall-quick-start',{
      method,headers,body:body===undefined?undefined:JSON.stringify(body),
      credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
      signal:signal?AbortSignal.any([signal,timeout]):timeout,
    });
    if (method==='GET' && response.status===404) return null;
    if (!response.ok) throw Object.assign(Error('QUICK_START_UNAVAILABLE'),{status:response.status});
    const value = await response.json();
    if (value?.state!=='BROWSER_MEMBER'||(value.ref!==null&&!credential.test(value.ref??'')))
      throw Error('INVALID_QUICK_START_RESPONSE');
    return {state:value.state,ref:value.ref};
  }

  return {
    async begin({email,ref=null}) {
      const stored=saved();
      const token=credential.test(stored??'')?stored:createToken();
      try { return await request('POST',token,{email,ref}); }
      catch(error) {
        if (error?.status!==404 || saved()!==token) throw error;
        return request('POST',createToken(),{email,ref});
      }
    },
    async read({signal}={}) {
      const token=saved();
      return credential.test(token??'')?request('GET',token,undefined,signal):null;
    },
  };
}
