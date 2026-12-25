import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAdminNotificationReadKey,
  buildApprovedWelcomeWhatsApp,
  buildPaymentPageUrl,
  buildPendingPaymentRecoveryEmail,
  buildPendingPaymentRecoveryWhatsApp,
  buildSmsQuickUrl,
  buildSmsReminderMessage,
  computePendingWaitInfo,
  countUnreadAdminNotifications,
  evaluateDueAdminAlerts,
  formatSmsE164,
  getStageLabel,
  isAwaitingPaymentPending,
  isExpiredPendingWait,
  loadReadNotificationKeys,
  markAdminNotificationsRead,
  partitionPendingUsers,
  type AdminAlertCandidate,
} from './adminAlerts.ts';

const baseUser: AdminAlertCandidate = {
  id: 42,
  email: 'cliente@exemplo.com',
  displayName: 'Maria Silva',
  phone: '923456789',
  approvalStatus: 'pendente',
  role: 'user',
  createdAt: '2026-12-24T12:00:00.000Z',
};

test('computePendingWaitInfo classifies new, 1h, 3h, and next-day 12h overdue stages (no 30m)', () => {
  const t0 = new Date(2026, 11, 24, 15, 0, 0).getTime(); // Dec 24, 15:00 local
  const user: AdminAlertCandidate = { ...baseUser, createdAt: new Date(t0).toISOString() };
  assert.equal(computePendingWaitInfo(user, t0 + 30 * 60_000).stage, 'new');
  assert.equal(computePendingWaitInfo(user, t0 + 59 * 60_000).stage, 'new');
  assert.equal(computePendingWaitInfo(user, t0 + 60 * 60_000).stage, 'overdue_1h');
  assert.equal(computePendingWaitInfo(user, t0 + 180 * 60_000).stage, 'overdue_3h');
  assert.equal(computePendingWaitInfo(user, t0 + 185 * 60_000).label, 'há 3h 5min');

  const nextDay1159 = new Date(2026, 11, 25, 11, 59, 0).getTime();
  const nextDay1200 = new Date(2026, 11, 25, 12, 0, 0).getTime();
  assert.equal(computePendingWaitInfo(user, nextDay1159).stage, 'overdue_3h');
  assert.equal(computePendingWaitInfo(user, nextDay1200).stage, 'overdue_next_day_12h');
});

test('evaluateDueAdminAlerts fires new and highest reached overdue milestone once without spam', () => {
  const t0 = new Date(2026, 11, 24, 15, 0, 0).getTime();
  const user: AdminAlertCandidate = { ...baseUser, createdAt: new Date(t0).toISOString() };
  const fired = new Set<string>();

  // Fresh signup (2 min ago) triggers new alert once
  const r1 = evaluateDueAdminAlerts([user], t0 + 2 * 60_000, fired);
  assert.equal(r1.newAlerts.length, 1);
  assert.equal(r1.overdueAlerts.length, 0);
  r1.newAlerts.forEach((a) => fired.add(a.key));

  // At 30 min does NOT trigger any reminder
  const r30 = evaluateDueAdminAlerts([user], t0 + 30 * 60_000, fired);
  assert.equal(r30.newAlerts.length, 0);
  assert.equal(r30.overdueAlerts.length, 0);

  // At 3h10m overdue without having fired 1h, emits only 1 overdue_3h alert and seeds lower keys
  const r3 = evaluateDueAdminAlerts([user], t0 + 190 * 60_000, fired);
  assert.equal(r3.overdueAlerts.length, 1);
  assert.equal(r3.overdueAlerts[0].stage, 'overdue_3h');
  r3.seedKeys.forEach((k) => fired.add(k));
  r3.overdueAlerts.forEach((a) => fired.add(a.key));

  // Already fired 3h does not repeat hourly (e.g. at 4h, 5h, 6h)
  const r4 = evaluateDueAdminAlerts([user], t0 + 240 * 60_000, fired);
  assert.equal(r4.overdueAlerts.length, 0);

  // Next day at 12:00 fires exactly once
  const nextDay1200 = new Date(2026, 11, 25, 12, 0, 0).getTime();
  const r5 = evaluateDueAdminAlerts([user], nextDay1200, fired);
  assert.equal(r5.overdueAlerts.length, 1);
  assert.equal(r5.overdueAlerts[0].stage, 'overdue_next_day_12h');
  r5.overdueAlerts.forEach((a) => fired.add(a.key));

  // Does not fire again later on the same day or following days
  const nextDay1800 = new Date(2026, 11, 25, 18, 0, 0).getTime();
  const r6 = evaluateDueAdminAlerts([user], nextDay1800, fired);
  assert.equal(r6.overdueAlerts.length, 0);
});

