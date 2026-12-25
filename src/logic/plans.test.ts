import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAN_DEFAULTS,
  buildDownloadPlantKey,
  computePendingBillingPotential,
  computePlanExpiresAtIso,
  formatPendingPotentialBreakdown,
  getDownloadQuotaStatus,
  getPlanDisplayMeta,
  getPlanPriceForTier,
  getPlanQuotaStatus,
  isPlanExpired,
  isValidPlanTier,
  resolveEffectivePlanTier,
  resolvePendingPlanTier,
} from './plans.ts';

test('plan tier validation and legacy grandfathering defaults', () => {
  assert.equal(isValidPlanTier('mensal_1000'), true);
  assert.equal(isValidPlanTier('vitalicio_3500'), true);
  assert.equal(isValidPlanTier('free'), false);

  // Legacy approved users without explicit planTier keep lifetime access
  assert.equal(resolveEffectivePlanTier(undefined, 'aprovado'), 'vitalicio_3500');
  // Unapproved/new users default to mensal_1000 entry tier unless changed
  assert.equal(resolveEffectivePlanTier(undefined, 'pendente'), 'mensal_1000');
  assert.equal(resolveEffectivePlanTier('mensal_1000', 'aprovado'), 'mensal_1000');
});

test('computePlanExpiresAtIso returns 30 days for monthly and null for lifetime', () => {
  const base = new Date('2026-01-01T12:00:00.000Z');
  assert.equal(computePlanExpiresAtIso('vitalicio_3500', base), null);
  const exp = computePlanExpiresAtIso('mensal_1000', base, 30);
  assert.equal(exp, '2026-01-31T12:00:00.000Z');
});

test('monthly plan enforces 30-day expiration and 10 floorplan limit', () => {
  const now = new Date('2026-02-01T12:00:00.000Z');
  const activeExp = '2026-02-15T12:00:00.000Z';
  const expiredExp = '2026-01-31T12:00:00.000Z';

  // Active monthly user with 3 used -> 7 remaining
  const active = getPlanQuotaStatus({
    role: 'user',
    approvalStatus: 'aprovado',
    planTier: 'mensal_1000',
    planExpiresAt: activeExp,
    generationsUsed: 3,
    now,
  });
  assert.equal(active.canGenerate, true);
  assert.equal(active.limit, 10);
  assert.equal(active.used, 3);
  assert.equal(active.remaining, 7);
  assert.equal(active.daysRemaining, 14);
  assert.equal(active.isExpired, false);
  assert.equal(active.reasonIfBlocked, null);

  // Monthly user at 10/10 -> blocked by limit_reached
  const maxed = getPlanQuotaStatus({
    role: 'user',
    approvalStatus: 'aprovado',
    planTier: 'mensal_1000',
    planExpiresAt: activeExp,
    generationsUsed: 10,
    now,
  });
  assert.equal(maxed.canGenerate, false);
  assert.equal(maxed.limitReached, true);
  assert.equal(maxed.remaining, 0);
  assert.equal(maxed.reasonIfBlocked, 'limit_reached');

  // Expired monthly user -> blocked by expired
  const expired = getPlanQuotaStatus({
    role: 'user',
    approvalStatus: 'aprovado',
    planTier: 'mensal_1000',
    planExpiresAt: expiredExp,
    generationsUsed: 2,
    now,
  });
  assert.equal(isPlanExpired({ role: 'user', approvalStatus: 'aprovado', planTier: 'mensal_1000', planExpiresAt: expiredExp, now }), true);
  assert.equal(expired.canGenerate, false);
  assert.equal(expired.isExpired, true);
  assert.equal(expired.reasonIfBlocked, 'expired');
});

