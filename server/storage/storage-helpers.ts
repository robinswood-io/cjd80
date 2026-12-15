// @rbw-module komuno:server/storage/storage-helpers
// @rbw-role Utilitaires de formatage d'erreur et gardes de typage pour les dépôts PostgreSQL.
// @rbw-bounds Aucun effet de bord ; zéro any ; strict R50.
// @rbw-memory project:komuno

export function errMsg(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (typeof error === "number" || typeof error === "boolean" || typeof error === "bigint") {
    return String(error);
  }
  return "Erreur inconnue";
}

export function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(errMsg(error));
}

export function toDurationType(value: string): "monthly" | "quarterly" | "yearly" {
  if (value === "monthly" || value === "quarterly" || value === "yearly") {
    return value;
  }
  return "yearly";
}

export function toDateOnly(value: string | Date | null | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return value instanceof Date ? value.toISOString().slice(0, 10) : value;
}
