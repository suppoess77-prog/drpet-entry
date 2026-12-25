// An extra protection against late responses from a previous account, role,
// room or admin privilege. The 032 host must still supply an identity-bound
// key, and the API must independently authorize every read/write.
const scopeFields = Object.freeze([
  'key','authId','userId','principalId','personId','roomId','subjectType',
  'subjectId','sessionEpoch','generation','expiresAt','showAdmin','canRequest',
]);

export function promotionScopeStamp(scope) {
  if (scope?.active !== true || typeof scope.key !== 'string' || !scope.key) return null;
  return JSON.stringify(scopeFields.map(field => {
    const value = scope[field];
    return typeof value === 'string' || typeof value === 'number'
      || typeof value === 'boolean' ? value : null;
  }));
}
