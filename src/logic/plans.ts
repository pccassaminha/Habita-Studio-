export type PlanTier = 'mensal_1000' | 'vitalicio_3500';

export const PLAN_DEFAULTS = {
  mensalPriceKz: 1000,
  mensalLimit: 10,
  mensalDurationDays: 30,
  vitalicioPriceKz: 3500,
  monthlyPriceKz: 1000,
  monthlyLimit: 10,
  lifetimePriceKz: 3500,
} as const;

export function formatShortPlanDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '—';
  try {
    return new Intl.DateTimeFormat('pt-PT', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(ts));
  } catch {
    return iso.slice(0, 10);
  }
}

export interface PlanPricingConfig {
  planPriceKz: number;
  monthlyPlanPriceKz: number;
  monthlyPlanLimit: number;
}

export interface PlanQuotaStatus {
  planTier: PlanTier;
  isAdmin: boolean;
  isLifetime: boolean;
  isUnlimited: boolean;
  isExpired: boolean;
  used: number;
  limit: number | null;
  remaining: number | null;
  limitReached: boolean;
  canGenerate: boolean;
  daysRemaining: number | null;
  expiresAt: string | null;
  reasonIfBlocked: 'expired' | 'limit_reached' | 'not_approved' | null;
}

export interface PlanDisplayMeta {
  tier: PlanTier;
  title: string;
  shortLabel: string;
  priceKz: number;
  periodLabel: string;
  badge: string;
  summary: string;
  features: string[];
  highlighted: boolean;
}

export function isValidPlanTier(value: unknown): value is PlanTier {
  return value === 'mensal_1000' || value === 'vitalicio_3500';
}

export function resolveEffectivePlanTier(
  rawPlanTier: unknown,
  approvalStatus?: string | null,
): PlanTier {
  if (isValidPlanTier(rawPlanTier)) return rawPlanTier;
  // Grandfathered accounts approved prior to the 1.000 Kz monthly tier keep lifetime access
  if (approvalStatus === 'aprovado') return 'vitalicio_3500';
  return 'mensal_1000';
}

export function computePlanExpiresAtIso(
  planTier: PlanTier,
  fromDate: Date = new Date(),
  durationDays: number = PLAN_DEFAULTS.mensalDurationDays,
): string | null {
  if (planTier === 'vitalicio_3500') return null;
  const safeDays = Math.max(1, Math.min(365, Math.round(durationDays)));
  return new Date(fromDate.getTime() + safeDays * 86_400_000).toISOString();
}

export function isPlanExpired(params: {
  role?: string | null;
  approvalStatus?: string | null;
  planTier?: unknown;
  planExpiresAt?: string | null;
  now?: Date;
}): boolean {
  if (params.role === 'admin') return false;
  if (params.approvalStatus !== 'aprovado') return false;
  const tier = resolveEffectivePlanTier(params.planTier, params.approvalStatus);
  if (tier === 'vitalicio_3500') return false;
  if (!params.planExpiresAt) return false;
  const expiresMs = Date.parse(params.planExpiresAt);
  if (!Number.isFinite(expiresMs)) return false;
  const nowMs = (params.now ?? new Date()).getTime();
  return expiresMs <= nowMs;
}

