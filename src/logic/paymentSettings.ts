import type { PlanTier } from './plans.ts';

export type PaymentMethod = 'multicaixa_express' | 'transferencia_iban' | 'referencia';

export const MAX_PAYMENT_METHODS = 20;

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  multicaixa_express: 'Multicaixa Express',
  transferencia_iban: 'Transferência Bancária (IBAN)',
  referencia: 'Pagamento por Referência',
};

export const PAYMENT_METHOD_SHORT_LABELS: Record<PaymentMethod, string> = {
  multicaixa_express: 'Multicaixa Express',
  transferencia_iban: 'Transferência (IBAN)',
  referencia: 'Referência',
};

export const PAYMENT_METHOD_SUBTITLES: Record<PaymentMethod, string> = {
  multicaixa_express: 'Pagamento rápido pelo telemóvel',
  transferencia_iban: 'Transferência bancária (24h outros bancos)',
  referencia: 'ATM ou Multicaixa Express',
};

export interface PaymentMethodItem {
  id: string;
  type: PaymentMethod;
  label: string;
  enabled: boolean;
  /** Express phone number | IBAN | Reference number */
  accountValue: string;
  /** Holder name (IBAN / optional Express) | Entity name (Referência) */
  holderName: string;
  /** Bank name (IBAN) | Entity code (Referência) | '' (Express) */
  bankOrEntity: string;
  /** Optional short note displayed to the client */
  instructions: string;
}

export interface PaymentSettings {
  planPriceKz: number;
  monthlyPlanPriceKz: number;
  monthlyPlanLimit: number;
  iban: string;
  ibanHolder: string;
  bankName: string;
  multicaixaExpressNumber: string;
  referenceEntityCode: string;
  referenceEntityName: string;
  referenceNumber: string;
  whatsappSupportNumber: string;
  paymentMethods?: PaymentMethodItem[];
}

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  planPriceKz: 3500,
  monthlyPlanPriceKz: 1000,
  monthlyPlanLimit: 10,
  iban: 'AO06 0040 0000 4829 1034 1015 8',
  ibanHolder: 'Habita Studio Angola, Lda',
  bankName: 'Banco BAI',
  multicaixaExpressNumber: '923 000 410',
  referenceEntityCode: '00348',
  referenceEntityName: 'HABITA STUDIO TECNOLOGIA LDA',
  referenceNumber: '840 192 305',
  whatsappSupportNumber: '+244 923 000 410',
};

