export interface InteriorQuotaLimits {
  maxUploadKb: number;
  storageQuotaMb: number;
  retentionDays: number;
  monthlyGenLimit: number;
}

export const DEFAULT_INTERIOR_QUOTA_LIMITS: InteriorQuotaLimits = {
  maxUploadKb: 1024, // 1 MB max upload per photo
  storageQuotaMb: 3, // 3 MB stored per user in DB
  retentionDays: 30, // Auto-delete stored images after 30 days
  monthlyGenLimit: 20, // 20 AI generations per month per user
};

export interface ParsedImageDataUrl {
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  base64: string;
  decodedBytes: number;
  storedBytes: number;
}

const DATA_URL_REGEX = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/i;

/**
 * Validates a data URL strictly against safe raster image MIME types
 * and returns both decoded binary byte size and UTF-8 stored byte size.
 */
export function parseImageDataUrl(raw: unknown): ParsedImageDataUrl | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = DATA_URL_REGEX.exec(trimmed);
  if (!match) return null;

  const mimeType = match[1].toLowerCase() as 'image/png' | 'image/jpeg' | 'image/webp';
  const base64 = match[2].replace(/\s+/g, '');
  if (!base64 || base64.length < 16) return null;

  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  const decodedBytes = Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
  const storedBytes = `data:${mimeType};base64,${base64}`.length;

  return {
    mimeType,
    base64,
    decodedBytes,
    storedBytes,
  };
}

export function isUploadWithinLimit(decodedBytes: number, maxUploadKb: number): boolean {
  const safeMaxKb = Math.max(50, Math.round(maxUploadKb));
  return decodedBytes > 0 && decodedBytes <= safeMaxKb * 1024;
}

export interface StorageQuotaEvaluation {
  usedBytes: number;
  quotaBytes: number;
  remainingBytes: number;
  percentUsed: number;
  canStore: boolean;
}

export function evaluateStorageQuota(
  usedBytes: number,
  quotaMb: number,
  incomingBytes = 0,
): StorageQuotaEvaluation {
  const safeQuotaMb = Math.max(1, quotaMb);
  const quotaBytes = safeQuotaMb * 1024 * 1024;
  const safeUsed = Math.max(0, Math.round(usedBytes));
  const safeIncoming = Math.max(0, Math.round(incomingBytes));
  const remainingBytes = Math.max(0, quotaBytes - safeUsed);
  const percentUsed = Math.min(100, Math.round((safeUsed / quotaBytes) * 100));
  const canStore = safeUsed + safeIncoming <= quotaBytes;

  return {
    usedBytes: safeUsed,
    quotaBytes,
    remainingBytes,
    percentUsed,
    canStore,
  };
}

export interface GenerationQuotaEvaluation {
  usedThisMonth: number;
  monthlyLimit: number;
  remaining: number;
  allowed: boolean;
  isUnlimited: boolean;
}

export function evaluateGenerationQuota(params: {
  role: string | null | undefined;
  usedThisMonth: number;
  monthlyLimit: number;
}): GenerationQuotaEvaluation {
  const isUnlimited = params.role === 'admin';
  const safeLimit = Math.max(1, Math.round(params.monthlyLimit));
  const safeUsed = Math.max(0, Math.round(params.usedThisMonth));
  const remaining = isUnlimited ? safeLimit : Math.max(0, safeLimit - safeUsed);
  const allowed = isUnlimited || safeUsed < safeLimit;

  return {
    usedThisMonth: safeUsed,
    monthlyLimit: safeLimit,
    remaining,
    allowed,
    isUnlimited,
  };
}

export function computeExpiresAt(createdAt: Date, retentionDays: number): Date {
  const safeDays = Math.max(1, Math.min(365, Math.round(retentionDays)));
  return new Date(createdAt.getTime() + safeDays * 24 * 60 * 60 * 1000);
}

export function daysUntilExpiry(expiresAt: Date | string, now = new Date()): number {
  const exp = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  if (Number.isNaN(exp.getTime())) return 0;
  const diffMs = exp.getTime() - now.getTime();
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
}

export function formatBytesPt(bytes: number): string {
  const safe = Math.max(0, Number.isFinite(bytes) ? bytes : 0);
  if (safe < 1024) return `${Math.round(safe)} B`;
  const kb = safe / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2).replace('.', ',')} MB`;
}
