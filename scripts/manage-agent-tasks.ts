#!/usr/bin/env tsx

import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { fileURLToPath } from "url";

const currentFilename = fileURLToPath(import.meta.url);
const currentDirname = path.dirname(currentFilename);
const DOCS_DIR = path.join(currentDirname, "..", "docs");
const TASKS_FILE = path.join(DOCS_DIR, "AGENT_TASKS_QUEUE.json");
const EVENTS_FILE = path.join(DOCS_DIR, "AGENT_EVENTS.json");

type TaskStatus = "pending" | "in-progress" | "completed" | "blocked" | "failed";
type Priority = "high" | "medium" | "low";
type Role = "architect" | "developer" | "tester" | "analyst" | "coordinator";

interface TaskEntry {
  id: string;
  title: string;
  description?: string | undefined;
  projectPath?: string | null | undefined;
  role: Role;
  priority: Priority;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
  completedAt?: string | undefined;
  notes?: string | undefined;
  dueAt?: string | null | undefined;
  slaHours?: number | null | undefined;
  dependencies?: string[] | undefined;
  labels?: string[] | undefined;
}

interface CliOptions {
  action: "list" | "add" | "update" | "complete" | "clear";
  id?: string | undefined;
  title?: string | undefined;
  description?: string | undefined;
  role?: Role | undefined;
  priority?: Priority | undefined;
  project?: string | undefined;
  status?: TaskStatus | undefined;
  notes?: string | undefined;
  due?: string | undefined;
  sla?: number | undefined;
  depends?: string[] | undefined;
  labels?: string[] | undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function isTaskRole(value: unknown): value is Role {
  return value === "architect" || value === "developer" || value === "tester" || value === "analyst" || value === "coordinator";
}

function isTaskPriority(value: unknown): value is Priority {
  return value === "high" || value === "medium" || value === "low";
}

function isTaskStatus(value: unknown): value is TaskStatus {
  return value === "pending" || value === "in-progress" || value === "completed" || value === "blocked" || value === "failed";
}

function isCliAction(value: unknown): value is CliOptions["action"] {
  return value === "list" || value === "add" || value === "update" || value === "complete" || value === "clear";
}

function parseArgs(): CliOptions {
  const args = process.argv.slice(2);
  const opts: Record<string, string> = {};
  let action: CliOptions["action"] = "list";

  for (const arg of args) {
    if (arg.startsWith("--")) {
      const [key, value] = arg.replace(/^--/, "").split("=");
      if (!key) continue;
      if (key === "action") {
        action = isCliAction(value) ? value : "list";
      } else {
        opts[key] = value ?? "";
      }
    }
  }

  const parseList = (value?: string) =>
    value
      ?.split(",")
      .map((entry) => entry.trim())
      .filter(Boolean);

  return {
    action,
    id: opts["id"],
    title: opts["title"],
    description: opts["description"],
    role: isTaskRole(opts["role"]) ? opts["role"] : undefined,
    priority: isTaskPriority(opts["priority"]) ? opts["priority"] : undefined,
    project: opts["project"],
    status: isTaskStatus(opts["status"]) ? opts["status"] : undefined,
    notes: opts["notes"],
    due: opts["due"],
    sla: opts["sla"] ? Number(opts["sla"]) : undefined,
    depends: parseList(opts["depends"]),
    labels: parseList(opts["labels"]),
  };
}

function readJsonRecord(filePath: string): Record<string, unknown> | null {
  if (!fs.existsSync(filePath)) return null;
  const raw: unknown = JSON.parse(fs.readFileSync(filePath, "utf-8"));
  return isRecord(raw) ? raw : null;
}

function saveJson(filePath: string, data: unknown) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

function updateEvents(event: { type: string; role?: string; detail?: string; payload?: unknown }) {
  const raw = readJsonRecord(EVENTS_FILE);
  const rawMeta = raw && isRecord(raw["metadata"]) ? raw["metadata"] : {};
  const toNumMap = (val: unknown): Record<string, number> => {
    if (!isRecord(val)) return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(val)) {
      if (typeof v === "number") out[k] = v;
    }
    return out;
  };
  const data = {
    version: raw && typeof raw["version"] === "string" ? raw["version"] : "1.0.0",
    lastUpdated: raw && typeof raw["lastUpdated"] === "string" ? raw["lastUpdated"] : new Date().toISOString(),
    events: raw && isUnknownArray(raw["events"]) ? [...raw["events"]] : [],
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

  data.events.push({
    id,
    timestamp,
    ...event,
  });

  data.metadata.totalEvents += 1;
  data.metadata.eventsByType[event.type] = (data.metadata.eventsByType[event.type] ?? 0) + 1;
  if (event.role) {
    data.metadata.eventsByRole[event.role] = (data.metadata.eventsByRole[event.role] ?? 0) + 1;
  }
  data.metadata.lastEventId = id;
  data.metadata.lastEventTimestamp = timestamp;
  data.lastUpdated = timestamp;

  saveJson(EVENTS_FILE, data);
}

function recalcMetadata(queue: TaskEntry[]) {
  const now = Date.now();
  const byId = new Map(queue.map((task) => [task.id, task]));
  const isBlocked = (task: TaskEntry) => {
    if (!task.dependencies || task.dependencies.length === 0) {
      return false;
    }
    return task.dependencies.some((depId) => {
      const dep = byId.get(depId);
      return !dep || dep.status !== "completed";
    });
  };

  const isOverdue = (task: TaskEntry) => {
    if (!task.dueAt || task.status === "completed") return false;
    const dateValue = new Date(task.dueAt).getTime();
    return Number.isFinite(dateValue) && dateValue < now;
  };

  const hasSlaBreach = (task: TaskEntry) => {
    if (!task.slaHours) return false;
    const startedAt = new Date(task.createdAt).getTime();
    const endAt = task.completedAt ? new Date(task.completedAt).getTime() : now;
    if (!Number.isFinite(startedAt) || !Number.isFinite(endAt)) return false;
    const hoursElapsed = (endAt - startedAt) / 3600000;
    return hoursElapsed > task.slaHours;
  };

  const meta = {
    totalTasks: queue.length,
    pendingTasks: queue.filter((t) => t.status === "pending").length,
    inProgressTasks: queue.filter((t) => t.status === "in-progress").length,
    completedTasks: queue.filter((t) => t.status === "completed").length,
    failedTasks: queue.filter((t) => t.status === "failed").length,
    blockedTasks: queue.filter(isBlocked).length,
    overdueTasks: queue.filter(isOverdue).length,
    slaBreaches: queue.filter(hasSlaBreach).length,
    priority: {
      high: queue.filter((t) => t.priority === "high").length,
      medium: queue.filter((t) => t.priority === "medium").length,
      low: queue.filter((t) => t.priority === "low").length,
    },
  };
  return meta;
}

function listTasks(queue: TaskEntry[]) {
  if (!queue.length) {
    console.log("📋 Aucune tâche dans la file.");
    return;
  }

  console.log("| ID | Titre | Rôle | Statut | Priorité | Échéance | Créé |");
  console.log("| --- | --- | --- | --- | --- | --- | --- |");
  for (const task of queue) {
    const dueLabel = task.dueAt ? new Date(task.dueAt).toISOString() : "—";
    console.log(
      `| ${task.id} | ${task.title} | ${task.role} | ${task.status} | ${task.priority} | ${dueLabel} | ${task.createdAt} |`
    );
  }
}

function addTask(options: CliOptions) {
  if (!options.title) {
    throw new Error("Veuillez spécifier --title");
  }
  const now = new Date().toISOString();
  let dueAt: string | undefined;
  if (options.due) {
    const parsed = new Date(options.due);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Impossible de parser la date ${options.due}`);
    }
    dueAt = parsed.toISOString();
  }
  const dependencies = options.depends ?? [];
  const labels = options.labels ?? [];

  const newTask: TaskEntry = {
    id: options.id ?? `task-${randomUUID()}`,
    title: options.title,
    description: options.description,
    projectPath: options.project ?? null,
    role: options.role ?? "developer",
    priority: options.priority ?? "high",
    status: "pending",
    createdAt: now,
    updatedAt: now,
    dueAt: dueAt ?? null,
    slaHours: options.sla ?? null,
    dependencies,
    labels,
  };
  return newTask;
}

function updateTask(task: TaskEntry, options: CliOptions) {
  if (options.title) task.title = options.title;
  if (options.description) task.description = options.description;
  if (options.role) task.role = options.role;
  if (options.priority) task.priority = options.priority;
  if (options.project) task.projectPath = options.project;
  if (options.status) task.status = options.status;
  if (options.notes) {
    task.notes = task.notes ? `${task.notes}\n${options.notes}` : options.notes;
  }
  if (options.due) {
    const parsed = new Date(options.due);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Impossible de parser la date ${options.due}`);
    }
    task.dueAt = parsed.toISOString();
  }
  if (options.sla !== undefined) {
    task.slaHours = Number.isFinite(options.sla) ? options.sla : null;
  }
  if (options.depends) {
    task.dependencies = options.depends;
  }
  if (options.labels) {
    task.labels = options.labels;
  }
  if (task.status === "completed") {
    task.completedAt = new Date().toISOString();
  }
  task.updatedAt = new Date().toISOString();
}

