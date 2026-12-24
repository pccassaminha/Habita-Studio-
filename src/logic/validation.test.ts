import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveAccessGate,
  hasFirstAndLastName,
  isValidPhoneNumber,
  validateCompleteProfileInput,
  validateRegisterInput,
} from './validation.ts';

test('hasFirstAndLastName requires at least two words on one line', () => {
  assert.equal(hasFirstAndLastName('João'), false);
  assert.equal(hasFirstAndLastName('A B'), false);
  assert.equal(hasFirstAndLastName('João Silva'), true);
  assert.equal(hasFirstAndLastName('Maria\nFernandes'), true);
});

test('isValidPhoneNumber validates 9 to 15 digits', () => {
  assert.equal(isValidPhoneNumber('12345'), false);
  assert.equal(isValidPhoneNumber('923 000 410'), true);
  assert.equal(isValidPhoneNumber('+244 923 000 410'), true);
  assert.equal(isValidPhoneNumber('1234567890123456'), false);
});

test('validateRegisterInput and validateCompleteProfileInput enforce name and phone', () => {
  const badReg = validateRegisterInput({
    displayName: 'Carlos',
    phone: '923',
    email: 'carlos@exemplo.ao',
    password: 'password123',
    confirmPassword: 'password123',
  });
  assert.equal(badReg.valid, false);
  assert.ok(badReg.errors.displayName);
  assert.ok(badReg.errors.phone);

  const okReg = validateRegisterInput({
    displayName: 'Carlos Mendes',
    phone: '+244 923 111 222',
    email: 'carlos@exemplo.ao',
    password: 'password123',
    confirmPassword: 'password123',
  });
  assert.equal(okReg.valid, true);

  const okComplete = validateCompleteProfileInput({
    displayName: 'Ana Costa',
    phone: '923 444 555',
  });
  assert.equal(okComplete.valid, true);
});

test('deriveAccessGate strictly separates guest, needs_profile, pending_payment, approved, and admin', () => {
  assert.equal(
    deriveAccessGate({ isSignedIn: false }),
    'guest',
  );
  assert.equal(
    deriveAccessGate({
      isSignedIn: true,
      role: 'user',
      approvalStatus: 'pendente',
      displayName: 'João',
      phone: '',
    }),
    'needs_profile',
  );
  assert.equal(
    deriveAccessGate({
      isSignedIn: true,
      role: 'user',
      approvalStatus: 'pendente',
      displayName: 'João Silva',
      phone: '923 000 410',
    }),
    'pending_payment',
  );
  assert.equal(
    deriveAccessGate({
      isSignedIn: true,
      role: 'user',
      approvalStatus: 'aprovado',
      displayName: 'João Silva',
      phone: '923 000 410',
    }),
    'approved',
  );
  assert.equal(
    deriveAccessGate({
      isSignedIn: true,
      role: 'admin',
      approvalStatus: 'pendente',
      displayName: '',
      phone: '',
    }),
    'admin',
  );
  // Google/Apple account with OAuth name & dummy phone still requires explicit profileCompleted when false
  assert.equal(
    deriveAccessGate({
      isSignedIn: true,
      role: 'user',
      approvalStatus: 'pendente',
      displayName: 'João Silva',
      phone: '923 000 410',
      profileCompleted: false,
    }),
    'needs_profile',
  );
  // Expired monthly plan returns user to pending_payment for renewal/upgrade
  assert.equal(
    deriveAccessGate({
      isSignedIn: true,
      role: 'user',
      approvalStatus: 'aprovado',
      displayName: 'João Silva',
      phone: '923 000 410',
      profileCompleted: true,
      planExpired: true,
    }),
    'pending_payment',
  );
});
