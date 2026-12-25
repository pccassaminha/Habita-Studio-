import { formatKwanza } from './floorplan.ts';
import { describeCapturedPaymentMethod } from './paymentIntent.ts';
import {
  DEFAULT_PAYMENT_SETTINGS,
  PAYMENT_METHOD_SHORT_LABELS,
  buildWhatsAppDirectChatUrl,
  getActivePaymentMethods,
  isRedundantMethodLabel,
  normalizeWhatsAppDigits,
  type PaymentMethodItem,
  type PaymentSettings,
} from './paymentSettings.ts';
import { PLAN_DEFAULTS, formatShortPlanDate, type PlanTier } from './plans.ts';

export type AdminAlertStage = 'new' | 'overdue_1h' | 'overdue_3h' | 'overdue_next_day_12h';

export interface AdminAlertCandidate {
  id: number;
  email: string;
  displayName: string;
  phone: string;
  approvalStatus: 'pendente' | 'aprovado' | 'arquivado';
  role: string;
  selectedPaymentMethod?: string | null;
  paymentReference?: string | null;
  paymentConfirmedAt?: string | null;
  createdAt?: string | null;
  planTier?: string | null;
  planExpiresAt?: string | null;
  requestedPlanTier?: string | null;
}

export interface PendingWaitInfo {
  refMs: number | null;
  elapsedMs: number;
  elapsedMinutes: number;
  label: string;
  stage: AdminAlertStage;
  isOverdue: boolean;
}

export interface AdminAlertSettings {
  enabled: boolean;
  desktopEnabled: boolean;
  soundEnabled: boolean;
  smsEnabled: boolean;
  smsPhone: string;
}

export interface DueAdminAlert {
  key: string;
  user: AdminAlertCandidate;
  stage: AdminAlertStage;
  elapsedMinutes: number;
  elapsedLabel: string;
  title: string;
  body: string;
}

export const ADMIN_ALERT_SETTINGS_KEY = 'habita_admin_alert_settings_v1';
export const ADMIN_ALERT_FIRED_KEY = 'habita_admin_alert_fired_v1';

export const OVERDUE_MILESTONES: Array<{ stage: Exclude<AdminAlertStage, 'new'>; shortLabel: string }> = [
  { stage: 'overdue_1h', shortLabel: '1h' },
  { stage: 'overdue_3h', shortLabel: '3h' },
  { stage: 'overdue_next_day_12h', shortLabel: 'Dia seguinte 12h' },
];

export function getNextDayNoonMs(refMs: number): number {
  const d = new Date(refMs);
  d.setDate(d.getDate() + 1);
  d.setHours(12, 0, 0, 0);
  return d.getTime();
}

export const DEFAULT_ADMIN_ALERT_SETTINGS: AdminAlertSettings = {
  enabled: true,
  desktopEnabled: true,
  soundEnabled: true,
  smsEnabled: true,
  smsPhone: '',
};

function parseValidDateMs(raw?: string | null): number | null {
  if (!raw || typeof raw !== 'string') return null;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : null;
}

export function getAlertUserKey(user: Pick<AdminAlertCandidate, 'id' | 'email'>): string {
  const cleanEmail = (user.email || '').trim().toLowerCase();
  return cleanEmail ? `email:${cleanEmail}` : `id:${user.id}`;
}

export function getPendingReferenceMs(user: AdminAlertCandidate): number | null {
  const confirmedMs = parseValidDateMs(user.paymentConfirmedAt);
  const createdMs = parseValidDateMs(user.createdAt);
  if (confirmedMs !== null && createdMs !== null) {
    return Math.min(confirmedMs, createdMs);
  }
  return confirmedMs ?? createdMs ?? null;
}

export function formatElapsedDuration(elapsedMinutes: number): string {
  const mins = Math.max(0, Math.floor(elapsedMinutes));
  if (mins < 1) return 'agora';
  if (mins < 60) return `há ${mins} min`;
  if (mins >= 1440) {
    const days = Math.floor(mins / 1440);
    const remHours = Math.floor((mins % 1440) / 60);
    return remHours === 0 ? `há ${days}d` : `há ${days}d ${remHours}h`;
  }
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `há ${hours}h` : `há ${hours}h ${rem}min`;
}

