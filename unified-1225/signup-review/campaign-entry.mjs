const codes = new Set(['P01', 'P02', 'P03', 'VM01']);

export function readSignupCampaign(address) {
  const params = new URL(address).searchParams;
  const legacy = params.getAll('ref');
  const channels = params.getAll('campaign_ref');
  if (legacy.length === 1 && channels.length === 0 && codes.has(legacy[0])) return legacy[0];
  if (legacy.length === 0 && channels.length === 1 && codes.has(channels[0])) return channels[0];
  return null;
}
