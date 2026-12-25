const roles = new Set(['HOSPITAL_OWNER', 'VET', 'ENTERPRISE_USER']);

// Keep the legacy public entry compatible with the existing member pages.
export function legacyEntryDestination(search = '') {
  const params = new URLSearchParams(search);
  const requestedRoles = params.getAll('role');
  const role = requestedRoles.length === 1 && roles.has(requestedRoles[0])
    ? requestedRoles[0] : null;
  const modes = params.getAll('mode');
  const signup = modes.length === 1 && modes[0] === 'signup';
  const path = signup ? '/unified-1225/signup-review/' : '/unified-1225/login/';
  if (!role) return path;
  return path + '?role=' + role + (signup ? '&fixed=1' : '');
}

if (typeof window !== 'undefined') {
  window.location.replace(legacyEntryDestination(window.location.search));
}
