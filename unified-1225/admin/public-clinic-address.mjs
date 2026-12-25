export function verifiedPublicAddresses(ids, records) {
  if (!Array.isArray(ids) || !records) return [];
  return [...new Set(ids)].flatMap(id => {
    if (typeof id !== 'string' || !/^[0-9]{18}$/.test(id) || !Object.hasOwn(records, id)) return [];
    const [name, address] = Array.isArray(records[id]) ? records[id] : [];
    if (typeof name !== 'string' || !name.trim() || typeof address !== 'string' || !address.trim()) return [];
    return [{name: name.trim(), address: address.trim()}];
  });
}
export async function loadPublicClinicAddresses(ids) {
  if (!Array.isArray(ids) || !ids.some(id => typeof id === 'string' && /^[0-9]{18}$/.test(id))) return [];
  const {REGISTERED_CLINIC_MAPS} = await import('../clinic-map-registry-20261123.mjs');
  return verifiedPublicAddresses(ids, REGISTERED_CLINIC_MAPS);
}
