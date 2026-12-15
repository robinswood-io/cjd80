import { Provider } from '@nestjs/common';
import { Pool as NeonPool } from '@neondatabase/serverless';
import { Pool as PgPool } from 'pg';
import { drizzle as drizzleNeon } from 'drizzle-orm/neon-serverless';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import * as schema from '../../../../shared/schema';
import ws from 'ws';
import { neonConfig } from '@neondatabase/serverless';

function requireDatabaseUrl(): string {
  const databaseUrl = process.env['DATABASE_URL'];
  if (!databaseUrl) {
    throw new Error('DATABASE_URL must be set');
  }
  return databaseUrl;
}

const connectionString = requireDatabaseUrl();
const dbProvider: 'neon' | 'standard' = connectionString.includes('neon.tech') ? 'neon' : 'standard';

// Configuration Neon (seulement si provider est Neon)
if (dbProvider === 'neon') {
  neonConfig.webSocketConstructor = ws;
  neonConfig.poolQueryViaFetch = true;
  neonConfig.fetchEndpoint = (host) => `https://${host}/sql`;
}

// Créer le pool selon le provider et l'instance Drizzle correspondante
let pool: NeonPool | PgPool;
let db: ReturnType<typeof drizzleNeon<typeof schema>> | ReturnType<typeof drizzlePg<typeof schema>>;

if (dbProvider === 'neon') {
  const neonPool = new NeonPool({
    connectionString,
    max: 20,
    min: 2,
    idleTimeoutMillis: 60000,
    connectionTimeoutMillis: 3000,
    maxUses: 10000,
    allowExitOnIdle: false,
  });
  pool = neonPool;
  db = drizzleNeon(neonPool, { schema });
} else {
  const pgPool = new PgPool({
    connectionString,
    max: 20,
    min: 2,
    idleTimeoutMillis: 60000,
    connectionTimeoutMillis: 3000,
    application_name: 'komuno',
  });
  pool = pgPool;
  db = drizzlePg(pgPool, { schema });
}

export const DATABASE_POOL = 'DATABASE_POOL';
export const DATABASE = 'DATABASE';

export const databaseProviders: Provider[] = [
  {
    provide: DATABASE_POOL,
    useValue: pool,
  },
  {
    provide: DATABASE,
    useValue: db,
  },
];