export function getStageLabel(stage: AdminAlertStage): string {
  switch (stage) {
    case 'overdue_next_day_12h':
      return 'Expirado';
    case 'overdue_3h':
      return '3h+ em atraso';
    case 'overdue_1h':
      return '1h+ em atraso';
    default:
      return 'Nova inscrição';
  }
}

export function isMilestoneReached(
  stage: Exclude<AdminAlertStage, 'new'>,
  refMs: number,
  nowMs: number,
): boolean {
  const elapsedMinutes = Math.floor(Math.max(0, nowMs - refMs) / 60_000);
  if (stage === 'overdue_1h') return elapsedMinutes >= 60;
  if (stage === 'overdue_3h') return elapsedMinutes >= 180;
  return nowMs >= getNextDayNoonMs(refMs);
}

export function computePendingWaitInfo(
  user: AdminAlertCandidate,
  nowMs: number = Date.now(),
): PendingWaitInfo {
  const refMs = getPendingReferenceMs(user);
  if (refMs === null) {
    return {
      refMs: null,
      elapsedMs: 0,
      elapsedMinutes: 0,
      label: 'Aguardando',
      stage: 'new',
      isOverdue: false,
    };
  }

  const elapsedMs = Math.max(0, nowMs - refMs);
  const elapsedMinutes = Math.floor(elapsedMs / 60_000);
  let stage: AdminAlertStage = 'new';
  if (isMilestoneReached('overdue_next_day_12h', refMs, nowMs)) {
    stage = 'overdue_next_day_12h';
  } else if (isMilestoneReached('overdue_3h', refMs, nowMs)) {
    stage = 'overdue_3h';
  } else if (isMilestoneReached('overdue_1h', refMs, nowMs)) {
    stage = 'overdue_1h';
  }

  return {
    refMs,
    elapsedMs,
    elapsedMinutes,
    label: formatElapsedDuration(elapsedMinutes),
    stage,
    isOverdue: stage !== 'new',
  };
}

export const AWAITING_PAYMENT_THRESHOLD_MS = 5 * 60 * 60 * 1000;

/**
 * Returns true once a pending request has waited at least 5 hours and should
 * be classified as "Expirado".
 */
export function isExpiredPendingWait(
  wait: Pick<PendingWaitInfo, 'refMs' | 'elapsedMs'>,
): boolean {
  return wait.refMs !== null && wait.elapsedMs >= AWAITING_PAYMENT_THRESHOLD_MS;
}

/**
 * Returns true when a non-admin pending request has crossed the 5-hour mark
 * without approval and should appear in the "Expirados" section.
 */
export function isAwaitingPaymentPending(
  user: AdminAlertCandidate,
  nowMs: number = Date.now(),
): boolean {
  if (user.role === 'admin' || user.approvalStatus !== 'pendente') return false;
  const wait = computePendingWaitInfo(user, nowMs);
  return isExpiredPendingWait(wait);
}

/**
 * Splits pending non-admin requests into fresh pending (< 5h) and
 * expired (>= 5h) so the main Pending queue and dashboard stay uncluttered.
 */
export function partitionPendingUsers<T extends AdminAlertCandidate>(
  users: T[],
  nowMs: number = Date.now(),
): {
  freshPending: T[];
  awaitingPayment: T[];
} {
  const freshPending: T[] = [];
  const awaitingPayment: T[] = [];
  for (const u of users) {
    if (u.role === 'admin' || u.approvalStatus !== 'pendente') continue;
    if (isAwaitingPaymentPending(u, nowMs)) {
      awaitingPayment.push(u);
    } else {
      freshPending.push(u);
    }
  }
  return { freshPending, awaitingPayment };
}

function formatAlertMethodNote(user: AdminAlertCandidate): string {
  const info = describeCapturedPaymentMethod({
    selectedPaymentMethod: user.selectedPaymentMethod,
    paymentReference: user.paymentReference,
    paymentConfirmedAt: user.paymentConfirmedAt,
  });
  return info.hasMethod ? ` Método: ${info.shortSummary}.` : '';
}

