import { Injectable } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import fs from 'node:fs';
import path from 'node:path';
import { DATABASE } from '../common/database/database.providers';
import { sql } from 'drizzle-orm';
import { getPoolStats } from '../../db';
import { dbResilience } from '../../db';
import { MinIOService } from '../integrations/minio/minio.service';
import { logger } from '../../lib/logger';
import type { StatusResponse, StatusCheck } from '../../../shared/schema';
import type { DrizzleDb } from '../common/database/types';

function isValidSemver(version: string): boolean {
  return /^\d+\.\d+\.\d+$/.test(version.trim());
}

function readPackageVersion(): string | null {
  try {
    const packagePath = path.join(process.cwd(), 'package.json');
    const content = fs.readFileSync(packagePath, 'utf8');
    const parsed: unknown = JSON.parse(content);
    const rawVersion =
      typeof parsed === 'object' && parsed !== null && 'version' in parsed && typeof parsed.version === 'string'
        ? parsed.version
        : undefined;
    const version = rawVersion?.trim();
    if (version && isValidSemver(version)) {
      return version;
    }
    return null;
  } catch {
    return null;
  }
}

const packageVersion = readPackageVersion();

function resolveAppVersion(): string {
  const candidates = [
    process.env['APP_VERSION'],
    process.env['npm_package_version'],
    packageVersion,
    process.env['GIT_TAG'],
  ];

  for (const value of candidates) {
    if (!value) continue;
    const cleaned = value.trim().replace(/^v/, '');
    if (isValidSemver(cleaned)) {
      return cleaned;
    }
  }

  return '0.0.0';
}

function isLikelyGitSha(value: string): boolean {
  return /^[0-9a-f]{7,40}$/i.test(value.trim());
}

function resolveBuildRevision(): string | null {
  const candidates = [
    process.env['GIT_COMMIT'],
    process.env['GITHUB_SHA'],
    process.env['SOURCE_COMMIT'],
    process.env['APP_REVISION'],
    process.env['VERCEL_GIT_COMMIT_SHA'],
    process.env['GIT_TAG'],
  ];

  for (const value of candidates) {
    if (!value) continue;
    const cleaned = value.trim();
    if (isLikelyGitSha(cleaned)) return cleaned;
  }

  return null;
}

function resolveReleaseInfo() {
  const version = resolveAppVersion();
  const revision = resolveBuildRevision();
  return {
    version,
    release: `v${version}`,
    revision,
    shortRevision: revision?.slice(0, 12) ?? null,
  };
}

@Injectable()
export class HealthService {
  constructor(
    @Inject(DATABASE) private readonly db: DrizzleDb,
    private readonly minioService: MinIOService
  ) {}

  async getHealthCheck() {
    try {
      const dbStartTime = Date.now();
      await this.db.execute(sql`SELECT 1 as test`);
      const dbResponseTime = Date.now() - dbStartTime;

      const releaseInfo = resolveReleaseInfo();

      return {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        ...releaseInfo,
        environment: process.env.NODE_ENV || 'development',
        database: {
          connected: true,
          responseTime: `${dbResponseTime}ms`,
        },
      };
    } catch (error) {
      logger.error('Health check failed - database unavailable', { error });
      return {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        database: {
          connected: false,
          error: 'Database connection failed',
        },
      };
    }
  }

  async getDatabaseHealth() {
    try {
      const startTime = Date.now();
      await this.db.execute(sql`SELECT 1 as test`);
      const responseTime = Date.now() - startTime;
      const poolStats = getPoolStats();

      return {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        database: {
          connected: true,
          responseTime: `${responseTime}ms`,
          pool: poolStats,
        },
      };
    } catch (error) {
      logger.error('Database health check failed', { error });
      return {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        database: {
          connected: false,
          error: 'Database connection failed',
        },
      };
    }
  }

