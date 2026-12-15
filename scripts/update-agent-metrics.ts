#!/usr/bin/env tsx

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const currentFilename = fileURLToPath(import.meta.url);
const currentDirname = path.dirname(currentFilename);
const DOCS_DIR = path.join(currentDirname, "..", "docs");
const STATE_FILE = path.join(DOCS_DIR, "AGENT_COORDINATION_STATE.json");
const EVENTS_FILE = path.join(DOCS_DIR, "AGENT_EVENTS.json");
const TASKS_FILE = path.join(DOCS_DIR, "AGENT_TASKS_QUEUE.json");
const METRICS_FILE = path.join(DOCS_DIR, "AGENT_METRICS.json");

const AUTO_PHASES = ["discover", "plan", "build", "test", "deploy", "retro"] as const;
const PHASE_ROLE_MAP: Record<string, string> = {
  discover: "architect",
  plan: "coordinator",
  build: "developer",
  test: "tester",
  deploy: "coordinator",
  retro: "architect",
};

type PhaseName = (typeof AUTO_PHASES)[number];

const roles = ["architect", "developer", "tester", "analyst", "coordinator"] as const;

interface EventEntry {
  id?: string;
  type: string;
  timestamp: string;
  role?: string;
  phase?: PhaseName;
  detail?: string;
}

