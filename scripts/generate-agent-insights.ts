#!/usr/bin/env tsx

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const currentFilename = fileURLToPath(import.meta.url);
const currentDirname = path.dirname(currentFilename);
const DOCS_DIR = path.join(currentDirname, "..", "docs");

const METRICS_FILE = path.join(DOCS_DIR, "AGENT_METRICS.json");
const EVENTS_FILE = path.join(DOCS_DIR, "AGENT_EVENTS.json");
const INSIGHTS_FILE = path.join(DOCS_DIR, "AGENT_INSIGHTS.md");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readJsonRecord(filePath: string): Record<string, unknown> {
  const raw: unknown = JSON.parse(fs.readFileSync(filePath, "utf-8"));
  return isRecord(raw) ? raw : {};
}

function formatPercent(value: number) {
  return `${value.toFixed(2)}%`;
}

function formatDuration(ms: number) {
  if (!ms) return "0s";
  const sec = Math.floor(ms / 1000);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const parts = [];
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  if (s || parts.length === 0) parts.push(`${s}s`);
  return parts.join(" ");
}

function sparkline(values: number[]) {
  const ticks = "▁▂▃▄▅▆▇█";
  if (!values.length) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) return (ticks[0] ?? "▁").repeat(values.length);
  return values
    .map((v) => {
      const ratio = (v - min) / (max - min);
      const idx = Math.min(ticks.length - 1, Math.floor(ratio * ticks.length));
      return ticks[idx];
    })
    .join("");
}

function asOptionalNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function buildInsights() {
  const metricsRaw = readJsonRecord(METRICS_FILE);
  const eventsRaw = readJsonRecord(EVENTS_FILE);
  const now = new Date().toISOString();

  const summaryRaw = isRecord(metricsRaw["summary"]) ? metricsRaw["summary"] : {};
  const historyRaw = isRecord(metricsRaw["history"]) ? metricsRaw["history"] : {};
  const nestedMetrics = isRecord(metricsRaw["metrics"]) ? metricsRaw["metrics"] : {};
  const roleStatsRaw = isRecord(nestedMetrics["byRole"]) ? nestedMetrics["byRole"] : {};
  const phaseDurationsRaw = isRecord(nestedMetrics["phases"]) ? nestedMetrics["phases"] : {};
  const eventsMeta = isRecord(nestedMetrics["events"]) ? nestedMetrics["events"] : {};

  const eventsList = Array.isArray(eventsRaw["events"])
    ? eventsRaw["events"].filter(isRecord).map((e) => ({
        type: asOptionalString(e["type"]) ?? "",
        timestamp: asOptionalString(e["timestamp"]) ?? "",
      }))
    : [];

  const eventsPerDay = eventsList.reduce<Record<string, number>>((acc, evt) => {
    const day = evt.timestamp.slice(0, 10);
    if (day) {
      acc[day] = (acc[day] ?? 0) + 1;
    }
    return acc;
  }, {});
  const recentDays = Object.keys(eventsPerDay).sort().slice(-7);
  const series = recentDays.map((day) => eventsPerDay[day] ?? 0);

  const topRoles = Object.entries(roleStatsRaw)
    .map(([role, statsVal]) => {
      const stats = isRecord(statsVal) ? statsVal : {};
      return {
        role,
        completed: asOptionalNumber(stats["completed"]) ?? 0,
        successRate: asOptionalNumber(stats["successRate"]) ?? 0,
        averageLatencyMs: asOptionalNumber(stats["averageLatencyMs"]) ?? 0,
      };
    })
    .sort((a, b) => b.completed - a.completed)
    .slice(0, 5);

  const phaseTable = Object.entries(phaseDurationsRaw)
    .map(([phase, entryVal]) => {
      const entry = isRecord(entryVal) ? entryVal : {};
      const durationMs = asOptionalNumber(entry["durationMs"]) ?? 0;
      return `| ${phase} | ${formatDuration(durationMs)} |`;
    })
    .join("\n");

  const markdown = `# Agent Insights – ${now}

- **Session courante** : ${asOptionalString(summaryRaw["sessionId"]) ?? "n/a"}
- **Statut** : ${asOptionalString(summaryRaw["status"]) ?? "n/a"}
- **Durée du run** : ${asOptionalString(summaryRaw["runDurationHuman"]) ?? formatDuration(asOptionalNumber(summaryRaw["runDurationMs"]) ?? 0)}
- **Runs totaux** : ${asOptionalNumber(historyRaw["totalRuns"]) ?? 0} (succès: ${asOptionalNumber(historyRaw["successRuns"]) ?? 0}, échecs: ${asOptionalNumber(historyRaw["failedRuns"]) ?? 0}, taux: ${formatPercent(asOptionalNumber(historyRaw["successRate"]) ?? 0)})
- **Conversations synchronisées** : ${asOptionalNumber(summaryRaw["syncedConversations"]) ?? 0}

## Activité récente
- **Événements (7 derniers jours)** : ${sparkline(series)} (${recentDays.join(", ")})
- **Total événements** : ${asOptionalNumber(eventsMeta["total"]) ?? 0}

## Phases
| Phase | Durée |
| --- | --- |
${phaseTable || "| n/a | n/a |"}

## Rôles principaux
| Rôle | Tâches complétées | Taux de succès | Latence moyenne |
| --- | --- | --- | --- |
${topRoles
  .map((r) => `| ${r.role} | ${r.completed} | ${formatPercent(r.successRate)} | ${formatDuration(r.averageLatencyMs)} |`)
  .join("\n") || "| n/a | n/a | n/a | n/a |"}

## Recommandations next run
- Vérifier les rôles avec latence moyenne élevée (> 5 min) et ajuster la matrice des modèles si nécessaire.
- Surveiller les jours avec activité faible (sparkline plate) pour identifier les fenêtres de maintenance.
- Utiliser \`scripts/autonomous-cron.sh\` pour maintenir la synchronisation quotidienne.
`;

  fs.writeFileSync(INSIGHTS_FILE, markdown);
  console.log(`📝 Rapport généré dans ${INSIGHTS_FILE}`);
}

buildInsights();
