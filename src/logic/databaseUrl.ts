export type DatabaseUrlParseResult =
  | {
      ok: true;
      normalizedUrl: string;
      useSsl: boolean;
    }
  | {
      ok: false;
      reason: 'empty' | 'neon_api_key' | 'invalid_scheme' | 'invalid_url';
      userMessage: string;
    };

/**
 * Sanitizes and validates a PostgreSQL connection string (Neon, Supabase, Cloud SQL, etc.).
 * - Strips accidental `psql '...'` wrappers and surrounding quotes from Neon's Connect modal.
 * - Detects mistakenly pasted Neon API keys (`napi_...`) and returns clear guidance.
 * - Strips `channel_binding` query param that can break Node `pg` TLS handshakes on serverless.
 */
export function parseDatabaseUrlInput(rawInput: string | undefined | null): DatabaseUrlParseResult {
  let cleaned = String(rawInput ?? '').trim();
  if (!cleaned) {
    return {
      ok: false,
      reason: 'empty',
      userMessage:
        'Banco de dados não configurado. Adicione a variável DATABASE_URL (Connection String do Neon começando por postgresql://...) nas variáveis de ambiente.',
    };
  }

  // Handle accidental copy-paste of `psql 'postgresql://...'` or `DATABASE_URL="postgresql://..."`
  if (/^DATABASE_URL\s*=/i.test(cleaned)) {
    cleaned = cleaned.replace(/^DATABASE_URL\s*=/i, '').trim();
  }
  if (/^psql\s+/i.test(cleaned)) {
    cleaned = cleaned.replace(/^psql\s+/i, '').trim();
  }

  // Strip surrounding single or double quotes
  if (
    (cleaned.startsWith("'") && cleaned.endsWith("'")) ||
    (cleaned.startsWith('"') && cleaned.endsWith('"'))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  if (/^napi_[a-zA-Z0-9_-]+/i.test(cleaned)) {
    return {
      ok: false,
      reason: 'neon_api_key',
      userMessage:
        'Você colocou uma API Key do Neon (napi_...) em DATABASE_URL. Este app não usa a API Key do Neon — precisa da Connection String PostgreSQL (postgresql://...). No painel do Neon, clique em "Connect" e copie a Connection string.',
    };
  }

  if (!/^postgres(?:ql)?:\/\//i.test(cleaned)) {
    return {
      ok: false,
      reason: 'invalid_scheme',
      userMessage:
        'DATABASE_URL inválida: precisa começar com postgresql:// ou postgres://. No painel do Neon, clique em "Connect" e copie a Connection string (não a API Key).',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return {
      ok: false,
      reason: 'invalid_url',
      userMessage:
        'DATABASE_URL com formato inválido. Copie novamente a Connection String completa clicando em "Connect" no painel do Neon (sem espaços extras).',
    };
  }

  if (!parsed.hostname) {
    return {
      ok: false,
      reason: 'invalid_url',
      userMessage:
        'DATABASE_URL sem endereço de servidor válido. Copie a Connection String completa clicando em "Connect" no painel do Neon.',
    };
  }

  // Remove channel_binding param which can trigger TLS/SASL failures on some serverless Node builds
  parsed.searchParams.delete('channel_binding');

  const hostLower = parsed.hostname.toLowerCase();
  const sslMode = (parsed.searchParams.get('sslmode') ?? '').toLowerCase();
  const useSsl =
    sslMode !== 'disable' && hostLower !== 'localhost' && hostLower !== '127.0.0.1';

  return {
    ok: true,
    normalizedUrl: parsed.toString(),
    useSsl,
  };
}

/**
 * Translates low-level PostgreSQL / network errors into safe, actionable Portuguese messages
 * without ever leaking passwords, connection strings, or internal stack traces.
 */
export function describeDatabaseError(error: unknown, fallback = 'Erro ao ligar ao banco de dados.'): string {
  const errObj =
    error && typeof error === 'object'
      ? (error as { code?: string; message?: string; cause?: unknown })
      : null;
  const causeObj =
    errObj?.cause && typeof errObj.cause === 'object'
      ? (errObj.cause as { code?: string; message?: string })
      : null;

  const code = String(errObj?.code ?? causeObj?.code ?? '');
  const msg = `${errObj?.message ?? ''} ${causeObj?.message ?? ''}`.toLowerCase();

  if (code === '28P01' || msg.includes('password authentication failed')) {
    return 'Falha de autenticação no banco PostgreSQL (senha ou usuário incorreto na DATABASE_URL). Copie novamente a Connection String no botão "Connect" do Neon.';
  }
  if (code === '3D000' || msg.includes('does not exist')) {
    if (msg.includes('database')) {
      return 'O banco especificado na DATABASE_URL não existe no Neon. Verifique a Connection String no botão "Connect" do Neon.';
    }
    if (msg.includes('relation') || msg.includes('column')) {
      return 'A estrutura das tabelas do banco está desatualizada. Recarregue a página ou redeploy o servidor para concluir a migração automática.';
    }
  }
  if (code === 'ENOTFOUND' || msg.includes('getaddrinfo enotfound')) {
    return 'Não foi possível encontrar o servidor do banco de dados (DATABASE_URL com endereço inválido). Confirme a Connection String do Neon nas variáveis de ambiente.';
  }
  if (code === 'ECONNREFUSED' || msg.includes('econnrefused')) {
    return 'Conexão recusada pelo banco de dados. Verifique se DATABASE_URL está configurada corretamente no servidor (não localhost).';
  }
  if (code === 'ETIMEDOUT' || msg.includes('timeout')) {
    return 'Tempo limite esgotado ao ligar ao banco Neon. Aguarde alguns segundos (o Neon pode estar acordando do modo de espera) e tente novamente.';
  }
  if (msg.includes('ssl') || msg.includes('certificate') || msg.includes('channel_binding')) {
    return 'Erro de ligação segura (SSL) com o PostgreSQL. Verifique se a DATABASE_URL do Neon termina com ?sslmode=require.';
  }
  return fallback;
}
