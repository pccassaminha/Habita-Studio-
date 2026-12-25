import { PAYMENT_METHOD_LABELS, PAYMENT_METHOD_SHORT_LABELS, isValidPaymentMethod, type PaymentMethod } from './paymentSettings.ts';
import { partitionPendingUsers, type AdminAlertCandidate } from './adminAlerts.ts';

export type DashboardRange = '7d' | '14d' | '30d' | '6m';

export interface DashboardBillingEntry {
  docId?: string;
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  amountKz: number;
  paymentMethod: string;
  source: string;
  paidAt: string;
  isDuplicate?: boolean;
}

export interface DashboardChartPoint {
  key: string;
  label: string;
  fullLabel: string;
  amountKz: number;
  count: number;
}

export interface DashboardMethodRank {
  method: PaymentMethod | 'outro';
  label: string;
  shortLabel: string;
  amountKz: number;
  count: number;
  sharePct: number;
  isLeader: boolean;
}

export interface DashboardAnalytics {
  todayBilledKz: number;
  todayCount: number;
  yesterdayBilledKz: number;
  yesterdayCount: number;
  todayDeltaPct: number | null;
  currentMonthBilledKz: number;
  currentMonthCount: number;
  totalBilledKz: number;
  totalPaymentsCount: number;
  averageTicketKz: number;
  periodBilledKz: number;
  periodPaymentsCount: number;
  maxPointKz: number;
  series: DashboardChartPoint[];
  paymentMethodsRanking: DashboardMethodRank[];
  recentEntries: DashboardBillingEntry[];
  freshPendingCount: number;
  expiredPendingCount: number;
  activeClientsCount: number;
  conversionRate: number;
}

const MONTH_SHORT_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function toLocalDayKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function toLocalMonthKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

function parsePaidDate(iso: string | null | undefined): Date | null {
  if (!iso || typeof iso !== 'string') return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms);
}

function normalizeMethodKey(raw: string): PaymentMethod | 'outro' {
  const clean = String(raw ?? '').trim().toLowerCase();
  if (isValidPaymentMethod(clean)) return clean;
  if (clean.includes('express') || clean.includes('mcx')) return 'multicaixa_express';
  if (clean.includes('iban') || clean.includes('transf')) return 'transferencia_iban';
  if (clean.includes('ref')) return 'referencia';
  return 'outro';
}

