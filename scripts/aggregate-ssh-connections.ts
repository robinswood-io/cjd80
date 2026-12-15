#!/usr/bin/env tsx

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { resolveProjectTargets } from "./utils/projectTargets";

const currentFilename = fileURLToPath(import.meta.url);
const currentDirname = path.dirname(currentFilename);
const repoRoot = path.resolve(path.join(currentDirname, ".."));
const CENTRAL_FILE = path.join(repoRoot, "config", "ssh_connections.json");
const LOCAL_FILENAME = path.join("config", "ssh_connections.local.json");

type AuthMethod = "key" | "password" | "agent";

type Connection = {
  id: string;
  host: string;
  port?: number | undefined;
  username: string;
  authMethod?: AuthMethod | undefined;
  privateKeyPath?: string | undefined;
  passwordHint?: string | undefined;
  passphraseHint?: string | undefined;
  tags?: string[] | undefined;
  projects?: string[] | undefined;
  description?: string | undefined;
};

interface CentralFile {
  version: string;
  lastUpdated: string;
  connections: Connection[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asOptStr(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asOptAuthMethod(value: unknown): AuthMethod | undefined {
  return value === "key" || value === "password" || value === "agent" ? value : undefined;
}

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function asOptStrArray(value: unknown): string[] | undefined {
  if (!isUnknownArray(value)) return undefined;
  return value.filter((item: unknown): item is string => typeof item === "string");
}

function parseRawConnection(value: unknown, fallbackProject: string): Connection | null {
  if (!isRecord(value)) return null;
  return normalizeConnection({
    id: asOptStr(value["id"]),
    host: asOptStr(value["host"]),
    port: typeof value["port"] === "number" ? value["port"] : undefined,
    username: asOptStr(value["username"]),
    authMethod: asOptAuthMethod(value["authMethod"]),
    privateKeyPath: asOptStr(value["privateKeyPath"]),
    passwordHint: asOptStr(value["passwordHint"]),
    passphraseHint: asOptStr(value["passphraseHint"]),
    tags: asOptStrArray(value["tags"]),
    projects: asOptStrArray(value["projects"]),
    description: asOptStr(value["description"]),
  }, fallbackProject);
}

function loadCentralFile(): CentralFile {
  if (!fs.existsSync(CENTRAL_FILE)) {
    const fallback: CentralFile = { version: "1.0.0", lastUpdated: new Date().toISOString(), connections: [] };
    fs.mkdirSync(path.dirname(CENTRAL_FILE), { recursive: true });
    fs.writeFileSync(CENTRAL_FILE, JSON.stringify(fallback, null, 2));
    return fallback;
  }
  const parsed: unknown = JSON.parse(fs.readFileSync(CENTRAL_FILE, "utf8"));
  if (!isRecord(parsed)) {
    return { version: "1.0.0", lastUpdated: new Date().toISOString(), connections: [] };
  }
  const rawConnections: unknown[] = isUnknownArray(parsed["connections"]) ? parsed["connections"] : [];
  return {
    version: asOptStr(parsed["version"]) ?? "1.0.0",
    lastUpdated: asOptStr(parsed["lastUpdated"]) ?? new Date().toISOString(),
    connections: rawConnections
      .map((item: unknown) => parseRawConnection(item, repoRoot))
      .filter((conn): conn is Connection => conn !== null),
  };
}

function normalizeConnection(raw: Partial<{ [K in keyof Connection]: Connection[K] | undefined }>, projectPath: string): Connection | null {
  const host = raw.host?.trim();
  const username = raw.username?.trim();
  if (!host || !username) {
    return null;
  }
  const id = raw.id?.trim() || `${host}-${username}`.replace(/[^a-zA-Z0-9-_]/g, "-").toLowerCase();
  return {
    id,
    host,
    username,
    port: raw.port,
    authMethod: raw.authMethod,
    privateKeyPath: raw.privateKeyPath,
    passwordHint: raw.passwordHint,
    passphraseHint: raw.passphraseHint,
    tags: raw.tags ?? [],
    description: raw.description,
    projects: raw.projects ?? [projectPath],
  };
}

function parseLocalFile(projectPath: string): Connection[] {
  const localPath = path.join(projectPath, LOCAL_FILENAME);
  if (!fs.existsSync(localPath)) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(localPath, "utf8"));
    const rawConnections: unknown[] = isRecord(parsed) && isUnknownArray(parsed["connections"]) ? parsed["connections"] : [];
    return rawConnections
      .map((conn: unknown) => parseRawConnection(conn, projectPath))
      .filter((conn): conn is Connection => conn !== null);
  } catch (error) {
    console.warn(`⚠️  Impossible de lire ${localPath}: ${String(error)}`);
    return [];
  }
}

function mergeConnections(central: CentralFile, additions: Connection[]) {
  const map = new Map<string, Connection>();
  for (const existing of central.connections) {
    map.set(existing.id, existing);
  }

  let added = 0;
  let updated = 0;
  for (const incoming of additions) {
    const current = map.get(incoming.id);
    if (!current) {
      map.set(incoming.id, { ...incoming, projects: [...new Set(incoming.projects ?? [])] });
      added++;
      continue;
    }

    let changed = false;
    const mergedProjects = new Set([...(current.projects ?? []), ...(incoming.projects ?? [])]);
    if (mergedProjects.size !== (current.projects ?? []).length) {
      current.projects = Array.from(mergedProjects).sort();
      changed = true;
    }

    if (incoming.host && !current.host) { current.host = incoming.host; changed = true; }
    if (incoming.port !== undefined && current.port === undefined) { current.port = incoming.port; changed = true; }
    if (incoming.username && !current.username) { current.username = incoming.username; changed = true; }
    if (incoming.authMethod && !current.authMethod) { current.authMethod = incoming.authMethod; changed = true; }
    if (incoming.privateKeyPath && !current.privateKeyPath) { current.privateKeyPath = incoming.privateKeyPath; changed = true; }
    if (incoming.passwordHint && !current.passwordHint) { current.passwordHint = incoming.passwordHint; changed = true; }
    if (incoming.passphraseHint && !current.passphraseHint) { current.passphraseHint = incoming.passphraseHint; changed = true; }
    if (incoming.description && !current.description) { current.description = incoming.description; changed = true; }

    if (incoming.tags && incoming.tags.length) {
      const tags = new Set([...(current.tags ?? []), ...incoming.tags]);
      current.tags = Array.from(tags).sort();
      changed = true;
    }

    if (changed) {
      updated++;
    }
  }

  central.connections = Array.from(map.values()).sort((a, b) => a.id.localeCompare(b.id));
  central.lastUpdated = new Date().toISOString();
  fs.writeFileSync(CENTRAL_FILE, JSON.stringify(central, null, 2));

  console.log(`🔐 SSH connections sync: +${added} ajout(s), ${updated} mise(s) à jour, total=${central.connections.length}`);
}

function parseCliTargets(): string[] | undefined {
  const entries: string[] = [];
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith("--targets=")) {
      entries.push(
        ...arg
          .replace("--targets=", "")
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean)
      );
    }
  }
  return entries.length ? entries : undefined;
}

function main() {
  const targets = resolveProjectTargets({ cliTargets: parseCliTargets() });
  if (!targets.length) {
    console.warn("⚠️ Aucun projet détecté pour l'agrégation SSH");
    return;
  }

  const central = loadCentralFile();
  const additions: Connection[] = [];
  for (const target of targets) {
    additions.push(...parseLocalFile(target));
  }
  if (!additions.length) {
    console.log("ℹ️  Aucun nouveau profil SSH trouvé");
    return;
  }
  mergeConnections(central, additions);
}

main();
