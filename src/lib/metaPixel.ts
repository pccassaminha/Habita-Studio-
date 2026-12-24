import type { PlanTier } from '../logic/plans.ts';

export const META_PIXEL_ID = '1200576439226703';

const DEDUPE_STORAGE_KEY = 'habita_meta_sent_events_v1';
const MAX_STORED_EVENT_IDS = 120;

export type MetaStandardEventName =
  | 'PageView'
  | 'CompleteRegistration'
  | 'Purchase'
  | 'InitiateCheckout'
  | 'Lead'
  | 'ViewContent';

type FbqFunction = (
  command: 'init' | 'track' | 'trackCustom',
  eventOrId: string,
  params?: Record<string, unknown>,
  options?: { eventID?: string },
) => void;

declare global {
  interface Window {
    fbq?: FbqFunction;
  }
}

function stableHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function normalizeIdentifier(raw: string): string {
  return raw.trim().toLowerCase();
}

export function buildRegistrationEventId(identifier: string): string {
  const clean = normalizeIdentifier(identifier) || 'anon';
  return `reg_${stableHash(clean)}`;
}

export function buildPurchaseEventId(
  identifier: string,
  planTier: PlanTier,
  paymentConfirmedAt?: string | null,
): string {
  const clean = normalizeIdentifier(identifier) || 'anon';
  const marker = (paymentConfirmedAt ?? '').trim() || 'initial';
  return `pur_${planTier}_${stableHash(`${clean}|${planTier}|${marker}`)}`;
}

function readSentEventIds(): string[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(DEDUPE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function hasSentEvent(eventId: string): boolean {
  return readSentEventIds().includes(eventId);
}

function markEventSent(eventId: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const existing = readSentEventIds().filter((id) => id !== eventId);
    existing.push(eventId);
    const trimmed = existing.slice(-MAX_STORED_EVENT_IDS);
    window.localStorage.setItem(DEDUPE_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage unavailability
  }
}

export function trackMetaStandardEvent(
  eventName: MetaStandardEventName,
  params?: Record<string, unknown>,
  eventID?: string,
): boolean {
  if (typeof window === 'undefined') return false;
  if (eventID && hasSentEvent(eventID)) {
    return false;
  }
  if (typeof window.fbq !== 'function') {
    return false;
  }
  try {
    if (eventID) {
      window.fbq('track', eventName, params ?? {}, { eventID });
      markEventSent(eventID);
    } else {
      window.fbq('track', eventName, params ?? {});
    }
    return true;
  } catch {
    return false;
  }
}

export function trackMetaCompleteRegistration(params: {
  identifier: string;
  method: 'email' | 'google' | 'apple' | string;
  planTier?: PlanTier | null;
  valueKz?: number;
}): boolean {
  const eventID = buildRegistrationEventId(params.identifier);
  const contentName =
    params.planTier === 'vitalicio_3500'
      ? 'Cadastro Habita Studio · Vitalício'
      : params.planTier === 'mensal_1000'
        ? 'Cadastro Habita Studio · Mensal'
        : 'Cadastro Habita Studio';

  return trackMetaStandardEvent(
    'CompleteRegistration',
    {
      content_name: contentName,
      status: 'registered',
      registration_method: params.method,
      currency: 'AOA',
      value: Math.max(0, Math.round(params.valueKz ?? 0)),
    },
    eventID,
  );
}

export function trackMetaPurchase(params: {
  identifier: string;
  planTier: PlanTier;
  valueKz: number;
  paymentConfirmedAt?: string | null;
  isUpgrade?: boolean;
  paymentMethod?: string | null;
}): boolean {
  const safeValue = Math.max(0, Math.round(Number(params.valueKz) || 0));
  const eventID = buildPurchaseEventId(
    params.identifier,
    params.planTier,
    params.paymentConfirmedAt,
  );
  const contentName =
    params.isUpgrade && params.planTier === 'vitalicio_3500'
      ? 'Upgrade Plano Vitalício · Habita Studio'
      : params.planTier === 'vitalicio_3500'
        ? 'Plano Vitalício · Habita Studio'
        : 'Plano Mensal (30 dias) · Habita Studio';

  return trackMetaStandardEvent(
    'Purchase',
    {
      value: safeValue,
      currency: 'AOA',
      content_name: contentName,
      content_type: 'product',
      content_ids: [params.planTier],
      num_items: 1,
      ...(params.paymentMethod ? { payment_method: params.paymentMethod } : {}),
    },
    eventID,
  );
}
