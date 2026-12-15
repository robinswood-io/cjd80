#!/usr/bin/env node

const DEFAULT_URLS = ['https://cjd80.fr', 'https://cjd-hdf.fr', 'https://saint-omer.cjd-hdf.fr'];
const urls = (process.env['RELEASE_DRIFT_URLS'] || DEFAULT_URLS.join(','))
  .split(',')
  .map((value) => value.trim().replace(/\/$/, ''))
  .filter(Boolean);
const timeoutMs = Number(process.env['RELEASE_DRIFT_TIMEOUT_MS'] || 10_000);

/**
 * @typedef {{
 *   baseUrl: string;
 *   endpoint: string;
 *   ok: true;
 *   version: string | null;
 *   release: string | null;
 *   revision: string | null;
 *   shortRevision: string | null;
 * }} InstanceOk
 *
 * @typedef {{
 *   baseUrl: string;
 *   ok: false;
 *   errors: string[];
 * }} InstanceFail
 *
 * @typedef {InstanceOk | InstanceFail} InstanceResult
 */

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * @param {unknown} value
 * @returns {string | null}
 */
function asOptionalString(value) {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  return null;
}

/**
 * @param {string} url
 * @returns {Promise<Record<string, unknown>>}
 */
async function fetchJsonWithTimeout(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } });
    const text = await response.text();
    /** @type {Record<string, unknown>} */
    let payload = {};
    try {
      /** @type {unknown} */
      const parsed = text ? JSON.parse(text) : {};
      payload = isRecord(parsed) ? parsed : { raw: parsed };
    } catch {
      payload = { raw: text };
    }
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}: ${text.slice(0, 250)}`);
    }
    return payload;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * @param {string} baseUrl
 * @returns {Promise<InstanceResult>}
 */
async function fetchInstance(baseUrl) {
  const endpoints = ['/api/version', '/api/health'];
  /** @type {string[]} */
  const errors = [];
  for (const endpoint of endpoints) {
    try {
      const payload = await fetchJsonWithTimeout(`${baseUrl}${endpoint}`);
      const nested = payload['data'];
      const data = isRecord(nested) ? nested : payload;
      const version = asOptionalString(data['version']);
      const release = asOptionalString(data['release']) ?? version;
      const revision = asOptionalString(data['revision']);
      const shortRevision =
        asOptionalString(data['shortRevision']) ?? (revision ? revision.slice(0, 7) : null);
      return {
        baseUrl,
        endpoint,
        ok: true,
        version,
        release,
        revision,
        shortRevision,
      };
    } catch (error) {
      errors.push(`${endpoint}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return { baseUrl, ok: false, errors };
}

const results = await Promise.all(urls.map(fetchInstance));

console.log('Release drift check');
console.log('===================');
for (const result of results) {
  if (!result.ok) {
    console.log(`❌ ${result.baseUrl} unreachable — ${result.errors.join(' | ')}`);
  } else {
    console.log(`✅ ${result.baseUrl} ${result.endpoint} release=${result.release ?? 'n/a'} revision=${result.shortRevision ?? result.revision ?? 'n/a'}`);
  }
}

const failures = results.filter((result) => !result.ok);
if (failures.length > 0) {
  console.error(`\n${failures.length} instance(s) unreachable.`);
  process.exit(1);
}

const okResults = results.filter(
  /** @returns {r is InstanceOk} */
  (r) => r.ok,
);

const comparable = okResults.map((result) => ({
  baseUrl: result.baseUrl,
  release: result.release ?? 'unknown',
  revision: result.revision ?? result.shortRevision ?? 'unknown',
}));
const expected = comparable[0];
if (!expected) {
  console.error('\n❌ No instance configured.');
  process.exit(1);
}
const drift = comparable.filter((result) => result.release !== expected.release || result.revision !== expected.revision);

if (drift.length > 0) {
  console.error('\n❌ Release drift detected');
  console.error(`Reference: ${expected.baseUrl} release=${expected.release} revision=${expected.revision}`);
  for (const result of drift) {
    console.error(`Drift:     ${result.baseUrl} release=${result.release} revision=${result.revision}`);
  }
  process.exit(1);
}

console.log(`\n✅ No drift: release=${expected.release} revision=${expected.revision}`);