test('evaluateDueAdminAlerts ignores approved users and admins', () => {
  const t0 = Date.parse('2026-12-24T12:00:00.000Z');
  const res = evaluateDueAdminAlerts(
    [
      { ...baseUser, approvalStatus: 'aprovado' },
      { ...baseUser, id: 2, email: 'admin@exemplo.com', role: 'admin' },
    ],
    t0 + 180 * 60_000,
    new Set(),
  );
  assert.equal(res.newAlerts.length, 0);
  assert.equal(res.overdueAlerts.length, 0);
});

test('SMS phone normalization and reminder message builders produce valid Angola E.164 links', () => {
  assert.equal(formatSmsE164('923 456 789'), '+244923456789');
  assert.equal(formatSmsE164('+244923456789'), '+244923456789');
  const msg = buildSmsReminderMessage(baseUser, 'overdue_1h', 'há 1h 5min');
  assert.match(msg, /1h em atraso/i);
  assert.match(msg, /Maria Silva/);
  const smsUrl = buildSmsQuickUrl('923456789', msg);
  assert.ok(smsUrl && smsUrl.startsWith('sms:+244923456789?body='));
});

test('alerts and SMS reminders include captured payment method signature when available', () => {
  const t0 = Date.parse('2026-12-24T12:00:00.000Z');
  const candidate: AdminAlertCandidate = {
    ...baseUser,
    selectedPaymentMethod: 'transferencia_iban',
    paymentReference: 'SIG|copy|IBAN BAI (…9012)',
  };
  const evalRes = evaluateDueAdminAlerts([candidate], t0 + 2 * 60_000, new Set());
  assert.equal(evalRes.newAlerts.length, 1);
  assert.match(evalRes.newAlerts[0].body, /BAI/i);

  const smsMsg = buildSmsReminderMessage(candidate, 'overdue_3h', 'há 3h 5min');
  assert.match(smsMsg, /BAI/i);
});

test('buildPendingPaymentRecoveryEmail generates Gmail compose link with payment URL and Lifetime option', () => {
  assert.equal(
    buildPaymentPageUrl('https://habita.ao/'),
    'https://habita.ao/?area=pagamentos',
  );

  const monthlyLead = buildPendingPaymentRecoveryEmail({
    user: {
      ...baseUser,
      requestedPlanTier: 'mensal_1000',
      selectedPaymentMethod: 'multicaixa_express',
      paymentReference: 'SIG|copy|Express Principal (923 456 789)',
    },
    origin: 'https://habita.ao',
  });

  assert.equal(monthlyLead.to, 'cliente@exemplo.com');
  assert.match(monthlyLead.subject, /pendente/i);
  assert.match(monthlyLead.body, /Olá, Maria!/);
  assert.match(monthlyLead.body, /Plano Mensal/);
  assert.match(monthlyLead.body, /Plano Vitalício/);
  assert.match(monthlyLead.body, /https:\/\/habita\.ao\/\?area=pagamentos/);
  assert.match(monthlyLead.body, /923 456 789/);
  assert.ok(monthlyLead.gmailUrl.startsWith('https://mail.google.com/mail/?'));
  const parsed = new URL(monthlyLead.gmailUrl);
  assert.equal(parsed.searchParams.get('view'), 'cm');
  assert.equal(parsed.searchParams.get('to'), 'cliente@exemplo.com');
  assert.equal(parsed.searchParams.get('su'), monthlyLead.subject);
  assert.ok(monthlyLead.mailtoUrl.startsWith('mailto:cliente%40exemplo.com'));

  const lifetimeLead = buildPendingPaymentRecoveryEmail({
    user: {
      ...baseUser,
      requestedPlanTier: 'vitalicio_3500',
    },
    origin: 'https://habita.ao',
  });
  assert.match(lifetimeLead.subject, /Vitalício/);
  assert.match(lifetimeLead.body, /pagamento único/i);
});

