import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  OAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { validateRegisterInput } from '../logic/validation.ts';
import type { PlanTier } from '../logic/plans.ts';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.readonly',
] as const;

const API_BASE_URL = String(
  (import.meta as { env?: Record<string, string | undefined> }).env?.['VITE_API_BASE_URL'] ?? '',
)
  .trim()
  .replace(/\/+$/, '');

export function resolveApiUrl(path: string): string {
  if (!API_BASE_URL || /^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export interface EmailAccountProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  phone: string;
  authProvider: 'google' | 'apple' | 'email';
  profileCompleted: boolean;
  role: string;
  approvalStatus: 'pendente' | 'aprovado' | 'arquivado';
  planTier: PlanTier;
  requestedPlanTier: PlanTier | null;
  planExpiresAt: string | null;
  generationsUsed: number;
  selectedPaymentMethod: string;
  paymentConfirmedAt: string | null;
  paymentReference: string;
  driveFolderId: string;
}

export const AUTH_HINT_KEY = 'habita_auth_hint';

function setAuthHint(signedIn: boolean): void {
  try {
    if (signedIn) window.localStorage.setItem(AUTH_HINT_KEY, '1');
    else window.localStorage.removeItem(AUTH_HINT_KEY);
  } catch {
    // Ignore storage unavailability
  }
}

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Basic Google Sign-In provider (no sensitive Drive/Gmail scopes so any Google account can log in)
const googleLoginProvider = new GoogleAuthProvider();
googleLoginProvider.setCustomParameters({ prompt: 'select_account' });

// Sign in with Apple provider
const appleLoginProvider = new OAuthProvider('apple.com');
appleLoginProvider.addScope('email');
appleLoginProvider.addScope('name');
appleLoginProvider.setCustomParameters({ locale: 'pt' });

// Dedicated Workspace provider requested only when connecting Google Drive / Gmail
const googleWorkspaceProvider = new GoogleAuthProvider();
googleWorkspaceProvider.setCustomParameters({ prompt: 'select_account' });
for (const scope of WORKSPACE_SCOPES) {
  googleWorkspaceProvider.addScope(scope);
}

let isSigningIn = false;
// Strictly in-memory tokens (never stored in localStorage/sessionStorage)
let cachedWorkspaceAccessToken: string | null = null;
let cachedEmailSessionToken: string | null = null;
let cachedEmailProfile: EmailAccountProfile | null = null;

function isInsideIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export function formatAuthError(error: unknown, providerLabel = 'Google'): string {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const hostname =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : 'este domínio';

  switch (code) {
    case 'auth/unauthorized-domain':
      return `O domínio "${hostname}" não está autorizado no Firebase. Adicione-o em Firebase Console → Authentication → Settings → Domínios autorizados.`;
    case 'auth/operation-not-allowed':
      return providerLabel === 'Apple'
        ? 'O login com Apple ainda não está ativado no Firebase Console (Authentication → Sign-in method → Apple).'
        : providerLabel === 'E-mail'
          ? 'O login com E-mail e Senha ainda não está ativado no Firebase Console (Authentication → Sign-in method → E-mail/senha).'
          : 'O login com Google está desativado no Firebase Console (Authentication → Sign-in method → Google).';
    case 'auth/popup-blocked':
      return `O navegador bloqueou o pop-up (${providerLabel}). Permita pop-ups para este site e tente novamente.`;
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return `A janela da ${providerLabel} foi fechada antes de concluir o login.`;
    case 'auth/network-request-failed':
      return 'Falha de rede ao contactar o Firebase. Verifique a internet ou desative bloqueadores de anúncios.';
    case 'auth/internal-error':
      return `Erro interno ao abrir autenticação ${providerLabel}. Verifique cookies de terceiros ou tente em janela normal.`;
    case 'auth/account-exists-with-different-credential':
      return 'Já existe uma conta com este e-mail usando outro método de entrada.';
    case 'auth/email-already-in-use':
      return 'Este e-mail já está cadastrado. Vá na aba "Entrar" para aceder à sua conta.';
    case 'auth/invalid-email':
      return 'Informe um endereço de e-mail válido.';
    case 'auth/weak-password':
      return 'A senha precisa ter pelo menos 6 caracteres.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha incorretos.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas seguidas. Aguarde alguns minutos antes de tentar novamente.';
    default:
      if (error instanceof Error && error.message) {
        return code ? `${error.message} (${code})` : error.message;
      }
      return `Não foi possível concluir a autenticação (${providerLabel}). Tente novamente.`;
  }
}

export function formatGoogleAuthError(error: unknown): string {
  return formatAuthError(error, 'Google');
}

export function detectFirebaseAuthProvider(user: User | null | undefined): 'google' | 'apple' | 'email' {
  if (!user) return 'google';
  const ids = user.providerData.map((p) => p.providerId);
  if (ids.includes('apple.com')) return 'apple';
  if (ids.includes('google.com')) return 'google';
  if (ids.includes('password')) return 'email';
  return 'google';
}

export function subscribeAuth(
  onSignedIn: (user: User, workspaceToken: string | null) => void,
  onSignedOut: () => void,
) {
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      setAuthHint(true);
      if (!isSigningIn) {
        onSignedIn(user, cachedWorkspaceAccessToken);
      }
    } else {
      setAuthHint(false);
      cachedWorkspaceAccessToken = null;
      cachedEmailProfile = null;
      onSignedOut();
    }
  });
}