function sanitizeLine(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizeMethodCompare(raw: string): string {
  return String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Returns true when a method's custom label only repeats the canonical payment
 * method title (e.g. "Multicaixa Express Principal" or "Referência Principal").
 */
export function isRedundantMethodLabel(type: PaymentMethod, label?: string | null): boolean {
  const norm = normalizeMethodCompare(label ?? '');
  if (!norm) return true;
  if (type === 'multicaixa_express') {
    return /^(multicaixa(\s+express)?|express)(\s+(principal|padrao|default))?$/.test(norm);
  }
  if (type === 'transferencia_iban') {
    return /^(transferencia(\s+bancaria)?(\s+iban)?|iban)(\s+(principal|padrao|default))?$/.test(norm);
  }
  return /^(pagamento\s+por\s+)?(referencia|ref)(\s+(principal|padrao|default))?$/.test(norm);
}

/**
 * Returns a clean display title for a payment method without redundant suffixes
 * like "Multicaixa Express Principal" or "Referência Principal".
 */
export function getCleanPaymentMethodLabel(type: PaymentMethod, label?: string | null): string {
  const clean = sanitizeLine(label ?? '', 80);
  if (!clean || isRedundantMethodLabel(type, clean)) {
    return PAYMENT_METHOD_SHORT_LABELS[type] ?? PAYMENT_METHOD_LABELS[type];
  }
  return clean;
}

function sanitizeMethodId(raw: unknown, fallback: string): string {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
  return cleaned.length >= 1 ? cleaned : fallback;
}

export function createPaymentMethodId(type: PaymentMethod): string {
  const prefix =
    type === 'multicaixa_express' ? 'mcx' : type === 'transferencia_iban' ? 'iban' : 'ref';
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function createEmptyPaymentMethodItem(
  type: PaymentMethod,
  existingCount = 1,
): PaymentMethodItem {
  const nextIndex = Math.max(1, existingCount + 1);
  if (type === 'multicaixa_express') {
    return {
      id: createPaymentMethodId(type),
      type,
      label: `Multicaixa Express ${nextIndex}`,
      enabled: true,
      accountValue: '',
      holderName: '',
      bankOrEntity: '',
      instructions: '',
    };
  }
  if (type === 'transferencia_iban') {
    return {
      id: createPaymentMethodId(type),
      type,
      label: `Conta Bancária ${nextIndex}`,
      enabled: true,
      accountValue: '',
      holderName: '',
      bankOrEntity: '',
      instructions: '',
    };
  }
  return {
    id: createPaymentMethodId(type),
    type,
    label: `Referência ${nextIndex}`,
    enabled: true,
    accountValue: '',
    holderName: '',
    bankOrEntity: '',
    instructions: '',
  };
}

export function createDefaultPaymentMethods(
  legacy: Pick<
    PaymentSettings,
    | 'multicaixaExpressNumber'
    | 'iban'
    | 'ibanHolder'
    | 'bankName'
    | 'referenceEntityCode'
    | 'referenceEntityName'
    | 'referenceNumber'
  > = DEFAULT_PAYMENT_SETTINGS,
): PaymentMethodItem[] {
  return [
    {
      id: 'mcx_default',
      type: 'multicaixa_express',
      label: 'Multicaixa Express',
      enabled: true,
      accountValue: sanitizeLine(legacy.multicaixaExpressNumber, 40),
      holderName: '',
      bankOrEntity: '',
      instructions: '',
    },
    {
      id: 'ref_default',
      type: 'referencia',
      label: 'Referência',
      enabled: true,
      accountValue: sanitizeLine(legacy.referenceNumber, 40),
      holderName: sanitizeLine(legacy.referenceEntityName, 140),
      bankOrEntity: sanitizeLine(legacy.referenceEntityCode, 32),
      instructions: '',
    },
    {
      id: 'iban_default',
      type: 'transferencia_iban',
      label: sanitizeLine(legacy.bankName, 80) || 'Transferência (IBAN)',
      enabled: true,
      accountValue: sanitizeLine(legacy.iban, 80),
      holderName: sanitizeLine(legacy.ibanHolder, 140),
      bankOrEntity: sanitizeLine(legacy.bankName, 100),
      instructions: '',
    },
  ];
}

export function normalizePaymentMethodItem(
  raw: unknown,
  index = 0,
): PaymentMethodItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!isValidPaymentMethod(r.type)) return null;
  const type = r.type;
  const fallbackId = `pm_${index + 1}`;
  const defaultLabel =
    type === 'multicaixa_express'
      ? `Multicaixa Express ${index + 1}`
      : type === 'transferencia_iban'
        ? sanitizeLine(r.bankOrEntity, 80) || `Banco ${index + 1}`
        : `Referência ${index + 1}`;

  const accountValue =
    type === 'multicaixa_express'
      ? sanitizeLine(r.accountValue, 40).replace(/[^\d+\s()-]/g, '')
      : type === 'referencia'
        ? sanitizeLine(r.accountValue, 40).replace(/[^\d\s-]/g, '')
        : sanitizeLine(r.accountValue, 80);

  const bankOrEntity =
    type === 'referencia'
      ? sanitizeLine(r.bankOrEntity, 32).replace(/[^\d\s-]/g, '')
      : type === 'transferencia_iban'
        ? sanitizeLine(r.bankOrEntity, 100)
        : '';

  return {
    id: sanitizeMethodId(r.id, fallbackId),
    type,
    label: sanitizeLine(r.label, 80) || defaultLabel,
    enabled: r.enabled !== false,
    accountValue,
    holderName: sanitizeLine(r.holderName, 140),
    bankOrEntity,
    instructions: sanitizeLine(r.instructions, 240),
  };
}

export function resolvePaymentMethodsList(settings: PaymentSettings): PaymentMethodItem[] {
  if (Array.isArray(settings.paymentMethods) && settings.paymentMethods.length > 0) {
    const usedIds = new Set<string>();
    const items: PaymentMethodItem[] = [];
    for (let i = 0; i < settings.paymentMethods.length && items.length < MAX_PAYMENT_METHODS; i += 1) {
      const normalized = normalizePaymentMethodItem(settings.paymentMethods[i], i);
      if (!normalized) continue;
      let id = normalized.id;
      let suffix = 2;
      while (usedIds.has(id)) {
        id = `${normalized.id.slice(0, 58)}_${suffix}`;
        suffix += 1;
      }
      usedIds.add(id);
      items.push({ ...normalized, id });
    }
    if (items.length > 0) return items;
  }
  return createDefaultPaymentMethods(settings);
}

export function getActivePaymentMethods(settings: PaymentSettings): PaymentMethodItem[] {
  const all = resolvePaymentMethodsList(settings);
  const enabled = all.filter((m) => m.enabled);
  return enabled.length > 0 ? enabled : all.slice(0, 1);
}

export function syncLegacyFieldsFromMethods(
  methods: PaymentMethodItem[],
  fallback: PaymentSettings = DEFAULT_PAYMENT_SETTINGS,
): Pick<
  PaymentSettings,
  | 'iban'
  | 'ibanHolder'
  | 'bankName'
  | 'multicaixaExpressNumber'
  | 'referenceEntityCode'
  | 'referenceEntityName'
  | 'referenceNumber'
> {
  const pickFirst = (type: PaymentMethod): PaymentMethodItem | undefined =>
    methods.find((m) => m.type === type && m.enabled) ?? methods.find((m) => m.type === type);

  const mcx = pickFirst('multicaixa_express');
  const ibanItem = pickFirst('transferencia_iban');
  const ref = pickFirst('referencia');

  return {
    multicaixaExpressNumber: sanitizeLine(mcx?.accountValue || fallback.multicaixaExpressNumber, 40),
    iban: sanitizeLine(ibanItem?.accountValue || fallback.iban, 80),
    ibanHolder: sanitizeLine(ibanItem?.holderName || fallback.ibanHolder, 140),
    bankName: sanitizeLine(ibanItem?.bankOrEntity || fallback.bankName, 100),
    referenceEntityCode: sanitizeLine(ref?.bankOrEntity || fallback.referenceEntityCode, 32),
    referenceEntityName: sanitizeLine(ref?.holderName || fallback.referenceEntityName, 140),
    referenceNumber: sanitizeLine(ref?.accountValue || fallback.referenceNumber, 40),
  };
}

export function normalizeWhatsAppDigits(raw: string): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  // If user saved a 9-digit Angolan mobile number (e.g. 923000410), prefix country code 244
  if (digits.length === 9 && digits.startsWith('9')) {
    return `244${digits}`;
  }
  return digits;
}