test('buildPendingPaymentRecoveryWhatsApp generates wa.me link with payment URL, method, and Lifetime option', () => {
  const wa = buildPendingPaymentRecoveryWhatsApp({
    user: {
      ...baseUser,
      phone: '923 456 789',
      requestedPlanTier: 'mensal_1000',
      selectedPaymentMethod: 'transferencia_iban',
      paymentReference: 'SIG|copy|IBAN BAI (…9012)',
    },
    origin: 'https://habita.ao',
  });
  assert.ok(wa.whatsappUrl.startsWith('https://wa.me/244923456789?text='));
  assert.match(wa.message, /\*Maria\*/);
  assert.match(wa.message, /Plano Mensal/);
  assert.match(wa.message, /Plano Vitalício/);
  assert.match(wa.message, /https:\/\/habita\.ao\/\?area=pagamentos/);
  assert.match(wa.message, /BAI/);
  assert.equal(/\p{Extended_Pictographic}/u.test(wa.message), false);

  const noPhone = buildPendingPaymentRecoveryWhatsApp({
    user: { ...baseUser, phone: '' },
    origin: 'https://habita.ao',
  });
  assert.equal(noPhone.whatsappUrl, '');
});

test('buildApprovedWelcomeWhatsApp generates organized liberation message with direct app link', () => {
  const life = buildApprovedWelcomeWhatsApp({
    user: {
      ...baseUser,
      approvalStatus: 'aprovado',
      planTier: 'vitalicio_3500',
    },
    origin: 'https://habita.ao',
  });
  assert.ok(life.whatsappUrl.startsWith('https://wa.me/244923456789?text='));
  assert.match(life.message, /CONTA LIBERADA/);
  assert.match(life.message, /\*Maria\*/);
  assert.match(life.message, /Plano Vitalício/);
  assert.match(life.message, /https:\/\/habita\.ao\//);
  assert.match(life.message, /cliente@exemplo\.com/);
  assert.equal(/\p{Extended_Pictographic}/u.test(life.message), false);

  const monthly = buildApprovedWelcomeWhatsApp({
    user: {
      ...baseUser,
      approvalStatus: 'aprovado',
      planTier: 'mensal_1000',
      planExpiresAt: '2027-01-24T00:00:00.000Z',
    },
    origin: 'https://habita.ao',
  });
  assert.match(monthly.message, /Plano Mensal/);
  assert.match(monthly.message, /24\/01\/2027/);
  assert.equal(/\p{Extended_Pictographic}/u.test(monthly.message), false);
});

test('partitionPendingUsers moves pending requests >= 5 hours into awaitingPayment (Expirados) and keeps < 5h fresh', () => {
  const nowMs = Date.parse('2026-12-25T15:00:00.000Z');
  const fresh10m: AdminAlertCandidate = {
    ...baseUser,
    id: 1,
    createdAt: new Date(nowMs - 10 * 60_000).toISOString(),
  };
  const fresh4h59m: AdminAlertCandidate = {
    ...baseUser,
    id: 2,
    createdAt: new Date(nowMs - 299 * 60_000).toISOString(),
  };
  const expiredExact5h: AdminAlertCandidate = {
    ...baseUser,
    id: 3,
    createdAt: new Date(nowMs - 300 * 60_000).toISOString(),
  };
  const expired6h: AdminAlertCandidate = {
    ...baseUser,
    id: 4,
    createdAt: new Date(nowMs - 360 * 60_000).toISOString(),
  };
  const noTimestamp: AdminAlertCandidate = {
    ...baseUser,
    id: 5,
    createdAt: null,
    paymentConfirmedAt: null,
  };
  const approvedOld: AdminAlertCandidate = {
    ...baseUser,
    id: 6,
    approvalStatus: 'aprovado',
    createdAt: new Date(nowMs - 600 * 60_000).toISOString(),
  };
  const archivedOld: AdminAlertCandidate = {
    ...baseUser,
    id: 7,
    approvalStatus: 'arquivado',
    createdAt: new Date(nowMs - 600 * 60_000).toISOString(),
  };
  const adminUser: AdminAlertCandidate = {
    ...baseUser,
    id: 8,
    role: 'admin',
    createdAt: new Date(nowMs - 600 * 60_000).toISOString(),
  };

  assert.equal(isAwaitingPaymentPending(fresh10m, nowMs), false);
  assert.equal(isAwaitingPaymentPending(fresh4h59m, nowMs), false);
  assert.equal(isAwaitingPaymentPending(expiredExact5h, nowMs), true);
  assert.equal(isAwaitingPaymentPending(expired6h, nowMs), true);
  assert.equal(isAwaitingPaymentPending(noTimestamp, nowMs), false);
  assert.equal(isAwaitingPaymentPending(approvedOld, nowMs), false);

  assert.equal(isExpiredPendingWait(computePendingWaitInfo(fresh4h59m, nowMs)), false);
  assert.equal(isExpiredPendingWait(computePendingWaitInfo(expiredExact5h, nowMs)), true);

  const { freshPending, awaitingPayment } = partitionPendingUsers(
    [fresh10m, fresh4h59m, expiredExact5h, expired6h, noTimestamp, approvedOld, archivedOld, adminUser],
    nowMs,
  );
  assert.deepEqual(
    freshPending.map((u) => u.id),
    [1, 2, 5],
  );
  assert.deepEqual(
    awaitingPayment.map((u) => u.id),
    [3, 4],
  );
});

test('getStageLabel keeps 3h+ non-expired and marks next-day 12h as Expirado', () => {
  assert.equal(getStageLabel('new'), 'Nova inscrição');
  assert.equal(getStageLabel('overdue_1h'), '1h+ em atraso');
  assert.equal(getStageLabel('overdue_3h'), '3h+ em atraso');
  assert.equal(getStageLabel('overdue_next_day_12h'), 'Expirado');
});

test('recovery WhatsApp and Email messages omit redundant Multicaixa Express Principal labels', () => {
  const settingsWithRedundantLabel = {
    paymentMethods: [
      {
        id: 'mcx_1',
        type: 'multicaixa_express' as const,
        label: 'Multicaixa Express Principal',
        enabled: true,
        accountValue: '921 167 980',
        holderName: 'Habita Studio Angola',
        bankOrEntity: '',
        instructions: '',
      },
    ],
  };
  const userWithLegacyRedundant: AdminAlertCandidate = {
    ...baseUser,
    selectedPaymentMethod: 'multicaixa_express',
    paymentReference: 'HS-MUL-1|Multicaixa Express Principal (921 167 980)',
    paymentConfirmedAt: '2026-12-25T09:37:00.000Z',
  };

  const wa = buildPendingPaymentRecoveryWhatsApp({
    user: userWithLegacyRedundant,
    paymentSettings: settingsWithRedundantLabel,
    origin: 'https://habita.ao',
  });
  assert.match(wa.message, /Método: Multicaixa Express \(921 167 980\)/);
  assert.match(wa.message, /• Multicaixa Express: 921 167 980/);
  assert.doesNotMatch(wa.message, /Multicaixa Express Principal/);
  assert.equal(/\p{Extended_Pictographic}/u.test(wa.message), false);

  const email = buildPendingPaymentRecoveryEmail({
    user: userWithLegacyRedundant,
    paymentSettings: settingsWithRedundantLabel,
    origin: 'https://habita.ao',
  });
  assert.match(email.body, /Método: Multicaixa Express \(921 167 980\)/);
  assert.match(email.body, /• Multicaixa Express: 921 167 980/);
  assert.doesNotMatch(email.body, /Multicaixa Express Principal/);
});

test('admin bell notifications clear unread badge once opened and persist read state', () => {
  const mem = new Map<string, string>();
  const storage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };

  const pending4 = [
    { id: 1, paymentConfirmedAt: null },
    { id: 2, paymentConfirmedAt: '2026-12-25T08:00:00.000Z' },
    { id: 3, paymentConfirmedAt: null },
    { id: 4, paymentConfirmedAt: null },
  ];

  let readKeys = loadReadNotificationKeys(storage);
  assert.equal(countUnreadAdminNotifications(pending4, readKeys), 4);

  // Admin opens notifications -> all 4 marked read immediately
  readKeys = markAdminNotificationsRead(pending4, readKeys, storage);
  assert.equal(countUnreadAdminNotifications(pending4, readKeys), 0);

  // Reloading from storage keeps unread count at 0
  const reloadedKeys = loadReadNotificationKeys(storage);
  assert.equal(countUnreadAdminNotifications(pending4, reloadedKeys), 0);

  // A 5th brand-new pending user arrives -> only 1 unread badge
  const pending5 = [...pending4, { id: 5, paymentConfirmedAt: null }];
  assert.equal(countUnreadAdminNotifications(pending5, reloadedKeys), 1);

  // User 1 newly confirms payment -> surfaces as 1 additional unread item
  const pendingConfirmed = pending5.map((u) =>
    u.id === 1 ? { ...u, paymentConfirmedAt: '2026-12-25T10:15:00.000Z' } : u,
  );
  assert.equal(countUnreadAdminNotifications(pendingConfirmed, reloadedKeys), 2);
  assert.equal(
    buildAdminNotificationReadKey({ id: 1, paymentConfirmedAt: '2026-12-25T10:15:00.000Z' }),
    '1|confirmed',
  );
});

