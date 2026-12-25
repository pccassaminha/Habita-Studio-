import assert from 'node:assert/strict';
import test from 'node:test';
import {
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