export function buildAlertCopy(
  user: AdminAlertCandidate,
  stage: AdminAlertStage,
  elapsedLabel: string,
): { title: string; body: string } {
  const name = user.displayName || user.email || 'Novo cliente';
  const contact = user.phone ? `${name} (${user.phone})` : name;
  const methodNote = formatAlertMethodNote(user);
  if (stage === 'overdue_next_day_12h') {
    return {
      title: 'Lembrete do dia seguinte (12h): ativação pendente',
      body: `${contact} aguarda aprovação ${elapsedLabel}.${methodNote} Toque para abrir e ativar ou recuperar.`,
    };
  }
  if (stage === 'overdue_3h') {
    return {
      title: 'Lembrete 3h: ativação pendente',
      body: `${contact} continua pendente ${elapsedLabel}.${methodNote} Toque para abrir e ativar agora.`,
    };
  }
  if (stage === 'overdue_1h') {
    return {
      title: 'Lembrete 1h: inscrição por aprovar',
      body: `${contact} continua pendente ${elapsedLabel}.${methodNote} Toque para abrir a área de ativação.`,
    };
  }
  return {
    title: 'Nova inscrição pendente',
    body: `${contact} acabou de se inscrever e precisa de aprovação.${methodNote} Toque para abrir.`,
  };
}

export function buildSmsReminderMessage(
  user: AdminAlertCandidate,
  stage: AdminAlertStage,
  elapsedLabel: string,
): string {
  const name = user.displayName || user.email || 'Cliente';
  const phonePart = user.phone ? ` Tel: ${user.phone}.` : '';
  const methodNote = formatAlertMethodNote(user);
  const urgency =
    stage === 'overdue_next_day_12h'
      ? 'Lembrete (dia seguinte 12h)'
      : stage === 'overdue_3h'
        ? 'URGENTE (3h+ em atraso)'
        : stage === 'overdue_1h'
          ? 'Lembrete (1h em atraso)'
          : 'Nova inscrição';
  return `Habita Studio — ${urgency}: ${name} aguarda aprovação ${elapsedLabel}.${phonePart}${methodNote} Aceda ao Painel Admin para ativar.`;
}

export function normalizeSmsPhoneDigits(raw: string): string {
  const digits = String(raw ?? '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.length === 9 && digits.startsWith('9')) {
    return `244${digits}`;
  }
  return digits;
}

export function formatSmsE164(raw: string): string {
  const digits = normalizeSmsPhoneDigits(raw);
  return digits.length >= 9 && digits.length <= 15 ? `+${digits}` : '';
}

export function buildSmsQuickUrl(adminPhone: string, message: string): string | null {
  const e164 = formatSmsE164(adminPhone);
  if (!e164) return null;
  return `sms:${e164}?body=${encodeURIComponent(message)}`;
}

export interface PendingRecoveryEmailPayload {
  to: string;
  subject: string;
  body: string;
  paymentUrl: string;
  gmailUrl: string;
  mailtoUrl: string;
}

/**
 * Builds the direct deep-link URL to the Habita Studio payment page.
 */
export function buildPaymentPageUrl(origin?: string): string {
  const fallback =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://habitastudio.app';
  const cleanOrigin = String(origin ?? fallback).trim().replace(/\/+$/, '') || fallback;
  return `${cleanOrigin}/?area=pagamentos`;
}

function formatRecoveryPaymentMethodLine(item: PaymentMethodItem): string {
  const shortType = PAYMENT_METHOD_SHORT_LABELS[item.type] ?? item.type;
  const parts: string[] = [];
  if (item.label && !isRedundantMethodLabel(item.type, item.label)) {
    parts.push(item.label);
  }
  if (
    item.bankOrEntity &&
    !parts.some((p) => p.toLowerCase() === item.bankOrEntity.toLowerCase())
  ) {
    parts.push(item.type === 'referencia' ? `Ent. ${item.bankOrEntity}` : item.bankOrEntity);
  }
  if (item.accountValue) {
    parts.push(item.type === 'referencia' ? `Ref. ${item.accountValue}` : item.accountValue);
  }
  return parts.length > 0 ? `• ${shortType}: ${parts.join(' · ')}` : `• ${shortType}`;
}

