export type AdminAlertStage = 'new' | 'overdue_30m' | 'overdue_1h' | 'overdue_2h';

export interface AdminAlertCandidate {
  id: number;
  email: string;
  displayName: string;
  phone: string;
  approvalStatus: 'pendente' | 'aprovado' | 'arquivado';
  role: string;
  paymentConfirmedAt?: string | null;
  createdAt?: string | null;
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

export function buildAlertCopy(
  user: AdminAlertCandidate,
  stage: AdminAlertStage,
  elapsedLabel: string,
): { title: string; body: string } {
  const name = user.displayName || user.email || 'Novo cliente';
  const contact = user.phone ? `${name} (${user.phone})` : name;
  if (stage === 'overdue_2h') {
    return {
      title: 'Atraso crítico (2h+): ativação pendente',
      body: `${contact} aguarda aprovação ${elapsedLabel}. Toque para abrir e ativar agora.`,
    };
  }
  if (stage === 'overdue_1h') {
    return {
      title: 'Lembrete 1h: inscrição por aprovar',
      body: `${contact} continua pendente ${elapsedLabel}. Toque para abrir a área de ativação.`,
    };
  }
  if (stage === 'overdue_30m') {
    return {
      title: 'Lembrete 30 min: cliente aguardando',
      body: `${contact} ainda não foi ativado (${elapsedLabel}). Toque para conferir e aprovar.`,
    };
  }
  return {
    title: 'Nova inscrição pendente',
    body: `${contact} acabou de se inscrever e precisa de aprovação. Toque para abrir.`,
  };
}

export function buildSmsReminderMessage(
  user: AdminAlertCandidate,
  stage: AdminAlertStage,
  elapsedLabel: string,
): string {
  const name = user.displayName || user.email || 'Cliente';
  const phonePart = user.phone ? ` Tel: ${user.phone}.` : '';
  const urgency =
    stage === 'overdue_2h'
      ? 'URGENTE (2h+ em atraso)'
      : stage === 'overdue_1h'
        ? 'Lembrete (1h em atraso)'
        : stage === 'overdue_30m'
          ? 'Lembrete (30 min em atraso)'
          : 'Nova inscrição';
  return `Habita Studio — ${urgency}: ${name} aguarda aprovação ${elapsedLabel}.${phonePart} Aceda ao Painel Admin para ativar.`;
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
