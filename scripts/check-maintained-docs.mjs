#!/usr/bin/env node
import { readFile, access } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';

/**
 * @typedef {{ path: string; reviewedAt: string; maxAgeDays: number | string }} MaintainedDocument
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
 * @returns {value is unknown[]}
 */
function isUnknownArray(value) {
  return Array.isArray(value);
}

/**
 * @param {unknown} value
 * @returns {value is MaintainedDocument}
 */
function isMaintainedDocument(value) {
  return (
    isRecord(value) &&
    typeof value['path'] === 'string' &&
    typeof value['reviewedAt'] === 'string' &&
    (typeof value['maxAgeDays'] === 'number' || typeof value['maxAgeDays'] === 'string')
  );
}

const root = resolve(import.meta.dirname, '..');
/** @type {unknown} */
const rawRegistry = JSON.parse(await readFile(resolve(root, 'docs/maintained-docs.json'), 'utf8'));
const documents =
  isRecord(rawRegistry) && isUnknownArray(rawRegistry['documents'])
    ? rawRegistry['documents'].filter(isMaintainedDocument)
    : [];

const now = new Date();
/** @type {string[]} */
const errors = [];

for (const d of documents) {
  const file = resolve(root, d.path);
  try {
    await access(file);
  } catch {
    errors.push(`document absent: ${d.path}`);
    continue;
  }
  const age = (now.getTime() - new Date(d.reviewedAt).getTime()) / 86400000;
  if (age > Number(d.maxAgeDays)) {
    errors.push(`document périmé: ${d.path}`);
  }
  const text = await readFile(file, 'utf8');
  for (const m of text.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
    const rawTarget = m[1];
    if (!rawTarget) continue;
    const link = rawTarget.split('#')[0];
    if (!link || /^(https?:|mailto:)/.test(link)) continue;
    try {
      await access(resolve(dirname(file), link));
    } catch {
      errors.push(`${d.path}: lien local absent ${link}`);
    }
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('MAINTAINED_DOCS_OK');
