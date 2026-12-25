import { calendarDate, safeSourceURL } from './national-validation.mjs';

export const industryPageSize = 24;
const codePattern = /^[A-Z][A-Z0-9_]{0,35}$/;
const shardPattern = /^categories\/[a-z][a-z0-9_-]{0,45}\.json$/;
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const count = value => Number.isSafeInteger(value) && value > 0;
const normalize = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('ko').replace(/\s+/gu, '');

function parseManifest(value) {
  if (value?.schemaVersion !== 1 || !calendarDate(value.snapshotDate) || !count(value.total) || !Array.isArray(value.categories)) {
    throw new Error('Invalid industry catalog manifest');
  }
  const codes = new Set(), paths = new Set();
  for (const category of value.categories) {
    if (!category || !codePattern.test(category.code) || !nonempty(category.label) || !count(category.count) ||
        !nonempty(category.sourceName) || !safeSourceURL(category.sourceUrl) || !shardPattern.test(category.path) ||
        codes.has(category.code) || paths.has(category.path) || !Array.isArray(category.regions)) {
      throw new Error('Invalid industry catalog category');
    }
    const names = new Set();
    for (const region of category.regions) {
      if (!region || !nonempty(region.name) || !count(region.count) || names.has(region.name)) {
        throw new Error('Invalid industry catalog region');
      }
      names.add(region.name);
    }
    if (category.regions.reduce((sum, region) => sum + region.count, 0) !== category.count) {
      throw new Error('Industry catalog region counts do not match');
    }
    codes.add(category.code);
    paths.add(category.path);
  }
  if (value.categories.length !== 9 || value.categories.reduce((sum, category) => sum + category.count, 0) !== value.total) {
    throw new Error('Industry catalog totals do not match');
  }
  return value;
}

function parseCategory(value, category) {
  if (value?.code !== category.code || value.count !== category.count || !Array.isArray(value.rows) || value.rows.length !== category.count) {
    throw new Error('Industry catalog shard totals do not match');
  }
  const ids = new Set();
  const regions = new Map(category.regions.map(region => [region.name, 0]));
  for (const row of value.rows) {
    if (!row || !nonempty(row.id) || !nonempty(row.name) || !regions.has(row.region) || row.status !== 'OPEN' ||
        (row.locality != null && !nonempty(row.locality)) || (row.sourceUpdatedOn != null && !calendarDate(row.sourceUpdatedOn)) || ids.has(row.id)) {
      throw new Error('Invalid industry catalog row');
    }
    ids.add(row.id);
    regions.set(row.region, regions.get(row.region) + 1);
  }
  if (category.regions.some(region => regions.get(region.name) !== region.count)) {
    throw new Error('Industry catalog shard region counts do not match');
  }
  return value.rows;
}

export function createNationalIndustryCatalog({ fetchJSON = async url => {
  const response = await fetch(url, { credentials: 'same-origin', signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('Industry catalog data request failed');
  return response.json();
}, baseURL = new URL('./industry-national/', import.meta.url) } = {}) {
  let manifest;
  const cache = new Map();
  const loadManifest = () => manifest ??= Promise.resolve().then(() => fetchJSON(new URL('manifest.json', baseURL))).then(parseManifest).catch(error => {
    manifest = null;
    throw error;
  });
  async function loadCategory(code) {
    const archive = await loadManifest();
    const category = archive.categories.find(item => item.code === code);
    if (!category) throw new Error('Unknown industry catalog category');
    if (!cache.has(code)) {
      const pending = Promise.resolve().then(() => fetchJSON(new URL(category.path, baseURL))).then(value => parseCategory(value, category)).catch(error => {
        cache.delete(code);
        throw error;
      });
      cache.set(code, pending);
    }
    return cache.get(code);
  }
  return { loadManifest, loadCategory };
}

export function industryLocalities(rows, region) {
  return region ? [...new Set(rows.filter(row => row.region === region && row.locality).map(row => row.locality))]
    .sort((left, right) => left.localeCompare(right, 'ko')) : [];
}

export function pageIndustryRows(rows, { region = '', locality = '', query = '', page = 1 } = {}) {
  const term = normalize(query);
  const matches = rows.filter(row => (!region || row.region === region) && (!locality || row.locality === locality) &&
    (!term || normalize([row.name, row.region, row.locality].filter(Boolean).join(' ')).includes(term)));
  const pageCount = Math.max(1, Math.ceil(matches.length / industryPageSize));
  const pageNumber = Math.min(pageCount, Math.max(1, Number.isSafeInteger(page) ? page : 1));
  const offset = (pageNumber - 1) * industryPageSize;
  return { total: matches.length, page: pageNumber, pageCount, offset, rows: matches.slice(offset, offset + industryPageSize) };
}
