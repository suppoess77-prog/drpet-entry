// Fixed pilot destination only. A signed-in status from the existing server is
// not enough unless it includes OWNER membership in the exact pilot room.
export const PILOT_OWNER_ROOM = '6ebfb454-9b1d-4aa4-84f2-37f187067752';
export function wantsPilotHomepageEditor(search) {
  const params = new URLSearchParams(search);
  return params.getAll('view').length === 1 &&
    params.get('view') === '25si-homepage-edit' &&
    !params.has('community') && !params.has('roomId') &&
    (!params.has('role') || (params.getAll('role').length === 1 && params.get('role') === 'HOSPITAL_OWNER'));
}
export function pilotHomepageEditorRoute(status) {
  if (status?.personStatus !== 'ACTIVE' || status.membershipState !== 'ACTIVE' || !Array.isArray(status.rooms)) return null;
  const room = status.rooms.find(entry => entry?.id === PILOT_OWNER_ROOM &&
    entry.room_type === 'HOSPITAL_PRIVATE' && entry.membership_role === 'OWNER');
  return room ? Object.freeze({roomId: PILOT_OWNER_ROOM, page: 'homepage'}) : null;
}
