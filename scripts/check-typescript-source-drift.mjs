#!/usr/bin/env node
import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve, relative } from "node:path";

/**
 * @typedef {{ source: string; artifact: string; sourceSha256: string; artifactSha256: string }} ArtifactEntry
 */

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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
 * @returns {value is ArtifactEntry}
 */
function isArtifactEntry(value) {
  return (
    isRecord(value) &&
    typeof value["source"] === "string" &&
    typeof value["artifact"] === "string" &&
    typeof value["sourceSha256"] === "string" &&
    typeof value["artifactSha256"] === "string"
  );
}

const root = resolve(import.meta.dirname, "..");
/** @type {unknown} */
const rawRegistry = JSON.parse(await readFile(resolve(root, "docs/typescript-compatibility-artifacts.json"), "utf8"));
const rawArtifacts =
  isRecord(rawRegistry) && isUnknownArray(rawRegistry["artifacts"])
    ? rawRegistry["artifacts"].filter(isArtifactEntry)
    : [];

/** @type {Map<string, ArtifactEntry>} */
const declared = new Map(rawArtifacts.map((x) => [`${x.source}|${x.artifact}`, x]));
/** @type {string[]} */
const observed = [];
const skip = new Set(["node_modules", ".next", "dist", "coverage", ".git"]);

/**
 * @param {string} dir
 * @returns {Promise<void>}
 */
async function walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    const p = resolve(dir, e.name);
    if (e.isDirectory()) {
      await walk(p);
    } else if (e.name.endsWith(".ts") && !e.name.endsWith(".d.ts")) {
      const js = p.slice(0, -3) + ".js";
      try {
        await readFile(js);
        observed.push(`${relative(root, p)}|${relative(root, js)}`);
      } catch {
        // Pas d'artefact JS dupliqué
      }
    }
  }
}

await walk(root);
/** @type {string[]} */
const errors = [];

for (const key of observed) {
  const entry = declared.get(key);
  if (!entry) {
    errors.push(`paire non déclarée: ${key}`);
    continue;
  }
  /** @type {Array<{ path: string; sha256: string }>} */
  const checks = [
    { path: entry.source, sha256: entry.sourceSha256 },
    { path: entry.artifact, sha256: entry.artifactSha256 },
  ];
  for (const check of checks) {
    const bytes = await readFile(resolve(root, check.path));
    const hash = createHash("sha256").update(bytes).digest("hex");
    if (hash !== check.sha256) {
      errors.push(`dérive ${check.path}`);
    }
  }
}

for (const key of declared.keys()) {
  if (!observed.includes(key)) {
    errors.push(`artefact déclaré absent: ${key}`);
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("TYPESCRIPT_SOURCE_DRIFT_OK");
