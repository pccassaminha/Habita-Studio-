import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PAYMENT_SETTINGS,
  buildWhatsAppDirectChatUrl,
  buildWhatsAppPaymentMessage,
  buildWhatsAppPaymentUrl,
  isValidPaymentMethod,
  normalizeWhatsAppDigits,
  sanitizePaymentSettingsInput,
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
