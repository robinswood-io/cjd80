import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { Pool as PgPool } from 'pg';
import * as schema from '../../../../shared/schema';

/**
 * Type for Drizzle ORM database instance (PostgreSQL 19 / node-postgres)
 */
export type DrizzleDb = ReturnType<typeof drizzlePg<typeof schema>>;

/**
 * Type for PostgreSQL connection pool
 */
export type DatabasePool = PgPool;
