import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore';
import { auth, db } from './firebase.ts';
import {
  DEFAULT_PAYMENT_SETTINGS,
  buildWhatsAppPaymentMessage,
  buildWhatsAppPaymentUrl,
  isValidPaymentMethod,
  type PaymentMethod,
  type PaymentSettings,
} from '../logic/paymentSettings.ts';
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

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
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
export async function fetchPublicPlanPrice(): Promise<number> {
  const path = 'settings/public_plan';
  try {
    const snap = await getDoc(doc(db, 'settings', 'public_plan'));
    if (!snap.exists()) return DEFAULT_PAYMENT_SETTINGS.planPriceKz;
    const data = snap.data();
    const price = Number(data?.planPriceKz);
    if (Number.isFinite(price) && price >= 0) {
      return Math.round(price);
    }
    return DEFAULT_PAYMENT_SETTINGS.planPriceKz;
  } catch (error) {
    // Public fallback on unprovisioned doc/offline read so landing price remains visible
    console.warn('Public plan read fallback:', error instanceof Error ? error.message : String(error));
    void path;
    return DEFAULT_PAYMENT_SETTINGS.planPriceKz;
  }
}

export async function fetchPaymentSettings(): Promise<PaymentSettings> {
  if (!auth.currentUser) return { ...DEFAULT_PAYMENT_SETTINGS };
  const path = 'settings/payment';
  try {
    const snap = await getDoc(doc(db, 'settings', 'payment'));
    if (!snap.exists()) return { ...DEFAULT_PAYMENT_SETTINGS };
    const d = snap.data();
    return {
      planPriceKz:
        Number.isFinite(Number(d.planPriceKz)) && Number(d.planPriceKz) >= 0
          ? Math.round(Number(d.planPriceKz))
          : DEFAULT_PAYMENT_SETTINGS.planPriceKz,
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
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePaymentSettings(next: PaymentSettings): Promise<PaymentSettings> {
  const sanitized: PaymentSettings = {
    planPriceKz: Math.max(0, Math.min(50_000_000, Math.round(Number(next.planPriceKz) || 0))),
    iban: clampString(next.iban, 80),
    ibanHolder: clampString(next.ibanHolder, 140),
    bankName: clampString(next.bankName, 100),
    multicaixaExpressNumber: clampString(next.multicaixaExpressNumber, 40),
    referenceEntityCode: clampString(next.referenceEntityCode, 32),
    referenceEntityName: clampString(next.referenceEntityName, 140),
    referenceNumber: clampString(next.referenceNumber, 40),
    whatsappSupportNumber: clampString(next.whatsappSupportNumber, 40),
  };

  try {
    await setDoc(doc(db, 'settings', 'payment'), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'settings', 'public_plan'), {
      planPriceKz: sanitized.planPriceKz,
      updatedAt: serverTimestamp(),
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
  authProvider: 'google' | 'email';
  role: 'user' | 'admin';
  approvalStatus: 'pendente' | 'aprovado' | 'arquivado';
  selectedPaymentMethod: PaymentMethod | null;
  paymentConfirmedAt: string | null;
  paymentReference: string;
  driveFolderId: string;
  pwaInstalled: boolean;
  pwaPlatform: string;
  pwaInstalledAt: string | null;
  pwaLastSeenAt: string | null;
  pwaNotificationsEnabled: boolean;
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

  return {
    id: numericId,
    uid,
    email: clampString(d.email, 160),
    displayName: clampString(d.displayName, 120),
    phone: clampString(d.phone, 32),
    authProvider: d.authProvider === 'email' ? 'email' : 'google',
    role: d.role === 'admin' ? 'admin' : 'user',
    approvalStatus,
    selectedPaymentMethod: isValidPaymentMethod(methodRaw) ? methodRaw : null,
    paymentConfirmedAt: d.paymentConfirmedAt ? String(d.paymentConfirmedAt) : null,
    paymentReference: clampString(d.paymentReference, 120),
    driveFolderId: clampString(d.driveFolderId, 160),
    pwaInstalled: Boolean(d.pwaInstalled),
    pwaPlatform: clampString(d.pwaPlatform, 40),
    pwaInstalledAt: d.pwaInstalledAt ? String(d.pwaInstalledAt) : null,
    pwaLastSeenAt: d.pwaLastSeenAt ? String(d.pwaLastSeenAt) : null,
    pwaNotificationsEnabled: Boolean(d.pwaNotificationsEnabled),
    createdAt: timestampToIso(d.createdAt),
    updatedAt: timestampToIso(d.updatedAt),
  };
}

export async function ensureMyUserProfile(): Promise<FirestoreUserProfile> {
  const user = auth.currentUser;
  if (!user) throw new Error('Faça login com Google para acessar sua conta.');
  const uid = user.uid;
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return mapUserDoc(uid, snap.data());
    }

    const bootstrappedAdmin = isCurrentUserBootstrappedAdmin();
    const initialDoc = {
      uid,
      email: clampString(user.email, 160) || 'usuario@local',
      displayName: clampString(user.displayName, 120),
      phone: '',
      authProvider: 'google' as const,
      role: bootstrappedAdmin ? ('admin' as const) : ('user' as const),
      approvalStatus: bootstrappedAdmin ? ('aprovado' as const) : ('pendente' as const),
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

export async function completeMyProfile(
  displayName: string,
  phone: string,
): Promise<FirestoreUserProfile> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sessão expirada. Entre novamente com Google.');
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    await updateDoc(ref, {
      displayName: clampString(displayName, 120),
      phone: clampString(phone, 32),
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
): Promise<{
  profile: FirestoreUserProfile;
  whatsappUrl: string;
  whatsappMessage: string;
}> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sessão expirada. Entre novamente com Google.');
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const confirmedAt = new Date().toISOString();
  const paymentReference = `HS-${method.slice(0, 3).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;

  try {
    await updateDoc(ref, {
      selectedPaymentMethod: method,
      paymentConfirmedAt: confirmedAt,
      paymentReference,
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Perfil não encontrado.');
    const profile = mapUserDoc(user.uid, snap.data());
    const whatsappMessage = buildWhatsAppPaymentMessage({
      displayName: profile.displayName || user.displayName || 'Cliente',
      phone: profile.phone,
      email: profile.email,
      method,
      planPriceKz: settings.planPriceKz,
      referenceEntityName: settings.referenceEntityName,
    });
    const whatsappUrl = buildWhatsAppPaymentUrl(settings.whatsappSupportNumber, whatsappMessage);
    return { profile, whatsappUrl, whatsappMessage };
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
    const snap = await getDocs(q);
    const profiles = snap.docs.map((d) => mapUserDoc(d.id, d.data()));
    const users: AdminUserRow[] = profiles.map((p) => ({
      id: p.id,
      email: p.email,
      displayName: p.displayName,
      phone: p.phone,
      authProvider: p.authProvider,
      approvalStatus: p.approvalStatus,
      selectedPaymentMethod: p.selectedPaymentMethod,
      paymentConfirmedAt: p.paymentConfirmedAt,
      role: p.role,
    }));

    const pwaInstalledCount = profiles.filter((p) => p.pwaInstalled).length;
    return {
      users,
      totalProjects: 0,
      pwaInstalledCount,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleAdminUserApproval(
  userId: number,
  nextStatus: 'pendente' | 'aprovado' | 'arquivado',
  billing?: { amountKz?: number; paymentMethod?: PaymentMethod },
): Promise<void> {
  const uid = resolveUserUid(userId);
  if (!uid) throw new Error('Usuário não encontrado. Atualize a lista.');
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      approvalStatus: nextStatus,
      updatedAt: serverTimestamp(),
    });
    if (nextStatus === 'aprovado' && billing && Number.isFinite(billing.amountKz)) {
      await addDoc(collection(db, 'billing_entries'), {
        userId: uid,
        amountKz: Math.max(0, Math.min(50_000_000, Math.round(billing.amountKz ?? 0))),
        paymentMethod: billing.paymentMethod ?? 'multicaixa_express',
        source: 'aprovacao_admin',
        notes: 'Aprovação manual de acesso',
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
  defaultPriceKz: number,
): Promise<{ billingSummary: AdminBillingSummary; planPriceKz: number }> {
  try {
    const [usersSnap, entriesSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(250))),
      getDocs(query(collection(db, 'billing_entries'), orderBy('paidAt', 'desc'), limit(250))),
    ]);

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
        userId: u?.id ?? numericIdFromDocId(sanitizeEventId(ownerUid || docSnap.id)),
        userName: u?.displayName || u?.email || 'Cliente',
        userEmail: u?.email || '',
        userPhone: u?.phone || '',
        amountKz,
        paymentMethod: method,
        source: clampString(d.source, 64),
        notes: clampString(d.notes, 300),
        paidAt: paidAtIso,
      };
    });

    const nonAdmins = allUsers.filter((u) => u.role !== 'admin');
    const approvedCount = nonAdmins.filter((u) => u.approvalStatus === 'aprovado').length;
    const pendingCount = nonAdmins.filter((u) => u.approvalStatus === 'pendente').length;
    const totalUsersCount = nonAdmins.length;
    const conversionRate =
      totalUsersCount > 0 ? Math.round((approvedCount / totalUsersCount) * 100) : 0;

    return {
      planPriceKz: defaultPriceKz,
      billingSummary: {
        totalBilledKz,
        currentMonthBilledKz,
        pendingPotentialKz: pendingCount * Math.max(0, Math.round(defaultPriceKz)),
        paidClientsCount: new Set(entries.map((e) => e.userId)).size,
        approvedCount,
        pendingCount,
        totalUsersCount,
        conversionRate,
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
    const pwaUsers: AdminPwaUserRow[] = usersSnap.docs.map((docSnap) => {
      const p = mapUserDoc(docSnap.id, docSnap.data());
      userLookup.set(docSnap.id, p);
      return {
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
      };
    });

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

    const recentEvents: AdminPwaEventRow[] = eventsSnap.docs.map((docSnap) => {
      const d = docSnap.data();
      const ownerUid = String(d.userId ?? '');
      const u = userLookup.get(ownerUid);
      return {
        id: numericIdFromDocId(docSnap.id),
        userId: u?.id ?? numericIdFromDocId(sanitizeEventId(ownerUid || docSnap.id)),
        userName: u?.displayName || u?.email || 'Usuário',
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
  if (!user || !user.emailVerified) return;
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
