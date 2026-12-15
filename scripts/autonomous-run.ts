#!/usr/bin/env tsx

/**
 * Utilitaire CLI pour piloter les runs autonomes (init, phases, completion)
 * Usage:
 *   npx tsx scripts/autonomous-run.ts --action start --task "Nouvelle fonctionnalité"
 *   npx tsx scripts/autonomous-run.ts --action phase --phase build
 *   npx tsx scripts/autonomous-run.ts --action complete
 */

import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { spawnSync } from "child_process";
import { updateMetrics } from "./update-agent-metrics";

const cursorConversationStorageService = {
  async syncConversations(_opts: {
    limit: number;
    onlyNew: boolean;
    projectPath?: string | undefined;
  }): Promise<{ stored: number }> {
    return { stored: 0 };
  },
  cleanup(): void {
    // Service legacy supprimé lors du nettoyage Express
  },
};

type Action = "start" | "phase" | "complete" | "status";
type Priority = "high" | "medium" | "low";

const DOCS_DIR = path.join(process.cwd(), "docs");
const STATE_FILE = path.join(DOCS_DIR, "AGENT_COORDINATION_STATE.json");
const TASKS_FILE = path.join(DOCS_DIR, "AGENT_TASKS_QUEUE.json");
const EVENTS_FILE = path.join(DOCS_DIR, "AGENT_EVENTS.json");
const AUTONOMY_PHASES = ["discover", "plan", "build", "test", "deploy", "retro"] as const;
const PHASE_ROLE_MAP: Record<string, string> = {
  discover: "architect",
  plan: "coordinator",
  build: "developer",
  test: "tester",
  deploy: "coordinator",
  retro: "architect",
};

interface CliOptions {
  action: Action;
  task?: string | undefined;
  taskId?: string | undefined;
  project?: string | undefined;
  priority?: Priority | undefined;
  phase?: (typeof AUTONOMY_PHASES)[number] | undefined;
  sessionId?: string | undefined;
  historySync?: boolean | undefined;
  historyLimit?: number | undefined;
  skipTests?: boolean | undefined;
  updateMetrics?: boolean | undefined;
}

interface QueueTask {
  id: string;
  title: string;
  projectPath?: string | null | undefined;
  priority?: string | undefined;
  status: string;
  createdAt: string;
  updatedAt?: string | undefined;
  completedAt?: string | undefined;
  dueAt?: string | null | undefined;
  slaHours?: number | null | undefined;
  dependencies?: string[] | undefined;
  assignedRoles?: string[] | undefined;
  labels?: string[] | undefined;
}

interface QueueMetadata {
  totalTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  completedTasks: number;
  failedTasks: number;
  blockedTasks: number;
  overdueTasks: number;
  slaBreaches: number;
  priority: {
    high: number;
    medium: number;
    low: number;
  };
}

interface TasksData {
  version: string;
  lastUpdated: string;
  queue: QueueTask[];
  metadata: QueueMetadata;
}

