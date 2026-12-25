// Only explicit campaign navigation opens this runtime. Database writes still
// require server-side mode, role, current membership and command authorization.
export const PLATFORM_RUNTIME_ENABLED = true;

export async function readPlatformAvailability(client) {
  if (!PLATFORM_RUNTIME_ENABLED || client?.signedIn !== true || typeof client.platformRequest !== 'function') return null;
  try { return await client.platformRequest('platform.availability'); }
  catch { return null; }
}

const uuid = id => typeof id === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
export function campaignPermission(room, context) {
  if (room?.kind !== 'enterprise' || ![room.personId, room.roomId, room.organizationId].every(uuid) ||
      context?.personId !== room.personId || !Array.isArray(context.organizations)) return null;
  const matches = context.organizations.filter(item => item?.organizationId === room.organizationId);
  const org = matches[0];
  if (matches.length !== 1 || org.type !== 'ENTERPRISE' || !uuid(org.enterpriseId) ||
      !Array.isArray(org.permissions) || !['TEAM_VIEW','CAMPAIGNS_EDIT'].every(key => org.permissions.includes(key))) return null;
  return { enterpriseId:org.enterpriseId, organizationId:room.organizationId, personId:room.personId };
}
