import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function isTransientPoolError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string };
  const code = e.code ?? '';
  const msg = (e.message ?? '').toLowerCase();
  if (
    code === 'ECONNRESET' ||
    code === 'EPIPE' ||
    code === 'ETIMEDOUT' ||
    code === '57P01' ||
    code === '57P02' ||
    code === '57P03' ||
    code === '08001' ||
    code === '08003' ||
    code === '08006'
  ) {
    return true;
  }
  return (
    msg.includes('connection terminated unexpectedly') ||
    msg.includes('connection terminated') ||
    msg.includes('server closed the connection unexpectedly')
  );
}

export const createPool = () => {
  if (!global._postgresPool) {
    const isServerless = Boolean(process.env['VERCEL']);
    const connectionString = process.env['DATABASE_URL'] || process.env['POSTGRES_URL'];
    const baseOptions = {
      max: isServerless ? 5 : 10,
      idleTimeoutMillis: isServerless ? 10000 : 20000,
      connectionTimeoutMillis: 15000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      allowExitOnIdle: isServerless,
    };

    global._postgresPool = new Pool(
      connectionString
        ? {
            connectionString,
            ...baseOptions,
          }
        : {
            host: process.env['SQL_HOST'],
            user: process.env['SQL_USER'],
            password: process.env['SQL_PASSWORD'],
            database: process.env['SQL_DB_NAME'],
            ...baseOptions,
          },
    );

    global._postgresPool.on('error', (err) => {
      // Cloud SQL scale-to-zero and network proxies routinely close idle clients;
      // pg.Pool automatically evicts the dead client and reconnects on the next query.
      if (isTransientPoolError(err)) {
        return;
      }
      console.warn('SQL pool idle client warning:', err instanceof Error ? err.message : String(err));
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