function completeTask(task: TaskEntry, options: CliOptions) {
  task.status = "completed";
  if (options.notes) {
    task.notes = task.notes ? `${task.notes}\n${options.notes}` : options.notes;
  }
  task.completedAt = new Date().toISOString();
  task.updatedAt = task.completedAt;
}

function parseTaskEntry(item: unknown): TaskEntry | null {
  if (!isRecord(item)) return null;
  if (typeof item["id"] !== "string" || typeof item["title"] !== "string") return null;
  return {
    id: item["id"],
    title: item["title"],
    description: typeof item["description"] === "string" ? item["description"] : undefined,
    projectPath: typeof item["projectPath"] === "string" || item["projectPath"] === null ? item["projectPath"] : undefined,
    role: isTaskRole(item["role"]) ? item["role"] : "developer",
    priority: isTaskPriority(item["priority"]) ? item["priority"] : "medium",
    status: isTaskStatus(item["status"]) ? item["status"] : "pending",
    createdAt: typeof item["createdAt"] === "string" ? item["createdAt"] : new Date().toISOString(),
    updatedAt: typeof item["updatedAt"] === "string" ? item["updatedAt"] : new Date().toISOString(),
    completedAt: typeof item["completedAt"] === "string" ? item["completedAt"] : undefined,
    notes: typeof item["notes"] === "string" ? item["notes"] : undefined,
    dueAt: typeof item["dueAt"] === "string" || item["dueAt"] === null ? item["dueAt"] : undefined,
    slaHours: typeof item["slaHours"] === "number" || item["slaHours"] === null ? item["slaHours"] : undefined,
    dependencies: Array.isArray(item["dependencies"])
      ? item["dependencies"].filter((d: unknown): d is string => typeof d === "string")
      : undefined,
    labels: Array.isArray(item["labels"])
      ? item["labels"].filter((l: unknown): l is string => typeof l === "string")
      : undefined,
  };
}