export function getPlanQuotaStatus(params: {
  role?: string | null;
  approvalStatus?: string | null;
  planTier?: unknown;
  planExpiresAt?: string | null;
  generationsUsed?: number | null;
  monthlyLimit?: number;
  now?: Date;
}): PlanQuotaStatus {
  const isAdmin = params.role === 'admin';
  const tier = resolveEffectivePlanTier(params.planTier, params.approvalStatus);
  const used = Math.max(0, Math.round(Number(params.generationsUsed) || 0));
  const configuredLimit = Math.max(
    1,
    Math.min(1000, Math.round(Number(params.monthlyLimit) || PLAN_DEFAULTS.mensalLimit)),
  );
  const now = params.now ?? new Date();

  if (isAdmin) {
    return {
      planTier: 'vitalicio_3500',
      isAdmin: true,
      isLifetime: true,
      isUnlimited: true,
      isExpired: false,
      used,
      limit: null,
      remaining: null,
      limitReached: false,
      canGenerate: true,
      daysRemaining: null,
      expiresAt: null,
      reasonIfBlocked: null,
    };
  }

  const isLifetime = tier === 'vitalicio_3500';
  const isExpired = isPlanExpired({
    role: params.role,
    approvalStatus: params.approvalStatus,
    planTier: tier,
    planExpiresAt: params.planExpiresAt,
    now,
  });

  let daysRemaining: number | null = null;
  if (!isLifetime && params.planExpiresAt) {
    const expiresMs = Date.parse(params.planExpiresAt);
    if (Number.isFinite(expiresMs)) {
      const diff = expiresMs - now.getTime();
      daysRemaining = diff > 0 ? Math.ceil(diff / 86_400_000) : 0;
    }
  }

  if (params.approvalStatus !== 'aprovado') {
    return {
      planTier: tier,
      isAdmin: false,
      isLifetime,
      isUnlimited: isLifetime,
      isExpired: false,
      used,
      limit: isLifetime ? null : configuredLimit,
      remaining: isLifetime ? null : Math.max(0, configuredLimit - used),
      limitReached: !isLifetime && used >= configuredLimit,
      canGenerate: false,
      daysRemaining,
      expiresAt: params.planExpiresAt ?? null,
      reasonIfBlocked: 'not_approved',
    };
  }

  if (isLifetime) {
    return {
      planTier: 'vitalicio_3500',
      isAdmin: false,
      isLifetime: true,
      isUnlimited: true,
      isExpired: false,
      used,
      limit: null,
      remaining: null,
      limitReached: false,
      canGenerate: true,
      daysRemaining: null,
      expiresAt: null,
      reasonIfBlocked: null,
    };
  }

  const remaining = Math.max(0, configuredLimit - used);
  const limitReached = used >= configuredLimit;
  const reasonIfBlocked = isExpired
    ? 'expired'
    : limitReached
      ? 'limit_reached'
      : null;

  return {
    planTier: 'mensal_1000',
    isAdmin: false,
    isLifetime: false,
    isUnlimited: false,
    isExpired,
    used,
    limit: configuredLimit,
    remaining,
    limitReached,
    canGenerate: !isExpired && !limitReached,
    daysRemaining,
    expiresAt: params.planExpiresAt ?? null,
    reasonIfBlocked,
  };
}

export function getPlanPriceForTier(
  tier: PlanTier,
  pricing: Partial<PlanPricingConfig>,
): number {
  if (tier === 'mensal_1000') {
    const p = Number(pricing.monthlyPlanPriceKz);
    return Number.isFinite(p) && p >= 0 ? Math.round(p) : PLAN_DEFAULTS.mensalPriceKz;
  }
  const p = Number(pricing.planPriceKz);
  return Number.isFinite(p) && p >= 0 ? Math.round(p) : PLAN_DEFAULTS.vitalicioPriceKz;
}

export function getPlanDisplayMeta(
  tier: PlanTier,
  pricing: Partial<PlanPricingConfig> = {},
): PlanDisplayMeta {
  const limit = Math.max(
    1,
    Math.min(1000, Math.round(Number(pricing.monthlyPlanLimit) || PLAN_DEFAULTS.mensalLimit)),
  );
  const mensalPrice = getPlanPriceForTier('mensal_1000', pricing);
  const vitalicioPrice = getPlanPriceForTier('vitalicio_3500', pricing);

  if (tier === 'mensal_1000') {
    return {
      tier: 'mensal_1000',
      title: 'Plano Mensal',
      shortLabel: 'Mensal (30 dias)',
      priceKz: mensalPrice,
      periodLabel: 'por mês (30 dias)',
      badge: `Máximo ${limit} plantas`,
      summary: `Plano limitado: acesso por 30 dias restrito a no máximo ${limit} plantas (gerações, edições e downloads).`,
      features: [
        `Estritamente limitado a ${limit} plantas (maquetes)`,
        'Máximo de 10 gerações/downloads no mês',
        'Validade de 30 dias (requer nova renovação)',
        'Ideal para testes ou projetos pontuais',
      ],
      highlighted: false,
    };
  }

  return {
    tier: 'vitalicio_3500',
    title: 'Plano Vitalício',
    shortLabel: 'Vitalício · Ilimitado',
    priceKz: vitalicioPrice,
    periodLabel: 'pagamento único · sem validade',
    badge: 'Acesso Completo · Ilimitado',
    summary: 'Acesso total e irrestrito a todas as plantas, maquetes, recursos e downloads sem limites e para sempre.',
    features: [
      'Acesso completo a todas as plantas e maquetes sem restrições',
      'Gerações, edições e downloads 100% ilimitados',
      'Pagamento único sem mensalidades',
      'Todos os recursos premium (3D XR, Elétrico, PDF A3, Google Drive)',
    ],
    highlighted: true,
  };
}
