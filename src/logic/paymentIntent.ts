import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_SHORT_LABELS,
  isRedundantMethodLabel,
  isValidPaymentMethod,
  type PaymentMethod,
  type PaymentMethodItem,
} from './paymentSettings.ts';

export type PaymentIntentAction = 'select' | 'copy' | 'confirm';

export type PaymentMethodSignalSource = 'confirmed' | 'copied' | 'selected' | 'unknown';

export interface CapturedPaymentMethodInfo {
  hasMethod: boolean;
  method: PaymentMethod | null;
  methodLabel: string;
  detailLabel: string;
  source: PaymentMethodSignalSource;
  isEstimated: boolean;
  badgeText: string;
  shortSummary: string;
  tooltip: string;
}

const SIG_PREFIX = 'SIG|';
const MAX_REF_LENGTH = 120;

const ACTION_RANK: Record<PaymentMethodSignalSource, number> = {
  unknown: 0,
  selected: 1,
  copied: 2,
  confirmed: 3,
};

const INTENT_TO_SOURCE: Record<PaymentIntentAction, PaymentMethodSignalSource> = {
  select: 'selected',
  copy: 'copied',
  confirm: 'confirmed',
};

function sanitizePipeFree(raw: string, maxLen: number): string {
  return String(raw ?? '')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Builds a concise human-readable descriptor identifying WHICH specific
 * Express number, IBAN account/bank, or Reference entity the client interacted with.
 */
export function buildPaymentMethodDescriptor(
  method: PaymentMethod,
  item?: Partial<PaymentMethodItem> | null,
): string {
  if (!item) {
    return PAYMENT_METHOD_SHORT_LABELS[method] ?? PAYMENT_METHOD_LABELS[method] ?? method;
  }

  const label = sanitizePipeFree(item.label ?? '', 42);
  const bankOrEntity = sanitizePipeFree(item.bankOrEntity ?? '', 30);
  const accountValue = sanitizePipeFree(item.accountValue ?? '', 36);

  if (method === 'multicaixa_express') {
    const distinctLabel = !isRedundantMethodLabel(method, label) ? label : '';
    if (accountValue) {
      return distinctLabel && !distinctLabel.toLowerCase().includes(accountValue.toLowerCase())
        ? `${distinctLabel} (${accountValue})`
        : accountValue;
    }
    return distinctLabel;
  }

  if (method === 'transferencia_iban') {
    const tail = accountValue.replace(/\s+/g, '').slice(-4);
    const distinctLabel = !isRedundantMethodLabel(method, label) ? label : '';
    const distinctBank = !isRedundantMethodLabel(method, bankOrEntity) ? bankOrEntity : '';
    const base = distinctLabel || distinctBank;
    if (base) {
      if (distinctBank && !base.toLowerCase().includes(distinctBank.toLowerCase())) {
        return tail ? `${base} · ${distinctBank} (…${tail})` : `${base} · ${distinctBank}`;
      }
      return tail && !base.includes(tail) ? `${base} (…${tail})` : base;
    }
    return tail ? `(…${tail})` : '';
  }

  // referencia
  const distinctRefLabel = !isRedundantMethodLabel(method, label) ? label : '';
  if (bankOrEntity) {
    return distinctRefLabel && !distinctRefLabel.includes(bankOrEntity)
      ? `${distinctRefLabel} (Ent. ${bankOrEntity})`
      : `Ent. ${bankOrEntity}`;
  }
  return distinctRefLabel;
}

function cleanMethodDetailForDisplay(method: PaymentMethod, rawDetail: string): string {
  const detail = sanitizePipeFree(rawDetail, 72);
  if (!detail) return '';
  if (isRedundantMethodLabel(method, detail)) return '';

  let cleaned = detail;
  if (method === 'multicaixa_express') {
    const m = cleaned.match(
      /^(?:multicaixa(?:\s+express)?|express)(?:\s+(?:principal|padr[aã]o|default))?(?:\s*[-·:]\s*|\s+)(.+)$/i,
    );
    if (m && m[1]) {
      const rest = m[1].trim();
      // Strip the redundant prefix when what remains is a phone/number or parenthesized detail
      if (/^[(\d+]/.test(rest)) {
        cleaned = rest;
      }
    }
  } else if (method === 'referencia') {
    const m = cleaned.match(
      /^(?:pagamento\s+por\s+)?(?:refer[eê]ncia|ref\.?)(?:\s+(?:principal|padr[aã]o|default))?(?:\s*[-·:]\s*|\s+)(.+)$/i,
    );
    if (m && m[1]) {
      const rest = m[1].trim();
      if (/^(?:\(|ent\.?\b|\d)/i.test(rest)) {
        cleaned = rest;
      }
    }
  } else if (method === 'transferencia_iban') {
    const m = cleaned.match(
      /^(?:transfer[eê]ncia(?:\s+banc[aá]ria)?(?:\s*\(iban\))?|iban)(?:\s+(?:principal|padr[aã]o|default))?(?:\s*[-·:]\s*|\s+)(.+)$/i,
    );
    if (m && m[1]) {
      cleaned = m[1].trim();
    }
  }

  if (!cleaned || isRedundantMethodLabel(method, cleaned)) return '';
  return cleaned;
}

function formatShortMethodSummary(method: PaymentMethod, baseLabel: string, shortBase: string, rawDetail: string): string {
  const detail = cleanMethodDetailForDisplay(method, rawDetail);
  if (!detail) return baseLabel;
  if (detail.startsWith('(') && detail.endsWith(')')) {
    return `${shortBase} ${detail}`;
  }
  // Bare phone number or "Ent. ..." fits neatly in parentheses without an extra separator
  if (
    (method === 'multicaixa_express' && /^[\d+\s()-]+$/.test(detail)) ||
    (method === 'referencia' && /^ent\.?\s/i.test(detail))
  ) {
    return `${shortBase} (${detail})`;
  }
  return `${shortBase} · ${detail}`;
}

/**
 * Parses an existing `paymentReference` field to determine what signal strength
 * and optional detail descriptor it currently holds.
 */
export function parsePaymentSignatureReference(paymentReference?: string | null): {
  source: PaymentMethodSignalSource;
  detailLabel: string;
  receiptCode: string;
} {
  const raw = String(paymentReference ?? '').trim();
  if (!raw) {
    return { source: 'unknown', detailLabel: '', receiptCode: '' };
  }

  if (raw.startsWith(SIG_PREFIX)) {
    const parts = raw.split('|');
    const actionRaw = (parts[1] ?? '').trim().toLowerCase();
    const detail = sanitizePipeFree(parts.slice(2).join(' '), 72);
    if (actionRaw === 'copy') {
      return { source: 'copied', detailLabel: detail, receiptCode: '' };
    }
    if (actionRaw === 'select') {
      return { source: 'selected', detailLabel: detail, receiptCode: '' };
    }
    return { source: 'unknown', detailLabel: detail, receiptCode: '' };
  }

  // Formal confirmation reference created by confirmMyPayment (e.g. "HS-MUL-ABC123|Express (923...)")
  if (raw.startsWith('HS-')) {
    const sep = raw.indexOf('|');
    if (sep >= 0) {
      return {
        source: 'confirmed',
        detailLabel: sanitizePipeFree(raw.slice(sep + 1), 72),
        receiptCode: raw.slice(0, sep).trim(),
      };
    }
    return { source: 'confirmed', detailLabel: '', receiptCode: raw };
  }

  return { source: 'unknown', detailLabel: sanitizePipeFree(raw, 72), receiptCode: raw };
}

/**
 * Encodes a payment interaction signature safely within Firestore's 120-char `paymentReference` limit.
 */
export function buildPaymentSignatureReference(
  action: PaymentIntentAction,
  method: PaymentMethod,
  item?: Partial<PaymentMethodItem> | null,
  receiptCode?: string,
): string {
  const descriptor = buildPaymentMethodDescriptor(method, item);
  if (action === 'confirm') {
    const code =
      receiptCode && receiptCode.trim().startsWith('HS-')
        ? receiptCode.trim().slice(0, 32)
        : `HS-${method.slice(0, 3).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
    return `${code}|${descriptor}`.slice(0, MAX_REF_LENGTH);
  }
  const tag = action === 'copy' ? 'copy' : 'select';
  return `${SIG_PREFIX}${tag}|${descriptor}`.slice(0, MAX_REF_LENGTH);
}

/**
 * Enforces monotonic signal priority so weaker taps (e.g. `select`) never overwrite
 * stronger signatures (`copy` or formal `confirm` receipt), and identical signatures
 * are skipped to protect Firestore write quota.
 */
export function shouldPersistPaymentIntent(params: {
  action: PaymentIntentAction;
  nextMethod: PaymentMethod;
  nextReference: string;
  currentMethod?: string | null;
  currentReference?: string | null;
  paymentConfirmedAt?: string | null;
  lastSavedKey?: string | null;
}): boolean {
  const nextKey = `${params.nextMethod}::${params.nextReference}`;
  if (params.lastSavedKey && params.lastSavedKey === nextKey) return false;

  const existingParsed = parsePaymentSignatureReference(params.currentReference);
  const existingSource: PaymentMethodSignalSource =
    params.paymentConfirmedAt && existingParsed.source !== 'confirmed'
      ? 'confirmed'
      : existingParsed.source;

  const incomingSource = INTENT_TO_SOURCE[params.action];

  // Never downgrade a formal confirmation back to a tap/copy signal.
  if (existingSource === 'confirmed' && incomingSource !== 'confirmed') {
    return false;
  }

  // Never downgrade a copy signal to a mere tab selection.
  if (existingSource === 'copied' && incomingSource === 'selected') {
    return false;
  }

  // Exact match already persisted in Firestore profile.
  if (
    params.currentMethod === params.nextMethod &&
    String(params.currentReference ?? '').trim() === params.nextReference.trim()
  ) {
    return false;
  }

  return ACTION_RANK[incomingSource] >= ACTION_RANK[existingSource];
}

/**
 * Formats the detected payment method signature for display across Admin Approvals,
 * Notification Bell Popover, Desktop Push Alerts, and SMS Reminders.
 */
export function describeCapturedPaymentMethod(input: {
  selectedPaymentMethod?: string | null;
  paymentReference?: string | null;
  paymentConfirmedAt?: string | null;
}): CapturedPaymentMethodInfo {
  const rawMethod = String(input.selectedPaymentMethod ?? '').trim();
  const method: PaymentMethod | null = isValidPaymentMethod(rawMethod) ? rawMethod : null;
  const parsed = parsePaymentSignatureReference(input.paymentReference);

  if (!method) {
    return {
      hasMethod: false,
      method: null,
      methodLabel: 'Método não informado',
      detailLabel: '',
      source: 'unknown',
      isEstimated: false,
      badgeText: 'Aguardando toque',
      shortSummary: 'Método não informado',
      tooltip: 'Assim que o cliente escolher ou copiar Express, IBAN ou Referência, o sistema captura automaticamente.',
    };
  }

  const baseLabel = PAYMENT_METHOD_LABELS[method];
  const shortBase = PAYMENT_METHOD_SHORT_LABELS[method];
  const detail = cleanMethodDetailForDisplay(method, parsed.detailLabel);

  let source: PaymentMethodSignalSource = parsed.source;
  if (source === 'unknown') {
    source = input.paymentConfirmedAt ? 'confirmed' : 'selected';
  }

  const badgeText =
    source === 'confirmed'
      ? 'Confirmado'
      : source === 'copied'
        ? 'Copiou dados'
        : 'Selecionou';

  const shortDetail = formatShortMethodSummary(method, baseLabel, shortBase, detail);
  const shortSummary =
    source === 'confirmed'
      ? shortDetail
      : source === 'copied'
        ? `Copiou ${shortDetail}`
        : `Selecionou ${shortDetail}`;

  const tooltipDetail = detail
    ? detail.startsWith('(') && detail.endsWith(')')
      ? ` ${detail}`
      : ` (${detail})`
    : '';
  const tooltip =
    source === 'confirmed'
      ? `O cliente confirmou o pagamento por ${baseLabel}${tooltipDetail}.`
      : source === 'copied'
        ? `Assinatura detectada: o cliente tocou para copiar os dados de ${baseLabel}${tooltipDetail}.`
        : `Assinatura detectada: o cliente abriu/selecionou a opção ${baseLabel}${tooltipDetail}.`;

  return {
    hasMethod: true,
    method,
    methodLabel: baseLabel,
    detailLabel: detail,
    source,
    isEstimated: source !== 'confirmed',
    badgeText,
    shortSummary,
    tooltip,
  };
}