export function buildWhatsAppPaymentMessage(params: {
  displayName: string;
  phone: string;
  email: string;
  method: PaymentMethod;
  planPriceKz: number;
  planTier?: PlanTier;
  isUpgrade?: boolean;
  monthlyPlanLimit?: number;
  referenceEntityName?: string;
  selectedMethodItem?: PaymentMethodItem | null;
}): string {
  const formattedPrice = `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(
    Math.round(params.planPriceKz),
  )} Kz`;
  const item = params.selectedMethodItem ?? null;
  const methodLabel = PAYMENT_METHOD_LABELS[params.method];
  let methodDetailLine = methodLabel;
  if (item) {
    const cleanLabel = sanitizeLine(item.label, 80);
    const cleanAccount = sanitizeLine(item.accountValue, 64);
    const cleanBankOrEntity = sanitizeLine(item.bankOrEntity, 80);
    if (item.type === 'multicaixa_express') {
      const extraLabel = !isRedundantMethodLabel(item.type, cleanLabel) ? ` — ${cleanLabel}` : '';
      methodDetailLine = cleanAccount
        ? `${methodLabel}${extraLabel} (${cleanAccount})`
        : `${methodLabel}${extraLabel}`;
    } else if (item.type === 'transferencia_iban') {
      const bank =
        cleanBankOrEntity || (!isRedundantMethodLabel(item.type, cleanLabel) ? cleanLabel : '');
      const extraBank = bank && !isRedundantMethodLabel(item.type, bank) ? ` — ${bank}` : '';
      methodDetailLine = cleanAccount
        ? `${methodLabel}${extraBank} (${cleanAccount})`
        : `${methodLabel}${extraBank}`;
    } else {
      const extraLabel = !isRedundantMethodLabel(item.type, cleanLabel) ? ` — ${cleanLabel}` : '';
      const refParts = [
        cleanBankOrEntity ? `Ent. ${cleanBankOrEntity}` : '',
        cleanAccount ? `Ref. ${cleanAccount}` : '',
      ].filter(Boolean);
      methodDetailLine =
        refParts.length > 0
          ? `${methodLabel}${extraLabel} (${refParts.join(' · ')})`
          : `${methodLabel}${extraLabel}`;
    }
  }

  const tier: PlanTier = params.planTier === 'mensal_1000' ? 'mensal_1000' : 'vitalicio_3500';
  const limit = Math.max(1, Math.round(Number(params.monthlyPlanLimit) || 10));
  const planLine = params.isUpgrade
    ? 'Upgrade: Plano Vitalício (diferença do Mensal)'
    : tier === 'mensal_1000'
      ? `Plano Mensal (1 mês · até ${limit} plantas)`
      : 'Plano Vitalício (ilimitado · pagamento único)';
  const valueLine =
    tier === 'mensal_1000' && !params.isUpgrade
      ? `Valor: ${formattedPrice} (assinatura mensal)`
      : `Valor: ${formattedPrice}`;

  const lines = [
    params.isUpgrade
      ? 'Olá, Habita Studio! Segue o comprovativo da diferença de upgrade:'
      : 'Olá, Habita Studio! Segue o comprovativo do meu pagamento:',
    '',
    `Nome: ${sanitizeLine(params.displayName, 120)}`,
    `Tel: ${sanitizeLine(params.phone, 40)}`,
    `E-mail: ${sanitizeLine(params.email, 160)}`,
    planLine,
    `Método: ${methodDetailLine}`,
    valueLine,
  ];
  const confirmedEntityName =
    params.method === 'referencia'
      ? sanitizeLine(item?.holderName || params.referenceEntityName || '', 120)
      : '';
  if (confirmedEntityName) {
    lines.push(`Entidade: ${confirmedEntityName}`);
  }
  lines.push('', 'Pode confirmar e ativar a minha conta?');
  return lines.join('\n');
}