/**
 * Builds a ready-to-send lead recovery email (and direct Gmail compose link)
 * for pending users, attaching the payment page link, active payment details,
 * and highlighting both the pending plan and the Lifetime plan.
 */
export function buildPendingPaymentRecoveryEmail(params: {
  user: AdminAlertCandidate;
  paymentSettings?: Partial<PaymentSettings> | null;
  origin?: string;
}): PendingRecoveryEmailPayload {
  const { user } = params;
  const to = String(user.email ?? '').trim();
  const settings: PaymentSettings = {
    ...DEFAULT_PAYMENT_SETTINGS,
    ...(params.paymentSettings ?? {}),
  };
  const monthlyPrice = Math.round(Number(settings.monthlyPlanPriceKz) || PLAN_DEFAULTS.mensalPriceKz);
  const vitalicioPrice = Math.round(Number(settings.planPriceKz) || PLAN_DEFAULTS.vitalicioPriceKz);
  const monthlyLimit = Math.round(Number(settings.monthlyPlanLimit) || PLAN_DEFAULTS.mensalLimit);
  const requestedTier: PlanTier =
    user.requestedPlanTier === 'vitalicio_3500' ? 'vitalicio_3500' : 'mensal_1000';
  const paymentUrl = buildPaymentPageUrl(params.origin);

  const rawName = String(user.displayName ?? '').trim();
  const firstName = rawName ? rawName.split(/\s+/)[0] : '';
  const greeting = firstName ? `Olá, ${firstName}!` : 'Olá!';

  const methodInfo = describeCapturedPaymentMethod({
    selectedPaymentMethod: user.selectedPaymentMethod,
    paymentReference: user.paymentReference,
    paymentConfirmedAt: user.paymentConfirmedAt,
  });

  const pendingPlanLine =
    requestedTier === 'vitalicio_3500'
      ? `Plano Vitalício (${formatKwanza(vitalicioPrice)} · pagamento único)`
      : `Plano Mensal (${formatKwanza(monthlyPrice)} · 30 dias)`;

  const methodLine = methodInfo.hasMethod
    ? `Método: ${methodInfo.shortSummary}`
    : '';

  const activeMethods = getActivePaymentMethods(settings).slice(0, 4);
  const paymentDetailLines = activeMethods.map((item) => formatRecoveryPaymentMethodLine(item));

  const waDigits = normalizeWhatsAppDigits(settings.whatsappSupportNumber ?? '');
  const supportLine = waDigits
    ? `Comprovativo ou dúvida no WhatsApp: https://wa.me/${waDigits}`
    : 'Se já pagou, responda a este e-mail com o comprovativo.';

  const lines: string[] = [
    greeting,
    '',
    'A sua conta no Habita Studio já está criada, mas o pagamento ainda está pendente.',
    '',
    pendingPlanLine,
  ];
  if (methodLine) lines.push(methodLine);
  lines.push('', 'Concluir pagamento:', paymentUrl, '');

  if (paymentDetailLines.length > 0) {
    lines.push('Dados rápidos:');
    lines.push(...paymentDetailLines);
    lines.push('');
  }

  if (requestedTier !== 'vitalicio_3500') {
    lines.push(
      `Se preferir sem mensalidades, pode optar pelo Plano Vitalício por ${formatKwanza(vitalicioPrice)} (pagamento único).`,
      '',
    );
  }

  lines.push(supportLine, '', 'Equipa Habita Studio');

  const subject =
    requestedTier === 'vitalicio_3500'
      ? 'Habita Studio — Concluir Plano Vitalício'
      : 'Habita Studio — Pagamento pendente';
  const body = lines.join('\n');

  const gmailParams = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to,
    su: subject,
    body,
  });

  return {
    to,
    subject,
    body,
    paymentUrl,
    gmailUrl: `https://mail.google.com/mail/?${gmailParams.toString()}`,
    mailtoUrl: `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
  };
}

export interface PendingRecoveryWhatsAppPayload {
  phone: string;
  message: string;
  paymentUrl: string;
  whatsappUrl: string;
}

/**
 * Builds a concise, scannable WhatsApp lead-recovery message for pending users
 * containing the payment page deep-link, detected payment method, active accounts,
 * and Lifetime plan option.
 */
export function buildPendingPaymentRecoveryWhatsApp(params: {
  user: AdminAlertCandidate;
  paymentSettings?: Partial<PaymentSettings> | null;
  origin?: string;
}): PendingRecoveryWhatsAppPayload {
  const { user } = params;
  const phone = String(user.phone ?? '').trim();
  const settings: PaymentSettings = {
    ...DEFAULT_PAYMENT_SETTINGS,
    ...(params.paymentSettings ?? {}),
  };
  const monthlyPrice = Math.round(Number(settings.monthlyPlanPriceKz) || PLAN_DEFAULTS.mensalPriceKz);
  const vitalicioPrice = Math.round(Number(settings.planPriceKz) || PLAN_DEFAULTS.vitalicioPriceKz);
  const monthlyLimit = Math.round(Number(settings.monthlyPlanLimit) || PLAN_DEFAULTS.mensalLimit);
  const requestedTier: PlanTier =
    user.requestedPlanTier === 'vitalicio_3500' ? 'vitalicio_3500' : 'mensal_1000';
  const paymentUrl = buildPaymentPageUrl(params.origin);

  const rawName = String(user.displayName ?? '').trim();
  const firstName = rawName ? rawName.split(/\s+/)[0] : '';
  const greeting = firstName ? `Olá, *${firstName}*!` : 'Olá!';

  const methodInfo = describeCapturedPaymentMethod({
    selectedPaymentMethod: user.selectedPaymentMethod,
    paymentReference: user.paymentReference,
    paymentConfirmedAt: user.paymentConfirmedAt,
  });

  const planLine =
    requestedTier === 'vitalicio_3500'
      ? `*Plano Vitalício* (${formatKwanza(vitalicioPrice)} · pagamento único)`
      : `*Plano Mensal* (${formatKwanza(monthlyPrice)} · 30 dias)`;

  const activeMethods = getActivePaymentMethods(settings).slice(0, 3);
  const paymentLines = activeMethods.map((item) => formatRecoveryPaymentMethodLine(item));

  const lines: string[] = [
    greeting,
    'A sua inscrição no *Habita Studio* está pendente de pagamento.',
    '',
    planLine,
  ];
  if (methodInfo.hasMethod) {
    lines.push(`Método: ${methodInfo.shortSummary}`);
  }
  lines.push('', `Concluir aqui:\n${paymentUrl}`);

  if (paymentLines.length > 0) {
    lines.push('', '*Dados rápidos:*', ...paymentLines);
  }

  if (requestedTier !== 'vitalicio_3500') {
    lines.push(
      '',
      `Prefere sem mensalidades? *Plano Vitalício* por *${formatKwanza(vitalicioPrice)}*.`,
    );
  }

  lines.push('', 'Ao pagar, envie o comprovativo por aqui.');

  const message = lines.join('\n');
  return {
    phone,
    message,
    paymentUrl,
    whatsappUrl: buildWhatsAppDirectChatUrl(phone, message),
  };
}

export interface ApprovedWelcomeWhatsAppPayload {
  phone: string;
  message: string;
  appUrl: string;
  whatsappUrl: string;
}

/**
 * Builds an organized, welcoming WhatsApp message notifying an approved client
 * that their Habita Studio account is unlocked, with plan summary and direct app link.
 */
export function buildApprovedWelcomeWhatsApp(params: {
  user: AdminAlertCandidate;
  paymentSettings?: Partial<PaymentSettings> | null;
  origin?: string;
}): ApprovedWelcomeWhatsAppPayload {
  const { user } = params;
  const phone = String(user.phone ?? '').trim();
  const settings: PaymentSettings = {
    ...DEFAULT_PAYMENT_SETTINGS,
    ...(params.paymentSettings ?? {}),
  };
  const monthlyLimit = Math.round(Number(settings.monthlyPlanLimit) || PLAN_DEFAULTS.mensalLimit);
  const effectiveTier: PlanTier =
    user.planTier === 'vitalicio_3500'
      ? 'vitalicio_3500'
      : user.planTier === 'mensal_1000'
        ? 'mensal_1000'
        : user.requestedPlanTier === 'vitalicio_3500'
          ? 'vitalicio_3500'
          : 'mensal_1000';

  const fallbackOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://habitastudio.app';
  const appUrl = (String(params.origin ?? fallbackOrigin).trim().replace(/\/+$/, '') || fallbackOrigin) + '/';

  const rawName = String(user.displayName ?? '').trim();
  const firstName = rawName ? rawName.split(/\s+/)[0] : '';
  const greeting = firstName ? `Olá, *${firstName}*!` : 'Olá!';

  const planSummary =
    effectiveTier === 'vitalicio_3500'
      ? '*Plano Vitalício* — acesso ilimitado'
      : `*Plano Mensal*${
          user.planExpiresAt ? ` — válido até ${formatShortPlanDate(user.planExpiresAt)}` : ' — 30 dias'
        }`;

  const emailLine = user.email ? `\nConta: ${user.email}` : '';

  const lines: string[] = [
    '*CONTA LIBERADA — HABITA STUDIO*',
    '',
    greeting,
    'Pagamento confirmado! O seu acesso já está ativo.',
    '',
    planSummary + emailLine,
    '',
    `Aceda aqui:\n${appUrl}`,
    '',
    'Bom projeto!',
    '*Equipa Habita Studio*',
  ];

  const message = lines.join('\n');
  return {
    phone,
    message,
    appUrl,
    whatsappUrl: buildWhatsAppDirectChatUrl(phone, message),
  };
}

/**
 * Evaluates which new-signup and overdue (1h / 3h / next day 12h) alerts are due right now,
 * strictly deduplicating via `firedKeys` so each milestone fires at most once per user.
 */
export function evaluateDueAdminAlerts(
  users: AdminAlertCandidate[],
  nowMs: number,
  firedKeys: Set<string>,
  options: { isInitialSync?: boolean } = {},
): {
  newAlerts: DueAdminAlert[];
  overdueAlerts: DueAdminAlert[];
  seedKeys: string[];
} {
  const newAlerts: DueAdminAlert[] = [];
  const overdueAlerts: DueAdminAlert[] = [];
  const seedKeys: string[] = [];

  for (const user of users) {
    if (user.role === 'admin' || user.approvalStatus !== 'pendente') continue;
    const wait = computePendingWaitInfo(user, nowMs);
    const userKey = getAlertUserKey(user);

    // On very first snapshot after page load, mark already-existing "new" signups as seen
    // to prevent a burst of duplicate "Nova inscrição" chimes on every refresh.
    const newKey = `${userKey}:new`;
    if (!firedKeys.has(newKey)) {
      if (options.isInitialSync && wait.elapsedMinutes >= 5) {
        seedKeys.push(newKey);
      } else {
        const copy = buildAlertCopy(user, 'new', wait.label);
        newAlerts.push({
          key: newKey,
          user,
          stage: 'new',
          elapsedMinutes: wait.elapsedMinutes,
          elapsedLabel: wait.label,
          title: copy.title,
          body: copy.body,
        });
      }
    }

    // Escalating reminders at 1h, 3h, and next day at 12:00 — only emit the highest unfired milestone
    // (marking lower milestones as satisfied) so the admin never gets stacked or hourly repeated alerts.
    if (wait.refMs === null) continue;
    const reached = OVERDUE_MILESTONES.filter((m) => isMilestoneReached(m.stage, wait.refMs!, nowMs));
    if (reached.length > 0) {
      const highest = reached[reached.length - 1];
      const highestKey = `${userKey}:${highest.stage}`;
      if (!firedKeys.has(highestKey)) {
        for (const lower of reached.slice(0, -1)) {
          seedKeys.push(`${userKey}:${lower.stage}`);
        }
        const copy = buildAlertCopy(user, highest.stage, wait.label);
        overdueAlerts.push({
          key: highestKey,
          user,
          stage: highest.stage,
          elapsedMinutes: wait.elapsedMinutes,
          elapsedLabel: wait.label,
          title: copy.title,
          body: copy.body,
        });
      }
    }
  }

  return { newAlerts, overdueAlerts, seedKeys };
}

export function loadAdminAlertSettings(storage?: Pick<Storage, 'getItem'>): AdminAlertSettings {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return { ...DEFAULT_ADMIN_ALERT_SETTINGS };
  try {
    const raw = store.getItem(ADMIN_ALERT_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_ADMIN_ALERT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AdminAlertSettings>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      desktopEnabled: typeof parsed.desktopEnabled === 'boolean' ? parsed.desktopEnabled : true,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      smsEnabled: typeof parsed.smsEnabled === 'boolean' ? parsed.smsEnabled : true,
      smsPhone: typeof parsed.smsPhone === 'string' ? parsed.smsPhone.trim().slice(0, 32) : '',
    };
  } catch {
    return { ...DEFAULT_ADMIN_ALERT_SETTINGS };
  }
}

export function saveAdminAlertSettings(
  settings: AdminAlertSettings,
  storage?: Pick<Storage, 'setItem'>,
): void {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return;
  try {
    store.setItem(ADMIN_ALERT_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadFiredAlertKeys(storage?: Pick<Storage, 'getItem'>): Set<string> {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return new Set();
  try {
    const raw = store.getItem(ADMIN_ALERT_FIRED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((k): k is string => typeof k === 'string' && k.length > 0).slice(-500));
  } catch {
    return new Set();
  }
}

export function saveFiredAlertKeys(
  keys: Set<string>,
  storage?: Pick<Storage, 'setItem'>,
): void {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return;
  try {
    store.setItem(ADMIN_ALERT_FIRED_KEY, JSON.stringify(Array.from(keys).slice(-500)));
  } catch {
    // Ignore storage errors
  }
}

export const ADMIN_READ_NOTIFICATIONS_KEY = 'habita_admin_read_notifs_v1';

/**
 * Stable read fingerprint for a pending notification item.
 * Stays read once opened even as elapsed time increases; only surfaces as unread again
 * if a previously pending user newly submits a payment confirmation.
 */
export function buildAdminNotificationReadKey(user: {
  id: number | string;
  paymentConfirmedAt?: string | null;
}): string {
  const state = user.paymentConfirmedAt ? 'confirmed' : 'pending';
  return `${String(user.id)}|${state}`;
}

export function loadReadNotificationKeys(storage?: Pick<Storage, 'getItem'>): Set<string> {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return new Set();
  try {
    const raw = store.getItem(ADMIN_READ_NOTIFICATIONS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(
      parsed.filter((k): k is string => typeof k === 'string' && k.length > 0).slice(-500),
    );
  } catch {
    return new Set();
  }
}

export function saveReadNotificationKeys(
  keys: Set<string>,
  storage?: Pick<Storage, 'setItem'>,
): void {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return;
  try {
    store.setItem(ADMIN_READ_NOTIFICATIONS_KEY, JSON.stringify(Array.from(keys).slice(-500)));
  } catch {
    // Ignore storage errors
  }
}

export function countUnreadAdminNotifications(
  pendingUsers: ReadonlyArray<{
    id: number | string;
    paymentConfirmedAt?: string | null;
  }>,
  readKeys: ReadonlySet<string>,
): number {
  let unread = 0;
  for (const user of pendingUsers) {
    if (!readKeys.has(buildAdminNotificationReadKey(user))) {
      unread += 1;
    }
  }
  return unread;
}

export function markAdminNotificationsRead(
  pendingUsers: ReadonlyArray<{
    id: number | string;
    paymentConfirmedAt?: string | null;
  }>,
  currentReadKeys: ReadonlySet<string>,
  storage?: Pick<Storage, 'setItem'>,
): Set<string> {
  const next = new Set<string>();
  // Keep keys for currently active pending items (and mark all current items read)
  for (const user of pendingUsers) {
    next.add(buildAdminNotificationReadKey(user));
  }
  // Retain recent keys in case list temporarily empties during refresh
  if (pendingUsers.length === 0) {
    for (const k of currentReadKeys) next.add(k);
  }
  saveReadNotificationKeys(next, storage);
  return next;
}

