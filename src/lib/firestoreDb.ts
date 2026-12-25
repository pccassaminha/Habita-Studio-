import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  initializeFirestore,
  limit,
  memoryLocalCache,
  onSnapshot,
  orderBy,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { app, auth, detectFirebaseAuthProvider } from './firebase.ts';

export const db = (() => {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        ignoreUndefinedProperties: true,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    try {
      return initializeFirestore(
        app,
        {
          experimentalForceLongPolling: true,
          ignoreUndefinedProperties: true,
          localCache: memoryLocalCache(),
        },
        firebaseConfig.firestoreDatabaseId,
      );
    } catch {
      return getFirestore(app, firebaseConfig.firestoreDatabaseId);
    }
  }
})();

export const PUBLIC_PLAN_PRICE_CACHE_KEY = 'habita_public_plan_kz';
export const PUBLIC_MONTHLY_PLAN_CACHE_KEY = 'habita_public_monthly_kz';
export const PUBLIC_MONTHLY_LIMIT_CACHE_KEY = 'habita_public_monthly_limit';

function cachePublicPlanConfig(config: {
  planPriceKz: number;
  monthlyPlanPriceKz: number;
  monthlyPlanLimit: number;
}): void {
  if (typeof window === 'undefined') return;
  try {
    if (Number.isFinite(config.planPriceKz) && config.planPriceKz >= 0) {
      window.localStorage.setItem(PUBLIC_PLAN_PRICE_CACHE_KEY, String(Math.round(config.planPriceKz)));
    }
    if (Number.isFinite(config.monthlyPlanPriceKz) && config.monthlyPlanPriceKz >= 0) {
      window.localStorage.setItem(
        PUBLIC_MONTHLY_PLAN_CACHE_KEY,
        String(Math.round(config.monthlyPlanPriceKz)),
      );
    }
    if (Number.isFinite(config.monthlyPlanLimit) && config.monthlyPlanLimit >= 1) {
      window.localStorage.setItem(
        PUBLIC_MONTHLY_LIMIT_CACHE_KEY,
        String(Math.round(config.monthlyPlanLimit)),
      );
    }
  } catch {
    // Ignore storage unavailability
  }
}
import {
  DEFAULT_PAYMENT_SETTINGS,
  buildWhatsAppPaymentMessage,
  buildWhatsAppPaymentUrl,
  isValidPaymentMethod,
  resolvePaymentMethodsList,
  syncLegacyFieldsFromMethods,
  type PaymentMethod,
  type PaymentMethodItem,
  type PaymentSettings,
} from '../logic/paymentSettings.ts';
import {
  buildDownloadPlantKey,
  computePendingBillingPotential,
  computePlanExpiresAtIso,
  getPlanPriceForTier,
  isValidPlanTier,
  resolveEffectivePlanTier,
  type PlanPricingConfig,
  type PlanTier,
} from '../logic/plans.ts';
import {
  hasFirstAndLastName,
  isValidPhoneNumber,
  validateCompleteProfileInput,
} from '../logic/validation.ts';
import type {
  AdminBillingEntryRow,
  AdminBillingSummary,
  AdminPwaEventRow,
  AdminPwaMetrics,
  AdminPwaUserRow,
  AdminUserRow,
} from '../ui/adminView.ts';
import {
  isValidDownloadFormat,
  type DownloadEventRecord,
  type DownloadFormat,
} from '../logic/downloadHistory.ts';
import {
  buildPaymentSignatureReference,
  shouldPersistPaymentIntent,
  type PaymentIntentAction,
} from '../logic/paymentIntent.ts';
import type { PwaSyncPayload } from './pwa.ts';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'grupocassaminha@gmail.com';
const MAX_PAYLOAD_JSON_BYTES = 450_000;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function isTransientOfflineError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code ?? '').toLowerCase()
      : '';
  return (
    code === 'unavailable' ||
    msg.includes('the client is offline') ||
    msg.includes("backend didn't respond") ||
    msg.includes('could not reach cloud firestore backend')
  );
}

async function withOfflineRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (error) {
      if (
        attempt < maxRetries &&
        isTransientOfflineError(error) &&
        (typeof navigator === 'undefined' || navigator.onLine !== false)
      ) {
        attempt += 1;
        await new Promise((resolve) => setTimeout(resolve, 1200 * attempt));
        continue;
      }
      throw error;
    }
  }
}

