import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PAYMENT_SETTINGS,
  MAX_PAYMENT_METHODS,
  buildWhatsAppDirectChatUrl,
  buildWhatsAppPaymentMessage,
  buildWhatsAppPaymentUrl,
  getActivePaymentMethods,
  getCleanPaymentMethodLabel,
  isRedundantMethodLabel,
  isValidPaymentMethod,
  normalizeWhatsAppDigits,
  resolvePaymentMethodsList,
  sanitizePaymentSettingsInput,
  type PaymentMethodItem,
} from './paymentSettings.ts';

test('sanitizePaymentSettingsInput accepts valid Angola payment configuration with WhatsApp support', () => {
  const res = sanitizePaymentSettingsInput({
    planPriceKz: 3500,
    iban: 'AO06 0040 0000 4829 1034 1015 8',
    ibanHolder: 'Habita Studio Angola, Lda',
    bankName: 'Banco BAI',
    multicaixaExpressNumber: '923 000 410',
    referenceEntityCode: '00348',
    referenceEntityName: 'HABITA STUDIO TECNOLOGIA LDA',
    referenceNumber: '840 192 305',
    whatsappSupportNumber: '+244 923 000 410',
  });
  assert.equal(res.valid, true);
  assert.equal(res.data.planPriceKz, 3500);
  assert.equal(res.data.bankName, 'Banco BAI');
  assert.equal(res.data.referenceEntityName, 'HABITA STUDIO TECNOLOGIA LDA');
  assert.equal(res.data.whatsappSupportNumber, '+244 923 000 410');
});

