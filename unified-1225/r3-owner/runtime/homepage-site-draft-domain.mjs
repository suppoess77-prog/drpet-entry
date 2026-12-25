// Pure, OFF-path SITE draft domain for the existing CG14_CONTENT_V2 shape.
// No authentication, authorization grant, database, fetch, clock or publication.
// The caller must resolve normal Auth -> canonical Person and lock/recheck the
// current OWNER/room/hospital relationship in its authoritative transaction.
// SITE.content.notice is a homepage text field, NOT an independent NOTICE post.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_REVISION = 2147483647;
const MAX_SITE_COMMAND_BYTES = 32768;
const SAVE_KEYS = ['hospitalId', 'roomId', 'requestKey', 'expectedRevision', 'content'];
const RECORD_KEYS = ['id', 'ownerId', 'kind', 'schema', 'revision', 'body'];
const BODY_KEYS = ['hospitalId', 'status', 'published', 'content', 'restoredFrom', 'preview'];
const TEXT_KEYS = ['name', 'address', 'phone', 'hours', 'introduction', 'notice', 'website'];
const CONTENT_KEYS = [...TEXT_KEYS, 'photos', 'careAreas', 'staff', 'facilities'];

function fail(code) {
  throw Object.assign(new Error(code), {code});
}

function plainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function exactKeys(value, expected, code) {
  if (!plainObject(value) || Object.getOwnPropertySymbols(value).length !== 0) fail(code);
  const names = Object.getOwnPropertyNames(value).sort();
  if (names.length !== expected.length || names.join('\0') !== [...expected].sort().join('\0')) fail(code);
  for (const name of names) {
    const descriptor = Object.getOwnPropertyDescriptor(value, name);
    if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) fail(code);
  }
}

/** Canonical JSON only: sorted object keys; array order is significant. */
export function stableJson(value) {
  const active = new Set();
  const encode = (item, depth) => {
    if (depth > 64) fail('SITE_JSON_INVALID');
    if (item === null) return 'null';
    if (typeof item === 'string' || typeof item === 'boolean') return JSON.stringify(item);
    if (typeof item === 'number') {
      if (!Number.isFinite(item)) fail('SITE_JSON_INVALID');
      return JSON.stringify(item);
    }
    if (typeof item !== 'object' || active.has(item)) fail('SITE_JSON_INVALID');
    if (Object.getOwnPropertySymbols(item).length !== 0) fail('SITE_JSON_INVALID');
    active.add(item);
    try {
      if (Array.isArray(item)) {
        if (Object.getPrototypeOf(item) !== Array.prototype) fail('SITE_JSON_INVALID');
        if (Object.getOwnPropertyNames(item).length !== item.length + 1) fail('SITE_JSON_INVALID');
        const values = [];
        for (let index = 0; index < item.length; index++) {
          const descriptor = Object.getOwnPropertyDescriptor(item, String(index));
          if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) fail('SITE_JSON_INVALID');
          values.push(encode(descriptor.value, depth + 1));
        }
        return '[' + values.join(',') + ']';
      }
      if (!plainObject(item)) fail('SITE_JSON_INVALID');
      const pairs = [];
      for (const key of Object.getOwnPropertyNames(item).sort()) {
        const descriptor = Object.getOwnPropertyDescriptor(item, key);
        if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) fail('SITE_JSON_INVALID');
        pairs.push(JSON.stringify(key) + ':' + encode(descriptor.value, depth + 1));
      }
      return '{' + pairs.join(',') + '}';
    } finally {
      active.delete(item);
    }
  };
  return encode(value, 0);
}

function snapshot(value, code) {
  try {
    return JSON.parse(stableJson(value));
  } catch {
    fail(code);
  }
}

