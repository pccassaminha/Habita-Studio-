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
    planPriceKz: 4900,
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
  assert.equal(res.data.planPriceKz, 4900);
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
    planPriceKz: 4900,
    referenceEntityName: 'HABITA STUDIO TECNOLOGIA LDA',
  });
  assert.match(msg, /João Silva/);
  assert.match(msg, /\+244 923 111 222/);
  assert.match(msg, /Pagamento por Referência/);
  assert.match(msg, /HABITA STUDIO TECNOLOGIA LDA/);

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

test('sanitizePaymentSettingsInput validates interior quota, upload KB, retention days, and monthly generation limits', () => {
  const validRes = sanitizePaymentSettingsInput({
    ...DEFAULT_PAYMENT_SETTINGS,
    interiorMaxUploadKb: 1024,
    interiorStorageQuotaMb: 3,
    interiorRetentionDays: 30,
    interiorMonthlyGenLimit: 20,
  });
  assert.equal(validRes.valid, true);
  assert.equal(validRes.data.interiorMaxUploadKb, 1024);
  assert.equal(validRes.data.interiorStorageQuotaMb, 3);
  assert.equal(validRes.data.interiorRetentionDays, 30);
  assert.equal(validRes.data.interiorMonthlyGenLimit, 20);

  const badRes = sanitizePaymentSettingsInput({
    ...DEFAULT_PAYMENT_SETTINGS,
    interiorMaxUploadKb: 5000,
    interiorStorageQuotaMb: 0,
    interiorRetentionDays: 365,
    interiorMonthlyGenLimit: 0,
  });
  assert.equal(badRes.valid, false);
  assert.ok(badRes.errors.interiorMaxUploadKb);
  assert.ok(badRes.errors.interiorStorageQuotaMb);
  assert.ok(badRes.errors.interiorRetentionDays);
  assert.ok(badRes.errors.interiorMonthlyGenLimit);
});