test('sanitizePaymentSettingsInput rejects missing entity name, non-numeric express number, and short WhatsApp', () => {
  const res = sanitizePaymentSettingsInput({
    ...DEFAULT_PAYMENT_SETTINGS,
    multicaixaExpressNumber: 'abc',
    referenceEntityName: 'A',
    planPriceKz: 100,
    whatsappSupportNumber: '1234',
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.multicaixaExpressNumber);
  assert.ok(res.errors.referenceEntityName);
  assert.ok(res.errors.planPriceKz);
  assert.ok(res.errors.whatsappSupportNumber);
});

test('normalizeWhatsAppDigits prefixes 244 for 9-digit Angolan mobile numbers', () => {
  assert.equal(normalizeWhatsAppDigits('923 000 410'), '244923000410');
  assert.equal(normalizeWhatsAppDigits('+244 923-000-410'), '244923000410');
  assert.equal(normalizeWhatsAppDigits('+351 912 345 678'), '351912345678');
});

test('buildWhatsAppPaymentMessage and URL include user summary and chosen method', () => {
  const msg = buildWhatsAppPaymentMessage({
    displayName: 'João Silva',
    phone: '+244 923 111 222',
    email: 'joao@exemplo.ao',
    method: 'referencia',
    planPriceKz: 3500,
    referenceEntityName: 'HABITA STUDIO TECNOLOGIA LDA',
  });
  assert.match(msg, /João Silva/);
  assert.match(msg, /\+244 923 111 222/);
  assert.match(msg, /Pagamento por Referência/);
  assert.match(msg, /HABITA STUDIO TECNOLOGIA LDA/);
  assert.match(msg, /3\.500 Kz/);

  const url = buildWhatsAppPaymentUrl('923 000 410', msg);
  assert.ok(url.startsWith('https://wa.me/244923000410?text='));
  assert.ok(decodeURIComponent(url).includes('João Silva'));

  assert.equal(buildWhatsAppDirectChatUrl('1234'), '');
  assert.equal(buildWhatsAppDirectChatUrl('923 000 410'), 'https://wa.me/244923000410');
  assert.equal(isValidPaymentMethod('multicaixa_express'), true);
  assert.equal(isValidPaymentMethod('transferencia_iban'), true);
  assert.equal(isValidPaymentMethod('referencia'), true);
  assert.equal(isValidPaymentMethod('outro'), false);
});

test('sanitizePaymentSettingsInput and WhatsApp message handle 1.000 Kz monthly plan limits', () => {
  const res = sanitizePaymentSettingsInput({
    ...DEFAULT_PAYMENT_SETTINGS,
    monthlyPlanPriceKz: 1000,
    monthlyPlanLimit: 10,
  });
  assert.equal(res.valid, true);
  assert.equal(res.data.monthlyPlanPriceKz, 1000);
  assert.equal(res.data.monthlyPlanLimit, 10);

  const msg = buildWhatsAppPaymentMessage({
    displayName: 'Maria Fernandes',
    phone: '+244 923 555 666',
    email: 'maria@icloud.com',
    method: 'multicaixa_express',
    planPriceKz: 1000,
    planTier: 'mensal_1000',
    monthlyPlanLimit: 10,
  });
  assert.match(msg, /Plano Mensal \(1 mês · até 10 plantas\)/);
  assert.match(msg, /1\.000 Kz \(assinatura mensal\)/);
});

test('supports multiple Express, IBAN, and Reference entries and syncs legacy fields', () => {
  const methods: PaymentMethodItem[] = [
    {
      id: 'mcx_1',
      type: 'multicaixa_express',
      label: 'Express Principal',
      enabled: true,
      accountValue: '923 111 222',
      holderName: 'Habita Studio',
      bankOrEntity: '',
      instructions: 'Envio imediato',
    },
    {
      id: 'mcx_2',
      type: 'multicaixa_express',
      label: 'Express Alternativo',
      enabled: true,
      accountValue: '944 333 444',
      holderName: '',
      bankOrEntity: '',
      instructions: '',
    },
    {
      id: 'iban_bfa',
      type: 'transferencia_iban',
      label: 'Banco BFA',
      enabled: true,
      accountValue: 'AO06 0006 0000 1234 5678 9012 3',
      holderName: 'Habita Studio Lda',
      bankOrEntity: 'Banco BFA',
      instructions: '',
    },
    {
      id: 'iban_bai',
      type: 'transferencia_iban',
      label: 'Banco BAI (Inativo)',
      enabled: false,
      accountValue: 'AO06 0040 0000 4829 1034 1015 8',
      holderName: 'Habita Studio Lda',
      bankOrEntity: 'Banco BAI',
      instructions: '',
    },
  ];

  const res = sanitizePaymentSettingsInput({
    ...DEFAULT_PAYMENT_SETTINGS,
    paymentMethods: methods,
  });
  assert.equal(res.valid, true);
  assert.equal(res.data.paymentMethods?.length, 4);
  assert.equal(res.data.multicaixaExpressNumber, '923 111 222');
  assert.equal(res.data.bankName, 'Banco BFA');
  assert.equal(res.data.iban, 'AO06 0006 0000 1234 5678 9012 3');

  const active = getActivePaymentMethods(res.data);
  assert.equal(active.length, 3);
  assert.ok(active.every((m) => m.id !== 'iban_bai'));

  const msg = buildWhatsAppPaymentMessage({
    displayName: 'Carlos Manuel',
    phone: '+244 923 999 000',
    email: 'carlos@exemplo.ao',
    method: 'multicaixa_express',
    planPriceKz: 3500,
    selectedMethodItem: active[1],
  });
  assert.match(msg, /Express Alternativo/);
  assert.match(msg, /944 333 444/);
});

test('validates multi-method constraints (requires >= 1 enabled, enforces cap, legacy fallback)', () => {
  const legacyResolved = resolvePaymentMethodsList(DEFAULT_PAYMENT_SETTINGS);
  assert.equal(legacyResolved.length, 3);

  const noneEnabled = sanitizePaymentSettingsInput({
    ...DEFAULT_PAYMENT_SETTINGS,
    paymentMethods: [
      {
        id: 'mcx_off',
        type: 'multicaixa_express',
        label: 'Express Off',
        enabled: false,
        accountValue: '923 000 410',
        holderName: '',
        bankOrEntity: '',
        instructions: '',
      },
    ],
  });
  assert.equal(noneEnabled.valid, false);
  assert.ok(noneEnabled.errors.paymentMethods);

  const tooMany = Array.from({ length: MAX_PAYMENT_METHODS + 1 }, (_, i) => ({
    id: `mcx_${i}`,
    type: 'multicaixa_express' as const,
    label: `Express ${i + 1}`,
    enabled: true,
    accountValue: '923 000 410',
    holderName: '',
    bankOrEntity: '',
    instructions: '',
  }));
  const overCap = sanitizePaymentSettingsInput({
    ...DEFAULT_PAYMENT_SETTINGS,
    paymentMethods: tooMany,
  });
  assert.equal(overCap.valid, false);
  assert.ok(overCap.errors.paymentMethods);
});

test('omits redundant method labels like Multicaixa Express Principal in titles and WhatsApp messages', () => {
  assert.equal(isRedundantMethodLabel('multicaixa_express', 'Multicaixa Express Principal'), true);
  assert.equal(isRedundantMethodLabel('multicaixa_express', 'Express Alternativo'), false);
  assert.equal(
    getCleanPaymentMethodLabel('multicaixa_express', 'Multicaixa Express Principal'),
    'Multicaixa Express',
  );
  assert.equal(
    getCleanPaymentMethodLabel('multicaixa_express', 'Express Alternativo'),
    'Express Alternativo',
  );

  const msg = buildWhatsAppPaymentMessage({
    displayName: 'José Peterson',
    phone: '+244923486031',
    email: 'jose@exemplo.ao',
    method: 'multicaixa_express',
    planPriceKz: 3500,
    selectedMethodItem: {
      id: 'mcx_1',
      type: 'multicaixa_express',
      label: 'Multicaixa Express Principal',
      enabled: true,
      accountValue: '921 167 980',
      holderName: 'Habita Studio Angola',
      bankOrEntity: '',
      instructions: '',
    },
  });
  assert.match(msg, /Método: Multicaixa Express \(921 167 980\)/);
  assert.doesNotMatch(msg, /Multicaixa Express Principal/);
  assert.equal(/\p{Extended_Pictographic}/u.test(msg), false);
});
