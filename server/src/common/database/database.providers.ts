import { Provider } from '@nestjs/common';
import { Pool as PgPool } from 'pg';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import * as schema from '../../../../shared/schema';

function requireDatabaseUrl(): string {
  const databaseUrl = process.env['DATABASE_URL'];
  if (!databaseUrl) {
    throw new Error('DATABASE_URL must be set');
  }
  return databaseUrl;
}

const connectionString = requireDatabaseUrl();

const pgPool = new PgPool({
  connectionString,
  max: 20,
  min: 2,
  idleTimeoutMillis: 60000,
  connectionTimeoutMillis: 3000,
  application_name: 'komuno',
});

const pool: PgPool = pgPool;
const db: ReturnType<typeof drizzlePg<typeof schema>> = drizzlePg(pgPool, { schema });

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
