import { formatKwanza } from './floorplan.ts';
import { describeCapturedPaymentMethod } from './paymentIntent.ts';
import {
  DEFAULT_PAYMENT_SETTINGS,
  PAYMENT_METHOD_SHORT_LABELS,
  buildWhatsAppDirectChatUrl,
  getActivePaymentMethods,
  normalizeWhatsAppDigits,
  type PaymentSettings,
} from './paymentSettings.ts';
import { PLAN_DEFAULTS, formatShortPlanDate, type PlanTier } from './plans.ts';

export type AdminAlertStage = 'new' | 'overdue_30m' | 'overdue_1h' | 'overdue_2h';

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

export const OVERDUE_MILESTONES: Array<{ stage: Exclude<AdminAlertStage, 'new'>; minutes: number; shortLabel: string }> = [
  { stage: 'overdue_30m', minutes: 30, shortLabel: '30 min' },
  { stage: 'overdue_1h', minutes: 60, shortLabel: '1h' },
  { stage: 'overdue_2h', minutes: 120, shortLabel: '2h' },
];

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
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `há ${hours}h` : `há ${hours}h ${rem}min`;
}

export function getStageLabel(stage: AdminAlertStage): string {
  switch (stage) {
    case 'overdue_2h':
      return '2h+ em atraso';
    case 'overdue_1h':
      return '1h+ em atraso';
    case 'overdue_30m':
      return '30 min+ em atraso';
    default:
      return 'Nova inscrição';
  }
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
  if (elapsedMinutes >= 120) {
    stage = 'overdue_2h';
  } else if (elapsedMinutes >= 60) {
    stage = 'overdue_1h';
  } else if (elapsedMinutes >= 30) {
    stage = 'overdue_30m';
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
  if (stage === 'overdue_2h') {
    return {
      title: 'Atraso crítico (2h+): ativação pendente',
      body: `${contact} aguarda aprovação ${elapsedLabel}.${methodNote} Toque para abrir e ativar agora.`,
    };
  }
  if (stage === 'overdue_1h') {
    return {
      title: 'Lembrete 1h: inscrição por aprovar',
      body: `${contact} continua pendente ${elapsedLabel}.${methodNote} Toque para abrir a área de ativação.`,
    };
  }
  if (stage === 'overdue_30m') {
    return {
      title: 'Lembrete 30 min: cliente aguardando',
      body: `${contact} ainda não foi ativado (${elapsedLabel}).${methodNote} Toque para conferir e aprovar.`,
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
    stage === 'overdue_2h'
      ? 'URGENTE (2h+ em atraso)'
      : stage === 'overdue_1h'
        ? 'Lembrete (1h em atraso)'
        : stage === 'overdue_30m'
          ? 'Lembrete (30 min em atraso)'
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
      ? `Plano Vitalício (${formatKwanza(vitalicioPrice)} — pagamento único, acesso ilimitado)`
      : `Plano Mensal (${formatKwanza(monthlyPrice)} — 30 dias, até ${monthlyLimit} plantas)`;

  const methodLine = methodInfo.hasMethod
    ? `• Método identificado: ${methodInfo.shortSummary}`
    : '';

  const activeMethods = getActivePaymentMethods(settings).slice(0, 4);
  const paymentDetailLines = activeMethods.map((item) => {
    const shortType = PAYMENT_METHOD_SHORT_LABELS[item.type] ?? item.type;
    const parts: string[] = [];
    if (item.label) parts.push(item.label);
    if (item.bankOrEntity) parts.push(item.bankOrEntity);
    if (item.accountValue) parts.push(item.accountValue);
    return `• ${shortType}: ${parts.join(' · ')}`;
  });

  const waDigits = normalizeWhatsAppDigits(settings.whatsappSupportNumber ?? '');
  const supportLine = waDigits
    ? `Precisa de ajuda ou quer enviar o comprovativo? Fale connosco no WhatsApp: https://wa.me/${waDigits}`
    : 'Se já realizou o pagamento, basta responder a este e-mail com o comprovativo para ativarmos a sua conta.';

  const lines: string[] = [
    greeting,
    '',
    'Notámos que a sua inscrição no Habita Studio já está criada, mas o pagamento ainda se encontra pendente para liberação do acesso às suas plantas 2D, maquetes 3D e exportação em PDF A3.',
    '',
    'Resumo do seu acesso pendente:',
    `• Plano selecionado: ${pendingPlanLine}`,
  ];
  if (methodLine) lines.push(methodLine);
  lines.push(
    '',
    'Para concluir o pagamento agora, aceda diretamente à página de pagamento:',
    paymentUrl,
    '',
  );

  if (paymentDetailLines.length > 0) {
    lines.push('Dados rápidos de pagamento:');
    lines.push(...paymentDetailLines);
    lines.push('');
  }

  if (requestedTier === 'vitalicio_3500') {
    lines.push(
      `Dica: com o Plano Vitalício (${formatKwanza(vitalicioPrice)}), paga apenas uma vez e tem acesso completo e ilimitado para sempre, sem mensalidades.`,
    );
  } else {
    lines.push(
      `Dica: se preferir acesso total e sem limites para sempre (sem renovar todos os meses), também pode ativar diretamente o Plano Vitalício por ${formatKwanza(vitalicioPrice)} (pagamento único) na mesma página.`,
    );
  }

  lines.push(
    '',
    supportLine,
    '',
    'Estamos à disposição para ativar a sua conta assim que confirmar!',
    'Equipa Habita Studio',
  );

  const subject =
    requestedTier === 'vitalicio_3500'
      ? 'Habita Studio — Falta concluir o seu Plano Vitalício'
      : 'Habita Studio — O seu pagamento está pendente';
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
      ? `*Plano Vitalício* (${formatKwanza(vitalicioPrice)} — pagamento único, ilimitado)`
      : `*Plano Mensal* (${formatKwanza(monthlyPrice)} — 30 dias, até ${monthlyLimit} plantas)`;

  const activeMethods = getActivePaymentMethods(settings).slice(0, 3);
  const paymentLines = activeMethods.map((item) => {
    const shortType = PAYMENT_METHOD_SHORT_LABELS[item.type] ?? item.type;
    const parts: string[] = [];
    if (item.label) parts.push(item.label);
    if (item.bankOrEntity) parts.push(item.bankOrEntity);
    if (item.accountValue) parts.push(item.accountValue);
    return `• ${shortType}: ${parts.join(' · ')}`;
  });

  const lines: string[] = [
    `${greeting} Tudo bem?`,
    '',
    'Notámos que a sua inscrição no *Habita Studio* está pendente de pagamento para liberar o acesso às plantas 2D, maquetes 3D e PDF A3.',
    '',
    `Plano: ${planLine}`,
  ];
  if (methodInfo.hasMethod) {
    lines.push(`Método identificado: ${methodInfo.shortSummary}`);
  }
  lines.push('', `Aceda à página de pagamento:\n${paymentUrl}`);

  if (paymentLines.length > 0) {
    lines.push('', '*Dados rápidos de pagamento:*', ...paymentLines);
  }

  lines.push(
    '',
    requestedTier === 'vitalicio_3500'
      ? `Com o *Plano Vitalício* (${formatKwanza(vitalicioPrice)}) paga uma única vez e tem acesso ilimitado para sempre.`
      : `Se preferir acesso *ilimitado e sem mensalidades*, também pode ativar direto o *Plano Vitalício* por *${formatKwanza(vitalicioPrice)}* na mesma página.`,
    '',
    'Assim que efetuar o pagamento, envie o comprovativo por aqui que ativamos a sua conta!',
  );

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
  const greeting = firstName ? `Olá, *${firstName}*! 👋` : 'Olá! 👋';

  const planSummary =
    effectiveTier === 'vitalicio_3500'
      ? '🌟 *Plano Vitalício* — Acesso completo e ilimitado (sem validade)'
      : `📅 *Plano Mensal* — Acesso por 30 dias (até ${monthlyLimit} gerações)${
          user.planExpiresAt ? `\nVálido até: *${formatShortPlanDate(user.planExpiresAt)}*` : ''
        }`;

  const emailLine = user.email ? `\n📧 Conta: ${user.email}` : '';

  const lines: string[] = [
    '✅ *CONTA LIBERADA — HABITA STUDIO*',
    '',
    greeting,
    '',
    'O seu pagamento foi confirmado e o seu acesso já está *100% ativo*! Já pode entrar e começar a criar os seus projetos agora mesmo.',
    '',
    '📌 *Resumo do seu acesso:*',
    planSummary + emailLine,
    '',
    '🏠 *O que já está disponível para si:*',
    '• Editor de Planta Baixa 2D personalizável',
    '• Maquete 3D interativa e Visita Interior 360°',
    '• Exportação profissional em PDF A3 oficial',
    '• Área Meus Projetos e ligação ao Google Drive',
    '',
    '🚀 *Aceda agora ao Habita Studio:*',
    appUrl,
    '',
    '_Dica: guarde este link ou instale a app no ecrã inicial para abrir mais rápido._',
    '',
    'Qualquer dúvida, estamos por aqui para ajudar. Bom projeto!',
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
 * Evaluates which new-signup and overdue (30m / 1h / 2h) alerts are due right now,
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

    // Check escalating overdue reminders at 30m, 1h, and 2h — always emit only the highest unfired reached milestone
    // (while marking lower milestones as satisfied) so opening the app after 2h sends 1 crisp 2h alert instead of 3 stacked alerts.
    const reached = OVERDUE_MILESTONES.filter((m) => wait.elapsedMinutes >= m.minutes);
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
