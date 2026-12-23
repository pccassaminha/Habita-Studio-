import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _habitaSchemaReady: Promise<void> | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(
    process.env['DATABASE_URL'] ||
      process.env['POSTGRES_URL'] ||
      process.env['SQL_HOST'],
  );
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

function getSslOption(connectionString: string) {
  const lower = connectionString.toLowerCase();
  if (
    lower.includes('sslmode=disable') ||
    lower.includes('localhost') ||
    lower.includes('127.0.0.1')
  ) {
    return false;
  }
  return { rejectUnauthorized: false };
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
            ssl: getSslOption(connectionString),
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

export async function ensureDatabaseSchema(): Promise<void> {
  if (global._habitaSchemaReady) {
    return global._habitaSchemaReady;
  }
  global._habitaSchemaReady = (async () => {
    const client = await pool.connect();
    try {
      // Fast check: if tables already exist (e.g. Cloud SQL managed by admin role), skip DDL
      // so least-privilege app users never trigger "permission denied for schema public".
      const check = await client.query<{ tbl: string | null }>(
        `SELECT to_regclass('public.users') AS tbl`,
      );
      if (check.rows[0]?.tbl) {
        return;
      }

      await client.query(`
        CREATE TABLE IF NOT EXISTS users (
          id serial PRIMARY KEY,
          uid text NOT NULL UNIQUE,
          email text NOT NULL,
          display_name text NOT NULL DEFAULT '',
          phone text NOT NULL DEFAULT '',
          auth_provider text NOT NULL DEFAULT 'google',
          password_hash text NOT NULL DEFAULT '',
          role text NOT NULL DEFAULT 'user',
          approval_status text NOT NULL DEFAULT 'pendente',
          selected_payment_method text NOT NULL DEFAULT '',
          payment_confirmed_at timestamp,
          payment_reference text NOT NULL DEFAULT '',
          drive_folder_id text NOT NULL DEFAULT '',
          pwa_installed boolean NOT NULL DEFAULT false,
          pwa_platform text NOT NULL DEFAULT 'desconhecido',
          pwa_installed_at timestamp,
          pwa_last_seen_at timestamp,
          pwa_notifications_enabled boolean NOT NULL DEFAULT false,
          created_at timestamp DEFAULT now(),
          updated_at timestamp DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS projects (
          id serial PRIMARY KEY,
          user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title text NOT NULL,
          project_type text NOT NULL DEFAULT 'residencial',
          drive_file_id text NOT NULL DEFAULT '',
          drive_web_view_link text NOT NULL DEFAULT '',
          summary text NOT NULL DEFAULT '',
          payload_json text NOT NULL DEFAULT '{}',
          created_at timestamp DEFAULT now(),
          updated_at timestamp DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS payment_settings (
          id serial PRIMARY KEY,
          plan_price_kz integer NOT NULL DEFAULT 4900,
          iban text NOT NULL DEFAULT 'AO06 0040 0000 4829 1034 1015 8',
          iban_holder text NOT NULL DEFAULT 'Habita Studio Angola, Lda',
          bank_name text NOT NULL DEFAULT 'Banco BAI',
          multicaixa_express_number text NOT NULL DEFAULT '923 000 410',
          reference_entity_code text NOT NULL DEFAULT '00348',
          reference_entity_name text NOT NULL DEFAULT 'HABITA STUDIO TECNOLOGIA LDA',
          reference_number text NOT NULL DEFAULT '840 192 305',
          whatsapp_support_number text NOT NULL DEFAULT '+244 923 000 410',
          updated_at timestamp DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS billing_entries (
          id serial PRIMARY KEY,
          user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          amount_kz integer NOT NULL,
          payment_method text NOT NULL DEFAULT 'multicaixa_express',
          source text NOT NULL DEFAULT 'aprovacao_manual',
          notes text NOT NULL DEFAULT '',
          paid_at timestamp DEFAULT now() NOT NULL,
          created_at timestamp DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS app_install_events (
          id serial PRIMARY KEY,
          user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          event_type text NOT NULL,
          platform text NOT NULL DEFAULT 'desconhecido',
          created_at timestamp DEFAULT now() NOT NULL
        );
      `);
    } finally {
      client.release();
    }
  })().catch((err) => {
    global._habitaSchemaReady = undefined;
    throw err;
  });
  return global._habitaSchemaReady;
}