test('lifetime plan and admin have unlimited non-expiring access', () => {
  const now = new Date('2026-06-01T00:00:00.000Z');
  const lifetime = getPlanQuotaStatus({
    role: 'user',
    approvalStatus: 'aprovado',
    planTier: 'vitalicio_3500',
    planExpiresAt: '2026-01-01T00:00:00.000Z', // ignored for lifetime
    generationsUsed: 250,
    now,
  });
  assert.equal(lifetime.isLifetime, true);
  assert.equal(lifetime.isUnlimited, true);
  assert.equal(lifetime.isExpired, false);
  assert.equal(lifetime.canGenerate, true);
  assert.equal(lifetime.limit, null);

  const admin = getPlanQuotaStatus({
    role: 'admin',
    approvalStatus: 'aprovado',
    planTier: 'mensal_1000',
    generationsUsed: 99,
    now,
  });
  assert.equal(admin.isAdmin, true);
  assert.equal(admin.canGenerate, true);
  assert.equal(admin.isUnlimited, true);
});

test('plan pricing helpers expose 1.000 Kz monthly and 3.500 Kz lifetime metadata', () => {
  assert.equal(getPlanPriceForTier('mensal_1000', {}), PLAN_DEFAULTS.mensalPriceKz);
  assert.equal(getPlanPriceForTier('vitalicio_3500', {}), PLAN_DEFAULTS.vitalicioPriceKz);

  const m = getPlanDisplayMeta('mensal_1000', { monthlyPlanPriceKz: 1000, monthlyPlanLimit: 10 });
  assert.equal(m.priceKz, 1000);
  assert.match(m.badge, /10 plantas/);
  // Must stay presented cleanly as Plano Mensal (no "teste" or loud 3-download badge on home card)
  assert.doesNotMatch(m.summary, /teste/i);
  assert.doesNotMatch(m.badge, /3 downloads/i);

  const v = getPlanDisplayMeta('vitalicio_3500', { planPriceKz: 3500 });
  assert.equal(v.priceKz, 3500);
  assert.equal(v.highlighted, true);
});

test('monthly plan caps downloads at 3 distinct plants while allowing re-downloads and unlimited lifetime/admin', () => {
  const now = new Date('2026-02-01T12:00:00.000Z');
  const activeExp = '2026-02-28T12:00:00.000Z';
  const expiredExp = '2026-01-15T12:00:00.000Z';

  const p1 = buildDownloadPlantKey('Casa T3 Moderna', '15×20m · 1p');
  const p1AccentVariant = buildDownloadPlantKey('  casa   t3  modérna ', '15×20m · 1p');
  assert.equal(p1, p1AccentVariant);
  const p2 = buildDownloadPlantKey('Duplex T4', '12×18m · 2p');
  const p3 = buildDownloadPlantKey('Anexo T1', '10×12m · 1p');
  const p4 = buildDownloadPlantKey('Mansão Imperial', '25×30m · 2p');

  // 2 downloaded -> 3rd distinct plant allowed
  const qAllowThird = getDownloadQuotaStatus({
    role: 'user',
    approvalStatus: 'aprovado',
    planTier: 'mensal_1000',
    planExpiresAt: activeExp,
    downloadedPlantKeys: [p1, p2],
    targetPlantKey: p3,
    now,
  });
  assert.equal(qAllowThird.canDownload, true);
  assert.equal(qAllowThird.used, 2);
  assert.equal(qAllowThird.remaining, 1);

  // 3 downloaded -> re-downloading p1 in another format stays unlocked
  const qRedownload = getDownloadQuotaStatus({
    role: 'user',
    approvalStatus: 'aprovado',
    planTier: 'mensal_1000',
    planExpiresAt: activeExp,
    downloadedPlantKeys: [p1, p2, p3],
    targetPlantKey: p1,
    now,
  });
  assert.equal(qRedownload.canDownload, true);
  assert.equal(qRedownload.alreadyUnlocked, true);

  // 3 downloaded -> 4th distinct plant blocked with download_limit_reached
  const qBlockFourth = getDownloadQuotaStatus({
    role: 'user',
    approvalStatus: 'aprovado',
    planTier: 'mensal_1000',
    planExpiresAt: activeExp,
    downloadedPlantKeys: [p1, p2, p3],
    targetPlantKey: p4,
    now,
  });
  assert.equal(qBlockFourth.canDownload, false);
  assert.equal(qBlockFourth.reasonIfBlocked, 'download_limit_reached');

  // Expired monthly -> blocked with expired even if under 3 downloads
  const qExpired = getDownloadQuotaStatus({
    role: 'user',
    approvalStatus: 'aprovado',
    planTier: 'mensal_1000',
    planExpiresAt: expiredExp,
    downloadedPlantKeys: [p1],
    targetPlantKey: p1,
    now,
  });
  assert.equal(qExpired.canDownload, false);
  assert.equal(qExpired.reasonIfBlocked, 'expired');

  // Lifetime & admin remain unlimited
  const qLife = getDownloadQuotaStatus({
    role: 'user',
    approvalStatus: 'aprovado',
    planTier: 'vitalicio_3500',
    downloadedPlantKeys: [p1, p2, p3],
    targetPlantKey: p4,
    now,
  });
  assert.equal(qLife.canDownload, true);
  assert.equal(qLife.isUnlimited, true);

  const qAdmin = getDownloadQuotaStatus({
    role: 'admin',
    approvalStatus: 'aprovado',
    planTier: 'mensal_1000',
    downloadedPlantKeys: [p1, p2, p3],
    targetPlantKey: p4,
    now,
  });
  assert.equal(qAdmin.canDownload, true);
  assert.equal(qAdmin.isUnlimited, true);
});