  async getDetailedHealth() {
    try {
      const memoryUsage = process.memoryUsage();
      const dbStartTime = Date.now();
      await this.db.execute(sql`SELECT 1 as test`);
      const dbResponseTime = Date.now() - dbStartTime;
      const poolStats = getPoolStats();

      // Déterminer le statut global du pool
      let poolStatus = 'healthy';
      const poolWarnings: string[] = [];

      if (poolStats.critical.breached) {
        poolStatus = 'critical';
        poolWarnings.push(`Pool SATURÉ: ${poolStats.utilization.percent}% utilisé (seuil critique: 90%)`);
      } else if (poolStats.warning.breached) {
        poolStatus = 'warning';
        poolWarnings.push(`Pool CHARGÉ: ${poolStats.utilization.percent}% utilisé (seuil warning: 70%)`);
      }

      if (poolStats.waitingCount > 0) {
        poolWarnings.push(`${poolStats.waitingCount} requête(s) en attente d'une connexion`);
      }

      // Health check MinIO
      let minioHealth: Awaited<ReturnType<MinIOService['healthCheck']>>;
      try {
        minioHealth = await this.minioService.healthCheck();
      } catch (error) {
        minioHealth = {
          status: 'unhealthy' as const,
          connected: false,
          buckets: [],
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }

      const releaseInfo = resolveReleaseInfo();

      return {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        ...releaseInfo,
        environment: process.env.NODE_ENV || 'development',
        database: {
          connected: true,
          responseTime: `${dbResponseTime}ms`,
          pool: {
            totalConnections: poolStats.totalCount,
            activeConnections: poolStats.activeCount,
            idleConnections: poolStats.idleCount,
            waitingRequests: poolStats.waitingCount,
            maxConnections: poolStats.maxConnections,
            minConnections: poolStats.minConnections,
            utilization: `${poolStats.utilization.percent}%`,
            status: poolStatus,
            warnings: poolWarnings.length > 0 ? poolWarnings : undefined,
            availableConnections: poolStats.availableConnections,
          },
        },
        minio: minioHealth,
        memory: {
          heapUsed: `${Math.round(memoryUsage.heapUsed / 1024 / 1024)}MB`,
          heapTotal: `${Math.round(memoryUsage.heapTotal / 1024 / 1024)}MB`,
          external: `${Math.round(memoryUsage.external / 1024 / 1024)}MB`,
          rss: `${Math.round(memoryUsage.rss / 1024 / 1024)}MB`,
        },
      };
    } catch (error) {
      logger.error('Detailed health check failed', { error });
      return {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: 'Health check failed',
      };
    }
  }

  async getReadiness() {
    try {
      // Si l'application est en train de s'arrêter, pas ready
      if (process.env['APP_SHUTTING_DOWN'] === 'true') {
        return {
          status: 'not ready',
          timestamp: new Date().toISOString(),
          reason: 'Application is shutting down',
        };
      }
      
      const dbStatus = await dbResilience.healthCheck('readiness', 3000);

      if (dbStatus.status === 'healthy' || dbStatus.status === 'warning') {
        return {
          status: 'ready',
          timestamp: new Date().toISOString(),
          database: dbStatus,
        };
      } else {
        return {
          status: 'not ready',
          timestamp: new Date().toISOString(),
          database: dbStatus,
        };
      }
    } catch (error) {
      logger.warn('Readiness check failed', { error });
      return {
        status: 'not ready',
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  getLiveness() {
    return {
      status: 'alive',
      timestamp: new Date().toISOString(),
    };
  }

  getVersion() {
    try {
      return {
        ...resolveReleaseInfo(),
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
      };
    } catch (error) {
      logger.error('Error getting version', { error });
      return {
        version: '0.0.0',
        error: 'Failed to get version',
      };
    }
  }

  async getAllStatus(): Promise<StatusResponse> {
    const releaseInfo = resolveReleaseInfo();
    const results: StatusResponse & ReturnType<typeof resolveReleaseInfo> = {
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      overallStatus: 'healthy',
      checks: {},
      ...releaseInfo,
    };

    // 1. Application status
    results.checks.application = {
      name: 'Application',
      status: 'healthy',
      message: 'Application is running',
      responseTime: 0,
    };

    // 2. Database connection
    results.checks.database = await dbResilience.healthCheck('status-all', 5000);

    // 3. Database pool
    results.checks.databasePool = await dbResilience.poolHealthCheck();

    // 4. MinIO storage
    try {
      const minioHealth = await this.minioService.healthCheck();
      results.checks.minio = {
        name: 'MinIO Storage',
        status: minioHealth.status,
        message: minioHealth.connected
          ? `Connected, ${minioHealth.buckets.length} bucket(s) available`
          : `Not connected: ${minioHealth.error || 'Unknown error'}`,
        responseTime: 0,
        details: {
          connected: minioHealth.connected,
          buckets: minioHealth.buckets,
        },
      };
    } catch (error) {
      results.checks.minio = {
        name: 'MinIO Storage',
        status: 'unknown',
        message: `Health check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        responseTime: 0,
      };
    }

    // 5. Memory usage
    try {
      const memoryUsage = process.memoryUsage();
      const heapUsedMB = Math.round(memoryUsage.heapUsed / 1024 / 1024);
      const heapTotalMB = Math.round(memoryUsage.heapTotal / 1024 / 1024);
      const rssMB = Math.round(memoryUsage.rss / 1024 / 1024);

      results.checks.memory = {
        name: 'Memory',
        status: heapUsedMB < 500 ? 'healthy' : heapUsedMB < 1000 ? 'warning' : 'unhealthy',
        message: `Heap: ${heapUsedMB}MB / ${heapTotalMB}MB, RSS: ${rssMB}MB`,
        responseTime: 0,
        details: {
          heapUsed: heapUsedMB,
          heapTotal: heapTotalMB,
          rss: rssMB,
        },
      };
    } catch (error) {
      results.checks.memory = {
        name: 'Memory',
        status: 'unknown',
        message: `Memory check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        responseTime: 0,
      };
    }

    // Calculer le statut global
    const statuses = Object.values(results.checks)
      .filter((check): check is StatusCheck => Boolean(check))
      .map((check) => check.status);
    if (statuses.some((s) => s === 'unhealthy')) {
      results.overallStatus = 'unhealthy';
    } else if (statuses.some((s) => s === 'warning')) {
      results.overallStatus = 'warning';
    } else {
      results.overallStatus = 'healthy';
    }

    return results;
  }

  async getPublicStatus(): Promise<StatusResponse> {
    const internalStatus = await this.getAllStatus();
    const publicChecks: StatusResponse['checks'] = {};
    const checkKeys: Array<keyof StatusResponse['checks']> = [
      'application',
      'database',
      'databasePool',
      'minio',
      'email',
      'pushNotifications',
      'memory',
    ];

    for (const key of checkKeys) {
      const check = internalStatus.checks[key];
      if (!check) continue;
      publicChecks[key] = {
        name: check.name,
        status: check.status,
        message: check.status === 'healthy'
          ? 'Service opérationnel'
          : check.status === 'warning'
            ? 'Service dégradé'
            : check.status === 'unhealthy'
              ? 'Service indisponible'
              : 'Statut en cours de vérification',
      };
    }

    return {
      timestamp: internalStatus.timestamp,
      uptime: 0,
      environment: 'public',
      overallStatus: internalStatus.overallStatus,
      checks: publicChecks,
    };
  }
}
