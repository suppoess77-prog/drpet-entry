// Only the new Worker shell includes this module. Keep the first HTML usable if
// JS, the stylesheet or the optional template assets are unavailable.
import {mountApprovedHomepage} from '../approved-homepage.mjs?v=20261218';
import {appendClinicServices, clinicCareHref} from '../clinic-homepage-services.mjs?v=20261218';

function enhanceApprovedHome(doc) {
  const first = doc.getElementById('clinic-first-html');
  const source = doc.getElementById('dp-approved-home');
  if (!first || source?.type !== 'application/json') return;
  const snapshot = JSON.parse(source.textContent);
  const id = first.dataset.publicManagementId;
  if (!/^\d{18}$/.test(id) || snapshot.managementId !== id) return;

  const host = doc.createElement('section');
  host.id = 'clinic-published-homepage';
  host.hidden = true;
  const view = mountApprovedHomepage(host, snapshot, {
    stylesheet: new URL('./published.css?v=20261215-video', import.meta.url).href,
    careLink: () => clinicCareHref(id, {privateHash:doc.defaultView.location.hash}),
    readingShortcut: {
      href:'https://drpet.kr/public-clinic/guardian-reading/?clinic=' + id + '&v=public770',
      detail:'강아지·고양이 건강정보 770편'
    }
  });
  const root = host.shadowRoot;
  root.querySelector('.about-copy').dataset.field = 'introduction';
  root.querySelector('.hours-copy').dataset.field = 'hours';
  root.querySelector('.care-grid').dataset.field = 'careAreas';
  const channel = first.querySelector('[data-kakao-channel]');
  if (channel && channel.href === snapshot.kakaoChannelUrl) {
    const link = channel.cloneNode(true);
    link.className = 'button primary';
    const actions = doc.createElement('div');
    actions.className = 'location-actions';
    actions.append(link);
    root.querySelector('.hours-panel').append(actions);
  }
  const style = root.querySelector('link[rel=stylesheet]');
  style.addEventListener('load', () => {
    if (!first.isConnected || !host.isConnected) return;
    first.remove();
    doc.body.classList.add('has-published-clinic');
    host.hidden = false;
  }, {once:true});
  style.addEventListener('error', () => { view.clear(); host.remove(); }, {once:true});
  appendClinicServices(host, snapshot, {directRegistration:false});
  first.after(host);
}

if (typeof document !== 'undefined') enhanceApprovedHome(document);