function ensureFile(filePath: string) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Fichier manquant: ${filePath}`);
  }
}

interface StateFile {
  state?: { status?: string | undefined } | undefined;
  metadata?: { startTime?: string | undefined; lastActivity?: string | undefined; sessionId?: string | undefined } | undefined;
  historyIntelligence?: { syncedConversations?: number | undefined; lastSync?: string | undefined } | undefined;
}

interface TasksFile {
  metadata?: unknown;
}

interface PreviousMetricsFile {
  summary?: { sessionId?: string | undefined } | undefined;
  history?: { totalRuns: number; successRuns: number; lastSessionId: string | null } | undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readJsonObj(filePath: string): Record<string, unknown> {
  ensureFile(filePath);
  const raw: unknown = JSON.parse(fs.readFileSync(filePath, "utf-8"));
  return isRecord(raw) ? raw : {};
}

function optStr(obj: Record<string, unknown>, key: string): string | undefined {
  const val = obj[key];
  return typeof val === "string" ? val : undefined;
}

function optNum(obj: Record<string, unknown>, key: string): number | undefined {
  const val = obj[key];
  return typeof val === "number" && Number.isFinite(val) ? val : undefined;
}

function parseStateFile(filePath: string): StateFile {
  const raw = readJsonObj(filePath);
  const st = isRecord(raw["state"]) ? raw["state"] : {};
  const meta = isRecord(raw["metadata"]) ? raw["metadata"] : {};
  const hist = isRecord(raw["historyIntelligence"]) ? raw["historyIntelligence"] : {};
  return {
    state: { status: optStr(st, "status") },
    metadata: {
      startTime: optStr(meta, "startTime"),
      lastActivity: optStr(meta, "lastActivity"),
      sessionId: optStr(meta, "sessionId"),
    },
    historyIntelligence: {
      syncedConversations: optNum(hist, "syncedConversations"),
      lastSync: optStr(hist, "lastSync"),
    },
  };
}

function parseEventsFile(filePath: string): { events: EventEntry[] } {
  const raw = readJsonObj(filePath);
  const list: unknown[] = Array.isArray(raw["events"]) ? raw["events"] : [];
  const events: EventEntry[] = [];
  for (const item of list) {
    if (!isRecord(item)) continue;
    const phaseRaw = optStr(item, "phase");
    const phase = AUTO_PHASES.find((p) => p === phaseRaw);
    const entry: EventEntry = {
      type: optStr(item, "type") ?? "",
      timestamp: optStr(item, "timestamp") ?? "",
    };
    const id = optStr(item, "id");
    const role = optStr(item, "role");
    const detail = optStr(item, "detail");
    if (id !== undefined) entry.id = id;
    if (role !== undefined) entry.role = role;
    if (phase !== undefined) entry.phase = phase;
    if (detail !== undefined) entry.detail = detail;
    events.push(entry);
  }
  return { events };
}

function parsePreviousMetrics(filePath: string): PreviousMetricsFile {
  if (!fs.existsSync(filePath)) {
    return { history: { totalRuns: 0, successRuns: 0, lastSessionId: null } };
  }
  const raw = readJsonObj(filePath);
  const summary = isRecord(raw["summary"]) ? raw["summary"] : {};
  const hist = isRecord(raw["history"]) ? raw["history"] : {};
  const lastSess = hist["lastSessionId"];
  return {
    summary: { sessionId: optStr(summary, "sessionId") },
    history: {
      totalRuns: optNum(hist, "totalRuns") ?? 0,
      successRuns: optNum(hist, "successRuns") ?? 0,
      lastSessionId: typeof lastSess === "string" ? lastSess : null,
    },
  };
}

function saveJson(filePath: string, data: unknown) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

function toDate(value?: string | null) {
  return value ? new Date(value) : undefined;
}

function toMs(from?: Date, to?: Date) {
  if (!from || !to) return 0;
  return Math.max(0, to.getTime() - from.getTime());
}

function humanize(ms: number) {
  if (!ms) return "0s";
  const seconds = Math.floor(ms / 1000);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const parts = [];
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  if (s || parts.length === 0) parts.push(`${s}s`);
  return parts.join(" ");
}

export async function updateMetrics() {
  const state = parseStateFile(STATE_FILE);
  const eventsData = parseEventsFile(EVENTS_FILE);
  const tasksData: TasksFile | null = fs.existsSync(TASKS_FILE) ? { metadata: readJsonObj(TASKS_FILE)["metadata"] } : null;
  const previousMetrics = parsePreviousMetrics(METRICS_FILE);

  const now = new Date().toISOString();
  const events = (eventsData.events ?? []).slice().sort((a, b) => {
    const t1 = new Date(a.timestamp).getTime();
    const t2 = new Date(b.timestamp).getTime();
    return t1 - t2;
  });

  const startTime = toDate(state.metadata?.startTime) ?? toDate(events[0]?.timestamp) ?? new Date();
  const lastActivity = toDate(state.metadata?.lastActivity) ?? toDate(events.at(-1)?.timestamp) ?? new Date();
  const runDurationMs = toMs(startTime, lastActivity);
  const sessionId = state.metadata?.sessionId ?? previousMetrics.summary?.sessionId ?? `session-${Date.now()}`;
  const hasSessionComplete = events.some((evt) => evt.type === "session-complete");

  // Phase timeline
  const timeline: Array<{ phase: PhaseName; timestamp: Date }> = [];
  timeline.push({ phase: "discover", timestamp: startTime });
  for (const evt of events) {
    if (evt.type === "phase-change" && evt.phase && AUTO_PHASES.includes(evt.phase)) {
      timeline.push({ phase: evt.phase, timestamp: new Date(evt.timestamp) });
    }
  }

  const phaseDurations: Record<string, { durationMs: number; durationHuman: string }> = {};
  for (let i = 0; i < timeline.length; i += 1) {
    const current = timeline[i];
    if (!current) continue;
    const next = timeline[i + 1];
    const end = next?.timestamp ?? lastActivity;
    const duration = toMs(current.timestamp, end);
    const entry = phaseDurations[current.phase] ?? { durationMs: 0, durationHuman: "0s" };
    entry.durationMs += duration;
    entry.durationHuman = humanize(entry.durationMs);
    phaseDurations[current.phase] = entry;
  }

  // Role stats
  const roleStats: Record<string, { events: number; completed: number; failed: number; totalDurationMs: number; averageLatencyMs: number; successRate: number }> = {
    architect: { events: 0, completed: 0, failed: 0, totalDurationMs: 0, averageLatencyMs: 0, successRate: 0 },
    developer: { events: 0, completed: 0, failed: 0, totalDurationMs: 0, averageLatencyMs: 0, successRate: 0 },
    tester: { events: 0, completed: 0, failed: 0, totalDurationMs: 0, averageLatencyMs: 0, successRate: 0 },
    analyst: { events: 0, completed: 0, failed: 0, totalDurationMs: 0, averageLatencyMs: 0, successRate: 0 },
    coordinator: { events: 0, completed: 0, failed: 0, totalDurationMs: 0, averageLatencyMs: 0, successRate: 0 },
  };

  const eventCounts: Record<string, number> = {};
  for (const evt of events) {
    eventCounts[evt.type] = (eventCounts[evt.type] ?? 0) + 1;
    const targetRole = evt.role ? roleStats[evt.role] : undefined;
    if (targetRole) {
      targetRole.events += 1;
      if (evt.type.includes("error") || evt.type.includes("failure")) {
        targetRole.failed += 1;
      }
    }
  }

  for (const [phase, entry] of Object.entries(phaseDurations)) {
    const role = PHASE_ROLE_MAP[phase];
    const targetRole = role ? roleStats[role] : undefined;
    if (!targetRole) continue;
    targetRole.completed += 1;
    targetRole.totalDurationMs += entry.durationMs;
  }

  if (hasSessionComplete) {
    const arch = roleStats["architect"];
    const coord = roleStats["coordinator"];
    if (arch) arch.completed += 1;
    if (coord) coord.completed += 1;
  }

  for (const role of roles) {
    const stats = roleStats[role];
    if (!stats) continue;
    const total = Math.max(stats.completed + stats.failed, 1);
    stats.averageLatencyMs = stats.completed ? Math.round(stats.totalDurationMs / stats.completed) : 0;
    stats.successRate = Number(((stats.completed / total) * 100).toFixed(2));
  }

  // History tracking
  const history = previousMetrics.history ?? { totalRuns: 0, successRuns: 0, lastSessionId: null };
  if (sessionId && sessionId !== history.lastSessionId) {
    history.totalRuns += 1;
    if (hasSessionComplete) {
      history.successRuns += 1;
    }
    history.lastSessionId = sessionId;
  }
  const failedRuns = Math.max(history.totalRuns - history.successRuns, 0);
  const successRate = history.totalRuns ? Number(((history.successRuns / history.totalRuns) * 100).toFixed(2)) : 0;

  const metricsPayload = {
    version: "2.0.0",
    lastUpdated: now,
    summary: {
      sessionId,
      status: state.state?.status ?? "unknown",
      startTime: startTime.toISOString(),
      lastActivity: lastActivity.toISOString(),
      runDurationMs,
      runDurationHuman: humanize(runDurationMs),
      syncedConversations: state.historyIntelligence?.syncedConversations ?? 0,
      queues: tasksData?.metadata ?? null,
    },
    metrics: {
      phases: phaseDurations,
      byRole: roleStats,
      events: {
        total: events.length,
        byType: eventCounts,
      },
      historyIntelligence: {
        lastSync: state.historyIntelligence?.lastSync ?? null,
        totalSynced: state.historyIntelligence?.syncedConversations ?? 0,
      },
    },
    history: {
      totalRuns: history.totalRuns,
      successRuns: history.successRuns,
      failedRuns,
      successRate,
      lastSessionId: history.lastSessionId,
    },
  };

  saveJson(METRICS_FILE, metricsPayload);
  console.log("📈 AGENT_METRICS mis à jour");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  updateMetrics().catch((err: unknown) => {
    console.error("❌ Erreur lors de la mise à jour des métriques:", err);
    process.exit(1);
  });
}
