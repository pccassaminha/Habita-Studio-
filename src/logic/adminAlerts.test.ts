import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildApprovedWelcomeWhatsApp,
  buildPaymentPageUrl,
  buildPendingPaymentRecoveryEmail,
  buildPendingPaymentRecoveryWhatsApp,
  buildSmsQuickUrl,
  buildSmsReminderMessage,
  computePendingWaitInfo,
  evaluateDueAdminAlerts,
  formatSmsE164,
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

test('computePendingWaitInfo classifies new, 30m, 1h, and 2h overdue stages accurately', () => {
  const t0 = Date.parse('2026-12-24T12:00:00.000Z');
  assert.equal(computePendingWaitInfo(baseUser, t0 + 5 * 60_000).stage, 'new');
  assert.equal(computePendingWaitInfo(baseUser, t0 + 30 * 60_000).stage, 'overdue_30m');
  assert.equal(computePendingWaitInfo(baseUser, t0 + 60 * 60_000).stage, 'overdue_1h');
  assert.equal(computePendingWaitInfo(baseUser, t0 + 125 * 60_000).stage, 'overdue_2h');
  assert.equal(computePendingWaitInfo(baseUser, t0 + 125 * 60_000).label, 'há 2h 5min');
});

test('evaluateDueAdminAlerts fires new and highest reached overdue milestone once without spam', () => {
  const t0 = Date.parse('2026-12-24T12:00:00.000Z');
  const fired = new Set<string>();

  // Fresh signup (2 min ago) triggers new alert once
  const r1 = evaluateDueAdminAlerts([baseUser], t0 + 2 * 60_000, fired);
  assert.equal(r1.newAlerts.length, 1);
  assert.equal(r1.overdueAlerts.length, 0);
  r1.newAlerts.forEach((a) => fired.add(a.key));

  // Re-evaluating at 5 min does not duplicate
  const r2 = evaluateDueAdminAlerts([baseUser], t0 + 5 * 60_000, fired);
  assert.equal(r2.newAlerts.length, 0);
  assert.equal(r2.overdueAlerts.length, 0);

  // At 2h10m overdue without having fired 30m/1h, emits only 1 overdue_2h alert and seeds lower keys
  const r3 = evaluateDueAdminAlerts([baseUser], t0 + 130 * 60_000, fired);
  assert.equal(r3.overdueAlerts.length, 1);
  assert.equal(r3.overdueAlerts[0].stage, 'overdue_2h');
  r3.seedKeys.forEach((k) => fired.add(k));
  r3.overdueAlerts.forEach((a) => fired.add(a.key));

  // Already fired 2h does not fire again
  const r4 = evaluateDueAdminAlerts([baseUser], t0 + 150 * 60_000, fired);
  assert.equal(r4.overdueAlerts.length, 0);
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

  const smsMsg = buildSmsReminderMessage(candidate, 'overdue_30m', 'há 32 min');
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
});




