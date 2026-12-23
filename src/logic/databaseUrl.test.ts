import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { describeDatabaseError, parseDatabaseUrlInput } from './databaseUrl.ts';

describe('parseDatabaseUrlInput', () => {
  it('accepts standard Neon pooled connection string and strips channel_binding', () => {
    const raw =
      'postgresql://neondb_owner:secretpass@ep-cool-forest-12345-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
    const res = parseDatabaseUrlInput(raw);
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.useSsl, true);
      assert.ok(res.normalizedUrl.includes('sslmode=require'));
      assert.ok(!res.normalizedUrl.includes('channel_binding'));
    }
  });

  it('strips accidental psql wrapper and quotes copied from Neon UI', () => {
    const raw = `psql 'postgresql://neondb_owner:pass123@ep-test-pooler.aws.neon.tech/neondb?sslmode=require'`;
    const res = parseDatabaseUrlInput(raw);
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(
        res.normalizedUrl,
        'postgresql://neondb_owner:pass123@ep-test-pooler.aws.neon.tech/neondb?sslmode=require',
      );
      assert.equal(res.useSsl, true);
    }
  });

  it('detects mistakenly pasted Neon API key (napi_...)', () => {
    const res = parseDatabaseUrlInput('napi_abc123def4567890');
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.reason, 'neon_api_key');
      assert.match(res.userMessage, /API Key do Neon/i);
      assert.match(res.userMessage, /Connection String/i);
    }
  });

  it('disables SSL automatically for localhost URLs', () => {
    const res = parseDatabaseUrlInput('postgres://postgres:dev@localhost:5432/habita');
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.useSsl, false);
    }
  });

  it('rejects non-postgres URLs clearly', () => {
    const res = parseDatabaseUrlInput('https://console.neon.tech/app/projects/123');
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.reason, 'invalid_scheme');
    }
  });
});

describe('describeDatabaseError', () => {
  it('translates password auth failures without leaking secrets', () => {
    const msg = describeDatabaseError({ code: '28P01', message: 'password authentication failed for user neondb_owner' });
    assert.match(msg, /autenticação/i);
    assert.ok(!msg.includes('neondb_owner'));
  });

  it('translates ENOTFOUND and ETIMEDOUT clearly', () => {
    assert.match(describeDatabaseError({ code: 'ENOTFOUND' }), /servidor do banco/i);
    assert.match(describeDatabaseError({ code: 'ETIMEDOUT' }), /Tempo limite/i);
  });
});
