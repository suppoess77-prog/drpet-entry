// Recover an existing tab session without turning temporary network or service
// failures into a logout. The client verifies Auth; status verifies membership.
export async function readSessionEntry(client, {isCurrent = () => true} = {}) {
  try {
    const restored = await client.restore();
    if (!isCurrent()) return {state: 'stale'};
    if (!restored) return {state: 'signed-out'};
    const status = await client.status();
    if (!isCurrent()) return {state: 'stale'};
    return {state: 'ready', status};
  } catch (error) {
    if (!isCurrent()) return {state: 'stale'};
    if ([401, 403].includes(error?.status) && error.authRequired !== false && client.signedIn === false) return {state: 'signed-out'};
    return {state: 'retry', error};
  }
}