async function testConnection() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  if (!firebaseConfig?.projectId || !firebaseConfig?.firestoreDatabaseId) {
    console.error('Please check your Firebase configuration.');
    return;
  }
  try {
    // Wait for Auth state hydration so the initial Watch stream opens once with the final credentials
    await auth.authStateReady();
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    await withOfflineRetry(() => getDocFromServer(doc(db, 'test', 'connection')), 1);
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

// ─── Stable numeric ID bridge for existing UI types ───────────────────────────
const userIdMap = new Map<number, string>();
const projectIdMap = new Map<number, string>();

export function numericIdFromDocId(docId: string): number {
  let hash = 2166136261;
  for (let i = 0; i < docId.length; i++) {
    hash ^= docId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) || 1;
}

function registerUserId(uid: string): number {
  const id = numericIdFromDocId(uid);
  userIdMap.set(id, uid);
  return id;
}

function registerProjectId(docId: string): number {
  const id = numericIdFromDocId(docId);
  projectIdMap.set(id, docId);
  return id;
}

function resolveUserUid(idOrUid: number | string): string | null {
  if (typeof idOrUid === 'string') return idOrUid;
  return userIdMap.get(idOrUid) ?? null;
}

function resolveProjectDocId(idOrDocId: number | string): string | null {
  if (typeof idOrDocId === 'string') return idOrDocId;
  return projectIdMap.get(idOrDocId) ?? null;
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value) return value;
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function clampString(value: unknown, maxLen: number): string {
  return String(value ?? '').trim().slice(0, maxLen);
}

function sanitizeEventId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

function isCurrentUserBootstrappedAdmin(): boolean {
  const email = (auth.currentUser?.email ?? '').toLowerCase();
  return email === BOOTSTRAPPED_ADMIN_EMAIL && auth.currentUser?.emailVerified === true;
}

// ─── Public Plan & Payment Settings ───────────────────────────────────────────
export async function fetchPublicPlanConfig(): Promise<PlanPricingConfig> {
  const path = 'settings/public_plan';
  try {
    const snap = await getDoc(doc(db, 'settings', 'public_plan'));
    if (!snap.exists()) {
      return {
        planPriceKz: DEFAULT_PAYMENT_SETTINGS.planPriceKz,
        monthlyPlanPriceKz: DEFAULT_PAYMENT_SETTINGS.monthlyPlanPriceKz,
        monthlyPlanLimit: DEFAULT_PAYMENT_SETTINGS.monthlyPlanLimit,
      };
    }
    const data = snap.data();
    const rawVitalicio = Number(data?.planPriceKz);
    const rawMensal = Number(data?.monthlyPlanPriceKz);
    const rawLimit = Number(data?.monthlyPlanLimit);

    const resolved: PlanPricingConfig = {
      planPriceKz:
        Number.isFinite(rawVitalicio) && rawVitalicio >= 0
          ? Math.round(rawVitalicio)
          : DEFAULT_PAYMENT_SETTINGS.planPriceKz,
      monthlyPlanPriceKz:
        Number.isFinite(rawMensal) && rawMensal >= 0
          ? Math.round(rawMensal)
          : DEFAULT_PAYMENT_SETTINGS.monthlyPlanPriceKz,
      monthlyPlanLimit:
        Number.isFinite(rawLimit) && rawLimit >= 1 && rawLimit <= 1000
          ? Math.round(rawLimit)
          : DEFAULT_PAYMENT_SETTINGS.monthlyPlanLimit,
    };
    cachePublicPlanConfig(resolved);
    return resolved;
  } catch (error) {
    // Public fallback on unprovisioned doc/offline read so landing price remains visible
    console.warn('Public plan read fallback:', error instanceof Error ? error.message : String(error));
    void path;
    return {
      planPriceKz: DEFAULT_PAYMENT_SETTINGS.planPriceKz,
      monthlyPlanPriceKz: DEFAULT_PAYMENT_SETTINGS.monthlyPlanPriceKz,
      monthlyPlanLimit: DEFAULT_PAYMENT_SETTINGS.monthlyPlanLimit,
    };
  }
}

export async function fetchPublicPlanPrice(): Promise<number> {
  const cfg = await fetchPublicPlanConfig();
  return cfg.planPriceKz;
}

export async function fetchPaymentSettings(): Promise<PaymentSettings> {
  if (!auth.currentUser) return { ...DEFAULT_PAYMENT_SETTINGS };
  const path = 'settings/payment';
  try {
    const snap = await withOfflineRetry(() => getDoc(doc(db, 'settings', 'payment')));
    if (!snap.exists()) return { ...DEFAULT_PAYMENT_SETTINGS };
    const d = snap.data();
    const resolvedPrice =
      Number.isFinite(Number(d.planPriceKz)) && Number(d.planPriceKz) >= 0
        ? Math.round(Number(d.planPriceKz))
        : DEFAULT_PAYMENT_SETTINGS.planPriceKz;
    const resolvedMonthlyPrice =
      Number.isFinite(Number(d.monthlyPlanPriceKz)) && Number(d.monthlyPlanPriceKz) >= 0
        ? Math.round(Number(d.monthlyPlanPriceKz))
        : DEFAULT_PAYMENT_SETTINGS.monthlyPlanPriceKz;
    const resolvedMonthlyLimit =
      Number.isFinite(Number(d.monthlyPlanLimit)) &&
      Number(d.monthlyPlanLimit) >= 1 &&
      Number(d.monthlyPlanLimit) <= 1000
        ? Math.round(Number(d.monthlyPlanLimit))
        : DEFAULT_PAYMENT_SETTINGS.monthlyPlanLimit;

    cachePublicPlanConfig({
      planPriceKz: resolvedPrice,
      monthlyPlanPriceKz: resolvedMonthlyPrice,
      monthlyPlanLimit: resolvedMonthlyLimit,
    });
    const baseSettings: PaymentSettings = {
      planPriceKz: resolvedPrice,
      monthlyPlanPriceKz: resolvedMonthlyPrice,
      monthlyPlanLimit: resolvedMonthlyLimit,
      iban: clampString(d.iban, 80) || DEFAULT_PAYMENT_SETTINGS.iban,
      ibanHolder: clampString(d.ibanHolder, 140) || DEFAULT_PAYMENT_SETTINGS.ibanHolder,
      bankName: clampString(d.bankName, 100) || DEFAULT_PAYMENT_SETTINGS.bankName,
      multicaixaExpressNumber:
        clampString(d.multicaixaExpressNumber, 40) || DEFAULT_PAYMENT_SETTINGS.multicaixaExpressNumber,
      referenceEntityCode:
        clampString(d.referenceEntityCode, 32) || DEFAULT_PAYMENT_SETTINGS.referenceEntityCode,
      referenceEntityName:
        clampString(d.referenceEntityName, 140) || DEFAULT_PAYMENT_SETTINGS.referenceEntityName,
      referenceNumber: clampString(d.referenceNumber, 40) || DEFAULT_PAYMENT_SETTINGS.referenceNumber,
      whatsappSupportNumber:
        clampString(d.whatsappSupportNumber, 40) || DEFAULT_PAYMENT_SETTINGS.whatsappSupportNumber,
    };
    const resolvedMethods = Array.isArray(d.paymentMethods)
      ? resolvePaymentMethodsList({
          ...baseSettings,
          paymentMethods: d.paymentMethods as PaymentMethodItem[],
        })
      : resolvePaymentMethodsList(baseSettings);
    return {
      ...baseSettings,
      paymentMethods: resolvedMethods,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePaymentSettings(next: PaymentSettings): Promise<PaymentSettings> {
  const sanitizedMethods = resolvePaymentMethodsList(next).map((item) => ({
    id: clampString(item.id, 64),
    type: item.type,
    label: clampString(item.label, 80),
    enabled: Boolean(item.enabled),
    accountValue: clampString(item.accountValue, 80),
    holderName: clampString(item.holderName, 140),
    bankOrEntity: clampString(item.bankOrEntity, 100),
    instructions: clampString(item.instructions, 240),
  }));
  const syncedLegacy = syncLegacyFieldsFromMethods(sanitizedMethods, next);

  const sanitized: PaymentSettings = {
    planPriceKz: Math.max(0, Math.min(50_000_000, Math.round(Number(next.planPriceKz) || 0))),
    monthlyPlanPriceKz: Math.max(
      0,
      Math.min(50_000_000, Math.round(Number(next.monthlyPlanPriceKz) || DEFAULT_PAYMENT_SETTINGS.monthlyPlanPriceKz)),
    ),
    monthlyPlanLimit: Math.max(
      1,
      Math.min(1000, Math.round(Number(next.monthlyPlanLimit) || DEFAULT_PAYMENT_SETTINGS.monthlyPlanLimit)),
    ),
    iban: clampString(syncedLegacy.iban, 80),
    ibanHolder: clampString(syncedLegacy.ibanHolder, 140),
    bankName: clampString(syncedLegacy.bankName, 100),
    multicaixaExpressNumber: clampString(syncedLegacy.multicaixaExpressNumber, 40),
    referenceEntityCode: clampString(syncedLegacy.referenceEntityCode, 32),
    referenceEntityName: clampString(syncedLegacy.referenceEntityName, 140),
    referenceNumber: clampString(syncedLegacy.referenceNumber, 40),
    whatsappSupportNumber: clampString(next.whatsappSupportNumber, 40),
    paymentMethods: sanitizedMethods,
  };

  try {
    await setDoc(doc(db, 'settings', 'payment'), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'settings', 'public_plan'), {
      planPriceKz: sanitized.planPriceKz,
      monthlyPlanPriceKz: sanitized.monthlyPlanPriceKz,
      monthlyPlanLimit: sanitized.monthlyPlanLimit,
      updatedAt: serverTimestamp(),
    });
    cachePublicPlanConfig({
      planPriceKz: sanitized.planPriceKz,
      monthlyPlanPriceKz: sanitized.monthlyPlanPriceKz,
      monthlyPlanLimit: sanitized.monthlyPlanLimit,
    });
    return sanitized;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/payment');
  }
}

// ─── User Profile ─────────────────────────────────────────────────────────────
export interface FirestoreUserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  phone: string;
  authProvider: 'google' | 'apple' | 'email';
  profileCompleted: boolean;
  role: 'user' | 'admin';
  approvalStatus: 'pendente' | 'aprovado' | 'arquivado';
  planTier: PlanTier;
  requestedPlanTier: PlanTier | null;
  planExpiresAt: string | null;
  generationsUsed: number;
  selectedPaymentMethod: PaymentMethod | null;
  paymentConfirmedAt: string | null;
  paymentReference: string;
  driveFolderId: string;
  pwaInstalled: boolean;
  pwaPlatform: string;
  pwaInstalledAt: string | null;
  pwaLastSeenAt: string | null;
  pwaNotificationsEnabled: boolean;
  recoveryAttemptsCount: number;
  lastRecoveryAt: string | null;
  lastRecoveryChannel: 'whatsapp' | 'email' | 'sms' | null;
  createdAt: string;
  updatedAt: string;
}

function mapUserDoc(uid: string, d: DocumentData): FirestoreUserProfile {
  const numericId = registerUserId(uid);
  const methodRaw = String(d.selectedPaymentMethod ?? '');
  const statusRaw = String(d.approvalStatus ?? 'pendente');
  const approvalStatus: 'pendente' | 'aprovado' | 'arquivado' =
    statusRaw === 'aprovado'
      ? 'aprovado'
      : statusRaw === 'arquivado'
        ? 'arquivado'
        : 'pendente';

  const displayName = clampString(d.displayName, 120);
  const phone = clampString(d.phone, 32);
  const authProvider: 'google' | 'apple' | 'email' =
    d.authProvider === 'apple' ? 'apple' : d.authProvider === 'email' ? 'email' : 'google';
  const profileCompleted =
    typeof d.profileCompleted === 'boolean'
      ? d.profileCompleted
      : Boolean(displayName && phone);

  const planTier = resolveEffectivePlanTier(d.planTier, approvalStatus);
  const requestedPlanTier = isValidPlanTier(d.requestedPlanTier) ? d.requestedPlanTier : null;
  const planExpiresAt = d.planExpiresAt ? String(d.planExpiresAt) : null;
  const generationsUsed = Math.max(0, Math.round(Number(d.generationsUsed) || 0));
  const recoveryAttemptsCount = Math.max(0, Math.round(Number(d.recoveryAttemptsCount) || 0));
  const lastRecoveryAt = d.lastRecoveryAt ? clampString(d.lastRecoveryAt, 40) : null;
  const rawChannel = String(d.lastRecoveryChannel ?? '');
  const lastRecoveryChannel: 'whatsapp' | 'email' | 'sms' | null =
    rawChannel === 'whatsapp' || rawChannel === 'email' || rawChannel === 'sms'
      ? rawChannel
      : null;

  return {
    id: numericId,
    uid,
    email: clampString(d.email, 160),
    displayName,
    phone,
    authProvider,
    profileCompleted,
    role: d.role === 'admin' ? 'admin' : 'user',
    approvalStatus,
    planTier,
    requestedPlanTier,
    planExpiresAt,
    generationsUsed,
    selectedPaymentMethod: isValidPaymentMethod(methodRaw) ? methodRaw : null,
    paymentConfirmedAt: d.paymentConfirmedAt ? String(d.paymentConfirmedAt) : null,
    paymentReference: clampString(d.paymentReference, 120),
    driveFolderId: clampString(d.driveFolderId, 160),
    pwaInstalled: Boolean(d.pwaInstalled),
    pwaPlatform: clampString(d.pwaPlatform, 40),
    pwaInstalledAt: d.pwaInstalledAt ? String(d.pwaInstalledAt) : null,
    pwaLastSeenAt: d.pwaLastSeenAt ? String(d.pwaLastSeenAt) : null,
    pwaNotificationsEnabled: Boolean(d.pwaNotificationsEnabled),
    recoveryAttemptsCount,
    lastRecoveryAt,
    lastRecoveryChannel,
    createdAt: timestampToIso(d.createdAt),
    updatedAt: timestampToIso(d.updatedAt),
  };
}

export async function ensureMyUserProfile(): Promise<FirestoreUserProfile> {
  const user = auth.currentUser;
  if (!user) throw new Error('Faça login com Google, Apple ou E-mail para acessar sua conta.');
  const uid = user.uid;
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await withOfflineRetry(() => getDoc(ref));
    if (snap.exists()) {
      const existingData = snap.data();
      if (
        isCurrentUserBootstrappedAdmin() &&
        (existingData.role !== 'admin' ||
          existingData.approvalStatus !== 'aprovado' ||
          existingData.profileCompleted !== true ||
          existingData.planTier !== 'vitalicio_3500')
      ) {
        const repairPayload = {
          role: 'admin' as const,
          approvalStatus: 'aprovado' as const,
          profileCompleted: true,
          planTier: 'vitalicio_3500' as const,
          updatedAt: serverTimestamp(),
        };
        try {
          await updateDoc(ref, repairPayload);
          return mapUserDoc(uid, { ...existingData, ...repairPayload });
        } catch {
          return mapUserDoc(uid, {
            ...existingData,
            role: 'admin',
            approvalStatus: 'aprovado',
            profileCompleted: true,
            planTier: 'vitalicio_3500',
          });
        }
      }
      return mapUserDoc(uid, existingData);
    }

    const bootstrappedAdmin = isCurrentUserBootstrappedAdmin();
    const provider = detectFirebaseAuthProvider(user);
    const initialTier: PlanTier = bootstrappedAdmin ? 'vitalicio_3500' : 'mensal_1000';
    const initialDoc = {
      uid,
      email: clampString(user.email, 160) || 'usuario@local',
      displayName: clampString(user.displayName, 120),
      phone: '',
      authProvider: provider,
      profileCompleted: bootstrappedAdmin,
      role: bootstrappedAdmin ? ('admin' as const) : ('user' as const),
      approvalStatus: bootstrappedAdmin ? ('aprovado' as const) : ('pendente' as const),
      planTier: initialTier,
      requestedPlanTier: initialTier,
      planExpiresAt: null,
      generationsUsed: 0,
      selectedPaymentMethod: '',
      paymentReference: '',
      driveFolderId: '',
      pwaInstalled: false,
      pwaPlatform: 'desconhecido',
      pwaNotificationsEnabled: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, initialDoc);
    const createdSnap = await getDoc(ref);
    return mapUserDoc(uid, createdSnap.exists() ? createdSnap.data() : initialDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveRegisteredEmailUserProfile(params: {
  displayName: string;
  phone: string;
}): Promise<FirestoreUserProfile> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sessão inválida. Tente novamente.');
  const uid = user.uid;
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const cleanName = clampString(params.displayName, 120);
  const cleanPhone = clampString(params.phone, 32);
  if (!hasFirstAndLastName(cleanName) || !isValidPhoneNumber(cleanPhone)) {
    throw new Error('Nome completo (primeiro e último) e número de telefone válido são obrigatórios.');
  }

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        displayName: cleanName,
        phone: cleanPhone,
        profileCompleted: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        email: clampString(user.email, 160) || 'usuario@local',
        displayName: cleanName,
        phone: cleanPhone,
        authProvider: 'email' as const,
        profileCompleted: true,
        role: 'user' as const,
        approvalStatus: 'pendente' as const,
        planTier: 'mensal_1000' as const,
        requestedPlanTier: 'mensal_1000' as const,
        planExpiresAt: null,
        generationsUsed: 0,
        selectedPaymentMethod: '',
        paymentReference: '',
        driveFolderId: '',
        pwaInstalled: false,
        pwaPlatform: 'desconhecido',
        pwaNotificationsEnabled: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const latest = await getDoc(ref);
    if (!latest.exists()) throw new Error('Perfil não encontrado após cadastro.');
    return mapUserDoc(uid, latest.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function completeMyProfile(
  displayName: string,
  phone: string,
): Promise<FirestoreUserProfile> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sessão expirada. Entre novamente.');
  const cleanName = clampString(displayName, 120);
  const cleanPhone = clampString(phone, 32);
  const check = validateCompleteProfileInput({ displayName: cleanName, phone: cleanPhone });
  if (!check.valid) {
    throw new Error(
      Object.values(check.errors)[0] ??
        'Informe seu nome completo e número de telefone válido.',
    );
  }
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    await updateDoc(ref, {
      displayName: cleanName,
      phone: cleanPhone,
      profileCompleted: true,
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Perfil não encontrado após atualização.');
    return mapUserDoc(user.uid, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function confirmMyPayment(
  method: PaymentMethod,
  settings: PaymentSettings,
  selectedPlanTier: PlanTier = 'mensal_1000',
  forceIsUpgrade = false,
  selectedMethodItem?: PaymentMethodItem | null,
): Promise<{
  profile: FirestoreUserProfile;
  whatsappUrl: string;
  whatsappMessage: string;
}> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sessão expirada. Entre novamente.');
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const confirmedAt = new Date().toISOString();
  const safeTier: PlanTier = selectedPlanTier === 'vitalicio_3500' ? 'vitalicio_3500' : 'mensal_1000';
  const paymentReference = buildPaymentSignatureReference(
    'confirm',
    method,
    selectedMethodItem ?? null,
  );

  try {
    const existingSnap = await getDoc(ref);
    const existingData = existingSnap.exists() ? existingSnap.data() : null;
    const alreadyApproved = existingData?.approvalStatus === 'aprovado';
    const isUpgrade =
      (forceIsUpgrade && safeTier === 'vitalicio_3500') ||
      (alreadyApproved && existingData?.planTier === 'mensal_1000' && safeTier === 'vitalicio_3500');

    const updatePayload: Record<string, unknown> = {
      requestedPlanTier: safeTier,
      selectedPaymentMethod: method,
      paymentConfirmedAt: confirmedAt,
      paymentReference,
      updatedAt: serverTimestamp(),
    };
    if (!alreadyApproved) {
      updatePayload.planTier = safeTier;
    }

    await updateDoc(ref, updatePayload);
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Perfil não encontrado.');
    const profile = mapUserDoc(user.uid, snap.data());
    const upgradeDifferenceKz = Math.max(0, settings.planPriceKz - settings.monthlyPlanPriceKz);
    const chosenPrice = isUpgrade ? upgradeDifferenceKz : getPlanPriceForTier(safeTier, settings);
    const whatsappMessage = buildWhatsAppPaymentMessage({
      displayName: profile.displayName || user.displayName || 'Cliente',
      phone: profile.phone,
      email: profile.email,
      method,
      planPriceKz: chosenPrice,
      planTier: safeTier,
      isUpgrade,
      monthlyPlanLimit: settings.monthlyPlanLimit,
      referenceEntityName: settings.referenceEntityName,
      selectedMethodItem: selectedMethodItem ?? null,
    });
    const whatsappUrl = buildWhatsAppPaymentUrl(settings.whatsappSupportNumber, whatsappMessage);
    return { profile, whatsappUrl, whatsappMessage };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Quietly records a client's payment method interaction signature (tapping a method card
 * or copying Express/IBAN/Reference details) into `selectedPaymentMethod` + `paymentReference`
 * WITHOUT modifying `paymentConfirmedAt` or downgrading stronger signals.
 */
export async function recordMyPaymentIntent(params: {
  action: Exclude<PaymentIntentAction, 'confirm'>;
  method: PaymentMethod;
  planTier: PlanTier;
  selectedMethodItem?: PaymentMethodItem | null;
}): Promise<FirestoreUserProfile | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const safeTier: PlanTier = params.planTier === 'vitalicio_3500' ? 'vitalicio_3500' : 'mensal_1000';
  const nextRef = buildPaymentSignatureReference(
    params.action,
    params.method,
    params.selectedMethodItem ?? null,
  );

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) return null;
    const d = existingSnap.data();
    const alreadyApproved = d.approvalStatus === 'aprovado';

    // Never touch admin profiles or already-active Lifetime accounts.
    if (d.role === 'admin' || (alreadyApproved && d.planTier === 'vitalicio_3500')) {
      return null;
    }

    const shouldWrite = shouldPersistPaymentIntent({
      action: params.action,
      nextMethod: params.method,
      nextReference: nextRef,
      currentMethod: typeof d.selectedPaymentMethod === 'string' ? d.selectedPaymentMethod : null,
      currentReference: typeof d.paymentReference === 'string' ? d.paymentReference : null,
      paymentConfirmedAt: typeof d.paymentConfirmedAt === 'string' ? d.paymentConfirmedAt : null,
    });
    if (!shouldWrite) return null;

    const updatePayload: Record<string, unknown> = {
      requestedPlanTier: safeTier,
      selectedPaymentMethod: params.method,
      paymentReference: nextRef,
      updatedAt: serverTimestamp(),
    };
    if (!alreadyApproved) {
      updatePayload.planTier = safeTier;
    }

    await updateDoc(ref, updatePayload);
    return mapUserDoc(user.uid, { ...d, ...updatePayload });
  } catch (error) {
    console.warn('Falha não crítica ao registar assinatura de pagamento:', error);
    return null;
  }
}

export async function incrementMyGenerationCount(): Promise<number> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sessão expirada.');
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    await updateDoc(ref, {
      generationsUsed: increment(1),
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(ref);
    if (!snap.exists()) return 1;
    return Math.max(0, Math.round(Number(snap.data()?.generationsUsed) || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveMyDriveFolder(driveFolderId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sessão expirada. Entre novamente com Google.');
  const path = `users/${user.uid}`;
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      driveFolderId: clampString(driveFolderId, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMyPwaStatus(
  payload: PwaSyncPayload,
): Promise<{ pwaInstalled: boolean; pwaNotificationsEnabled: boolean }> {
  const user = auth.currentUser;
  if (!user) return { pwaInstalled: Boolean(payload.installed), pwaNotificationsEnabled: Boolean(payload.notificationsEnabled) };
  const path = `users/${user.uid}`;
  const nowIso = new Date().toISOString();

  const updateData: Record<string, unknown> = {
    pwaInstalled: Boolean(payload.installed),
    pwaPlatform: clampString(payload.platform || 'desconhecido', 40),
    pwaLastSeenAt: nowIso,
    pwaNotificationsEnabled: Boolean(payload.notificationsEnabled),
    updatedAt: serverTimestamp(),
  };
  if (payload.installed) {
    updateData.pwaInstalledAt = nowIso;
  }

  try {
    await updateDoc(doc(db, 'users', user.uid), updateData);

    const mappedEventType =
      payload.eventType === 'installed' ||
      payload.eventType === 'notifications_enabled' ||
      payload.eventType === 'notifications_disabled'
        ? payload.eventType
        : payload.eventType === 'standalone_open'
          ? 'opened'
          : null;

    if (mappedEventType) {
      await addDoc(collection(db, 'app_install_events'), {
        userId: user.uid,
        eventType: mappedEventType,
        platform: clampString(payload.platform || 'desconhecido', 40),
        createdAt: serverTimestamp(),
      });
    }

    return {
      pwaInstalled: Boolean(payload.installed),
      pwaNotificationsEnabled: Boolean(payload.notificationsEnabled),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ─── User Projects Subcollection ──────────────────────────────────────────────
export interface FirestoreProjectRow {
  id: number;
  docId: string;
  title: string;
  projectType: string;
  driveFileId: string;
  driveWebViewLink: string;
  summary: string;
  payloadJson: string;
  createdAt: string;
  updatedAt: string;
}

function mapProjectDoc(docId: string, d: DocumentData): FirestoreProjectRow {
  const id = registerProjectId(docId);
  return {
    id,
    docId,
    title: clampString(d.title, 160),
    projectType: clampString(d.projectType, 64),
    driveFileId: clampString(d.driveFileId, 160),
    driveWebViewLink: clampString(d.driveWebViewLink, 500),
    summary: clampString(d.summary, 600),
    payloadJson: String(d.payloadJson ?? ''),
    createdAt: timestampToIso(d.createdAt),
    updatedAt: timestampToIso(d.updatedAt),
  };
}

export async function listMyProjects(): Promise<FirestoreProjectRow[]> {
  const user = auth.currentUser;
  if (!user) return [];
  const path = `users/${user.uid}/projects`;
  try {
    const q = query(
      collection(db, 'users', user.uid, 'projects'),
      orderBy('updatedAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => mapProjectDoc(docSnap.id, docSnap.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMyProject(input: {
  title: string;
  projectType: string;
  driveFileId?: string;
  driveWebViewLink?: string;
  summary?: string;
  payloadJson: string;
}): Promise<FirestoreProjectRow> {
  const user = auth.currentUser;
  if (!user) throw new Error('Faça login com Google para guardar projetos.');
  if (input.payloadJson.length > MAX_PAYLOAD_JSON_BYTES) {
    throw new Error('O desenho do projeto excede o limite de tamanho permitido.');
  }
  const path = `users/${user.uid}/projects`;
  try {
    const createdRef = await addDoc(collection(db, 'users', user.uid, 'projects'), {
      ownerId: user.uid,
      title: clampString(input.title, 160) || 'Projeto Sem Nome',
      projectType: clampString(input.projectType, 64) || 'casa',
      driveFileId: clampString(input.driveFileId, 160),
      driveWebViewLink: clampString(input.driveWebViewLink, 500),
      summary: clampString(input.summary, 600),
      payloadJson: input.payloadJson,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(createdRef);
    return mapProjectDoc(createdRef.id, snap.exists() ? snap.data() : {
      ...input,
      driveFileId: input.driveFileId ?? '',
      driveWebViewLink: input.driveWebViewLink ?? '',
      summary: input.summary ?? '',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMyProject(
  idOrDocId: number | string,
  patch: {
    title?: string;
    projectType?: string;
    driveFileId?: string;
    driveWebViewLink?: string;
    summary?: string;
    payloadJson?: string;
  },
): Promise<FirestoreProjectRow> {
  const user = auth.currentUser;
  if (!user) throw new Error('Faça login com Google para atualizar projetos.');
  const docId = resolveProjectDocId(idOrDocId);
  if (!docId) throw new Error('Projeto não encontrado. Recarregue a lista.');
  const path = `users/${user.uid}/projects/${docId}`;

  const data: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.title !== undefined) data.title = clampString(patch.title, 160) || 'Projeto Sem Nome';
  if (patch.projectType !== undefined) data.projectType = clampString(patch.projectType, 64) || 'casa';
  if (patch.driveFileId !== undefined) data.driveFileId = clampString(patch.driveFileId, 160);
  if (patch.driveWebViewLink !== undefined) data.driveWebViewLink = clampString(patch.driveWebViewLink, 500);
  if (patch.summary !== undefined) data.summary = clampString(patch.summary, 600);
  if (patch.payloadJson !== undefined) {
    if (patch.payloadJson.length > MAX_PAYLOAD_JSON_BYTES) {
      throw new Error('O desenho do projeto excede o limite de tamanho permitido.');
    }
    data.payloadJson = patch.payloadJson;
  }

  try {
    const ref = doc(db, 'users', user.uid, 'projects', docId);
    await updateDoc(ref, data);
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Projeto não encontrado após atualização.');
    return mapProjectDoc(docId, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMyProject(idOrDocId: number | string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Faça login com Google para apagar projetos.');
  const docId = resolveProjectDocId(idOrDocId);
  if (!docId) throw new Error('Projeto não encontrado.');
  const path = `users/${user.uid}/projects/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'projects', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ─── Admin Queries & Mutations ────────────────────────────────────────────────
export async function listAdminBootstrap(): Promise<{
  users: AdminUserRow[];
  totalProjects: number;
  pwaInstalledCount: number;
}> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(250));
    const snap = await withOfflineRetry(() => getDocs(q));
    const profiles = snap.docs.map((d) => mapUserDoc(d.id, d.data()));
    const users: AdminUserRow[] = profiles.map((p) => ({
      id: p.id,
      email: p.email,
      displayName: p.displayName,
      phone: p.phone,
      authProvider: p.authProvider,
      profileCompleted: p.profileCompleted,
      approvalStatus: p.approvalStatus,
      planTier: p.planTier,
      requestedPlanTier: p.requestedPlanTier,
      planExpiresAt: p.planExpiresAt,
      generationsUsed: p.generationsUsed,
      selectedPaymentMethod: p.selectedPaymentMethod,
      paymentReference: p.paymentReference,
      paymentConfirmedAt: p.paymentConfirmedAt,
      recoveryAttemptsCount: p.recoveryAttemptsCount,
      lastRecoveryAt: p.lastRecoveryAt,
      lastRecoveryChannel: p.lastRecoveryChannel,
      createdAt: p.createdAt,
      role: p.role,
    }));

    const pwaInstalledCount = profiles.filter(
      (p) => p.role !== 'admin' && p.pwaInstalled,
    ).length;
    return {
      users,
      totalProjects: 0,
      pwaInstalledCount,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Admin-only bounded real-time listener for users awaiting activation/approval.
 * Caller MUST unsubscribe on sign-out or role change.
 */
export function subscribePendingUsers(
  onUpdate: (pendingUsers: AdminUserRow[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const path = 'users';
  const q = query(
    collection(db, 'users'),
    where('approvalStatus', '==', 'pendente'),
    limit(100),
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows: AdminUserRow[] = snap.docs
        .map((d) => mapUserDoc(d.id, d.data()))
        .filter((p) => p.role !== 'admin')
        .map((p) => ({
          id: p.id,
          email: p.email,
          displayName: p.displayName,
          phone: p.phone,
          authProvider: p.authProvider,
          profileCompleted: p.profileCompleted,
          approvalStatus: p.approvalStatus,
          planTier: p.planTier,
          requestedPlanTier: p.requestedPlanTier,
          planExpiresAt: p.planExpiresAt,
          generationsUsed: p.generationsUsed,
          selectedPaymentMethod: p.selectedPaymentMethod,
          paymentReference: p.paymentReference,
          paymentConfirmedAt: p.paymentConfirmedAt,
          recoveryAttemptsCount: p.recoveryAttemptsCount,
          lastRecoveryAt: p.lastRecoveryAt,
          lastRecoveryChannel: p.lastRecoveryChannel,
          createdAt: p.createdAt,
          role: p.role,
        }))
        .sort((a, b) => {
          const ta = Date.parse(a.paymentConfirmedAt || a.createdAt || '') || 0;
          const tb = Date.parse(b.paymentConfirmedAt || b.createdAt || '') || 0;
          return tb - ta;
        });
      onUpdate(rows);
    },
    (error) => {
      console.warn('subscribePendingUsers failed:', error instanceof Error ? error.message : String(error), path);
      onError?.(error);
    },
  );
}

export function subscribeMyUserProfile(
  onUpdate: (profile: FirestoreUserProfile) => void,
  onError?: (error: unknown) => void,
): () => void {
  const user = auth.currentUser;
  if (!user) return () => {};
  const path = `users/${user.uid}`;
  return onSnapshot(
    doc(db, 'users', user.uid),
    (snap) => {
      if (!snap.exists()) return;
      onUpdate(mapUserDoc(snap.id, snap.data()));
    },
    (error) => {
      console.warn('subscribeMyUserProfile failed:', error instanceof Error ? error.message : String(error), path);
      onError?.(error);
    },
  );
}

function billingEntryDedupeKey(
  ownerUid: string,
  amountKz: number,
  source: string,
  notes: string,
): string {
  const cleanSource = source.trim();
  if (cleanSource === 'aprovacao_admin' && ownerUid) {
    return `${ownerUid}|aprovacao_admin`;
  }
  return `${ownerUid}|${Math.max(0, Math.round(amountKz))}|${cleanSource}|${notes.trim()}`;
}

export async function deleteAdminBillingEntry(entryDocId: string): Promise<void> {
  const cleanId = entryDocId.trim();
  if (!cleanId) throw new Error('Lançamento inválido. Atualize a lista e tente novamente.');
  const path = `billing_entries/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'billing_entries', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deduplicateAdminBillingEntries(): Promise<{ removed: number }> {
  try {
    const snap = await getDocs(
      query(collection(db, 'billing_entries'), orderBy('paidAt', 'desc'), limit(250)),
    );
    const seen = new Set<string>();
    const duplicateDocIds: string[] = [];

    for (const docSnap of snap.docs) {
      const d = docSnap.data();
      const key = billingEntryDedupeKey(
        String(d.userId ?? ''),
        Number(d.amountKz) || 0,
        clampString(d.source, 64),
        clampString(d.notes, 300),
      );
      if (seen.has(key)) {
        duplicateDocIds.push(docSnap.id);
      } else {
        seen.add(key);
      }
    }

    await Promise.all(
      duplicateDocIds.map((docId) => deleteDoc(doc(db, 'billing_entries', docId))),
    );
    return { removed: duplicateDocIds.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'billing_entries');
  }
}

export async function recordAdminRecoveryAttempt(
  userId: number,
  channel: 'whatsapp' | 'email' | 'sms',
): Promise<{ lastRecoveryAt: string; lastRecoveryChannel: 'whatsapp' | 'email' | 'sms' }> {
  const uid = resolveUserUid(userId);
  if (!uid) throw new Error('Usuário não encontrado. Atualize a lista.');
  const path = `users/${uid}`;
  const nowIso = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'users', uid), {
      recoveryAttemptsCount: increment(1),
      lastRecoveryAt: nowIso,
      lastRecoveryChannel: channel,
      updatedAt: serverTimestamp(),
    });
    return { lastRecoveryAt: nowIso, lastRecoveryChannel: channel };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleAdminUserApproval(
  userId: number,
  nextStatus: 'pendente' | 'aprovado' | 'arquivado',
  billing?: {
    amountKz?: number;
    paymentMethod?: PaymentMethod;
    planTier?: PlanTier;
    resetQuota?: boolean;
  },
): Promise<void> {
  const uid = resolveUserUid(userId);
  if (!uid) throw new Error('Usuário não encontrado. Atualize a lista.');
  const path = `users/${uid}`;
  try {
    const updateData: Record<string, unknown> = {
      approvalStatus: nextStatus,
      updatedAt: serverTimestamp(),
    };
    const chosenTier: PlanTier = billing?.planTier ?? 'vitalicio_3500';
    if (nextStatus === 'aprovado') {
      updateData.planTier = chosenTier;
      updateData.requestedPlanTier = chosenTier;
      updateData.planExpiresAt = computePlanExpiresAtIso(chosenTier);
      if (chosenTier === 'mensal_1000' && billing?.resetQuota !== false) {
        updateData.generationsUsed = 0;
      }
    }

    await updateDoc(doc(db, 'users', uid), updateData);

    if (nextStatus === 'pendente' || nextStatus === 'arquivado') {
      const existingSnap = await getDocs(
        query(collection(db, 'billing_entries'), where('userId', '==', uid), limit(50)),
      );
      const toReverse = existingSnap.docs.filter(
        (docSnap) => String(docSnap.data().source ?? '') === 'aprovacao_admin',
      );
      if (toReverse.length > 0) {
        await Promise.all(
          toReverse.map((docSnap) => deleteDoc(doc(db, 'billing_entries', docSnap.id))),
        );
      }
      return;
    }

    if (nextStatus === 'aprovado' && billing && Number.isFinite(billing.amountKz)) {
      const amountKz = Math.max(0, Math.min(50_000_000, Math.round(billing.amountKz ?? 0)));
      const planNote =
        chosenTier === 'mensal_1000'
          ? 'Aprovação · Plano Mensal (1 mês)'
          : 'Aprovação · Plano Vitalício (Ilimitado)';
      const existingSnap = await getDocs(
        query(collection(db, 'billing_entries'), where('userId', '==', uid), limit(50)),
      );
      const alreadyExists = existingSnap.docs.some(
        (docSnap) => String(docSnap.data().source ?? '') === 'aprovacao_admin',
      );
      if (!alreadyExists) {
        await addDoc(collection(db, 'billing_entries'), {
          userId: uid,
          amountKz,
          paymentMethod: billing.paymentMethod ?? 'multicaixa_express',
          source: 'aprovacao_admin',
          notes: planNote,
          paidAt: serverTimestamp(),
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAdminUserPlan(
  userId: number,
  params: {
    planTier: PlanTier;
    renewCycle?: boolean;
    amountKz?: number;
    paymentMethod?: PaymentMethod;
  },
): Promise<void> {
  const uid = resolveUserUid(userId);
  if (!uid) throw new Error('Usuário não encontrado. Atualize a lista.');
  const path = `users/${uid}`;
  const chosenTier: PlanTier = params.planTier === 'vitalicio_3500' ? 'vitalicio_3500' : 'mensal_1000';
  try {
    const updateData: Record<string, unknown> = {
      approvalStatus: 'aprovado',
      planTier: chosenTier,
      requestedPlanTier: chosenTier,
      planExpiresAt: computePlanExpiresAtIso(chosenTier),
      updatedAt: serverTimestamp(),
    };
    if (params.renewCycle) {
      updateData.generationsUsed = 0;
    }
    await updateDoc(doc(db, 'users', uid), updateData);

    if (params.amountKz !== undefined && Number.isFinite(params.amountKz) && params.amountKz > 0) {
      const notes =
        chosenTier === 'mensal_1000'
          ? params.renewCycle
            ? 'Renovação · Plano Mensal (1 mês)'
            : 'Ajuste · Plano Mensal'
          : 'Upgrade/Ativação · Plano Vitalício';
      await addDoc(collection(db, 'billing_entries'), {
        userId: uid,
        amountKz: Math.max(0, Math.min(50_000_000, Math.round(params.amountKz))),
        paymentMethod: params.paymentMethod ?? 'multicaixa_express',
        source: chosenTier === 'vitalicio_3500' ? 'upgrade_vitalicio' : 'renovacao_mensal',
        notes,
        paidAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAdminUser(userId: number): Promise<void> {
  const uid = resolveUserUid(userId);
  if (!uid) throw new Error('Usuário não encontrado.');
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function computeAdminBillingSummary(
  pricingOrDefaultPriceKz: number | Partial<PlanPricingConfig>,
): Promise<{ billingSummary: AdminBillingSummary; planPriceKz: number }> {
  const pricing: Partial<PlanPricingConfig> =
    typeof pricingOrDefaultPriceKz === 'number'
      ? { planPriceKz: pricingOrDefaultPriceKz }
      : pricingOrDefaultPriceKz;
  const defaultPriceKz = getPlanPriceForTier('vitalicio_3500', pricing);
  try {
    const [usersSnap, entriesSnap] = await withOfflineRetry(() =>
      Promise.all([
        getDocs(query(collection(db, 'users'), limit(250))),
        getDocs(query(collection(db, 'billing_entries'), orderBy('paidAt', 'desc'), limit(250))),
      ]),
    );

    const userLookup = new Map<string, FirestoreUserProfile>();
    const allUsers = usersSnap.docs.map((d) => {
      const p = mapUserDoc(d.id, d.data());
      userLookup.set(d.id, p);
      return p;
    });

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    let totalBilledKz = 0;
    let currentMonthBilledKz = 0;
    let duplicateCount = 0;
    const seenKeys = new Set<string>();
    const byMethod = {
      multicaixa_express: 0,
      transferencia_iban: 0,
      referencia: 0,
      outro: 0,
    };

    const entries: AdminBillingEntryRow[] = entriesSnap.docs.map((docSnap) => {
      const d = docSnap.data();
      const ownerUid = String(d.userId ?? '');
      const u = userLookup.get(ownerUid);
      const amountKz = Math.max(0, Math.round(Number(d.amountKz) || 0));
      const paidAtIso = timestampToIso(d.paidAt);
      const paidDate = new Date(paidAtIso);
      const method = String(d.paymentMethod ?? 'outro');
      const source = clampString(d.source, 64);
      const notes = clampString(d.notes, 300);
      const dedupeKey = billingEntryDedupeKey(ownerUid, amountKz, source, notes);

      const isDuplicate = seenKeys.has(dedupeKey);
      if (isDuplicate) {
        duplicateCount += 1;
      } else {
        seenKeys.add(dedupeKey);
      }

      totalBilledKz += amountKz;
      if (paidDate.getFullYear() === currentYear && paidDate.getMonth() === currentMonth) {
        currentMonthBilledKz += amountKz;
      }
      if (method === 'multicaixa_express') byMethod.multicaixa_express += amountKz;
      else if (method === 'transferencia_iban') byMethod.transferencia_iban += amountKz;
      else if (method === 'referencia') byMethod.referencia += amountKz;
      else byMethod.outro += amountKz;

      return {
        id: numericIdFromDocId(docSnap.id),
        docId: docSnap.id,
        isDuplicate,
        userId: u?.id ?? numericIdFromDocId(sanitizeEventId(ownerUid || docSnap.id)),
        userName: u?.displayName || u?.email || 'Cliente',
        userEmail: u?.email || '',
        userPhone: u?.phone || '',
        amountKz,
        paymentMethod: method,
        source,
        notes,
        paidAt: paidAtIso,
      };
    });

    const nonAdmins = allUsers.filter((u) => u.role !== 'admin');
    const approvedCount = nonAdmins.filter((u) => u.approvalStatus === 'aprovado').length;
    const pendingPotential = computePendingBillingPotential(nonAdmins, pricing);
    const pendingCount = pendingPotential.pendingCount;
    const totalUsersCount = nonAdmins.length;
    const conversionRate =
      totalUsersCount > 0 ? Math.round((approvedCount / totalUsersCount) * 100) : 0;

    return {
      planPriceKz: defaultPriceKz,
      billingSummary: {
        totalBilledKz,
        currentMonthBilledKz,
        pendingPotentialKz: pendingPotential.totalKz,
        paidClientsCount: new Set(entries.map((e) => e.userId)).size,
        approvedCount,
        pendingCount,
        totalUsersCount,
        conversionRate,
        duplicateCount,
        byMethod,
        entries,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'billing_entries');
  }
}

export async function computeAdminPwaMetrics(): Promise<AdminPwaMetrics> {
  try {
    const [usersSnap, eventsSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(250))),
      getDocs(query(collection(db, 'app_install_events'), orderBy('createdAt', 'desc'), limit(100))),
    ]);

    const userLookup = new Map<string, FirestoreUserProfile>();
    const pwaUsers: AdminPwaUserRow[] = [];
    for (const docSnap of usersSnap.docs) {
      const p = mapUserDoc(docSnap.id, docSnap.data());
      userLookup.set(docSnap.id, p);
      if (p.role === 'admin' || (p.approvalStatus !== 'aprovado' && !p.pwaInstalled)) continue;
      pwaUsers.push({
        id: p.id,
        email: p.email,
        displayName: p.displayName,
        phone: p.phone,
        role: p.role,
        approvalStatus: p.approvalStatus,
        pwaInstalled: p.pwaInstalled,
        pwaPlatform: p.pwaPlatform || 'desconhecido',
        pwaInstalledAt: p.pwaInstalledAt,
        pwaLastSeenAt: p.pwaLastSeenAt,
        pwaNotificationsEnabled: p.pwaNotificationsEnabled,
      });
    }

    const installedUsers = pwaUsers.filter((u) => u.pwaInstalled);
    const byPlatform = {
      android: 0,
      ios: 0,
      desktop: 0,
      desconhecido: 0,
    };
    for (const u of installedUsers) {
      const plat = u.pwaPlatform.toLowerCase();
      if (plat.includes('android')) byPlatform.android += 1;
      else if (plat.includes('ios') || plat.includes('iphone') || plat.includes('ipad')) byPlatform.ios += 1;
      else if (plat.includes('desktop') || plat.includes('windows') || plat.includes('mac') || plat.includes('linux')) byPlatform.desktop += 1;
      else byPlatform.desconhecido += 1;
    }

    const recentEvents: AdminPwaEventRow[] = eventsSnap.docs
      .filter((docSnap) => {
        const ownerUid = String(docSnap.data().userId ?? '');
        const u = userLookup.get(ownerUid);
        return Boolean(
          u && u.role !== 'admin' && (u.approvalStatus === 'aprovado' || u.pwaInstalled),
        );
      })
      .map((docSnap) => {
        const d = docSnap.data();
        const ownerUid = String(d.userId ?? '');
        const u = userLookup.get(ownerUid);
        return {
          id: numericIdFromDocId(docSnap.id),
          userId: u?.id ?? numericIdFromDocId(sanitizeEventId(ownerUid || docSnap.id)),
          userName: u?.displayName || u?.email || 'Utilizador',
          userEmail: u?.email || '',
          eventType: clampString(d.eventType, 40),
          platform: clampString(d.platform, 40),
          createdAt: timestampToIso(d.createdAt),
        };
      });

    const totalUsers = pwaUsers.length;
    const installedCount = installedUsers.length;
    const notInstalledCount = Math.max(0, totalUsers - installedCount);
    const installRate = totalUsers > 0 ? Math.round((installedCount / totalUsers) * 100) : 0;
    const notificationsEnabledCount = pwaUsers.filter((u) => u.pwaNotificationsEnabled).length;

    return {
      totalUsers,
      installedCount,
      notInstalledCount,
      installRate,
      notificationsEnabledCount,
      byPlatform,
      users: pwaUsers,
      recentEvents,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'app_install_events');
  }
}

// ─── Download / Extraction History (Append-only Audit Log) ───────────────────
export interface RecordDownloadInput {
  projectTitle: string;
  projectType: string;
  format: DownloadFormat;
  plotSummary?: string;
  userName?: string;
  userEmail?: string;
}

export async function recordDownloadEvent(input: RecordDownloadInput): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = 'download_events';
  const format: DownloadFormat = isValidDownloadFormat(input.format) ? input.format : 'pdf_a3';
  const payload = {
    userId: user.uid,
    userName: clampString(input.userName || user.displayName || user.email || 'Usuário', 120),
    userEmail: clampString(input.userEmail || user.email || '', 160),
    projectTitle: clampString(input.projectTitle || 'Projeto Sem Nome', 160) || 'Projeto Sem Nome',
    projectType: clampString(input.projectType || 'casa', 64) || 'casa',
    format,
    plotSummary: clampString(input.plotSummary || '', 64),
    createdAt: serverTimestamp(),
  };

  try {
    await addDoc(collection(db, 'download_events'), payload);
  } catch (error) {
    // Non-blocking audit log: never interrupt a user's download, but surface details for debugging
    console.warn('Falha ao registar histórico de download:', error instanceof Error ? error.message : String(error));
    void path;
  }
}

export async function listAdminDownloadEvents(): Promise<DownloadEventRecord[]> {
  const path = 'download_events';
  try {
    const [eventsSnap, usersSnap] = await Promise.all([
      getDocs(query(collection(db, 'download_events'), orderBy('createdAt', 'desc'), limit(500))),
      getDocs(query(collection(db, 'users'), limit(250))),
    ]);

    const userLookup = new Map<string, { displayName: string; email: string }>();
    for (const d of usersSnap.docs) {
      const u = d.data();
      userLookup.set(d.id, {
        displayName: clampString(u.displayName, 120),
        email: clampString(u.email, 160),
      });
    }

    return eventsSnap.docs.map((docSnap) => {
      const d = docSnap.data();
      const uid = clampString(d.userId, 128);
      const profile = userLookup.get(uid);
      const rawFormat = String(d.format ?? 'pdf_a3');
      return {
        id: docSnap.id,
        userId: uid,
        userName: profile?.displayName || clampString(d.userName, 120) || profile?.email || 'Usuário',
        userEmail: profile?.email || clampString(d.userEmail, 160),
        projectTitle: clampString(d.projectTitle, 160) || 'Projeto',
        projectType: clampString(d.projectType, 64) || 'casa',
        format: isValidDownloadFormat(rawFormat) ? rawFormat : 'pdf_a3',
        plotSummary: clampString(d.plotSummary, 64),
        createdAt: timestampToIso(d.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Fetches the authenticated user's own downloaded plant keys from Firestore so the
 * Monthly Plan 3-plant download cap is enforced consistently across devices.
 */
export async function listMyDownloadedPlantKeys(): Promise<string[]> {
  const user = auth.currentUser;
  if (!user) return [];
  const path = 'download_events';
  try {
    const q = query(
      collection(db, 'download_events'),
      where('userId', '==', user.uid),
      limit(100),
    );
    const snap = await getDocs(q);
    const keys = new Set<string>();
    for (const d of snap.docs) {
      const data = d.data();
      const title = clampString(data.projectTitle, 160);
      const plot = clampString(data.plotSummary, 64);
      keys.add(buildDownloadPlantKey(title, plot));
    }
    return Array.from(keys);
  } catch (error) {
    console.warn('Falha ao consultar downloads do usuário:', error instanceof Error ? error.message : String(error));
    return [];
  }
}