export function buildWhatsAppPaymentUrl(
  supportPhone: string,
  message: string,
): string {
  const digits = normalizeWhatsAppDigits(supportPhone);
  const safeDigits = digits.length >= 9 ? digits : '244923000410';
  return `https://wa.me/${safeDigits}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppDirectChatUrl(phone: string, prefill?: string): string {
  const digits = normalizeWhatsAppDigits(phone);
  if (digits.length < 9) return '';
  if (!prefill) return `https://wa.me/${digits}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(prefill)}`;
}

export function isValidPaymentMethod(value: unknown): value is PaymentMethod {
  return (
    value === 'multicaixa_express' ||
    value === 'transferencia_iban' ||
    value === 'referencia'
  );
}

export function sanitizePaymentMethodsList(raw: unknown): {
  valid: boolean;
  items: PaymentMethodItem[];
  error?: string;
} {
  if (!Array.isArray(raw) || raw.length === 0) {
    return {
      valid: false,
      items: [],
      error: 'Adicione pelo menos um método de pagamento.',
    };
  }
  if (raw.length > MAX_PAYMENT_METHODS) {
    return {
      valid: false,
      items: [],
      error: `É permitido no máximo ${MAX_PAYMENT_METHODS} métodos de pagamento.`,
    };
  }

  const usedIds = new Set<string>();
  const items: PaymentMethodItem[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const normalized = normalizePaymentMethodItem(raw[i], i);
    if (!normalized) {
      return {
        valid: false,
        items: [],
        error: `O método #${i + 1} tem um tipo inválido.`,
      };
    }

    let id = normalized.id;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${normalized.id.slice(0, 58)}_${suffix}`;
      suffix += 1;
    }
    usedIds.add(id);
    const item = { ...normalized, id };

    if (item.label.length < 2) {
      return {
        valid: false,
        items: [],
        error: `Informe um nome/identificação para o método #${i + 1}.`,
      };
    }

    if (item.enabled) {
      if (item.type === 'multicaixa_express') {
        if (item.accountValue.replace(/\D/g, '').length < 6) {
          return {
            valid: false,
            items: [],
            error: `Informe um número Multicaixa Express válido em "${item.label}".`,
          };
        }
      } else if (item.type === 'transferencia_iban') {
        if (item.accountValue.length < 10) {
          return {
            valid: false,
            items: [],
            error: `Informe um IBAN válido (mín. 10 caracteres) em "${item.label}".`,
          };
        }
        if (item.holderName.length < 3) {
          return {
            valid: false,
            items: [],
            error: `Informe o titular da conta em "${item.label}".`,
          };
        }
        if (item.bankOrEntity.length < 2) {
          return {
            valid: false,
            items: [],
            error: `Informe o nome do banco em "${item.label}".`,
          };
        }
      } else if (item.type === 'referencia') {
        if (item.bankOrEntity.replace(/\D/g, '').length < 3) {
          return {
            valid: false,
            items: [],
            error: `Informe o código da Entidade em "${item.label}".`,
          };
        }
        if (item.accountValue.replace(/\D/g, '').length < 4) {
          return {
            valid: false,
            items: [],
            error: `Informe o número da Referência em "${item.label}".`,
          };
        }
        if (item.holderName.length < 3) {
          return {
            valid: false,
            items: [],
            error: `Informe o Nome da Entidade em "${item.label}".`,
          };
        }
      }
    }

    items.push(item);
  }

  if (!items.some((m) => m.enabled)) {
    return {
      valid: false,
      items,
      error: 'Mantenha pelo menos um método de pagamento ativo.',
    };
  }

  return { valid: true, items };
}