export async function consumeGoogleRedirectResult(): Promise<{
  user: User;
  accessToken: string | null;
} | null> {
  const result = await getRedirectResult(auth);
  if (!result?.user) return null;
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    cachedWorkspaceAccessToken = credential.accessToken;
  }
  setAuthHint(true);
  cachedEmailSessionToken = null;
  cachedEmailProfile = null;
  return {
    user: result.user,
    accessToken: cachedWorkspaceAccessToken,
  };
}

export async function signInWithGoogleAccount(): Promise<{
  user: User | null;
  accessToken: string | null;
  redirected: boolean;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, googleLoginProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    cachedWorkspaceAccessToken = credential?.accessToken ?? null;
    setAuthHint(true);
    cachedEmailSessionToken = null;
    cachedEmailProfile = null;
    return {
      user: result.user,
      accessToken: cachedWorkspaceAccessToken,
      redirected: false,
    };
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    if (
      !isInsideIframe() &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment')
    ) {
      setAuthHint(true);
      await signInWithRedirect(auth, googleLoginProvider);
      return { user: null, accessToken: null, redirected: true };
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
}

export async function signInWithAppleAccount(): Promise<{
  user: User | null;
  redirected: boolean;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, appleLoginProvider);
    cachedWorkspaceAccessToken = null;
    setAuthHint(true);
    cachedEmailSessionToken = null;
    cachedEmailProfile = null;
    return {
      user: result.user,
      redirected: false,
    };
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    if (
      !isInsideIframe() &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment')
    ) {
      setAuthHint(true);
      await signInWithRedirect(auth, appleLoginProvider);
      return { user: null, redirected: true };
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
}

export async function signInWithGoogleWorkspace(): Promise<{
  user: User;
  accessToken: string | null;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, googleWorkspaceProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    cachedWorkspaceAccessToken = credential?.accessToken ?? null;
    setAuthHint(true);
    cachedEmailSessionToken = null;
    cachedEmailProfile = null;
    return {
      user: result.user,
      accessToken: cachedWorkspaceAccessToken,
    };
  } finally {
    isSigningIn = false;
  }
}