function freeze(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

function uuid(value, code) {
  if (typeof value !== 'string' || !UUID.test(value)) fail(code);
  return value.toLowerCase();
}

function text(value, optional = false) {
  if (typeof value !== 'string' || value.length > 4000 || (!optional && !value.trim())) fail('SITE_CONTENT_INVALID');
  return value.trim();
}

function normalizeContent(value) {
  exactKeys(value, CONTENT_KEYS, 'SITE_CONTENT_INVALID');
  const normalized = {};
  for (const key of TEXT_KEYS) normalized[key] = text(value[key], key === 'notice' || key === 'website');
  if (normalized.website) {
    let website;
    try { website = new URL(normalized.website); } catch { fail('SITE_WEBSITE_INVALID'); }
    if (website.protocol !== 'https:' || website.username || website.password) fail('SITE_WEBSITE_INVALID');
    normalized.website = website.href;
  }
  if (!Array.isArray(value.photos) || value.photos.length !== 0) fail('SITE_PHOTO_NOT_APPROVED');
  normalized.photos = [];
  for (const key of ['careAreas', 'facilities']) {
    if (!Array.isArray(value[key]) || value[key].length > 40) fail('SITE_CONTENT_INVALID');
    normalized[key] = value[key].map(item => text(item));
  }
  if (!Array.isArray(value.staff) || value.staff.length > 50) fail('SITE_CONTENT_INVALID');
  normalized.staff = value.staff.map(item => {
    exactKeys(item, ['name', 'role'], 'SITE_CONTENT_INVALID');
    return {name: text(item.name), role: text(item.role)};
  });
  return normalized;
}

/** Capture one immutable request before hashing or crossing an await boundary. */
export function normalizeSiteSave(input) {
  const source = snapshot(input, 'SITE_COMMAND_INVALID');
  exactKeys(source, SAVE_KEYS, 'SITE_COMMAND_INVALID');
  if (!Number.isSafeInteger(source.expectedRevision) || source.expectedRevision < 0 || source.expectedRevision >= MAX_REVISION) fail('SITE_REVISION_INVALID');
  const normalized = {
    hospitalId: uuid(source.hospitalId, 'SITE_COMMAND_INVALID'),
    roomId: uuid(source.roomId, 'SITE_COMMAND_INVALID'),
    requestKey: uuid(source.requestKey, 'SITE_COMMAND_INVALID'),
    expectedRevision: source.expectedRevision,
    content: normalizeContent(source.content)
  };
  // The old SITE trial accepts a bounded JSON payload. Keep a strict ceiling
  // for the repeat-save candidate before hashing, admission or database work.
  if (new TextEncoder().encode(stableJson(normalized)).byteLength > MAX_SITE_COMMAND_BYTES) fail('SITE_COMMAND_TOO_LARGE');
  return freeze(normalized);
}

/** Hash all normalized request data, including room, key, expected revision. */
export async function requestHash(command) {
  // Normalize synchronously: later caller mutation cannot change the digest.
  const serialized = stableJson(normalizeSiteSave(command));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(serialized));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

/** Validate a stored private SITE without changing its revision or fields. */
export function validateSiteDraft(record, {hospitalId, personId} = {}) {
  const expectedHospital = uuid(hospitalId, 'SITE_HOSPITAL_INVALID');
  const expectedPerson = uuid(personId, 'SITE_PERSON_INVALID');
  const source = snapshot(record, 'SITE_RECORD_INVALID');
  exactKeys(source, RECORD_KEYS, 'SITE_RECORD_INVALID');
  exactKeys(source.body, BODY_KEYS, 'SITE_RECORD_INVALID');
  const id = uuid(source.id, 'SITE_RECORD_INVALID');
  const ownerId = uuid(source.ownerId, 'SITE_RECORD_INVALID');
  const storedHospital = uuid(source.body.hospitalId, 'SITE_RECORD_INVALID');
  if (source.id !== id || source.ownerId !== ownerId || source.body.hospitalId !== storedHospital) fail('SITE_RECORD_NOT_NORMALIZED');
  if (storedHospital !== expectedHospital) fail('SITE_HOSPITAL_MISMATCH');
  // Preserve the original creator restriction; OWNER transfers are a later gate.
  if (ownerId !== expectedPerson) fail('SITE_CREATOR_MISMATCH');
  if (source.kind !== 'SITE' || source.schema !== 'CG14_CONTENT_V2' || !Number.isSafeInteger(source.revision) || source.revision < 1 || source.revision > MAX_REVISION) fail('SITE_RECORD_INVALID');
  if (source.body.status !== 'DRAFT' || source.body.published !== null || source.body.preview !== null || source.body.restoredFrom !== null) fail('SITE_PRIVATE_STATE_REQUIRED');
  const normalizedContent = normalizeContent(source.body.content);
  if (stableJson(normalizedContent) !== stableJson(source.body.content)) fail('SITE_RECORD_NOT_NORMALIZED');
  return freeze(source);
}

/**
 * Compute one new private event payload. Caller owns transaction, current OWNER
 * lock, CAS, durable idempotency receipt and the exact COMMIT success decision.
 * This function alone does NOT authorize or persist a request.
 */
export function buildNextSiteDraft({current, personId, command, newSiteId} = {}) {
  const ownerId = uuid(personId, 'SITE_PERSON_INVALID');
  const normalized = normalizeSiteSave(command);
  let id, priorRevision;
  if (current === null) {
    if (normalized.expectedRevision !== 0) fail('SITE_REVISION_CONFLICT');
    id = uuid(newSiteId, 'SITE_NEW_ID_REQUIRED');
    priorRevision = 0;
  } else {
    const previous = validateSiteDraft(current, {hospitalId: normalized.hospitalId, personId: ownerId});
    if (normalized.expectedRevision !== previous.revision) fail('SITE_REVISION_CONFLICT');
    id = previous.id;
    priorRevision = previous.revision;
  }
  return freeze({
    id,
    ownerId,
    kind: 'SITE',
    schema: 'CG14_CONTENT_V2',
    revision: priorRevision + 1,
    body: {
      hospitalId: normalized.hospitalId,
      status: 'DRAFT',
      published: null,
      content: normalized.content,
      restoredFrom: null,
      preview: null
    }
  });
}
