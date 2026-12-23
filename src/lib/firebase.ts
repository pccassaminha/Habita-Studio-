import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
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
  driveFolderId: string;
}

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  provider.addScope(scope);
}

let isSigningIn = false;
// Strictly in-memory tokens (never stored in localStorage/sessionStorage)
let cachedWorkspaceAccessToken: string | null = null;
let cachedEmailSessionToken: string | null = null;
let cachedEmailProfile: EmailAccountProfile | null = null;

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

export async function signInWithGoogleWorkspace(): Promise<{
  user: User;
  accessToken: string | null;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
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

export async function registerWithEmailPassword(params: {
  displayName: string;
  phone: string;
  email: string;
  password: string;
}): Promise<EmailAccountProfile> {
  const res = await fetch(resolveApiUrl('/api/auth/register'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as {
    token?: string;
    user?: EmailAccountProfile;
    error?: string;
  };
  if (!res.ok || !data.token || !data.user) {
    throw new Error(data.error ?? 'Não foi possível criar a conta.');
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
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as {
    token?: string;
    user?: EmailAccountProfile;
    error?: string;
  };
  if (!res.ok || !data.token || !data.user) {
    throw new Error(data.error ?? 'E-mail ou senha inválidos.');
  }
  cachedEmailSessionToken = data.token;
  cachedEmailProfile = data.user;
  return data.user;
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
    return fetch(url, { ...init, headers });
  }

  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Faça login com Google ou E-mail para acessar este recurso.');
  }
  const idToken = await user.getIdToken();
  headers.set('Authorization', `Bearer ${idToken}`);
  return fetch(url, { ...init, headers });
}
