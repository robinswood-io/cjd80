import { Pool as PgPool } from 'pg';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import * as schema from "@shared/schema";
import { logger } from "./lib/logger";
import { DatabaseResilience } from "./lib/db-resilience";

function detectDatabaseConfig(): { provider: 'standard'; databaseUrl: string } {
  const databaseUrl = process.env['DATABASE_URL'];
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL must be set. Did you forget to provision a database?",
    );
  }
  return {
    provider: 'standard',
    databaseUrl,
  };
}

const { provider: dbProvider, databaseUrl: detectedDatabaseUrl } = detectDatabaseConfig();

// ========================================
// CONFIGURATION DU POOL DE CONNEXIONS
// OPTIMISÉE POUR PRODUCTION HAUTE-CHARGE
// ========================================

/**
 * Configuration du pool adaptée à l'environnement
 * - Production: Min 5, Max 20 connexions (haute charge)
 * - Development: Min 2, Max 5 connexions (économe)
 * - Testing: Min 1, Max 2 connexions (isolation)
 */
const getPoolConfig = () => {
  const env: string = process.env.NODE_ENV || 'development';
  const isProduction = env === 'production';

  if (isProduction) {
    return {
      min: 5,
      max: 20,
      connectionTimeoutMillis: 30000,  // 30s pour acquérir une connexion
      idleTimeoutMillis: 600000,       // 10min avant fermeture idle
      statementTimeout: 30000,         // 30s par requête
      maxUses: 10000,                  // Recycle après 10k uses (Neon)
    };
  }

  if (env === 'testing') {
    return {
      min: 1,
      max: 2,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
      statementTimeout: 10000,
      maxUses: 1000,
    };
  }

  // Development
  return {
    min: 2,
    max: 5,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 60000,
    statementTimeout: 10000,
    maxUses: 1000,
  };
};

const poolConfig = getPoolConfig();

const pgPool = new PgPool({
  connectionString: detectedDatabaseUrl,
  max: poolConfig.max,
  min: poolConfig.min,
  idleTimeoutMillis: poolConfig.idleTimeoutMillis,
  connectionTimeoutMillis: poolConfig.connectionTimeoutMillis,
  application_name: 'komuno-app',
});

export const pool: PgPool = pgPool;
export const dbResilience = new DatabaseResilience(pgPool, 'postgresql-database');

// Gestionnaire d'événements pour le monitoring du pool (logs réduits)
if (process.env.NODE_ENV === 'development') {
  pgPool.on('connect', () => {
    console.log(`[DB] Nouvelle connexion établie (provider: ${dbProvider}, pool: ${pgPool.totalCount})`);
  });
  pgPool.on('remove', () => {
    console.log(`[DB] Connexion fermée (provider: ${dbProvider}, pool: ${pgPool.totalCount})`);
  });
}

function logPoolError(err: Error, targetPool: PgPool) {
  logger.error('CRITICAL: Database pool error', {
    type: 'dbPoolError',
    provider: dbProvider,
    message: err.message,
    stack: err.stack,
    timestamp: new Date().toISOString(),
    poolStats: {
      totalCount: targetPool.totalCount,
      idleCount: targetPool.idleCount,
      waitingCount: targetPool.waitingCount,
    },
  });
}

pgPool.on('error', (err: Error, _client: unknown) => logPoolError(err, pgPool));

const queryLogger = process.env.NODE_ENV === 'development'
  ? {
      logQuery: (query: string) => {
        console.log(`[DB Query] ${query.slice(0, 100)}...`);
      },
    }
  : false;

export const db = drizzlePg({ client: pgPool, schema, logger: queryLogger });


// Profils de timeout pour différents types de requêtes
export const QUERY_TIMEOUT_PROFILES = {
  quick: {
    timeout: 2000,    // 2s - Pour les requêtes simples (SELECT simple, COUNT)
    retry: false
  },
  normal: {
    timeout: 5000,    // 5s - Pour les requêtes standards (SELECT avec JOIN)
    retry: true
  },
  complex: {
    timeout: 10000,   // 10s - Pour les requêtes complexes (INSERT/UPDATE/DELETE)
    retry: true
  },
  background: {
    timeout: 15000,   // 15s - Pour les tâches background non-critiques
    retry: true
  }
} as const;

export type QueryTimeoutProfile = keyof typeof QUERY_TIMEOUT_PROFILES;

/**
 * Wrapper pour exécuter des requêtes DB avec protection circuit breaker
 * 
 * @param queryFn - Fonction qui exécute la requête DB
 * @param profile - Profil de timeout ('quick' | 'normal' | 'complex' | 'background')
 * @returns Résultat de la requête
 * 
 * @example
 * // Requête rapide (2s timeout, pas de retry)
 * const count = await runDbQuery(
 *   async () => db.select().from(users).limit(1),
 *   'quick'
 * );
 * 
 * @example
 * // Requête normale (5s timeout, avec retry)
 * const users = await runDbQuery(
 *   async () => db.select().from(users).where(eq(users.email, email)),
 *   'normal'
 * );
 */
export async function runDbQuery<T>(
  queryFn: () => Promise<T>,
  profile: QueryTimeoutProfile = 'normal'
): Promise<T> {
  const config = QUERY_TIMEOUT_PROFILES[profile];
  
  return dbResilience.executeQuery(queryFn, {
    timeout: config.timeout,
    retry: config.retry
  });
}

/**
 * Obtient les statistiques complètes du pool
 * Inclut: total, idle, waiting, utilization, saturation alerts
 */
export const getPoolStats = () => {
  const poolCfg = getPoolConfig();

  const stats = {
    totalCount: pool.totalCount,
    idleCount: pool.idleCount,
    waitingCount: pool.waitingCount,
  };

  // Calcul du taux d'utilisation
  const activeConnections = stats.totalCount - stats.idleCount;
  const utilizationPercent = (activeConnections / poolCfg.max) * 100;

  // Déterminer le statut
  let poolStatus = 'healthy';
  if (utilizationPercent > 90) {
    poolStatus = 'critical';
  } else if (utilizationPercent > 70) {
    poolStatus = 'warning';
  }

  return {
    // Stats brutes
    totalCount: stats.totalCount,
    idleCount: stats.idleCount,
    activeCount: activeConnections,
    waitingCount: stats.waitingCount,

    // Configuration
    provider: dbProvider,
    minConnections: poolCfg.min,
    maxConnections: poolCfg.max,

    // Métriques calculées
    utilization: {
      percent: Math.round(utilizationPercent * 10) / 10, // 1 décimale
      status: poolStatus,
    },

    // Capacité disponible
    availableConnections: poolCfg.max - stats.totalCount,
    availableFromIdle: stats.idleCount,

    // Thresholds
    warning: {
      threshold: Math.round(poolCfg.max * 0.7),
      current: activeConnections,
      breached: activeConnections > Math.round(poolCfg.max * 0.7),
    },
    critical: {
      threshold: Math.round(poolCfg.max * 0.9),
      current: activeConnections,
      breached: activeConnections > Math.round(poolCfg.max * 0.9),
    },
  };
};

// Graceful shutdown du pool
let isPoolClosed = false;
const closePool = async () => {
  if (isPoolClosed) {
    return;
  }
  isPoolClosed = true;
  console.log('[DB] Fermeture gracieuse du pool de connexions...');
  try {
    await pool.end();
    console.log('[DB] Pool fermé');
  } catch (error) {
    console.error('[DB] Erreur lors de la fermeture du pool:', error);
  }
};

process.on('SIGTERM', closePool);
process.on('SIGINT', closePool);
