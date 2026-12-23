import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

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
  authProvider: string;
  role: string;
  approvalStatus: 'pendente' | 'aprovado';
  selectedPaymentMethod: string;
  paymentConfirmedAt: string | null;
  paymentReference: string;
  interiorAccessStatus?: 'bloqueado' | 'pendente' | 'aprovado' | 'arquivado';
  interiorPaymentMethod?: string;
  interiorPaymentConfirmedAt?: string | null;
  driveFolderId: string;
}

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Basic Google Sign-In provider (no sensitive Drive/Gmail scopes so any Google account can log in)
const googleLoginProvider = new GoogleAuthProvider();
googleLoginProvider.setCustomParameters({ prompt: 'select_account' });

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

export function formatGoogleAuthError(error: unknown): string {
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
      return 'O login com Google está desativado no Firebase Console (Authentication → Sign-in method → Google).';
    case 'auth/popup-blocked':
      return 'O navegador bloqueou o pop-up do Google. Permita pop-ups para este site e tente novamente.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'A janela do Google foi fechada antes de concluir o login.';
    case 'auth/network-request-failed':
      return 'Falha de rede ao contactar Google/Firebase. Verifique a internet ou desative bloqueadores de anúncios.';
    case 'auth/internal-error':
      return 'Erro interno ao abrir autenticação Google. Verifique cookies de terceiros ou tente em janela normal.';
    case 'auth/account-exists-with-different-credential':
      return 'Já existe uma conta com este e-mail usando outro método de entrada.';
    default:
      if (error instanceof Error && error.message) {
        return code ? `${error.message} (${code})` : error.message;
      }
      return 'Não foi possível concluir o login com Google. Permita pop-ups e tente novamente.';
  }
}

export function subscribeAuth(
  onSignedIn: (user: User, workspaceToken: string | null) => void,
  onSignedOut: () => void,
) {
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      if (!isSigningIn) {
        onSignedIn(user, cachedWorkspaceAccessToken);
      }
    } else {
      cachedWorkspaceAccessToken = null;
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
      await signInWithRedirect(auth, googleLoginProvider);
      return { user: null, accessToken: null, redirected: true };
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

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    const text = await res.text();
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export async function registerWithEmailPassword(params: {
  displayName: string;
  phone: string;
  email: string;
  password: string;
}): Promise<EmailAccountProfile> {
  const res = await fetch(resolveApiUrl('/api/auth/register'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(params),
  });
  const data = await parseJsonSafe<{
    token?: string;
    user?: EmailAccountProfile;
    error?: string;
  }>(res);
  if (!res.ok || !data?.token || !data?.user) {
    throw new Error(
      data?.error ??
        `Erro ao criar conta no servidor (${res.status}). Verifique a ligação com a API e o banco de dados.`,
    );
  }
  cachedEmailSessionToken = data.token;
  cachedEmailProfile = data.user;
  return data.user;
}

export async function loginWithEmailPassword(params: {
  email: string;
  password: string;
}): Promise<EmailAccountProfile> {
  const res = await fetch(resolveApiUrl('/api/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(params),
  });
  const data = await parseJsonSafe<{
    token?: string;
    user?: EmailAccountProfile;
    error?: string;
  }>(res);
  if (!res.ok || !data?.token || !data?.user) {
    throw new Error(
      data?.error ??
        `Não foi possível validar o login no servidor (${res.status}). Verifique a API e o banco de dados.`,
    );
  }
  cachedEmailSessionToken = data.token;
  cachedEmailProfile = data.user;
  return data.user;
}

export async function restoreEmailSession(): Promise<EmailAccountProfile | null> {
  try {
    const res = await fetch(resolveApiUrl('/api/auth/session'), {
      credentials: 'include',
    });
    if (!res.ok) return null;
    const data = await parseJsonSafe<{
      user?: EmailAccountProfile | null;
      token?: string;
    }>(res);
    if (data?.user && data.user.authProvider === 'email') {
      cachedEmailSessionToken = data.token ?? null;
      cachedEmailProfile = data.user;
      return data.user;
    }
    return null;
  } catch {
    return null;
  }
}

export function getEmailSessionProfile(): EmailAccountProfile | null {
  return cachedEmailProfile;
}

export function getWorkspaceAccessToken(): string | null {
  return cachedWorkspaceAccessToken;
}

export async function signOutGoogle(): Promise<void> {
  cachedWorkspaceAccessToken = null;
  cachedEmailSessionToken = null;
  cachedEmailProfile = null;
  try {
    await fetch(resolveApiUrl('/api/auth/logout'), {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Ignore logout cookie cleanup failure
  }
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
    throw new Error('Faça login com Google ou E-mail para acessar este recurso.');
  }
  const idToken = await user.getIdToken();
  headers.set('Authorization', `Bearer ${idToken}`);
  return fetch(url, { ...init, headers, credentials: 'include' });
}
