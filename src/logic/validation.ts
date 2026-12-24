export interface RegisterInput {
  displayName: string;
  phone: string;
  email: string;
  password: string;
  confirmPassword?: string;
}

export interface CompleteProfileInput {
  displayName: string;
  phone: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export type AccessGate =
  | 'guest'
  | 'needs_profile'
  | 'pending_payment'
  | 'approved'
  | 'admin';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeOneLineName(raw: string): string {
  return String(raw ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 120);
}

export function normalizePhone(raw: string): string {
  return String(raw ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[^\d+\s()-]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 32);
}

export function hasFirstAndLastName(raw: string): boolean {
  const clean = normalizeOneLineName(raw);
  const parts = clean.split(' ').filter((p) => p.length >= 2);
  return parts.length >= 2;
}

export function isValidPhoneNumber(raw: string): boolean {
  const digits = String(raw ?? '').replace(/\D/g, '');
  return digits.length >= 9 && digits.length <= 15;
}

export function isProfileComplete(
  profile: {
    displayName?: string | null;
    phone?: string | null;
    profileCompleted?: boolean | null;
  } | null | undefined,
): boolean {
  if (!profile) return false;
  if (profile.profileCompleted === false) return false;
  return hasFirstAndLastName(profile.displayName ?? '') && isValidPhoneNumber(profile.phone ?? '');
}

export function deriveAccessGate(params: {
  isSignedIn: boolean;
  role?: string | null;
  approvalStatus?: string | null;
  displayName?: string | null;
  phone?: string | null;
  profileCompleted?: boolean | null;
  planExpired?: boolean;
}): AccessGate {
  if (!params.isSignedIn) return 'guest';
  if (params.role === 'admin') return 'admin';
  if (
    !isProfileComplete({
      displayName: params.displayName,
      phone: params.phone,
      profileCompleted: params.profileCompleted,
    })
  ) {
    return 'needs_profile';
  }
  if (params.approvalStatus !== 'aprovado' || params.planExpired) {
    return 'pending_payment';
  }
  return 'approved';
}

export function validateCompleteProfileInput(input: CompleteProfileInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (!hasFirstAndLastName(input.displayName)) {
    errors.displayName =
      'Informe seu primeiro e último nome na mesma linha (ex.: João Silva).';
  }
  if (!isValidPhoneNumber(input.phone)) {
    errors.phone =
      'Informe um número de telefone / WhatsApp válido (mínimo 9 dígitos).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateRegisterInput(input: RegisterInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (!hasFirstAndLastName(input.displayName)) {
    errors.displayName =
      'Informe seu primeiro e último nome na mesma linha (ex.: João Silva).';
  }
  if (!isValidPhoneNumber(input.phone)) {
    errors.phone =
      'Informe um número de telefone / WhatsApp válido (mínimo 9 dígitos).';
  }
  if (!input.email || !EMAIL_REGEX.test(input.email.trim())) {
    errors.email = 'Informe um endereço de e-mail válido.';
  }
  if (!input.password || input.password.length < 6) {
    errors.password = 'A senha deve ter pelo menos 6 caracteres.';
  }
  if (input.confirmPassword !== undefined && input.password !== input.confirmPassword) {
    errors.confirmPassword = 'As senhas não coincidem.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateLoginInput(input: LoginInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.email || !EMAIL_REGEX.test(input.email.trim())) {
    errors.email = 'Informe um endereço de e-mail válido.';
  }
  if (!input.password || input.password.length < 1) {
    errors.password = 'Informe sua senha.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