function main() {
  const options = parseArgs();
  const rawTasks = readJsonRecord(TASKS_FILE);
  const queue =
    rawTasks && Array.isArray(rawTasks["queue"])
      ? rawTasks["queue"].map(parseTaskEntry).filter((t): t is TaskEntry => t !== null)
      : [];
  const data = {
    version: rawTasks && typeof rawTasks["version"] === "string" ? rawTasks["version"] : "2.0.0",
    lastUpdated: rawTasks && typeof rawTasks["lastUpdated"] === "string" ? rawTasks["lastUpdated"] : new Date().toISOString(),
    queue,
    metadata: recalcMetadata(queue),
  };

  const now = new Date().toISOString();

  switch (options.action) {
    case "list":
      listTasks(data.queue);
      return;
    case "add": {
      const task = addTask(options);
      data.queue.push(task);
      data.metadata = recalcMetadata(data.queue);
      data.lastUpdated = now;
      saveJson(TASKS_FILE, data);
      updateEvents({
        type: "task-add",
        role: task.role,
        detail: `Tâche créée (${task.title})`,
        payload: task,
      });
      console.log(`✅ Tâche ajoutée (${task.id})`);
      return;
    }
    case "update": {
      if (!options.id) throw new Error("Veuillez spécifier --id");
      const task = data.queue.find((t) => t.id === options.id);
      if (!task) throw new Error(`Tâche ${options.id} introuvable`);
      updateTask(task, options);
      data.metadata = recalcMetadata(data.queue);
      data.lastUpdated = now;
      saveJson(TASKS_FILE, data);
      updateEvents({
        type: "task-update",
        role: task.role,
        detail: `Tâche mise à jour (${task.id})`,
        payload: { status: task.status },
      });
      console.log(`📝 Tâche mise à jour (${task.id})`);
      return;
    }
    case "complete": {
      if (!options.id) throw new Error("Veuillez spécifier --id");
      const task = data.queue.find((t) => t.id === options.id);
      if (!task) throw new Error(`Tâche ${options.id} introuvable`);
      completeTask(task, options);
      data.metadata = recalcMetadata(data.queue);
      data.lastUpdated = now;
      saveJson(TASKS_FILE, data);
      updateEvents({
        type: "task-complete",
        role: task.role,
        detail: `Tâche complétée (${task.id})`,
        payload: { completedAt: task.completedAt },
      });
      console.log(`🏁 Tâche complétée (${task.id})`);
      return;
    }
    case "clear": {
      data.queue = [];
      data.metadata = recalcMetadata(data.queue);
      data.lastUpdated = now;
      saveJson(TASKS_FILE, data);
      updateEvents({
        type: "task-clear",
        role: "coordinator",
        detail: "File des tâches réinitialisée",
      });
      console.log("🧹 File des tâches réinitialisée");
      return;
    }
    default:
      console.error(`Action inconnue: ${String(options.action)}`);
      process.exit(1);
  }
}

main();
