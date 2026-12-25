// Navigation only. Callers supply the active, server-approved room list and a
// history route already validated by readRoomRoute. Room opening still rechecks
// the server through the existing operating room bridge.
const roomTypes = Object.freeze({
  HOSPITAL_OWNER: 'HOSPITAL_PRIVATE',
  VET: 'VET_PRIVATE',
  ENTERPRISE_USER: 'ENTERPRISE_PRIVATE',
});
const supportedTypes = new Set(Object.values(roomTypes));
const empty = status => ({status, roomId: null, resume: false});

export function selectRoomEntry({rooms, requestedRole = null, requestedRoomId = null, historyRoute = null} = {}) {
  const role = requestedRole || null;
  if (role !== null && !Object.hasOwn(roomTypes, role)) return empty('invalid-role');
  const approved = Array.isArray(rooms) ? rooms.filter(room =>
    typeof room?.id === 'string' && room.id.length > 0 && supportedTypes.has(room.room_type)) : [];
  const candidates = role === null ? approved : approved.filter(room => room.room_type === roomTypes[role]);
  const prior = historyRoute && typeof historyRoute.page === 'string'
    ? candidates.find(room => room.id === historyRoute.roomId) : null;
  let selected;

  if (requestedRoomId) {
    selected = candidates.find(room => room.id === requestedRoomId);
    if (!selected) return empty('denied');
  } else if (prior) {
    selected = prior;
  } else if (candidates.length === 1) {
    selected = candidates[0];
  } else {
    return empty(candidates.length ? 'choose' : 'unavailable');
  }

  return {status: 'open', roomId: selected.id, resume: prior?.id === selected.id};
}