export function computeDashboardAnalytics(params: {
  entries: DashboardBillingEntry[];
  users: AdminAlertCandidate[];
  range: DashboardRange;
  nowMs?: number;
}): DashboardAnalytics {
  const nowMs = params.nowMs ?? Date.now();
  const now = new Date(nowMs);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterdayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);

  const todayKey = toLocalDayKey(todayStart);
  const yesterdayKey = toLocalDayKey(yesterdayStart);
  const currentMonthKey = toLocalMonthKey(todayStart);

  // Exclude flagged duplicates so dashboard KPIs stay accurate
  const validEntries = (params.entries ?? []).filter((e) => !e.isDuplicate);

  let todayBilledKz = 0;
  let todayCount = 0;
  let yesterdayBilledKz = 0;
  let yesterdayCount = 0;
  let currentMonthBilledKz = 0;
  let currentMonthCount = 0;
  let totalBilledKz = 0;
  let totalPaymentsCount = 0;

  const byDay = new Map<string, { amountKz: number; count: number }>();
  const byMonth = new Map<string, { amountKz: number; count: number }>();

  const methodTotals: Record<PaymentMethod | 'outro', { amountKz: number; count: number }> = {
    multicaixa_express: { amountKz: 0, count: 0 },
    transferencia_iban: { amountKz: 0, count: 0 },
    referencia: { amountKz: 0, count: 0 },
    outro: { amountKz: 0, count: 0 },
  };

  for (const e of validEntries) {
    const amount = Math.max(0, Number(e.amountKz) || 0);
    totalBilledKz += amount;
    totalPaymentsCount += 1;

    const methodKey = normalizeMethodKey(e.paymentMethod);
    methodTotals[methodKey].amountKz += amount;
    methodTotals[methodKey].count += 1;

    const d = parsePaidDate(e.paidAt);
    if (!d) continue;

    const dk = toLocalDayKey(d);
    const mk = toLocalMonthKey(d);

    const prevDay = byDay.get(dk);
    if (prevDay) {
      prevDay.amountKz += amount;
      prevDay.count += 1;
    } else {
      byDay.set(dk, { amountKz: amount, count: 1 });
    }

    const prevMonth = byMonth.get(mk);
    if (prevMonth) {
      prevMonth.amountKz += amount;
      prevMonth.count += 1;
    } else {
      byMonth.set(mk, { amountKz: amount, count: 1 });
    }

    if (dk === todayKey) {
      todayBilledKz += amount;
      todayCount += 1;
    } else if (dk === yesterdayKey) {
      yesterdayBilledKz += amount;
      yesterdayCount += 1;
    }

    if (mk === currentMonthKey) {
      currentMonthBilledKz += amount;
      currentMonthCount += 1;
    }
  }

  const todayDeltaPct =
    yesterdayBilledKz > 0
      ? Math.round(((todayBilledKz - yesterdayBilledKz) / yesterdayBilledKz) * 100)
      : null;

  const averageTicketKz =
    totalPaymentsCount > 0 ? Math.round(totalBilledKz / totalPaymentsCount) : 0;

  // Build evolution series for selected range
  const series: DashboardChartPoint[] = [];
  if (params.range === '6m') {
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mk = toLocalMonthKey(d);
      const bucket = byMonth.get(mk) ?? { amountKz: 0, count: 0 };
      const monthName = MONTH_SHORT_PT[d.getMonth()] ?? '';
      series.push({
        key: mk,
        label: monthName,
        fullLabel: `${monthName} ${d.getFullYear()}`,
        amountKz: bucket.amountKz,
        count: bucket.count,
      });
    }
  } else {
    const days = params.range === '7d' ? 7 : params.range === '14d' ? 14 : 30;
    for (let i = days - 1; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const dk = toLocalDayKey(d);
      const bucket = byDay.get(dk) ?? { amountKz: 0, count: 0 };
      const dd = pad2(d.getDate());
      const mm = pad2(d.getMonth() + 1);
      series.push({
        key: dk,
        label: `${dd}/${mm}`,
        fullLabel: i === 0 ? `Hoje (${dd}/${mm})` : i === 1 ? `Ontem (${dd}/${mm})` : `${dd}/${mm}/${d.getFullYear()}`,
        amountKz: bucket.amountKz,
        count: bucket.count,
      });
    }
  }

  const periodBilledKz = series.reduce((sum, pt) => sum + pt.amountKz, 0);
  const periodPaymentsCount = series.reduce((sum, pt) => sum + pt.count, 0);
  const maxPointKz = series.reduce((mx, pt) => Math.max(mx, pt.amountKz), 0);

  // Payment methods ranking sorted descending by billed amount, then count
  const coreMethods: Array<PaymentMethod | 'outro'> = [
    'multicaixa_express',
    'transferencia_iban',
    'referencia',
  ];
  if (methodTotals.outro.amountKz > 0 || methodTotals.outro.count > 0) {
    coreMethods.push('outro');
  }

  const rawRank = coreMethods
    .map((method) => {
      const stats = methodTotals[method];
      const label =
        method === 'outro' ? 'Outro método' : PAYMENT_METHOD_LABELS[method];
      const shortLabel =
        method === 'outro' ? 'Outro' : PAYMENT_METHOD_SHORT_LABELS[method];
      const sharePct =
        totalBilledKz > 0 ? Math.round((stats.amountKz / totalBilledKz) * 100) : 0;
      return {
        method,
        label,
        shortLabel,
        amountKz: stats.amountKz,
        count: stats.count,
        sharePct,
        isLeader: false,
      };
    })
    .sort((a, b) => b.amountKz - a.amountKz || b.count - a.count);

  if (rawRank.length > 0 && rawRank[0].amountKz > 0) {
    rawRank[0].isLeader = true;
  }

  // Recent confirmed entries sorted newest first
  const recentEntries = [...validEntries]
    .sort((a, b) => {
      const ta = Date.parse(a.paidAt || '') || 0;
      const tb = Date.parse(b.paidAt || '') || 0;
      return tb - ta;
    })
    .slice(0, 6);

  // Operational counts from non-admin users
  const clientUsers = (params.users ?? []).filter((u) => u.role !== 'admin');
  const { freshPending, awaitingPayment } = partitionPendingUsers(clientUsers, nowMs);
  const activeClientsCount = clientUsers.filter((u) => u.approvalStatus === 'aprovado').length;
  const conversionRate =
    clientUsers.length > 0 ? Math.round((activeClientsCount / clientUsers.length) * 100) : 0;

  return {
    todayBilledKz,
    todayCount,
    yesterdayBilledKz,
    yesterdayCount,
    todayDeltaPct,
    currentMonthBilledKz,
    currentMonthCount,
    totalBilledKz,
    totalPaymentsCount,
    averageTicketKz,
    periodBilledKz,
    periodPaymentsCount,
    maxPointKz,
    series,
    paymentMethodsRanking: rawRank,
    recentEntries,
    freshPendingCount: freshPending.length,
    expiredPendingCount: awaitingPayment.length,
    activeClientsCount,
    conversionRate,
  };
}
