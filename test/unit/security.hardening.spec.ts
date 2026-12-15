// @rbw-module komuno:test/unit-security-hardening
// @rbw-role Suite de tests unitaires du durcissement transversal de sécurité (CSP, CORS, CSRF, secrets production)
// @rbw-bounds in=[next.config.js, server/src/config/*] | out=[Bun:test assertions] | invariants=[Fail-closed en production, aucun wildcard CORS, compatibilité alias DB_PASSWORD/MINIO_ROOT_*]
// @rbw-memory project:komuno#mod:test/unit-security-hardening

import fs from 'node:fs';
import { describe, expect, it } from 'bun:test';
import express from 'express';
import request from 'supertest';

import { requiredInProduction } from '../../server/src/config/configuration';
import { buildCorsOptions, getAllowedCorsOrigins } from '../../server/src/config/cors';
import { cookieBackedCsrfOriginGuard } from '../../server/src/config/security-middleware';
import { isDemoModeEnabled } from '../../server/src/auth/demo-user';
import { asArray, asRecord, createIsolatedRequire } from '../utils/bun-test-compat';

const cjsRequire = createIsolatedRequire(import.meta.url);

describe('Sécurité — durcissement transversal', () => {
  it('publie un Content-Security-Policy applicatif non permissif', async () => {
    const loadedConfig = cjsRequire('../../next.config.js');
    const moduleRecord = asRecord(loadedConfig);
    const nextConfig =
      moduleRecord['default'] !== undefined ? asRecord(moduleRecord['default']) : moduleRecord;
    const headersFn = nextConfig['headers'];
    if (typeof headersFn !== 'function') {
      throw new Error('next.config.js headers() helper missing');
    }
    const headerGroups = asArray(await Promise.resolve(Reflect.apply(headersFn, nextConfig, [])));
    const headers = headerGroups.flatMap((group) => asArray(asRecord(group)['headers']));
    const cspEntry = headers.find((header) => {
      const key = asRecord(header)['key'];
      return typeof key === 'string' && key.toLowerCase() === 'content-security-policy';
    });
    const csp = typeof asRecord(cspEntry)['value'] === 'string' ? asRecord(cspEntry)['value'] : undefined;

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:");
    expect(csp).toContain("worker-src 'self' blob:");
    expect(csp).toContain('upgrade-insecure-requests');
    expect(csp).not.toContain('default-src *');
  });

  it('limite le demo-mode production à la stack demo officielle', () => {
    expect(isDemoModeEnabled({ NODE_ENV: 'production', KOMUNO_DEMO_MODE: 'true' })).toBe(false);
    expect(isDemoModeEnabled({ NODE_ENV: 'production', KOMUNO_DEMO_MODE: 'true', APP_NAME: 'komuno-demo', DOMAIN: 'demo.komuno.org' })).toBe(true);
    expect(isDemoModeEnabled({ NODE_ENV: 'production', KOMUNO_DEMO_MODE: 'true', APP_NAME: 'komuno-demo', DOMAIN: 'cjd80.fr' })).toBe(false);
    expect(isDemoModeEnabled({ NODE_ENV: 'development', KOMUNO_DEMO_MODE: 'true' })).toBe(true);
  });

  it('ne configure jamais CORS wildcard avec credentials', async () => {
    const env: NodeJS.ProcessEnv = {
      NODE_ENV: 'production',
      CORS_ORIGIN: '*',
      DOMAIN: 'cjd80.fr',
      APP_URL: 'https://cjd80.fr/admin',
    };

    expect(getAllowedCorsOrigins(env)).toEqual(['https://cjd80.fr', 'https://www.cjd80.fr']);

    const options = buildCorsOptions(env);
    expect(options.credentials).toBe(true);
    expect(typeof options.origin).toBe('function');

    const resolveOrigin = (origin?: string) => new Promise<unknown>((resolve, reject) => {
      if (typeof options.origin !== 'function') {
        reject(new Error('origin callback missing'));
        return;
      }
      options.origin(origin, (error, allowed) => {
        if (error) reject(error);
        else resolve(allowed);
      });
    });

    expect(await resolveOrigin('https://cjd80.fr')).toBe('https://cjd80.fr');
    expect(await resolveOrigin('https://evil.example')).toBe(false);
    expect(await resolveOrigin(undefined)).toBe(true);
  });


  it('installe le garde CSRF après la session Passport pour cibler les vraies sessions authentifiées', () => {
    const main = fs.readFileSync('server/src/main.ts', 'utf8');
    expect(main.indexOf('expressApp.use(passport.session()')).toBeLessThan(main.indexOf('expressApp.use(cookieBackedCsrfOriginGuard())'));
  });

  it('bloque les mutations de session authentifiée sans Origin/Referer autorisé sans casser les webhooks sans session', async () => {
    const env: NodeJS.ProcessEnv = {
      NODE_ENV: 'production',
      DOMAIN: 'cjd80.fr',
      APP_URL: 'https://cjd80.fr',
    };

    const createApp = (authenticated: boolean) => {
      const app = express();
      app.set('trust proxy', true);
      app.use((req, _res, next) => {
        Object.assign(req, { isAuthenticated: () => authenticated });
        next();
      });
      app.use(cookieBackedCsrfOriginGuard(env));
      app.all('/csrf-check', (_req, res) => {
        res.status(200).json({ ok: true });
      });
      return app;
    };

    const authApp = createApp(true);
    const anonApp = createApp(false);

    const run = async (
      method: 'get' | 'post' | 'put' | 'patch' | 'delete',
      headers: Record<string, string | undefined>,
      authenticated = true,
    ) => {
      const app = authenticated ? authApp : anonApp;
      let reqBuilder = request(app)[method]('/csrf-check')
        .set('host', 'cjd80.fr')
        .set('x-forwarded-proto', 'https');
      for (const [key, value] of Object.entries(headers)) {
        if (value !== undefined) {
          reqBuilder = reqBuilder.set(key, value);
        }
      }
      const response = await reqBuilder;
      return {
        statusCode: response.status,
        nextCalled: response.status === 200,
      };
    };

    for (const method of ['post', 'put', 'patch', 'delete'] as const) {
      expect((await run(method, { origin: 'https://cjd80.fr' })).nextCalled).toBe(true);
      expect((await run(method, { referer: 'https://www.cjd80.fr/admin' })).nextCalled).toBe(true);
      expect((await run(method, { origin: 'https://evil.example' })).statusCode).toBe(403);
      expect((await run(method, { origin: 'https://cjd80.fr.evil.example' })).statusCode).toBe(403);
      expect((await run(method, { origin: 'null' })).statusCode).toBe(403);
      expect((await run(method, {})).statusCode).toBe(403);
    }

    expect((await run('post', { origin: 'https://evil.example', referer: 'https://cjd80.fr/admin' })).statusCode).toBe(403);
    expect((await run('post', { origin: 'https://cjd80.fr' }, false)).nextCalled).toBe(true);
    expect((await run('post', { origin: 'https://evil.example' }, false)).nextCalled).toBe(true);
    expect((await run('get', { origin: 'https://evil.example' })).nextCalled).toBe(true);
  });


  it('réserve les contournements dev-login localStorage au développement', () => {
    for (const file of ['app/(authenticated)/layout.tsx', 'app/(protected)/layout.tsx']) {
      const source = fs.readFileSync(file, 'utf8');
      expect(source).toContain("process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_ENABLE_DEV_LOGIN === 'true'");
    }
  });

  it('durcit les familles restantes exploitables sans refonte arbitraire', () => {
    const brandingController = fs.readFileSync('server/src/branding/branding.controller.ts', 'utf8');
    expect(brandingController).toContain('PUBLIC_LOGO_FILENAME_REGEX');
    expect(brandingController).toContain('Nom de fichier logo invalide');

    const adminController = fs.readFileSync('server/src/admin/admin.controller.ts', 'utf8');
    expect(adminController).toContain('sanitizeFrontendLogField');
    expect(adminController).toContain('@Throttle({ default: { limit: 10, ttl: 60_000 } })');

    const adminService = fs.readFileSync('server/src/admin/admin.service.ts', 'utf8');
    expect(adminService).toContain('data: this.sanitizeAdmin(result.data)');

    const healthController = fs.readFileSync('server/src/health/health.controller.ts', 'utf8');
    expect(healthController).toContain("@Get('db')\n  @UseGuards(JwtAuthGuard)");
    expect(healthController).toContain('return this.healthService.getPublicStatus();');

    const healthService = fs.readFileSync('server/src/health/health.service.ts', 'utf8');
    expect(healthService).toContain('async getPublicStatus(): Promise<StatusResponse>');
    expect(healthService).toContain("environment: 'public'");

    const integrationsService = fs.readFileSync('server/src/integrations/integrations.service.ts', 'utf8');
    expect(integrationsService).toContain("Webhook entrant non signé non accepté");

    const membersController = fs.readFileSync('server/src/members/members.controller.ts', 'utf8');
    expect(membersController).toContain("@Patch('bulk-status')\n  @Permissions('admin.edit')");
    expect(membersController).toContain("@Patch(':email/assign')\n  @Permissions('admin.edit')");
    expect(membersController).toContain("@Post(':email/subscriptions')\n  @Permissions('admin.edit')");
  });

  it('résout les secrets de production avec support des alias legacy (DB_PASSWORD, MINIO_ROOT_*) et échoue en fail-closed si absents', () => {
    expect(
      requiredInProduction('POSTGRES_PASSWORD', 'postgres', ['DB_PASSWORD'], {
        NODE_ENV: 'production',
        DB_PASSWORD: 'prod-db-secret',
      }),
    ).toBe('prod-db-secret');

    expect(
      requiredInProduction('POSTGRES_PASSWORD', 'postgres', ['DB_PASSWORD'], {
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://postgres:url-db-secret@nhost-postgres-prod:5432/nhost',
      }),
    ).toBe('url-db-secret');

    expect(
      requiredInProduction('MINIO_ACCESS_KEY', 'minioadmin', ['MINIO_ROOT_USER', 'S3_ACCESS_KEY_ID'], {
        NODE_ENV: 'production',
        MINIO_ROOT_USER: 'minio-prod-user',
      }),
    ).toBe('minio-prod-user');

    expect(() =>
      requiredInProduction('POSTGRES_PASSWORD', 'postgres', ['DB_PASSWORD'], {
        NODE_ENV: 'production',
      }),
    ).toThrow('POSTGRES_PASSWORD must be set in production');
  });

});
