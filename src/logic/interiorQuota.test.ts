import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeExpiresAt,
  daysUntilExpiry,
  evaluateGenerationQuota,
  evaluateStorageQuota,
  formatBytesPt,
  isUploadWithinLimit,
  parseImageDataUrl,
} from './interiorQuota.ts';

test('parseImageDataUrl validates safe raster MIME types and computes decoded/stored bytes', () => {
  const sampleBase64 = Buffer.from('hello-interior-image-bytes-12345').toString('base64');
  const parsed = parseImageDataUrl(`data:image/webp;base64,${sampleBase64}`);
  assert.ok(parsed);
  assert.equal(parsed.mimeType, 'image/webp');
  assert.equal(parsed.decodedBytes, 32);
  assert.equal(parsed.storedBytes, `data:image/webp;base64,${sampleBase64}`.length);

  // Reject SVG, javascript:, malformed strings
  assert.equal(parseImageDataUrl('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), null);
  assert.equal(parseImageDataUrl('javascript:alert(1)'), null);
  assert.equal(parseImageDataUrl(''), null);
});

test('isUploadWithinLimit enforces configured KB upload cap', () => {
  assert.equal(isUploadWithinLimit(500 * 1024, 1024), true);
  assert.equal(isUploadWithinLimit(1024 * 1024, 1024), true);
  assert.equal(isUploadWithinLimit(1024 * 1024 + 1, 1024), false);
  assert.equal(isUploadWithinLimit(0, 1024), false);
});

test('evaluateStorageQuota enforces per-user MB quota accurately', () => {
  const oneMb = 1024 * 1024;
  const evalOk = evaluateStorageQuota(oneMb, 3, 500 * 1024);
  assert.equal(evalOk.canStore, true);
  assert.equal(evalOk.quotaBytes, 3 * oneMb);
  assert.equal(evalOk.remainingBytes, 2 * oneMb);
  assert.equal(evalOk.percentUsed, 33);

  const evalFull = evaluateStorageQuota(3 * oneMb - 100 * 1024, 3, 250 * 1024);
  assert.equal(evalFull.canStore, false);
});

test('evaluateGenerationQuota blocks normal users at monthly limit and exempts admins', () => {
  const userAllowed = evaluateGenerationQuota({ role: 'user', usedThisMonth: 19, monthlyLimit: 20 });
  assert.equal(userAllowed.allowed, true);
  assert.equal(userAllowed.remaining, 1);

  const userBlocked = evaluateGenerationQuota({ role: 'user', usedThisMonth: 20, monthlyLimit: 20 });
  assert.equal(userBlocked.allowed, false);
  assert.equal(userBlocked.remaining, 0);

  const adminUnlimited = evaluateGenerationQuota({
    role: 'admin',
    usedThisMonth: 99,
    monthlyLimit: 20,
  });
  assert.equal(adminUnlimited.allowed, true);
  assert.equal(adminUnlimited.isUnlimited, true);
});

test('computeExpiresAt and daysUntilExpiry handle 30-day automatic expiration', () => {
  const created = new Date('2026-12-01T12:00:00Z');
  const expires = computeExpiresAt(created, 30);
  assert.equal(expires.toISOString(), '2026-12-31T12:00:00.000Z');
  assert.equal(daysUntilExpiry(expires, created), 30);
  assert.equal(daysUntilExpiry(expires, new Date('2026-12-31T13:00:00Z')), 0);
});

test('formatBytesPt formats bytes, KB, and MB cleanly in Portuguese', () => {
  assert.equal(formatBytesPt(512), '512 B');
  assert.equal(formatBytesPt(250 * 1024), '250 KB');
  assert.equal(formatBytesPt(1.5 * 1024 * 1024), '1,50 MB');
});
