import {mountOperatingPerformancePane} from './performance-pane.mjs';

// The existing factory is injected so its deployed module and login/referral
// lifecycle stay authoritative. The host still calls one load/clear/dispose API.
export function mountOperatingMemberWithPerformance({mountMemberPane,root,client,request,now,location} = {}) {
  if (typeof mountMemberPane !== 'function') throw Error('MEMBER_PANE_REQUIRED');
  const member = mountMemberPane({root,client,request,...(location ? {location} : {})});
  const host = root.ownerDocument.createElement('div');
  host.setAttribute('data-operating-performance','');
  root.append(host);
  const performance = mountOperatingPerformancePane({root:host,client,request,...(now ? {now} : {})});
  let disposed = false;
  return {
    async load() {
      if (disposed) return;
      await Promise.all([member.load(),performance.load()]);
    },
    clear() { member.clear(); performance.clear(); },
    dispose() {
      if (disposed) return;
      disposed = true;
      member.dispose(); performance.dispose(); host.remove();
    },
  };
}