export async function registerWithEmailPassword(params: {
  displayName: string;
  phone: string;
  email: string;
  password: string;
}): Promise<EmailAccountProfile> {
  const cleanEmail = String(params.email ?? '').trim();
  const cleanName = String(params.displayName ?? '').trim().slice(0, 120);
  const cleanPhone = String(params.phone ?? '').trim().slice(0, 32);
  const regCheck = validateRegisterInput({
    displayName: cleanName,
    phone: cleanPhone,
    email: cleanEmail,
    password: params.password,
  });
  if (!regCheck.valid) {
    throw new Error(
      Object.values(regCheck.errors)[0] ??
        'Preencha todos os campos obrigatórios: nome, telefone, e-mail e senha.',
    );
  }
  isSigningIn = true;
  try {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, params.password);
    if (cleanName) {
      await updateProfile(cred.user, { displayName: cleanName });
    }
    setAuthHint(true);
    cachedWorkspaceAccessToken = null;
    cachedEmailSessionToken = null;

    const { saveRegisteredEmailUserProfile } = await import('./firestoreDb.ts');
    const saved = await saveRegisteredEmailUserProfile({
      displayName: cleanName,
      phone: cleanPhone,
    });

    const profile: EmailAccountProfile = {
      id: saved.id,
      uid: saved.uid,
      email: saved.email,
      displayName: saved.displayName,
      phone: saved.phone,
      authProvider: saved.authProvider,
      profileCompleted: saved.profileCompleted,
      role: saved.role,
      approvalStatus: saved.approvalStatus,
      planTier: saved.planTier,
      requestedPlanTier: saved.requestedPlanTier,
      planExpiresAt: saved.planExpiresAt,
      generationsUsed: saved.generationsUsed,
      selectedPaymentMethod: saved.selectedPaymentMethod ?? '',
      paymentConfirmedAt: saved.paymentConfirmedAt,
      paymentReference: saved.paymentReference,
      driveFolderId: saved.driveFolderId,
    };
    cachedEmailProfile = profile;
    return profile;
  } catch (err) {
    throw new Error(formatAuthError(err, 'E-mail'));
  } finally {
    isSigningIn = false;
  }
}

export async function loginWithEmailPassword(params: {
  email: string;
  password: string;
}): Promise<EmailAccountProfile> {
  isSigningIn = true;
  try {
    const cleanEmail = params.email.trim();
    await signInWithEmailAndPassword(auth, cleanEmail, params.password);
    setAuthHint(true);
    cachedWorkspaceAccessToken = null;
    cachedEmailSessionToken = null;

    const { ensureMyUserProfile } = await import('./firestoreDb.ts');
    const saved = await ensureMyUserProfile();
    const profile: EmailAccountProfile = {
      id: saved.id,
      uid: saved.uid,
      email: saved.email,
      displayName: saved.displayName,
      phone: saved.phone,
      authProvider: saved.authProvider,
      profileCompleted: saved.profileCompleted,
      role: saved.role,
      approvalStatus: saved.approvalStatus,
      planTier: saved.planTier,
      requestedPlanTier: saved.requestedPlanTier,
      planExpiresAt: saved.planExpiresAt,
      generationsUsed: saved.generationsUsed,
      selectedPaymentMethod: saved.selectedPaymentMethod ?? '',
      paymentConfirmedAt: saved.paymentConfirmedAt,
      paymentReference: saved.paymentReference,
      driveFolderId: saved.driveFolderId,
    };
    cachedEmailProfile = profile;
    return profile;
  } catch (err) {
    throw new Error(formatAuthError(err, 'E-mail'));
  } finally {
    isSigningIn = false;
  }
}

export async function changeCurrentUserPassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Sessão inválida. Entre novamente com seu e-mail e senha.');
  }
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
}

export async function restoreEmailSession(): Promise<EmailAccountProfile | null> {
  return null;
}

export function getEmailSessionProfile(): EmailAccountProfile | null {
  return cachedEmailProfile;
}

export function getWorkspaceAccessToken(): string | null {
  return cachedWorkspaceAccessToken;
}

export async function signOutGoogle(): Promise<void> {
  setAuthHint(false);
  cachedWorkspaceAccessToken = null;
  cachedEmailSessionToken = null;
  cachedEmailProfile = null;
  if (auth.currentUser) {
    await signOut(auth);
  }
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const url = resolveApiUrl(input);
  const headers = new Headers(init.headers);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (cachedEmailSessionToken) {
    headers.set('Authorization', `Bearer ${cachedEmailSessionToken}`);
    return fetch(url, { ...init, headers, credentials: 'include' });
  }

  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Faça login com Google, Apple ou E-mail para acessar este recurso.');
  }
  const idToken = await user.getIdToken();
  headers.set('Authorization', `Bearer ${idToken}`);
  return fetch(url, { ...init, headers, credentials: 'include' });
}
