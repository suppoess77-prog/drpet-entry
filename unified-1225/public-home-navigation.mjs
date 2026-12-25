// The owner-confirmed public homepage. This module does not read or change
// authentication, stored records, role permissions, or feature destinations.
export const PUBLIC_HOME_PATH = '/unified-1225/home/';
import {legacyOrigin as PUBLIC_ORIGIN} from './shared/customer-links.mjs';

// Only the old landing entry moves. Every legacy feature fragment, including
// campaign/support information and authenticated feature links, stays intact.
export function publicHomeEntryDestination(href) {
  const url = new URL(href);
  if (!['/', '/unified-1225/index.html'].includes(url.pathname)) return null;
  if (url.hash && url.hash !== '#home') return null;
  return PUBLIC_HOME_PATH + url.search;
}

// Recognize only homepage links from reused room presentation. This is not a
// general allowlist: other legacy links still need their existing authorization.
export function isPublicHomeLink(href, base) {
  if (typeof href !== 'string' || !href.trim() || href.trim().startsWith('#')) return false;
  try {
    const url = new URL(href, base);
    const origin = new URL(base).origin;
    if (![origin, PUBLIC_ORIGIN].includes(url.origin) || url.username || url.password) return false;
    if (url.search || (url.hash && url.hash !== '#home')) return false;
    return ['/', '/unified-1225/index.html', '/unified-1225/home/', '/unified-1225/home/index.html'].includes(url.pathname);
  } catch {
    return false;
  }
}