interface CoordinationState {
  state: {
    currentTask: string | null;
    currentTaskId: string | null;
    currentProject: string | null;
    activeRoles: string[];
    status: string;
    results: Record<string, unknown>;
    dependencies: Record<string, unknown>;
    conflicts: unknown[];
  };
  metadata: {
    sessionId?: string | undefined;
    startTime?: string | undefined;
    lastActivity?: string | undefined;
    totalTasks?: number | undefined;
    completedTasks?: number | undefined;
  };
  autonomy: {
    currentPhase?: string | undefined;
    lastValidated?: string | undefined;
  };
  historyIntelligence: {
    lastSync?: string | undefined;
    syncedConversations?: number | undefined;
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function parseAction(value: unknown): Action {
  return value === "start" || value === "phase" || value === "complete" || value === "status"
    ? value
    : "status";
}

function parsePriority(value: unknown): Priority {
  return value === "high" || value === "medium" || value === "low" ? value : "high";
}

function parsePhase(value: unknown): CliOptions["phase"] {
  return AUTONOMY_PHASES.find((phase) => phase === value);
}

function parseArgs(): CliOptions {
  const args = process.argv.slice(2);
  const opts: Record<string, string | boolean> = {};

  for (const arg of args) {
    if (arg.startsWith("--")) {
      const [key, value] = arg.replace(/^--/, "").split("=");
      if (!key) continue;
      opts[key] = value ?? true;
    }
  }

  const parseBoolean = (value: string | boolean | undefined): boolean | undefined => {
    if (value === undefined) return undefined;
    if (typeof value === "boolean") return value;
    const normalized = value.toLowerCase();
    if (["false", "0", "no"].includes(normalized)) return false;
    return true;
  };

  const optString = (key: string): string | undefined => {
    const val = opts[key];
    return typeof val === "string" ? val : undefined;
  };

  const disableMetrics = opts["no-update-metrics"] !== undefined;
  const updateMetricsFlag = disableMetrics ? false : parseBoolean(opts["update-metrics"] ?? opts["updateMetrics"]);
  const rawHistoryLimit = optString("history-limit");
  const historyLimit = rawHistoryLimit ? Number(rawHistoryLimit) : undefined;
  const skipTests = parseBoolean(opts["skip-tests"] ?? opts["skipTests"]);

  return {
    action: parseAction(opts["action"]),
    task: optString("task"),
    taskId: optString("task-id"),
    project: optString("project"),
    priority: parsePriority(opts["priority"]),
    phase: parsePhase(opts["phase"]),
    sessionId: optString("sessionId"),
    historySync: parseBoolean(opts["history-sync"] ?? opts["historySync"]),
    historyLimit: historyLimit !== undefined && Number.isFinite(historyLimit) ? historyLimit : undefined,
    skipTests,
    updateMetrics: updateMetricsFlag,
  };
}

const PRIORITY_WEIGHT: Record<Priority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

function recalcQueueMetadata(queue: QueueTask[]): QueueMetadata {
  const now = Date.now();
  const byId = new Map(queue.map((task) => [task.id, task]));
  const isBlocked = (task: QueueTask) => {
    if (!task.dependencies || task.dependencies.length === 0) return false;
    return task.dependencies.some((depId: string) => {
      const dep = byId.get(depId);
      return !dep || dep.status !== "completed";
    });
  };
  const isOverdue = (task: QueueTask) => {
    if (!task.dueAt || task.status === "completed") return false;
    const dueDate = new Date(task.dueAt).getTime();
    return Number.isFinite(dueDate) && dueDate < now;
  };
  const slaBreaches = (task: QueueTask) => {
    if (!task.slaHours) return false;
    const start = new Date(task.createdAt).getTime();
    const end = task.completedAt ? new Date(task.completedAt).getTime() : now;
    if (!Number.isFinite(start) || !Number.isFinite(end)) return false;
    const hours = (end - start) / 3600000;
    return hours > task.slaHours;
  };

  return {
    totalTasks: queue.length,
    pendingTasks: queue.filter((t) => t.status === "pending").length,
    inProgressTasks: queue.filter((t) => t.status === "in-progress").length,
    completedTasks: queue.filter((t) => t.status === "completed").length,
    failedTasks: queue.filter((t) => t.status === "failed").length,
    blockedTasks: queue.filter(isBlocked).length,
    overdueTasks: queue.filter(isOverdue).length,
    slaBreaches: queue.filter(slaBreaches).length,
    priority: {
      high: queue.filter((t) => t.priority === "high").length,
      medium: queue.filter((t) => t.priority === "medium").length,
      low: queue.filter((t) => t.priority === "low").length,
    },
  };
}

function readJsonObj(filePath: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(fs.readFileSync(filePath, "utf-8"));
  return isRecord(parsed) ? parsed : {};
}

function parseQueueTask(item: unknown): QueueTask | null {
  if (!isRecord(item)) return null;
  if (typeof item["id"] !== "string" || typeof item["title"] !== "string") return null;
  return {
    id: item["id"],
    title: item["title"],
    projectPath: typeof item["projectPath"] === "string" || item["projectPath"] === null ? item["projectPath"] : undefined,
    priority: typeof item["priority"] === "string" ? item["priority"] : undefined,
    status: typeof item["status"] === "string" ? item["status"] : "pending",
    createdAt: typeof item["createdAt"] === "string" ? item["createdAt"] : new Date().toISOString(),
    updatedAt: typeof item["updatedAt"] === "string" ? item["updatedAt"] : undefined,
    completedAt: typeof item["completedAt"] === "string" ? item["completedAt"] : undefined,
    dueAt: typeof item["dueAt"] === "string" || item["dueAt"] === null ? item["dueAt"] : undefined,
    slaHours: typeof item["slaHours"] === "number" || item["slaHours"] === null ? item["slaHours"] : undefined,
    dependencies: Array.isArray(item["dependencies"])
      ? item["dependencies"].filter((d: unknown): d is string => typeof d === "string")
      : undefined,
    assignedRoles: Array.isArray(item["assignedRoles"])
      ? item["assignedRoles"].filter((r: unknown): r is string => typeof r === "string")
      : undefined,
    labels: Array.isArray(item["labels"])
      ? item["labels"].filter((l: unknown): l is string => typeof l === "string")
      : undefined,
  };
}

function readTasksData(): TasksData {
  const fallback: TasksData = {
    version: "2.0.0",
    lastUpdated: new Date().toISOString(),
    queue: [],
    metadata: recalcQueueMetadata([]),
  };
  if (!fs.existsSync(TASKS_FILE)) {
    return fallback;
  }
  const raw = readJsonObj(TASKS_FILE);
  const queue = Array.isArray(raw["queue"])
    ? raw["queue"].map(parseQueueTask).filter((t): t is QueueTask => t !== null)
    : [];
  return {
    version: typeof raw["version"] === "string" && raw["version"] ? raw["version"] : "2.0.0",
    lastUpdated: typeof raw["lastUpdated"] === "string" ? raw["lastUpdated"] : new Date().toISOString(),
    queue,
    metadata: recalcQueueMetadata(queue),
  };
}

function readStateFile(): CoordinationState {
  const raw = readJsonObj(STATE_FILE);
  const st = isRecord(raw["state"]) ? raw["state"] : {};
  const meta = isRecord(raw["metadata"]) ? raw["metadata"] : {};
  const auto = isRecord(raw["autonomy"]) ? raw["autonomy"] : {};
  const hist = isRecord(raw["historyIntelligence"]) ? raw["historyIntelligence"] : {};
  return {
    state: {
      currentTask: typeof st["currentTask"] === "string" ? st["currentTask"] : null,
      currentTaskId: typeof st["currentTaskId"] === "string" ? st["currentTaskId"] : null,
      currentProject: typeof st["currentProject"] === "string" ? st["currentProject"] : null,
      activeRoles: Array.isArray(st["activeRoles"])
        ? st["activeRoles"].filter((r: unknown): r is string => typeof r === "string")
        : [],
      status: typeof st["status"] === "string" ? st["status"] : "discover",
      results: isRecord(st["results"]) ? st["results"] : {},
      dependencies: isRecord(st["dependencies"]) ? st["dependencies"] : {},
      conflicts: isUnknownArray(st["conflicts"]) ? st["conflicts"] : [],
    },
    metadata: {
      sessionId: typeof meta["sessionId"] === "string" ? meta["sessionId"] : undefined,
      startTime: typeof meta["startTime"] === "string" ? meta["startTime"] : undefined,
      lastActivity: typeof meta["lastActivity"] === "string" ? meta["lastActivity"] : undefined,
      totalTasks: typeof meta["totalTasks"] === "number" ? meta["totalTasks"] : undefined,
      completedTasks: typeof meta["completedTasks"] === "number" ? meta["completedTasks"] : undefined,
    },
    autonomy: {
      currentPhase: typeof auto["currentPhase"] === "string" ? auto["currentPhase"] : undefined,
      lastValidated: typeof auto["lastValidated"] === "string" ? auto["lastValidated"] : undefined,
    },
    historyIntelligence: {
      lastSync: typeof hist["lastSync"] === "string" ? hist["lastSync"] : undefined,
      syncedConversations: typeof hist["syncedConversations"] === "number" ? hist["syncedConversations"] : undefined,
    },
  };
}

function saveTasksData(data: TasksData) {
  data.metadata = recalcQueueMetadata(data.queue);
  data.lastUpdated = new Date().toISOString();
  saveJson(TASKS_FILE, data);
}

function selectPendingTask(queueData: TasksData): QueueTask | null {
  const pending = queueData.queue.filter((task) => task.status === "pending");
  if (!pending.length) return null;
  const now = Date.now();
  const byId = new Map(queueData.queue.map((task) => [task.id, task]));

  const isReady = (task: QueueTask) => {
    if (!task.dependencies || task.dependencies.length === 0) return true;
    return task.dependencies.every((depId: string) => {
      const dep = byId.get(depId);
      return dep && dep.status === "completed";
    });
  };

  const readyTasks = pending.filter((task) => isReady(task));
  if (!readyTasks.length) return null;

  const isOverdue = (task: QueueTask) => {
    if (!task.dueAt) return false;
    const dueDate = new Date(task.dueAt).getTime();
    return Number.isFinite(dueDate) && dueDate <= now;
  };

  readyTasks.sort((a, b) => {
    const overdueDiff = Number(isOverdue(b)) - Number(isOverdue(a));
    if (overdueDiff !== 0) return overdueDiff;

    const dueA = a.dueAt ? new Date(a.dueAt).getTime() : Infinity;
    const dueB = b.dueAt ? new Date(b.dueAt).getTime() : Infinity;
    if (dueA !== dueB) return dueA - dueB;

    const weightDiff =
      (PRIORITY_WEIGHT[parsePriority(b.priority)] || 0) - (PRIORITY_WEIGHT[parsePriority(a.priority)] || 0);
    if (weightDiff !== 0) return weightDiff;

    const createdA = new Date(a.createdAt || 0).getTime();
    const createdB = new Date(b.createdAt || 0).getTime();
    return createdA - createdB;
  });

  return readyTasks[0] ?? null;
}

function saveJson(filePath: string, data: unknown) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

function updateEvents(event: { type: string; role?: string; phase?: string; detail?: string; payload?: Record<string, unknown> }) {
  if (!fs.existsSync(EVENTS_FILE)) {
    throw new Error("AGENT_EVENTS.json est introuvable");
  }
  const raw = readJsonObj(EVENTS_FILE);
  const rawMeta = isRecord(raw["metadata"]) ? raw["metadata"] : {};
  const toNumMap = (val: unknown): Record<string, number> => {
    if (!isRecord(val)) return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(val)) {
      if (typeof v === "number") out[k] = v;
    }
    return out;
  };
  const events = {
    version: typeof raw["version"] === "string" ? raw["version"] : "1.0.0",
    lastUpdated: typeof raw["lastUpdated"] === "string" ? raw["lastUpdated"] : new Date().toISOString(),
    events: isUnknownArray(raw["events"]) ? [...raw["events"]] : [],
    metadata: {
      totalEvents: typeof rawMeta["totalEvents"] === "number" ? rawMeta["totalEvents"] : 0,
      eventsByType: toNumMap(rawMeta["eventsByType"]),
      eventsByRole: toNumMap(rawMeta["eventsByRole"]),
      eventsBySeverity: toNumMap(rawMeta["eventsBySeverity"]),
      lastEventId: typeof rawMeta["lastEventId"] === "string" ? rawMeta["lastEventId"] : null,
      lastEventTimestamp: typeof rawMeta["lastEventTimestamp"] === "string" ? rawMeta["lastEventTimestamp"] : null,
    },
  };

  const timestamp = new Date().toISOString();
  const id = `evt-${timestamp}-${Math.random().toString(36).slice(2, 7)}`;

  events.events.push({
    id,
    timestamp,
    ...event,
  });

  events.metadata.totalEvents += 1;
  events.metadata.eventsByType[event.type] = (events.metadata.eventsByType[event.type] ?? 0) + 1;
  if (event.role) {
    events.metadata.eventsByRole[event.role] = (events.metadata.eventsByRole[event.role] ?? 0) + 1;
  }
  events.metadata.lastEventId = id;
  events.metadata.lastEventTimestamp = timestamp;
  events.lastUpdated = timestamp;

  saveJson(EVENTS_FILE, events);
}

function requireState() {
  if (!fs.existsSync(STATE_FILE)) {
    throw new Error("AGENT_COORDINATION_STATE.json est introuvable");
  }
}

async function maybeSyncHistory(options: CliOptions, state: CoordinationState) {
  if (options.historySync === false) {
    return;
  }

  const limit = Math.max(10, Math.min(options.historyLimit ?? 50, 500));

  try {
    const result = await cursorConversationStorageService.syncConversations({
      limit,
      onlyNew: true,
      projectPath: options.project,
    });

    state.historyIntelligence = state.historyIntelligence ?? {};
    state.historyIntelligence.lastSync = new Date().toISOString();
    state.historyIntelligence.syncedConversations =
      (state.historyIntelligence.syncedConversations ?? 0) + (result?.stored ?? 0);

    updateEvents({
      type: "history-sync",
      role: "coordinator",
      detail: `Synchronisation de ${result?.stored ?? 0} conversations`,
      payload: {
        limit,
        projectPath: options.project ?? null,
      },
    });
  } catch (error) {
    console.warn("⚠️  Impossible de synchroniser l'historique Cursor:", error);
  } finally {
    cursorConversationStorageService.cleanup();
  }
}

function runPlaywrightTests(projectPath: string) {
  console.log(`🎭 Exécution Playwright (runner avancé) pour ${projectPath}...`);
  const result = spawnSync("npx", ["tsx", "scripts/playwright-runner.ts", `--project=${projectPath}`], {
    cwd: process.cwd(),
    stdio: "inherit",
  });
  if (result.status !== 0) {
    throw new Error("Playwright tests failed");
  }
}

async function startRun(options: CliOptions) {
  requireState();
  const state = readStateFile();
  const now = new Date().toISOString();
  const sessionId = options.sessionId ?? `auto-${randomUUID()}`;
  const defaultTitle = options.task ?? `Autonomous run ${sessionId}`;

  await maybeSyncHistory(options, state);

  const tasksData = readTasksData();
  let queueEntry: QueueTask | undefined | null = options.taskId
    ? tasksData.queue.find((task) => task.id === options.taskId)
    : undefined;

  if (!queueEntry && !options.task) {
    queueEntry = selectPendingTask(tasksData);
    if (!queueEntry) {
      throw new Error(
        "Aucune tâche prête à être exécutée (toutes les tâches sont bloquées ou complétées). Utilisez --task pour en créer une ou débloquez les dépendances."
      );
    }
  }

  let createdNewTask = false;
  if (!queueEntry) {
    queueEntry = {
      id: options.taskId ?? sessionId,
      title: defaultTitle,
      projectPath: options.project ?? null,
      priority: options.priority ?? "high",
      status: "pending",
      createdAt: now,
      updatedAt: now,
      assignedRoles: ["coordinator", "architect", "developer", "tester", "analyst"],
    };
    tasksData.queue.push(queueEntry);
    createdNewTask = true;
  }

  const projectPath = options.project ?? queueEntry.projectPath ?? null;
  queueEntry.projectPath = projectPath;
  queueEntry.status = "in-progress";
  queueEntry.updatedAt = now;
  if (!queueEntry.createdAt) queueEntry.createdAt = now;
  if (!queueEntry.priority) queueEntry.priority = options.priority ?? "high";
  if (!queueEntry.assignedRoles) {
    queueEntry.assignedRoles = ["coordinator", "architect", "developer", "tester", "analyst"];
  }
  if (!queueEntry.dependencies) queueEntry.dependencies = [];
  if (!queueEntry.labels) queueEntry.labels = [];

  saveTasksData(tasksData);

  state.state.currentTask = queueEntry.title;
  state.state.currentTaskId = queueEntry.id;
  state.state.currentProject = projectPath;
  state.state.activeRoles = ["coordinator"];
  state.state.status = "discover";
  state.state.results = {};
  state.state.dependencies = {};
  state.state.conflicts = [];

  state.metadata.sessionId = sessionId;
  state.metadata.startTime = now;
  state.metadata.lastActivity = now;
  if (createdNewTask) {
    state.metadata.totalTasks = (state.metadata.totalTasks ?? 0) + 1;
  }

  state.autonomy.currentPhase = "discover";
  state.autonomy.lastValidated = now;

  if (options.historySync) {
    state.historyIntelligence.lastSync = now;
  }

  state.state.results = {};
  state.metadata.completedTasks = state.metadata.completedTasks ?? 0;

  saveJson(STATE_FILE, state);
  updateEvents({
    type: "session-start",
    role: "coordinator",
    detail: `Session ${sessionId} démarrée`,
    payload: { taskId: queueEntry.id, task: queueEntry.title, project: projectPath },
  });

  console.log(`🚀 Run autonome démarré (${sessionId})`);
}

function advancePhase(options: CliOptions) {
  if (!options.phase) {
    throw new Error("Veuillez spécifier --phase=<discover|plan|build|test|deploy|retro>");
  }
  const phase = options.phase;
  if (!AUTONOMY_PHASES.includes(phase)) {
    throw new Error(`Phase ${phase} inconnue`);
  }
  requireState();
  const state = readStateFile();
  const now = new Date().toISOString();

  state.autonomy.currentPhase = phase;
  state.state.status = phase;
  state.metadata.lastActivity = now;

  if (phase === "build") {
    state.state.activeRoles = ["developer"];
  } else if (phase === "test") {
    state.state.activeRoles = ["tester"];
  } else if (phase === "deploy") {
    state.state.activeRoles = ["coordinator", "architect"];
  } else if (phase === "retro") {
    state.state.activeRoles = ["architect"];
  } else {
    state.state.activeRoles = ["coordinator"];
  }

  saveJson(STATE_FILE, state);
  updateEvents({
    type: "phase-change",
    role: PHASE_ROLE_MAP[phase] ?? "coordinator",
    phase,
    detail: `Passage à la phase ${phase}`,
  });

  if (phase === "test" && state.state?.currentProject && options.skipTests !== true) {
    try {
      runPlaywrightTests(state.state.currentProject);
      updateEvents({
        type: "test-success",
        role: "tester",
        detail: `Playwright OK (${state.state.currentProject})`,
      });
    } catch (error) {
      updateEvents({
        type: "test-failure",
        role: "tester",
        detail: `Playwright KO (${state.state.currentProject})`,
      });
      throw error;
    }
  }

  console.log(`🔄 Phase mise à jour: ${phase}`);
}

async function completeRun(options: CliOptions) {
  requireState();
  const state = readStateFile();
  const tasksData = readTasksData();
  const now = new Date().toISOString();

  state.state.status = "retro";
  state.autonomy.currentPhase = "retro";
  state.metadata.lastActivity = now;
  state.metadata.completedTasks = (state.metadata.completedTasks ?? 0) + 1;
  state.state.activeRoles = ["architect", "coordinator"];
  state.state.currentTask = null;
  state.state.currentProject = null;
  const taskId = state.state.currentTaskId;
  state.state.currentTaskId = null;

  if (taskId) {
    const entry = tasksData.queue.find((task) => task.id === taskId);
    if (entry) {
      entry.status = "completed";
      entry.completedAt = now;
      entry.updatedAt = now;
    }
  }

  saveTasksData(tasksData);

  saveJson(STATE_FILE, state);
  updateEvents({
    type: "session-complete",
    role: "architect",
    detail: "Run autonome finalisé",
    payload: { taskId },
  });

  if (options.updateMetrics !== false) {
    await updateMetrics();
  }

  console.log("✅ Run autonome complété");
}

function showStatus() {
  requireState();
  const state = readStateFile();
  console.log("📊 État actuel de l'autonomie:");
  console.log(JSON.stringify(state, null, 2));
}

async function main() {
  const options = parseArgs();
  switch (options.action) {
    case "start":
      await startRun(options);
      break;
    case "phase":
      advancePhase(options);
      break;
    case "complete":
      await completeRun(options);
      break;
    default:
      showStatus();
      break;
  }
}

void main();