test('computePendingBillingPotential sums each pending client by their selected plan price instead of lifetime flat rate', () => {
  const pricing = { planPriceKz: 3500, monthlyPlanPriceKz: 1500 };

  // 3 pending clients on Monthly plan (1.500 Kz each) -> 4.500 Kz (NOT 10.500 Kz)
  const threeMonthly = computePendingBillingPotential(
    [
      { role: 'user', approvalStatus: 'pendente', requestedPlanTier: 'mensal_1000', planTier: 'mensal_1000' },
      { role: 'user', approvalStatus: 'pendente', requestedPlanTier: 'mensal_1000', planTier: 'mensal_1000' },
      { role: 'user', approvalStatus: 'pendente', requestedPlanTier: null, planTier: 'mensal_1000' },
      { role: 'user', approvalStatus: 'aprovado', requestedPlanTier: 'vitalicio_3500', planTier: 'vitalicio_3500' },
      { role: 'user', approvalStatus: 'arquivado', requestedPlanTier: 'vitalicio_3500', planTier: 'vitalicio_3500' },
      { role: 'admin', approvalStatus: 'pendente', requestedPlanTier: 'vitalicio_3500', planTier: 'vitalicio_3500' },
    ],
    pricing,
  );
  assert.equal(threeMonthly.pendingCount, 3);
  assert.equal(threeMonthly.totalKz, 4500);
  assert.equal(threeMonthly.monthlyCount, 3);
  assert.equal(threeMonthly.monthlyKz, 4500);
  assert.equal(threeMonthly.lifetimeCount, 0);
  assert.equal(formatPendingPotentialBreakdown(threeMonthly), '3 clientes na fila · 3 Mensal');

  // Mixed queue: 2 Monthly (1.500) + 1 Lifetime (3.500) = 6.500 Kz
  const mixed = computePendingBillingPotential(
    [
      { role: 'user', approvalStatus: 'pendente', requestedPlanTier: 'mensal_1000' },
      { role: 'user', approvalStatus: 'pendente', requestedPlanTier: null, planTier: null },
      { role: 'user', approvalStatus: 'pendente', requestedPlanTier: 'vitalicio_3500' },
    ],
    pricing,
  );
  assert.equal(mixed.pendingCount, 3);
  assert.equal(mixed.totalKz, 6500);
  assert.equal(mixed.monthlyCount, 2);
  assert.equal(mixed.lifetimeCount, 1);
  assert.equal(formatPendingPotentialBreakdown(mixed), '3 clientes na fila · 2 Mensal, 1 Vitalício');

  assert.equal(resolvePendingPlanTier({ requestedPlanTier: null, planTier: null }), 'mensal_1000');
  assert.equal(
    resolvePendingPlanTier({ requestedPlanTier: 'vitalicio_3500', planTier: 'mensal_1000' }),
    'vitalicio_3500',
  );
});