export function sanitizePaymentSettingsInput(
  raw: Partial<Record<keyof PaymentSettings, unknown>>,
): {
  valid: boolean;
  data: PaymentSettings;
  errors: Partial<Record<keyof PaymentSettings, string>>;
} {
  const errors: Partial<Record<keyof PaymentSettings, string>> = {};

  const parsedPrice = Number(raw.planPriceKz);
  const planPriceKz =
    Number.isFinite(parsedPrice) && parsedPrice >= 500 && parsedPrice <= 10_000_000
      ? Math.round(parsedPrice)
      : DEFAULT_PAYMENT_SETTINGS.planPriceKz;

  if (!Number.isFinite(parsedPrice) || parsedPrice < 500 || parsedPrice > 10_000_000) {
    errors.planPriceKz = 'Informe um valor entre 500 Kz e 10.000.000 Kz para o Plano Vitalício.';
  }

  const hasMonthlyPrice = raw.monthlyPlanPriceKz !== undefined;
  const parsedMonthlyPrice = hasMonthlyPrice
    ? Number(raw.monthlyPlanPriceKz)
    : DEFAULT_PAYMENT_SETTINGS.monthlyPlanPriceKz;
  const monthlyPlanPriceKz =
    Number.isFinite(parsedMonthlyPrice) &&
    parsedMonthlyPrice >= 200 &&
    parsedMonthlyPrice <= 10_000_000
      ? Math.round(parsedMonthlyPrice)
      : DEFAULT_PAYMENT_SETTINGS.monthlyPlanPriceKz;

  if (
    hasMonthlyPrice &&
    (!Number.isFinite(parsedMonthlyPrice) ||
      parsedMonthlyPrice < 200 ||
      parsedMonthlyPrice > 10_000_000)
  ) {
    errors.monthlyPlanPriceKz = 'Informe um valor entre 200 Kz e 10.000.000 Kz para o Plano Mensal.';
  }

  const hasMonthlyLimit = raw.monthlyPlanLimit !== undefined;
  const parsedMonthlyLimit = hasMonthlyLimit
    ? Number(raw.monthlyPlanLimit)
    : DEFAULT_PAYMENT_SETTINGS.monthlyPlanLimit;
  const monthlyPlanLimit =
    Number.isFinite(parsedMonthlyLimit) &&
    parsedMonthlyLimit >= 1 &&
    parsedMonthlyLimit <= 1000
      ? Math.round(parsedMonthlyLimit)
      : DEFAULT_PAYMENT_SETTINGS.monthlyPlanLimit;

  if (
    hasMonthlyLimit &&
    (!Number.isFinite(parsedMonthlyLimit) || parsedMonthlyLimit < 1 || parsedMonthlyLimit > 1000)
  ) {
    errors.monthlyPlanLimit = 'O limite mensal de plantas deve estar entre 1 e 1000.';
  }

  const whatsappSupportNumber = sanitizeLine(raw.whatsappSupportNumber, 40).replace(
    /[^\d+\s()-]/g,
    '',
  );
  if (whatsappSupportNumber.replace(/\D/g, '').length < 9) {
    errors.whatsappSupportNumber =
      'Informe o número de WhatsApp/Suporte com indicativo (ex.: +244 923 000 410).';
  }

  const hasDynamicList = Array.isArray(raw.paymentMethods);
  if (hasDynamicList) {
    const listCheck = sanitizePaymentMethodsList(raw.paymentMethods);
    if (!listCheck.valid) {
      errors.paymentMethods = listCheck.error ?? 'Verifique os métodos de pagamento.';
    }
    const fallbackLegacy: PaymentSettings = {
      ...DEFAULT_PAYMENT_SETTINGS,
      iban: sanitizeLine(raw.iban, 80) || DEFAULT_PAYMENT_SETTINGS.iban,
      ibanHolder: sanitizeLine(raw.ibanHolder, 140) || DEFAULT_PAYMENT_SETTINGS.ibanHolder,
      bankName: sanitizeLine(raw.bankName, 100) || DEFAULT_PAYMENT_SETTINGS.bankName,
      multicaixaExpressNumber:
        sanitizeLine(raw.multicaixaExpressNumber, 40) ||
        DEFAULT_PAYMENT_SETTINGS.multicaixaExpressNumber,
      referenceEntityCode:
        sanitizeLine(raw.referenceEntityCode, 32) || DEFAULT_PAYMENT_SETTINGS.referenceEntityCode,
      referenceEntityName:
        sanitizeLine(raw.referenceEntityName, 140) || DEFAULT_PAYMENT_SETTINGS.referenceEntityName,
      referenceNumber:
        sanitizeLine(raw.referenceNumber, 40) || DEFAULT_PAYMENT_SETTINGS.referenceNumber,
    };
    const syncedLegacy = syncLegacyFieldsFromMethods(listCheck.items, fallbackLegacy);
    return {
      valid: Object.keys(errors).length === 0,
      data: {
        planPriceKz,
        monthlyPlanPriceKz,
        monthlyPlanLimit,
        ...syncedLegacy,
        whatsappSupportNumber,
        paymentMethods: listCheck.items,
      },
      errors,
    };
  }

  const iban = sanitizeLine(raw.iban, 64);
  const ibanHolder = sanitizeLine(raw.ibanHolder, 120);
  const bankName = sanitizeLine(raw.bankName, 80);
  const multicaixaExpressNumber = sanitizeLine(raw.multicaixaExpressNumber, 40).replace(
    /[^\d+\s()-]/g,
    '',
  );
  const referenceEntityCode = sanitizeLine(raw.referenceEntityCode, 24).replace(/[^\d\s-]/g, '');
  const referenceEntityName = sanitizeLine(raw.referenceEntityName, 120);
  const referenceNumber = sanitizeLine(raw.referenceNumber, 40).replace(/[^\d\s-]/g, '');

  if (iban.length < 10) {
    errors.iban = 'Informe um IBAN válido (mínimo 10 caracteres).';
  }
  if (ibanHolder.length < 3) {
    errors.ibanHolder = 'Informe o nome do titular da conta.';
  }
  if (bankName.length < 2) {
    errors.bankName = 'Informe o nome do banco.';
  }
  if (multicaixaExpressNumber.replace(/\D/g, '').length < 6) {
    errors.multicaixaExpressNumber = 'Informe o número Multicaixa Express (apenas dígitos).';
  }
  if (referenceEntityCode.replace(/\D/g, '').length < 3) {
    errors.referenceEntityCode = 'Informe o código da Entidade (ex.: 00348).';
  }
  if (referenceEntityName.length < 3) {
    errors.referenceEntityName = 'Informe o Nome da Entidade para confirmação do usuário.';
  }
  if (referenceNumber.replace(/\D/g, '').length < 4) {
    errors.referenceNumber = 'Informe o número da Referência de pagamento.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    data: {
      planPriceKz,
      monthlyPlanPriceKz,
      monthlyPlanLimit,
      iban,
      ibanHolder,
      bankName,
      multicaixaExpressNumber,
      referenceEntityCode,
      referenceEntityName,
      referenceNumber,
      whatsappSupportNumber,
    },
    errors,
  };
}
