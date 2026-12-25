import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeDashboardAnalytics,
  type DashboardBillingEntry,
} from './adminDashboard.ts';
import type { AdminAlertCandidate } from './adminAlerts.ts';

const baseUser: AdminAlertCandidate = {
  id: 1,
  email: 'u1@exemplo.ao',
  displayName: 'Cliente Um',
  phone: '923000111',
  approvalStatus: 'aprovado',
  role: 'user',
  createdAt: '2026-12-25T10:00:00.000Z',
};

test('computeDashboardAnalytics calculates today revenue, yesterday delta, series, and top payment method', () => {
  const now = new Date(2026, 11, 25, 14, 30, 0); // Dec 25, 2026 14:30 local
  const todayIso1 = new Date(2026, 11, 25, 9, 15, 0).toISOString();
  const todayIso2 = new Date(2026, 11, 25, 11, 45, 0).toISOString();
  const yesterdayIso = new Date(2026, 11, 24, 16, 0, 0).toISOString();
  const threeDaysAgoIso = new Date(2026, 11, 22, 10, 0, 0).toISOString();

  const entries: DashboardBillingEntry[] = [
    {
      id: 1,
      userId: 1,
      userName: 'José Peterson',
      userEmail: 'jose@exemplo.ao',
      amountKz: 3500,
      paymentMethod: 'multicaixa_express',
      source: 'aprovacao',
      paidAt: todayIso1,
    },
    {
      id: 2,
      userId: 2,
      userName: 'Maria Silva',
      userEmail: 'maria@exemplo.ao',
      amountKz: 1500,
      paymentMethod: 'multicaixa_express',
      source: 'aprovacao',
      paidAt: todayIso2,
    },
    {
      // Flagged duplicate should be ignored in dashboard KPIs
      id: 99,
      userId: 2,
      userName: 'Maria Silva',
      userEmail: 'maria@exemplo.ao',
      amountKz: 1500,
      paymentMethod: 'multicaixa_express',
      source: 'aprovacao',
      paidAt: todayIso2,
      isDuplicate: true,
    },
    {
      id: 3,
      userId: 3,
      userName: 'Gabriel Mabuila',
      userEmail: 'gabriel@exemplo.ao',
      amountKz: 3500,
      paymentMethod: 'transferencia_iban',
      source: 'aprovacao',
      paidAt: yesterdayIso,
    },
    {
      id: 4,
      userId: 4,
      userName: 'Pedro Works',
      userEmail: 'pedro@exemplo.ao',
      amountKz: 1500,
      paymentMethod: 'referencia',
      source: 'aprovacao',
      paidAt: threeDaysAgoIso,
    },
  ];

  const users: AdminAlertCandidate[] = [
    baseUser,
    { ...baseUser, id: 2, approvalStatus: 'aprovado' },
    {
      ...baseUser,
      id: 3,
      approvalStatus: 'pendente',
      createdAt: new Date(now.getTime() - 220 * 60_000).toISOString(), // 3h 40m -> still fresh (< 5h)
    },
    {
      ...baseUser,
      id: 4,
      approvalStatus: 'pendente',
      createdAt: new Date(now.getTime() - 310 * 60_000).toISOString(), // 5h 10m -> expired (>= 5h)
    },
    { ...baseUser, id: 5, role: 'admin', approvalStatus: 'aprovado' },
  ];

  const res = computeDashboardAnalytics({
    entries,
    users,
    range: '7d',
    nowMs: now.getTime(),
  });

  assert.equal(res.todayBilledKz, 5000);
  assert.equal(res.todayCount, 2);
  assert.equal(res.yesterdayBilledKz, 3500);
  assert.equal(res.todayDeltaPct, 43); // (5000 - 3500) / 3500 = 42.85%
  assert.equal(res.totalBilledKz, 10000);
  assert.equal(res.totalPaymentsCount, 4);
  assert.equal(res.averageTicketKz, 2500);
  assert.equal(res.series.length, 7);
  assert.equal(res.series[6].amountKz, 5000); // Today is last point
  assert.equal(res.series[5].amountKz, 3500); // Yesterday is second to last
  assert.equal(res.periodBilledKz, 10000);
  assert.equal(res.maxPointKz, 5000);

  // Payment method ranking sorted descending
  assert.equal(res.paymentMethodsRanking[0].method, 'multicaixa_express');
  assert.equal(res.paymentMethodsRanking[0].amountKz, 5000);
  assert.equal(res.paymentMethodsRanking[0].sharePct, 50);
  assert.equal(res.paymentMethodsRanking[0].isLeader, true);
  assert.equal(res.paymentMethodsRanking[1].method, 'transferencia_iban');
  assert.equal(res.paymentMethodsRanking[1].isLeader, false);
  assert.equal(res.paymentMethodsRanking[2].method, 'referencia');

  // Operational counts exclude admin
  assert.equal(res.freshPendingCount, 1);
  assert.equal(res.expiredPendingCount, 1);
  assert.equal(res.activeClientsCount, 2);
  assert.equal(res.conversionRate, 50);
});

test('computeDashboardAnalytics builds 6-month series and handles empty state cleanly', () => {
  const now = new Date(2026, 11, 25, 12, 0, 0);
  const res = computeDashboardAnalytics({
    entries: [],
    users: [],
    range: '6m',
    nowMs: now.getTime(),
  });
  assert.equal(res.series.length, 6);
  assert.equal(res.todayBilledKz, 0);
  assert.equal(res.todayDeltaPct, null);
  assert.equal(res.paymentMethodsRanking.every((m) => !m.isLeader), true);
  assert.equal(res.series[5].label, 'Dez');
});
