// UI-only convenience gate. Authorization remains the existing authenticated draft GET.
export function canPreviewSaved25({scope,draft,active,ready,dirty,busy,pending,journalFailed}) {
 return Boolean(active && ready && !dirty && !busy && !pending && !journalFailed &&
 scope?.hospitalId === '113c99a4-d51e-454c-ae13-65ec3ef132cc' &&
 scope?.roomId === '6ebfb454-9b1d-4aa4-84f2-37f187067752' &&
 scope?.siteId === '25c729dc-840d-4faa-af00-fbc304b3bbeb' &&
 draft?.id === scope.siteId && draft?.revision === 3 &&
 draft?.body?.hospitalId === scope.hospitalId && draft?.body?.status === 'DRAFT' &&
 draft?.body?.published === null && draft?.body?.content);
}

export function canPreviewSavedOwner({scope,draft,active,ready,dirty,busy,pending,journalFailed}) {
  return Boolean(active && ready && !dirty && !busy && !pending && !journalFailed &&
    scope?.siteId && scope?.hospitalId && draft?.id === scope.siteId &&
    Number.isSafeInteger(draft?.revision) && draft.revision > 0 &&
    draft?.body?.hospitalId === scope.hospitalId && draft?.body?.content);
}
