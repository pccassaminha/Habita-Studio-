import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';
import { describeDatabaseError, parseDatabaseUrlInput } from '../logic/databaseUrl.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _habitaSchemaReady: Promise<void> | undefined;
}

function getRawDatabaseUrl(): string {
  return String(
    process.env['DATABASE_URL'] ||
      process.env['POSTGRES_URL'] ||
      process.env['NEON_DATABASE_URL'] ||
      process.env['DATABASE_URL_UNPOOLED'] ||
      process.env['POSTGRES_URL_NON_POOLING'] ||
      '',
  ).trim();
}

function hasHostCredentials(): boolean {
  return Boolean(process.env['SQL_HOST'] || process.env['PGHOST']);
}

export function isDatabaseConfigured(): boolean {
  return Boolean(getRawDatabaseUrl() || hasHostCredentials());
}

/**
 * Returns a human-readable Portuguese explanation if DB env vars are missing or malformed
 * (e.g., if a Neon API Key `napi_...` was pasted into DATABASE_URL), or `null` if valid.
 */
export function getDatabaseConfigurationIssue(): string | null {
  const rawUrl = getRawDatabaseUrl();
  if (rawUrl) {
    const parsed = parseDatabaseUrlInput(rawUrl);
    return parsed.ok ? null : parsed.userMessage;
  }
  if (hasHostCredentials()) {
    return null;
  }
  return 'Banco de dados não configurado no servidor. Adicione a variável DATABASE_URL (Connection String do Neon começando por postgresql://...) nas variáveis de ambiente e faça Redeploy.';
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
    const rawUrl = getRawDatabaseUrl();
    const parsedUrl = rawUrl ? parseDatabaseUrlInput(rawUrl) : null;
    const baseOptions = {
      max: isServerless ? 5 : 10,
      idleTimeoutMillis: isServerless ? 10000 : 20000,
      connectionTimeoutMillis: 15000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      allowExitOnIdle: isServerless,
    };

    if (parsedUrl && parsedUrl.ok) {
      global._postgresPool = new Pool({
        connectionString: parsedUrl.normalizedUrl,
        ssl: parsedUrl.useSsl ? { rejectUnauthorized: false } : false,
        ...baseOptions,
      });
    } else if (!rawUrl && hasHostCredentials()) {
      const host = process.env['SQL_HOST'] || process.env['PGHOST'];
      const useSsl = Boolean(
        host && !host.includes('localhost') && !host.includes('127.0.0.1') && process.env['PGHOST'],
      );
      global._postgresPool = new Pool({
        host,
        user: process.env['SQL_USER'] || process.env['PGUSER'],
        password: process.env['SQL_PASSWORD'] || process.env['PGPASSWORD'],
        database: process.env['SQL_DB_NAME'] || process.env['PGDATABASE'],
        ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
        ...baseOptions,
      });
    } else {
      // Safe inert pool so importing the module never crashes serverless startup (HTTP 500)
      global._postgresPool = new Pool({ ...baseOptions });
    }

    global._postgresPool.on('error', (err) => {
      // Cloud SQL / Neon scale-to-zero and network proxies routinely close idle clients;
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

export async function checkDatabaseConnection(): Promise<{ ok: boolean; error?: string }> {
  const issue = getDatabaseConfigurationIssue();
  if (issue) {
    return { ok: false, error: issue };
  }
  try {
    const client = await pool.connect();
    try {
      await client.query('SELECT 1');
      return { ok: true };
    } finally {
      client.release();
    }
  } catch (err) {
    return { ok: false, error: describeDatabaseError(err) };
  }
}

export async function ensureDatabaseSchema(): Promise<void> {
  const configIssue = getDatabaseConfigurationIssue();
  if (configIssue) {
    const err = new Error(configIssue);
    (err as { statusCode?: number }).statusCode = 503;
    throw err;
  }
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
        // Check if interior quota columns and interior_renders table exist; if missing (e.g. Neon upgrade), add safely
        const colCheck = await client.query<{ column_name: string }>(
          `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'payment_settings' AND column_name = 'interior_monthly_gen_limit'`,
        );
        const rendersCheck = await client.query<{ tbl: string | null }>(
          `SELECT to_regclass('public.interior_renders') AS tbl`,
        );
        if (colCheck.rows.length === 0 || !rendersCheck.rows[0]?.tbl) {
          try {
            await client.query(`
              ALTER TABLE users ADD COLUMN IF NOT EXISTS interior_access_status text NOT NULL DEFAULT 'bloqueado';
              ALTER TABLE users ADD COLUMN IF NOT EXISTS interior_payment_method text NOT NULL DEFAULT '';
              ALTER TABLE users ADD COLUMN IF NOT EXISTS interior_payment_confirmed_at timestamp;
              ALTER TABLE payment_settings ADD COLUMN IF NOT EXISTS interior_price_kz integer NOT NULL DEFAULT 1600;
              ALTER TABLE payment_settings ADD COLUMN IF NOT EXISTS interior_max_upload_kb integer NOT NULL DEFAULT 1024;
              ALTER TABLE payment_settings ADD COLUMN IF NOT EXISTS interior_storage_quota_mb integer NOT NULL DEFAULT 3;
              ALTER TABLE payment_settings ADD COLUMN IF NOT EXISTS interior_retention_days integer NOT NULL DEFAULT 30;
              ALTER TABLE payment_settings ADD COLUMN IF NOT EXISTS interior_monthly_gen_limit integer NOT NULL DEFAULT 20;
              CREATE TABLE IF NOT EXISTS interior_renders (
                id serial PRIMARY KEY,
                user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                room_name text NOT NULL DEFAULT 'Ambiente',
                dimensions_label text NOT NULL DEFAULT '',
                style_label text NOT NULL DEFAULT 'Moderno Quente',
                palette_label text NOT NULL DEFAULT 'Areia & Terracota',
                aspect_ratio text NOT NULL DEFAULT '16:9',
                edit_note text NOT NULL DEFAULT '',
                mime_type text NOT NULL DEFAULT 'image/webp',
                image_data_url text NOT NULL,
                size_bytes integer NOT NULL DEFAULT 0,
                created_at timestamp DEFAULT now() NOT NULL,
                expires_at timestamp NOT NULL
              );
              CREATE TABLE IF NOT EXISTS interior_generation_logs (
                id serial PRIMARY KEY,
                user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                room_name text NOT NULL DEFAULT 'Ambiente',
                created_at timestamp DEFAULT now() NOT NULL
              );
              CREATE INDEX IF NOT EXISTS idx_interior_renders_user_expires ON interior_renders(user_id, expires_at);
              CREATE INDEX IF NOT EXISTS idx_interior_gen_logs_user_created ON interior_generation_logs(user_id, created_at);
            `);
          } catch {
            // Least-privilege runtime role on Cloud SQL relies on Drizzle schema push
          }
        }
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
          interior_access_status text NOT NULL DEFAULT 'bloqueado',
          interior_payment_method text NOT NULL DEFAULT '',
          interior_payment_confirmed_at timestamp,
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
          interior_price_kz integer NOT NULL DEFAULT 1600,
          interior_max_upload_kb integer NOT NULL DEFAULT 1024,
          interior_storage_quota_mb integer NOT NULL DEFAULT 3,
          interior_retention_days integer NOT NULL DEFAULT 30,
          interior_monthly_gen_limit integer NOT NULL DEFAULT 20,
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
        CREATE TABLE IF NOT EXISTS interior_renders (
          id serial PRIMARY KEY,
          user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          room_name text NOT NULL DEFAULT 'Ambiente',
          dimensions_label text NOT NULL DEFAULT '',
          style_label text NOT NULL DEFAULT 'Moderno Quente',
          palette_label text NOT NULL DEFAULT 'Areia & Terracota',
          aspect_ratio text NOT NULL DEFAULT '16:9',
          edit_note text NOT NULL DEFAULT '',
          mime_type text NOT NULL DEFAULT 'image/webp',
          image_data_url text NOT NULL,
          size_bytes integer NOT NULL DEFAULT 0,
          created_at timestamp DEFAULT now() NOT NULL,
          expires_at timestamp NOT NULL
        );
        CREATE TABLE IF NOT EXISTS interior_generation_logs (
          id serial PRIMARY KEY,
          user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          room_name text NOT NULL DEFAULT 'Ambiente',
          created_at timestamp DEFAULT now() NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_interior_renders_user_expires ON interior_renders(user_id, expires_at);
        CREATE INDEX IF NOT EXISTS idx_interior_gen_logs_user_created ON interior_generation_logs(user_id, created_at);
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
