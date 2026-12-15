#!/usr/bin/env node
import { access, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * @param {unknown} value
 * @returns {value is unknown[]}
 */
function isUnknownArray(value) {
  return Array.isArray(value);
}

/**
 * @param {unknown} value
 * @returns {string[]}
 */
function toStringArray(value) {
  if (!isUnknownArray(value)) return [];
  return value.filter((item) => typeof item === 'string');
}

const root = resolve(import.meta.dirname, '..');
const matrixPath = resolve(root, 'tests/e2e/association-journey-matrix.json');
/** @type {unknown} */
const matrix = JSON.parse(await readFile(matrixPath, 'utf8'));
const expected = new Set([
  'instance-first-admin',
  'member',
  'idea',
  'event',
  'membership-fee',
  'loan',
  'form',
  'permissions',
  'backup-restore',
  'keyboard-mobile',
]);
const seen = new Set();
/** @type {string[]} */
const errors = [];

const journeys =
  isRecord(matrix) && isUnknownArray(matrix['journeys']) ? matrix['journeys'] : [];

for (const rawJourney of journeys) {
  if (!isRecord(rawJourney)) {
    errors.push('parcours invalide');
    continue;
  }
  const id = typeof rawJourney['id'] === 'string' ? rawJourney['id'] : '';
  if (!expected.has(id)) errors.push(`parcours inattendu: ${id}`);
  if (seen.has(id)) errors.push(`parcours dupliqué: ${id}`);
  seen.add(id);

  /** @type {Array<'nominal' | 'failure'>} */
  const kinds = ['nominal', 'failure'];
  for (const kind of kinds) {
    const references = toStringArray(rawJourney[kind]);
    if (references.length === 0) {
      errors.push(`${id}: scénario ${kind} absent`);
    }
    for (const reference of references) {
      try {
        await access(resolve(root, reference));
      } catch {
        errors.push(`${id}: référence absente ${reference}`);
      }
    }
  }

  const runOn = toStringArray(rawJourney['runOn']);
  for (const gate of ['ci', 'staging']) {
    if (!runOn.includes(gate)) {
      errors.push(`${id}: étape ${gate} absente`);
    }
  }
}

for (const id of expected) {
  if (!seen.has(id)) errors.push(`parcours manquant: ${id}`);
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('ASSOCIATION_JOURNEY_MATRIX_OK');
