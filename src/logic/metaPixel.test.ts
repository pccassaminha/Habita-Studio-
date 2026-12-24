import assert from 'node:assert/strict';
import test from 'node:test';
import {
  META_PIXEL_ID,
  buildPurchaseEventId,
  buildRegistrationEventId,
  trackMetaCompleteRegistration,
  trackMetaPurchase,
} from '../lib/metaPixel.ts';

function setupMockBrowser() {
  const calls: unknown[][] = [];
  const store = new Map<string, string>();
  const mockWindow = {
    fbq: (...args: unknown[]) => {
      calls.push(args);
    },
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, val: string) => {
        store.set(key, val);
      },
    },
  };
  (globalThis as { window?: unknown }).window = mockWindow;
  return { calls, store };
}

test('META_PIXEL_ID matches configured pixel and generates deterministic event IDs', () => {
  assert.equal(META_PIXEL_ID, '1200576439226703');
  assert.equal(
    buildRegistrationEventId('Cliente@Example.com'),
    buildRegistrationEventId('  cliente@example.com '),
  );
  assert.equal(
    buildPurchaseEventId('Cliente@Example.com', 'vitalicio_3500', '2026-12-24T10:00:00.000Z'),
    buildPurchaseEventId('cliente@example.com', 'vitalicio_3500', '2026-12-24T10:00:00.000Z'),
  );
  assert.notEqual(
    buildPurchaseEventId('cliente@example.com', 'mensal_1000', '2026-12-24T10:00:00.000Z'),
    buildPurchaseEventId('cliente@example.com', 'vitalicio_3500', '2026-12-24T10:00:00.000Z'),
  );
});

test('trackMetaCompleteRegistration fires once per user and deduplicates repeats', () => {
  const { calls } = setupMockBrowser();

  const first = trackMetaCompleteRegistration({
    identifier: 'novo@habita.ao',
    method: 'email',
    planTier: 'mensal_1000',
  });
  const second = trackMetaCompleteRegistration({
    identifier: 'NOVO@habita.ao',
    method: 'email',
    planTier: 'mensal_1000',
  });

  assert.equal(first, true);
  assert.equal(second, false);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 'track');
  assert.equal(calls[0][1], 'CompleteRegistration');
  assert.deepEqual((calls[0][2] as Record<string, unknown>).currency, 'AOA');
  assert.equal((calls[0][2] as Record<string, unknown>).status, 'registered');
  assert.ok(typeof (calls[0][3] as { eventID?: string }).eventID === 'string');
});

test('trackMetaPurchase sends AOA currency, plan value, and deduplicates by eventID', () => {
  const { calls } = setupMockBrowser();

  const sent = trackMetaPurchase({
    identifier: 'cliente@habita.ao',
    planTier: 'vitalicio_3500',
    valueKz: 3500,
    paymentConfirmedAt: '2026-12-24T12:00:00.000Z',
    paymentMethod: 'multicaixa_express',
  });
  const duplicate = trackMetaPurchase({
    identifier: 'cliente@habita.ao',
    planTier: 'vitalicio_3500',
    valueKz: 3500,
    paymentConfirmedAt: '2026-12-24T12:00:00.000Z',
  });

  assert.equal(sent, true);
  assert.equal(duplicate, false);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 'track');
  assert.equal(calls[0][1], 'Purchase');
  const payload = calls[0][2] as Record<string, unknown>;
  assert.equal(payload.value, 3500);
  assert.equal(payload.currency, 'AOA');
  assert.deepEqual(payload.content_ids, ['vitalicio_3500']);
  assert.equal(payload.num_items, 1);
});
