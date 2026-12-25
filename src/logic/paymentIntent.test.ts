import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPaymentMethodDescriptor,
  buildPaymentSignatureReference,
  describeCapturedPaymentMethod,
  parsePaymentSignatureReference,
  shouldPersistPaymentIntent,
} from './paymentIntent.ts';

test('buildPaymentMethodDescriptor distinguishes multiple Express, IBAN, and Reference accounts', () => {
  const express = buildPaymentMethodDescriptor('multicaixa_express', {
    label: 'Express Principal',
    accountValue: '923 456 789',
  });
  assert.doesNotMatch(express, /Express Principal/);
  assert.match(express, /923 456 789/);

  const expressCustom = buildPaymentMethodDescriptor('multicaixa_express', {
    label: 'Express Alternativo',
    accountValue: '944 000 111',
  });
  assert.match(expressCustom, /Express Alternativo/);
  assert.match(expressCustom, /944 000 111/);

  const iban = buildPaymentMethodDescriptor('transferencia_iban', {
    label: 'Conta Empresas',
    bankOrEntity: 'BAI',
    accountValue: 'AO06 0040 0000 1234 5678 9012 3',
  });
  assert.match(iban, /BAI/);
  assert.match(iban, /0123/);

  const ref = buildPaymentMethodDescriptor('referencia', {
    label: 'Pagamento Serviços',
    bankOrEntity: '00245',
  });
  assert.match(ref, /00245/);
});

test('payment signature encode/parse round-trips within Firestore 120-char limit', () => {
  const copyRef = buildPaymentSignatureReference('copy', 'transferencia_iban', {
    label: 'IBAN BFA',
    bankOrEntity: 'BFA',
    accountValue: 'AO06 0006 0000 9876 5432 1019 9',
  });
  assert.ok(copyRef.length <= 120);
  const parsedCopy = parsePaymentSignatureReference(copyRef);
  assert.equal(parsedCopy.source, 'copied');
  assert.match(parsedCopy.detailLabel, /BFA/);

  const confirmRef = buildPaymentSignatureReference(
    'confirm',
    'multicaixa_express',
    { label: 'Express 2', accountValue: '944 000 111' },
    'HS-MUL-XYZ',
  );
  assert.ok(confirmRef.length <= 120);
  const parsedConfirm = parsePaymentSignatureReference(confirmRef);
  assert.equal(parsedConfirm.source, 'confirmed');
  assert.equal(parsedConfirm.receiptCode, 'HS-MUL-XYZ');
  assert.match(parsedConfirm.detailLabel, /944 000 111/);
});

test('shouldPersistPaymentIntent enforces monotonic priority and skips duplicates', () => {
  const selectRef = buildPaymentSignatureReference('select', 'multicaixa_express', {
    accountValue: '923 111 222',
  });
  const copyRef = buildPaymentSignatureReference('copy', 'transferencia_iban', {
    bankOrEntity: 'BAI',
    accountValue: 'AO06 0040 0000 1111 2222 3333 4',
  });
  const confirmRef = buildPaymentSignatureReference(
    'confirm',
    'referencia',
    { bankOrEntity: '00999' },
    'HS-REF-001',
  );

  // Unknown -> select allowed
  assert.equal(
    shouldPersistPaymentIntent({
      action: 'select',
      nextMethod: 'multicaixa_express',
      nextReference: selectRef,
      currentMethod: null,
      currentReference: '',
    }),
    true,
  );

  // Select -> same select skipped
  assert.equal(
    shouldPersistPaymentIntent({
      action: 'select',
      nextMethod: 'multicaixa_express',
      nextReference: selectRef,
      currentMethod: 'multicaixa_express',
      currentReference: selectRef,
    }),
    false,
  );

  // Select -> copy upgrades
  assert.equal(
    shouldPersistPaymentIntent({
      action: 'copy',
      nextMethod: 'transferencia_iban',
      nextReference: copyRef,
      currentMethod: 'multicaixa_express',
      currentReference: selectRef,
    }),
    true,
  );

  // Copy -> select NEVER downgrades
  assert.equal(
    shouldPersistPaymentIntent({
      action: 'select',
      nextMethod: 'multicaixa_express',
      nextReference: selectRef,
      currentMethod: 'transferencia_iban',
      currentReference: copyRef,
    }),
    false,
  );

  // Confirmed -> copy NEVER downgrades
  assert.equal(
    shouldPersistPaymentIntent({
      action: 'copy',
      nextMethod: 'transferencia_iban',
      nextReference: copyRef,
      currentMethod: 'referencia',
      currentReference: confirmRef,
      paymentConfirmedAt: '2026-12-24T12:00:00.000Z',
    }),
    false,
  );
});

test('describeCapturedPaymentMethod produces crisp admin labels for all origins', () => {
  const unknown = describeCapturedPaymentMethod({});
  assert.equal(unknown.hasMethod, false);
  assert.equal(unknown.badgeText, 'Aguardando toque');

  const copiedRef = buildPaymentSignatureReference('copy', 'transferencia_iban', {
    bankOrEntity: 'BAI',
    accountValue: 'AO06 0040 0000 1234 5678 9012 3',
  });
  const copied = describeCapturedPaymentMethod({
    selectedPaymentMethod: 'transferencia_iban',
    paymentReference: copiedRef,
  });
  assert.equal(copied.hasMethod, true);
  assert.equal(copied.source, 'copied');
  assert.equal(copied.badgeText, 'Copiou dados');
  assert.match(copied.shortSummary, /Copiou/i);
  assert.match(copied.shortSummary, /BAI/);

  const selectedRef = buildPaymentSignatureReference('select', 'multicaixa_express', {
    accountValue: '923 456 789',
  });
  const selected = describeCapturedPaymentMethod({
    selectedPaymentMethod: 'multicaixa_express',
    paymentReference: selectedRef,
  });
  assert.equal(selected.source, 'selected');
  assert.equal(selected.badgeText, 'Selecionou');

  const confirmed = describeCapturedPaymentMethod({
    selectedPaymentMethod: 'referencia',
    paymentReference: 'HS-REF-1|Ref. Ent. 00245',
    paymentConfirmedAt: '2026-12-24T12:00:00.000Z',
  });
  assert.equal(confirmed.source, 'confirmed');
  assert.equal(confirmed.badgeText, 'Confirmado');
  assert.equal(confirmed.isEstimated, false);

  const legacyRedundant = describeCapturedPaymentMethod({
    selectedPaymentMethod: 'multicaixa_express',
    paymentReference: 'HS-MUL-99|Multicaixa Express Principal (921 167 980)',
    paymentConfirmedAt: '2026-12-25T09:37:00.000Z',
  });
  assert.equal(legacyRedundant.shortSummary, 'Multicaixa Express (921 167 980)');
  assert.doesNotMatch(legacyRedundant.shortSummary, /Principal/i);
  assert.doesNotMatch(legacyRedundant.tooltip, /Principal/i);
});
