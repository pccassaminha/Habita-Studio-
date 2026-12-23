import crypto from 'node:crypto';
import { and, desc, eq, gte, lte, sql } from 'drizzle-orm';
import { db, ensureDatabaseSchema } from './index.ts';
import {
  appInstallEvents,
  billingEntries,
  interiorGenerationLogs,
  interiorRenders,
  paymentSettings,
  projects,
  users,
} from './schema.ts';
import {
  DEFAULT_PAYMENT_SETTINGS,
  type PaymentMethod,
  type PaymentSettings,
} from '../logic/paymentSettings.ts';
import {
  computeExpiresAt,
  evaluateGenerationQuota,
  evaluateStorageQuota,
} from '../logic/interiorQuota.ts';

const ADMIN_EMAILS = new Set(['grupocassaminha@gmail.com']);

const SAFE_USER_COLUMNS = {
  id: users.id,
  uid: users.uid,
  email: users.email,
  displayName: users.displayName,
  phone: users.phone,
  authProvider: users.authProvider,
  role: users.role,
  approvalStatus: users.approvalStatus,
  selectedPaymentMethod: users.selectedPaymentMethod,
  paymentConfirmedAt: users.paymentConfirmedAt,
  paymentReference: users.paymentReference,
  interiorAccessStatus: users.interiorAccessStatus,
  interiorPaymentMethod: users.interiorPaymentMethod,
  interiorPaymentConfirmedAt: users.interiorPaymentConfirmedAt,
  driveFolderId: users.driveFolderId,
  pwaInstalled: users.pwaInstalled,
  pwaPlatform: users.pwaPlatform,
  pwaInstalledAt: users.pwaInstalledAt,
  pwaLastSeenAt: users.pwaLastSeenAt,
  pwaNotificationsEnabled: users.pwaNotificationsEnabled,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
};

export interface BillingEntryWithUser {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  userPhone: string;
  amountKz: number;
  paymentMethod: string;
  source: string;
  notes: string;
  paidAt: Date | string;
}

export interface BillingSummary {
  totalBilledKz: number;
  currentMonthBilledKz: number;
  pendingPotentialKz: number;
  paidClientsCount: number;
  approvedCount: number;
  pendingCount: number;
  totalUsersCount: number;
  conversionRate: number;
  byMethod: {
    multicaixa_express: number;
    transferencia_iban: number;
    referencia: number;
    outro: number;
  };
  entries: BillingEntryWithUser[];
}

export async function getOrCreateUser(uid: string, email: string, displayName = '') {
  try {
    await ensureDatabaseSchema();
    const normalizedEmail = email.trim().toLowerCase();
    const isDefaultAdmin = ADMIN_EMAILS.has(normalizedEmail);
    const result = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        displayName,
        authProvider: uid.startsWith('email:') ? 'email' : 'google',
        role: isDefaultAdmin ? 'admin' : 'user',
        approvalStatus: isDefaultAdmin ? 'aprovado' : 'pendente',
        interiorAccessStatus: isDefaultAdmin ? 'aprovado' : 'bloqueado',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          displayName: sql`CASE WHEN ${users.displayName} <> '' THEN ${users.displayName} ELSE ${displayName} END`,
          updatedAt: new Date(),
        },
      })
      .returning(SAFE_USER_COLUMNS);
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Não foi possível sincronizar o perfil do usuário.', { cause: error });
  }
}

export async function registerEmailUser(params: {
  email: string;
  displayName: string;
  phone: string;
  passwordHash: string;
}) {
  await ensureDatabaseSchema();
  const normalizedEmail = params.email.trim().toLowerCase();
  const cleanName = params.displayName.trim().slice(0, 120);
  const cleanPhone = params.phone.trim().slice(0, 32);

  const existing = await db
    .select({ id: users.id, authProvider: users.authProvider })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existing.length > 0) {
    const isGoogle = existing[0]?.authProvider === 'google';
    const dupError = new Error(
      isGoogle
        ? 'Este e-mail já está vinculado a uma conta Google. Clique em "Continuar com Google" para entrar.'
        : 'Já existe uma conta cadastrada com este e-mail.',
    );
    (dupError as { statusCode?: number }).statusCode = 409;
    throw dupError;
  }

  const isDefaultAdmin = ADMIN_EMAILS.has(normalizedEmail);
  const uid = `email:${crypto.randomUUID()}`;

  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        displayName: cleanName,
        phone: cleanPhone,
        authProvider: 'email',
        passwordHash: params.passwordHash,
        role: isDefaultAdmin ? 'admin' : 'user',
        approvalStatus: isDefaultAdmin ? 'aprovado' : 'pendente',
        interiorAccessStatus: isDefaultAdmin ? 'aprovado' : 'bloqueado',
      })
      .returning(SAFE_USER_COLUMNS);
    return result[0];
  } catch (error) {
    console.error('Database registerEmailUser failed:', error);
    throw new Error('Não foi possível criar a conta. Tente novamente.', { cause: error });
  }
}

export async function createAdminUser(params: {
  email: string;
  displayName: string;
  phone: string;
  passwordHash: string;
  approvalStatus: 'pendente' | 'aprovado';
  amountKz?: number;
  paymentMethod?: PaymentMethod;
  notes?: string;
}) {
  const normalizedEmail = params.email.trim().toLowerCase();
  const cleanName = params.displayName.trim().slice(0, 120);
  const cleanPhone = params.phone.trim().slice(0, 32);

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existing.length > 0) {
    const dupError = new Error('Já existe uma conta cadastrada com este e-mail.');
    (dupError as { statusCode?: number }).statusCode = 409;
    throw dupError;
  }

  const uid = `email:${crypto.randomUUID()}`;
  const now = new Date();
  const safeMethod: PaymentMethod = params.paymentMethod ?? 'multicaixa_express';

  try {
    return await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(users)
        .values({
          uid,
          email: normalizedEmail,
          displayName: cleanName,
          phone: cleanPhone,
          authProvider: 'email',
          passwordHash: params.passwordHash,
          role: 'user',
          approvalStatus: params.approvalStatus,
          selectedPaymentMethod: params.approvalStatus === 'aprovado' ? safeMethod : '',
          paymentConfirmedAt: params.approvalStatus === 'aprovado' ? now : null,
        })
        .returning(SAFE_USER_COLUMNS);

      const newUser = inserted[0];
      const safeAmount =
        typeof params.amountKz === 'number' && Number.isFinite(params.amountKz) && params.amountKz > 0
          ? Math.round(params.amountKz)
          : 0;

      if (params.approvalStatus === 'aprovado' && safeAmount > 0) {
        await tx.insert(billingEntries).values({
          userId: newUser.id,
          amountKz: safeAmount,
          paymentMethod: safeMethod,
          source: 'cadastro_admin',
          notes: (params.notes ?? 'Cadastro e ativação manual pelo administrador').slice(0, 240),
          paidAt: now,
        });
      }

      return newUser;
    });
  } catch (error) {
    console.error('Database createAdminUser failed:', error);
    throw new Error('Não foi possível cadastrar o usuário manualmente.', { cause: error });
  }
}

export async function updateUserPasswordHash(userId: number, passwordHash: string) {
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      displayName: users.displayName,
      authProvider: users.authProvider,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  const target = rows[0];
  if (!target) {
    const notFound = new Error('Usuário não encontrado.');
    (notFound as { statusCode?: number }).statusCode = 404;
    throw notFound;
  }

  if (target.authProvider !== 'email') {
    const badReq = new Error(
      'Esta conta entra com Google. A senha só pode ser alterada para contas criadas com e-mail.',
    );
    (badReq as { statusCode?: number }).statusCode = 400;
    throw badReq;
  }

  const updated = await db
    .update(users)
    .set({
      passwordHash,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning(SAFE_USER_COLUMNS);

  return updated[0] ?? null;
}

export async function findEmailUserForLogin(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    await ensureDatabaseSchema();
    const rows = await db
      .select({
        ...SAFE_USER_COLUMNS,
        passwordHash: users.passwordHash,
      })
      .from(users)
      .where(and(eq(users.email, normalizedEmail), eq(users.authProvider, 'email')))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database findEmailUserForLogin failed:', error);
    throw new Error('Não foi possível verificar as credenciais.', { cause: error });
  }
}

export async function findAccountProviderByEmail(email: string): Promise<string | null> {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    await ensureDatabaseSchema();
    const rows = await db
      .select({ authProvider: users.authProvider })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);
    return rows[0]?.authProvider ?? null;
  } catch {
    return null;
  }
}

export async function completeUserProfile(
  uid: string,
  displayName: string,
  phone: string,
) {
  try {
    const result = await db
      .update(users)
      .set({
        displayName: displayName.trim().slice(0, 120),
        phone: phone.trim().slice(0, 32),
        updatedAt: new Date(),
      })
      .where(eq(users.uid, uid))
      .returning(SAFE_USER_COLUMNS);
    return result[0] ?? null;
  } catch (error) {
    console.error('Database completeUserProfile failed:', error);
    throw new Error('Não foi possível atualizar seu nome e telefone.', { cause: error });
  }
}

export async function recordUserPaymentConfirmation(
  uid: string,
  method: PaymentMethod,
) {
  try {
    const now = new Date();
    const result = await db
      .update(users)
      .set({
        selectedPaymentMethod: method,
        paymentConfirmedAt: now,
        updatedAt: now,
      })
      .where(eq(users.uid, uid))
      .returning(SAFE_USER_COLUMNS);
    return result[0] ?? null;
  } catch (error) {
    console.error('Database recordUserPaymentConfirmation failed:', error);
    throw new Error('Não foi possível registrar a confirmação de pagamento.', { cause: error });
  }
}

export async function recordUserInteriorPaymentConfirmation(
  uid: string,
  method: PaymentMethod,
) {
  try {
    const now = new Date();
    const result = await db
      .update(users)
      .set({
        interiorAccessStatus: 'pendente',
        interiorPaymentMethod: method,
        interiorPaymentConfirmedAt: now,
        updatedAt: now,
      })
      .where(eq(users.uid, uid))
      .returning(SAFE_USER_COLUMNS);
    return result[0] ?? null;
  } catch (error) {
    console.error('Database recordUserInteriorPaymentConfirmation failed:', error);
    throw new Error('Não foi possível registrar o pedido de desbloqueio de Interiores.', {
      cause: error,
    });
  }
}

export async function updateUserDriveFolder(uid: string, driveFolderId: string) {
  try {
    const result = await db
      .update(users)
      .set({
        driveFolderId: driveFolderId.slice(0, 180),
        updatedAt: new Date(),
      })
      .where(eq(users.uid, uid))
      .returning(SAFE_USER_COLUMNS);
    return result[0] ?? null;
  } catch (error) {
    console.error('Database drive folder update failed:', error);
    throw new Error('Não foi possível salvar o vínculo da pasta do Google Drive.', { cause: error });
  }
}

export async function listAllUsers() {
  try {
    return await db
      .select(SAFE_USER_COLUMNS)
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(300);
  } catch (error) {
    console.error('Database listAllUsers failed:', error);
    throw new Error('Não foi possível listar os usuários cadastrados.', { cause: error });
  }
}

export async function listUsersLight() {
  try {
    return await db
      .select({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        phone: users.phone,
        authProvider: users.authProvider,
        role: users.role,
        approvalStatus: users.approvalStatus,
        selectedPaymentMethod: users.selectedPaymentMethod,
        paymentConfirmedAt: users.paymentConfirmedAt,
        interiorAccessStatus: users.interiorAccessStatus,
        interiorPaymentMethod: users.interiorPaymentMethod,
        interiorPaymentConfirmedAt: users.interiorPaymentConfirmedAt,
        pwaInstalled: users.pwaInstalled,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(300);
  } catch (error) {
    console.error('Database listUsersLight failed:', error);
    throw new Error('Não foi possível listar os usuários básicos.', { cause: error });
  }
}

export async function getAdminBootstrap() {
  const [userRows, totalProjects] = await Promise.all([
    listUsersLight(),
    countAllProjects(),
  ]);
  const pwaInstalledCount = userRows.filter(
    (u) => u.role !== 'admin' && Boolean(u.pwaInstalled),
  ).length;
  return {
    users: userRows,
    totalProjects,
    pwaInstalledCount,
  };
}

export async function setUserApprovalStatus(
  userId: number,
  approvalStatus: 'pendente' | 'aprovado' | 'arquivado',
  billing?: {
    amountKz?: number;
    paymentMethod?: PaymentMethod;
    notes?: string;
  },
) {
  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select(SAFE_USER_COLUMNS)
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      const existing = existingRows[0];
      if (!existing) return null;

      const updatedRows = await tx
        .update(users)
        .set({
          approvalStatus,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId))
        .returning(SAFE_USER_COLUMNS);

      const updated = updatedRows[0] ?? null;

      // Record a real billing entry when approving a previously pending user (or when explicit positive amount provided)
      const safeAmount =
        typeof billing?.amountKz === 'number' &&
        Number.isFinite(billing.amountKz) &&
        billing.amountKz > 0
          ? Math.round(billing.amountKz)
          : 0;

      if (
        updated &&
        approvalStatus === 'aprovado' &&
        existing.approvalStatus !== 'aprovado' &&
        safeAmount > 0
      ) {
        const method: PaymentMethod =
          billing?.paymentMethod ??
          (existing.selectedPaymentMethod === 'transferencia_iban' ||
          existing.selectedPaymentMethod === 'referencia' ||
          existing.selectedPaymentMethod === 'multicaixa_express'
            ? existing.selectedPaymentMethod
            : 'multicaixa_express');

        await tx.insert(billingEntries).values({
          userId: updated.id,
          amountKz: safeAmount,
          paymentMethod: method,
          source: 'aprovacao_admin',
          notes: (billing?.notes ?? 'Pagamento confirmado e aprovado pelo administrador').slice(0, 240),
          paidAt: new Date(),
        });
      }

      return updated;
    });
  } catch (error) {
    console.error('Database approval status update failed:', error);
    throw new Error('Não foi possível atualizar o status de aprovação.', { cause: error });
  }
}

export async function setUserInteriorApprovalStatus(
  userId: number,
  interiorAccessStatus: 'bloqueado' | 'pendente' | 'aprovado' | 'arquivado',
  billing?: {
    amountKz?: number;
    paymentMethod?: PaymentMethod;
    notes?: string;
  },
) {
  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select(SAFE_USER_COLUMNS)
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      const existing = existingRows[0];
      if (!existing) return null;

      const updatedRows = await tx
        .update(users)
        .set({
          interiorAccessStatus,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId))
        .returning(SAFE_USER_COLUMNS);

      const updated = updatedRows[0] ?? null;

      const safeAmount =
        typeof billing?.amountKz === 'number' &&
        Number.isFinite(billing.amountKz) &&
        billing.amountKz > 0
          ? Math.round(billing.amountKz)
          : 0;

      if (
        updated &&
        interiorAccessStatus === 'aprovado' &&
        existing.interiorAccessStatus !== 'aprovado' &&
        safeAmount > 0
      ) {
        const method: PaymentMethod =
          billing?.paymentMethod ??
          (existing.interiorPaymentMethod === 'transferencia_iban' ||
          existing.interiorPaymentMethod === 'referencia' ||
          existing.interiorPaymentMethod === 'multicaixa_express'
            ? existing.interiorPaymentMethod
            : 'multicaixa_express');

        await tx.insert(billingEntries).values({
          userId: updated.id,
          amountKz: safeAmount,
          paymentMethod: method,
          source: 'desbloqueio_interiores',
          notes: (
            billing?.notes ?? 'Desbloqueio Módulo Design de Interiores aprovado pelo administrador'
          ).slice(0, 240),
          paidAt: new Date(),
        });
      }

      return updated;
    });
  } catch (error) {
    console.error('Database interior approval status update failed:', error);
    throw new Error('Não foi possível atualizar o acesso ao módulo Design de Interiores.', {
      cause: error,
    });
  }
}

export async function deleteArchivedUserTransaction(userId: number): Promise<
  | { deleted: true; email: string }
  | { deleted: false; reason: 'not_found' | 'forbidden_admin' | 'not_archived' }
> {
  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select({
          id: users.id,
          email: users.email,
          role: users.role,
          approvalStatus: users.approvalStatus,
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      const existing = existingRows[0];
      if (!existing) return { deleted: false, reason: 'not_found' as const };
      if (existing.role === 'admin') return { deleted: false, reason: 'forbidden_admin' as const };
      if (existing.approvalStatus !== 'arquivado') {
        return { deleted: false, reason: 'not_archived' as const };
      }
      await tx.delete(users).where(eq(users.id, userId));
      return { deleted: true, email: existing.email };
    });
  } catch (error) {
    console.error('Database deleteArchivedUserTransaction failed:', error);
    throw new Error('Não foi possível eliminar a transação arquivada.', { cause: error });
  }
}

export async function createBillingEntry(params: {
  userId: number;
  amountKz: number;
  paymentMethod: PaymentMethod;
  source: string;
  notes?: string;
}) {
  try {
    const inserted = await db
      .insert(billingEntries)
      .values({
        userId: params.userId,
        amountKz: Math.max(0, Math.round(params.amountKz)),
        paymentMethod: params.paymentMethod,
        source: params.source.slice(0, 60),
        notes: (params.notes ?? '').slice(0, 240),
        paidAt: new Date(),
      })
      .returning();
    return inserted[0] ?? null;
  } catch (error) {
    console.error('Database createBillingEntry failed:', error);
    throw new Error('Não foi possível registrar o faturamento.', { cause: error });
  }
}

export async function listBillingEntriesWithUsers(limit = 100): Promise<BillingEntryWithUser[]> {
  try {
    const rows = await db
      .select({
        id: billingEntries.id,
        userId: billingEntries.userId,
        userName: users.displayName,
        userEmail: users.email,
        userPhone: users.phone,
        amountKz: billingEntries.amountKz,
        paymentMethod: billingEntries.paymentMethod,
        source: billingEntries.source,
        notes: billingEntries.notes,
        paidAt: billingEntries.paidAt,
      })
      .from(billingEntries)
      .innerJoin(users, eq(billingEntries.userId, users.id))
      .orderBy(desc(billingEntries.paidAt))
      .limit(limit);
    return rows;
  } catch (error) {
    console.error('Database listBillingEntriesWithUsers failed:', error);
    return [];
  }
}

export async function getBillingSummary(planPriceKz: number): Promise<BillingSummary> {
  try {
    const [allUsers, entries] = await Promise.all([
      listAllUsers(),
      listBillingEntriesWithUsers(200),
    ]);

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    let totalBilledKz = 0;
    let currentMonthBilledKz = 0;
    const paidUserIds = new Set<number>();
    const byMethod = {
      multicaixa_express: 0,
      transferencia_iban: 0,
      referencia: 0,
      outro: 0,
    };

    for (const entry of entries) {
      const amt = Number(entry.amountKz) || 0;
      totalBilledKz += amt;
      paidUserIds.add(entry.userId);
      const ts = new Date(entry.paidAt).getTime();
      if (Number.isFinite(ts) && ts >= monthStart) {
        currentMonthBilledKz += amt;
      }
      if (entry.paymentMethod === 'multicaixa_express') {
        byMethod.multicaixa_express += amt;
      } else if (entry.paymentMethod === 'transferencia_iban') {
        byMethod.transferencia_iban += amt;
      } else if (entry.paymentMethod === 'referencia') {
        byMethod.referencia += amt;
      } else {
        byMethod.outro += amt;
      }
    }

    const clientUsers = allUsers.filter((u) => u.role !== 'admin');
    const approvedCount = clientUsers.filter((u) => u.approvalStatus === 'aprovado').length;
    const pendingCount = clientUsers.filter((u) => u.approvalStatus === 'pendente').length;
    const activePoolCount = approvedCount + pendingCount;
    const totalUsersCount = activePoolCount;
    const pendingPotentialKz = pendingCount * Math.max(0, Math.round(planPriceKz));
    const conversionRate =
      totalUsersCount > 0 ? Math.round((approvedCount / totalUsersCount) * 100) : 0;

    return {
      totalBilledKz,
      currentMonthBilledKz,
      pendingPotentialKz,
      paidClientsCount: Math.max(paidUserIds.size, approvedCount),
      approvedCount,
      pendingCount,
      totalUsersCount,
      conversionRate,
      byMethod,
      entries,
    };
  } catch (error) {
    console.error('Database getBillingSummary failed:', error);
    return {
      totalBilledKz: 0,
      currentMonthBilledKz: 0,
      pendingPotentialKz: 0,
      paidClientsCount: 0,
      approvedCount: 0,
      pendingCount: 0,
      totalUsersCount: 0,
      conversionRate: 0,
      byMethod: {
        multicaixa_express: 0,
        transferencia_iban: 0,
        referencia: 0,
        outro: 0,
      },
      entries: [],
    };
  }
}

export async function countAllProjects() {
  try {
    const [row] = await db.select({ total: sql<number>`count(*)::int` }).from(projects);
    return row?.total ?? 0;
  } catch (error) {
    console.error('Database countAllProjects failed:', error);
    return 0;
  }
}

export async function listProjectsForUid(uid: string) {
  try {
    return await db
      .select({
        id: projects.id,
        title: projects.title,
        projectType: projects.projectType,
        driveFileId: projects.driveFileId,
        driveWebViewLink: projects.driveWebViewLink,
        summary: projects.summary,
        payloadJson: projects.payloadJson,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt,
      })
      .from(projects)
      .innerJoin(users, eq(projects.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(projects.updatedAt))
      .limit(50);
  } catch (error) {
    console.error('Database listProjectsForUid failed:', error);
    throw new Error('Não foi possível carregar os projetos salvos.', { cause: error });
  }
}

export async function createProjectForUser(params: {
  userId: number;
  title: string;
  projectType: string;
  driveFileId: string;
  driveWebViewLink: string;
  summary: string;
  payloadJson: string;
}) {
  try {
    const result = await db
      .insert(projects)
      .values({
        userId: params.userId,
        title: params.title.slice(0, 140),
        projectType: params.projectType.slice(0, 40),
        driveFileId: params.driveFileId.slice(0, 200),
        driveWebViewLink: params.driveWebViewLink.slice(0, 500),
        summary: params.summary.slice(0, 500),
        payloadJson: params.payloadJson.slice(0, 100_000),
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database createProjectForUser failed:', error);
    throw new Error('Não foi possível registrar o projeto.', { cause: error });
  }
}

export async function updateProjectForUid(
  uid: string,
  projectId: number,
  updates: {
    title?: string;
    projectType?: string;
    summary?: string;
    payloadJson?: string;
  },
) {
  try {
    const userRow = await db.select({ id: users.id }).from(users).where(eq(users.uid, uid)).limit(1);
    if (!userRow[0]) return null;

    const patch: {
      title?: string;
      projectType?: string;
      summary?: string;
      payloadJson?: string;
      updatedAt: Date;
    } = { updatedAt: new Date() };

    if (typeof updates.title === 'string' && updates.title.trim()) {
      patch.title = updates.title.trim().slice(0, 140);
    }
    if (typeof updates.projectType === 'string' && updates.projectType.trim()) {
      patch.projectType = updates.projectType.trim().slice(0, 40);
    }
    if (typeof updates.summary === 'string') {
      patch.summary = updates.summary.slice(0, 500);
    }
    if (typeof updates.payloadJson === 'string') {
      patch.payloadJson = updates.payloadJson.slice(0, 100_000);
    }

    const updated = await db
      .update(projects)
      .set(patch)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userRow[0].id)))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error('Database updateProjectForUid failed:', error);
    throw new Error('Não foi possível atualizar o projeto.', { cause: error });
  }
}

export async function deleteProjectForUid(uid: string, projectId: number) {
  try {
    const userRow = await db.select({ id: users.id }).from(users).where(eq(users.uid, uid)).limit(1);
    if (!userRow[0]) return false;

    const deleted = await db
      .delete(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userRow[0].id)))
      .returning({ id: projects.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database deleteProjectForUid failed:', error);
    throw new Error('Não foi possível remover o projeto.', { cause: error });
  }
}

const PAYMENT_SETTINGS_COLUMNS = {
  planPriceKz: paymentSettings.planPriceKz,
  interiorPriceKz: paymentSettings.interiorPriceKz,
  interiorMaxUploadKb: paymentSettings.interiorMaxUploadKb,
  interiorStorageQuotaMb: paymentSettings.interiorStorageQuotaMb,
  interiorRetentionDays: paymentSettings.interiorRetentionDays,
  interiorMonthlyGenLimit: paymentSettings.interiorMonthlyGenLimit,
  iban: paymentSettings.iban,
  ibanHolder: paymentSettings.ibanHolder,
  bankName: paymentSettings.bankName,
  multicaixaExpressNumber: paymentSettings.multicaixaExpressNumber,
  referenceEntityCode: paymentSettings.referenceEntityCode,
  referenceEntityName: paymentSettings.referenceEntityName,
  referenceNumber: paymentSettings.referenceNumber,
  whatsappSupportNumber: paymentSettings.whatsappSupportNumber,
};

export async function getPaymentSettings(): Promise<PaymentSettings> {
  try {
    await ensureDatabaseSchema();
    const rows = await db
      .select(PAYMENT_SETTINGS_COLUMNS)
      .from(paymentSettings)
      .orderBy(paymentSettings.id)
      .limit(1);

    if (rows[0]) {
      return rows[0];
    }

    const inserted = await db
      .insert(paymentSettings)
      .values(DEFAULT_PAYMENT_SETTINGS)
      .returning(PAYMENT_SETTINGS_COLUMNS);

    return inserted[0] ?? DEFAULT_PAYMENT_SETTINGS;
  } catch (error) {
    console.error('Database getPaymentSettings failed:', error);
    return DEFAULT_PAYMENT_SETTINGS;
  }
}

export async function savePaymentSettings(next: PaymentSettings): Promise<PaymentSettings> {
  try {
    const existing = await db
      .select({ id: paymentSettings.id })
      .from(paymentSettings)
      .orderBy(paymentSettings.id)
      .limit(1);

    if (existing[0]) {
      const updated = await db
        .update(paymentSettings)
        .set({
          planPriceKz: next.planPriceKz,
          interiorPriceKz: next.interiorPriceKz,
          interiorMaxUploadKb: next.interiorMaxUploadKb,
          interiorStorageQuotaMb: next.interiorStorageQuotaMb,
          interiorRetentionDays: next.interiorRetentionDays,
          interiorMonthlyGenLimit: next.interiorMonthlyGenLimit,
          iban: next.iban,
          ibanHolder: next.ibanHolder,
          bankName: next.bankName,
          multicaixaExpressNumber: next.multicaixaExpressNumber,
          referenceEntityCode: next.referenceEntityCode,
          referenceEntityName: next.referenceEntityName,
          referenceNumber: next.referenceNumber,
          whatsappSupportNumber: next.whatsappSupportNumber,
          updatedAt: new Date(),
        })
        .where(eq(paymentSettings.id, existing[0].id))
        .returning(PAYMENT_SETTINGS_COLUMNS);
      return updated[0] ?? next;
    }

    const inserted = await db
      .insert(paymentSettings)
      .values(next)
      .returning(PAYMENT_SETTINGS_COLUMNS);
    return inserted[0] ?? next;
  } catch (error) {
    console.error('Database savePaymentSettings failed:', error);
    throw new Error('Não foi possível salvar as configurações de pagamento.', { cause: error });
  }
}

export type PwaPlatform = 'android' | 'ios' | 'desktop' | 'desconhecido';
export type PwaEventType =
  | 'installed'
  | 'standalone_open'
  | 'manual_install_confirm'
  | 'notifications_enabled'
  | 'notifications_disabled';

export interface AdminPwaUserRow {
  id: number;
  email: string;
  displayName: string;
  phone: string;
  role: string;
  approvalStatus: string;
  pwaInstalled: boolean;
  pwaPlatform: PwaPlatform | string;
  pwaInstalledAt: Date | string | null;
  pwaLastSeenAt: Date | string | null;
  pwaNotificationsEnabled: boolean;
}

export interface AdminPwaEventRow {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  eventType: PwaEventType | string;
  platform: PwaPlatform | string;
  createdAt: Date | string;
}

export interface AdminPwaMetrics {
  totalUsers: number;
  installedCount: number;
  notInstalledCount: number;
  installRate: number;
  notificationsEnabledCount: number;
  byPlatform: {
    android: number;
    ios: number;
    desktop: number;
    desconhecido: number;
  };
  users: AdminPwaUserRow[];
  recentEvents: AdminPwaEventRow[];
}

export async function recordUserPwaStatus(params: {
  uid: string;
  installed?: boolean;
  platform?: PwaPlatform;
  notificationsEnabled?: boolean;
  eventType?: PwaEventType;
}) {
  try {
    const existingRows = await db
      .select(SAFE_USER_COLUMNS)
      .from(users)
      .where(eq(users.uid, params.uid))
      .limit(1);

    const existing = existingRows[0];
    if (!existing) return null;

    const now = new Date();
    const nextInstalled =
      typeof params.installed === 'boolean'
        ? params.installed || existing.pwaInstalled
        : existing.pwaInstalled;
    const nextPlatform: PwaPlatform =
      params.platform && params.platform !== 'desconhecido'
        ? params.platform
        : (existing.pwaPlatform as PwaPlatform) || 'desconhecido';
    const nextNotifications =
      typeof params.notificationsEnabled === 'boolean'
        ? params.notificationsEnabled
        : existing.pwaNotificationsEnabled;

    const updatedRows = await db
      .update(users)
      .set({
        pwaInstalled: nextInstalled,
        pwaPlatform: nextPlatform,
        pwaInstalledAt:
          nextInstalled && !existing.pwaInstalledAt ? now : existing.pwaInstalledAt,
        pwaLastSeenAt: now,
        pwaNotificationsEnabled: nextNotifications,
        updatedAt: now,
      })
      .where(eq(users.id, existing.id))
      .returning(SAFE_USER_COLUMNS);

    if (params.eventType) {
      await db.insert(appInstallEvents).values({
        userId: existing.id,
        eventType: params.eventType,
        platform: nextPlatform,
        createdAt: now,
      });
    }

    return updatedRows[0] ?? null;
  } catch (error) {
    console.error('Database recordUserPwaStatus failed:', error);
    throw new Error('Não foi possível atualizar o estado do aplicativo.', { cause: error });
  }
}

export async function getAdminPwaMetrics(): Promise<AdminPwaMetrics> {
  try {
    const [allUsers, eventRows] = await Promise.all([
      listAllUsers(),
      db
        .select({
          id: appInstallEvents.id,
          userId: appInstallEvents.userId,
          userName: users.displayName,
          userEmail: users.email,
          eventType: appInstallEvents.eventType,
          platform: appInstallEvents.platform,
          createdAt: appInstallEvents.createdAt,
        })
        .from(appInstallEvents)
        .innerJoin(users, eq(appInstallEvents.userId, users.id))
        .orderBy(desc(appInstallEvents.createdAt))
        .limit(80),
    ]);

    const clientUsers = allUsers.filter((u) => u.role !== 'admin');
    const installedUsers = clientUsers.filter((u) => u.pwaInstalled);
    const totalUsers = clientUsers.length;
    const installedCount = installedUsers.length;
    const notInstalledCount = Math.max(0, totalUsers - installedCount);
    const installRate = totalUsers > 0 ? Math.round((installedCount / totalUsers) * 100) : 0;
    const notificationsEnabledCount = clientUsers.filter((u) => u.pwaNotificationsEnabled).length;

    const byPlatform = {
      android: 0,
      ios: 0,
      desktop: 0,
      desconhecido: 0,
    };

    for (const u of installedUsers) {
      if (u.pwaPlatform === 'android') byPlatform.android += 1;
      else if (u.pwaPlatform === 'ios') byPlatform.ios += 1;
      else if (u.pwaPlatform === 'desktop') byPlatform.desktop += 1;
      else byPlatform.desconhecido += 1;
    }

    const mappedUsers: AdminPwaUserRow[] = clientUsers.map((u) => ({
      id: u.id,
      email: u.email,
      displayName: u.displayName,
      phone: u.phone,
      role: u.role,
      approvalStatus: u.approvalStatus,
      pwaInstalled: Boolean(u.pwaInstalled),
      pwaPlatform: u.pwaPlatform || 'desconhecido',
      pwaInstalledAt: u.pwaInstalledAt,
      pwaLastSeenAt: u.pwaLastSeenAt,
      pwaNotificationsEnabled: Boolean(u.pwaNotificationsEnabled),
    }));

    // Sort installed users most recently active first, then not installed
    mappedUsers.sort((a, b) => {
      if (a.pwaInstalled !== b.pwaInstalled) return a.pwaInstalled ? -1 : 1;
      const tA = a.pwaLastSeenAt ? new Date(a.pwaLastSeenAt).getTime() : 0;
      const tB = b.pwaLastSeenAt ? new Date(b.pwaLastSeenAt).getTime() : 0;
      return tB - tA;
    });

    return {
      totalUsers,
      installedCount,
      notInstalledCount,
      installRate,
      notificationsEnabledCount,
      byPlatform,
      users: mappedUsers,
      recentEvents: eventRows,
    };
  } catch (error) {
    console.error('Database getAdminPwaMetrics failed:', error);
    return {
      totalUsers: 0,
      installedCount: 0,
      notInstalledCount: 0,
      installRate: 0,
      notificationsEnabledCount: 0,
      byPlatform: { android: 0, ios: 0, desktop: 0, desconhecido: 0 },
      users: [],
      recentEvents: [],
    };
  }
}

// =========================================================================
// Interior Design Gallery Storage, Auto-Expiration (30d) & Usage Quotas
// =========================================================================

export interface InteriorQuotaStatus {
  usedBytes: number;
  quotaBytes: number;
  remainingBytes: number;
  percentUsed: number;
  savedCount: number;
  usedThisMonth: number;
  monthlyLimit: number;
  remainingGenerations: number;
  isUnlimited: boolean;
  maxUploadKb: number;
  storageQuotaMb: number;
  retentionDays: number;
}

export interface SavedInteriorRenderRow {
  id: number;
  roomName: string;
  dimensionsLabel: string;
  styleLabel: string;
  paletteLabel: string;
  aspectRatio: string;
  editNote: string;
  mimeType: string;
  imageDataUrl: string;
  sizeBytes: number;
  createdAt: Date | string;
  expiresAt: Date | string;
}

export async function purgeExpiredInteriorRenders(): Promise<number> {
  try {
    await ensureDatabaseSchema();
    const now = new Date();
    const deleted = await db
      .delete(interiorRenders)
      .where(lte(interiorRenders.expiresAt, now))
      .returning({ id: interiorRenders.id });
    return deleted.length;
  } catch (error) {
    console.error('Database purgeExpiredInteriorRenders failed:', error);
    return 0;
  }
}

export async function getInteriorQuotaStatusForUser(
  userId: number,
  role: string,
  settings: PaymentSettings,
): Promise<InteriorQuotaStatus> {
  await ensureDatabaseSchema();
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0));

  const [[storageRow], [genRow]] = await Promise.all([
    db
      .select({
        usedBytes: sql<number>`COALESCE(SUM(${interiorRenders.sizeBytes}), 0)::int`,
        savedCount: sql<number>`COUNT(*)::int`,
      })
      .from(interiorRenders)
      .where(and(eq(interiorRenders.userId, userId), gte(interiorRenders.expiresAt, now))),
    db
      .select({
        usedThisMonth: sql<number>`COUNT(*)::int`,
      })
      .from(interiorGenerationLogs)
      .where(
        and(
          eq(interiorGenerationLogs.userId, userId),
          gte(interiorGenerationLogs.createdAt, monthStart),
        ),
      ),
  ]);

  const storageEval = evaluateStorageQuota(
    storageRow?.usedBytes ?? 0,
    settings.interiorStorageQuotaMb,
  );
  const genEval = evaluateGenerationQuota({
    role,
    usedThisMonth: genRow?.usedThisMonth ?? 0,
    monthlyLimit: settings.interiorMonthlyGenLimit,
  });

  return {
    usedBytes: storageEval.usedBytes,
    quotaBytes: storageEval.quotaBytes,
    remainingBytes: storageEval.remainingBytes,
    percentUsed: storageEval.percentUsed,
    savedCount: storageRow?.savedCount ?? 0,
    usedThisMonth: genEval.usedThisMonth,
    monthlyLimit: genEval.monthlyLimit,
    remainingGenerations: genEval.remaining,
    isUnlimited: genEval.isUnlimited,
    maxUploadKb: settings.interiorMaxUploadKb,
    storageQuotaMb: settings.interiorStorageQuotaMb,
    retentionDays: settings.interiorRetentionDays,
  };
}

export async function listInteriorRendersForUser(userId: number): Promise<{
  renders: SavedInteriorRenderRow[];
  purgedCount: number;
}> {
  const purgedCount = await purgeExpiredInteriorRenders();
  const now = new Date();
  const rows = await db
    .select({
      id: interiorRenders.id,
      roomName: interiorRenders.roomName,
      dimensionsLabel: interiorRenders.dimensionsLabel,
      styleLabel: interiorRenders.styleLabel,
      paletteLabel: interiorRenders.paletteLabel,
      aspectRatio: interiorRenders.aspectRatio,
      editNote: interiorRenders.editNote,
      mimeType: interiorRenders.mimeType,
      imageDataUrl: interiorRenders.imageDataUrl,
      sizeBytes: interiorRenders.sizeBytes,
      createdAt: interiorRenders.createdAt,
      expiresAt: interiorRenders.expiresAt,
    })
    .from(interiorRenders)
    .where(and(eq(interiorRenders.userId, userId), gte(interiorRenders.expiresAt, now)))
    .orderBy(desc(interiorRenders.createdAt))
    .limit(30);

  return { renders: rows, purgedCount };
}

export async function saveInteriorRenderForUser(params: {
  userId: number;
  roomName: string;
  dimensionsLabel: string;
  styleLabel: string;
  paletteLabel: string;
  aspectRatio: string;
  editNote: string;
  mimeType: string;
  imageDataUrl: string;
  storageQuotaMb: number;
  retentionDays: number;
}): Promise<SavedInteriorRenderRow> {
  await purgeExpiredInteriorRenders();
  const now = new Date();
  const sizeBytes = Buffer.byteLength(params.imageDataUrl, 'utf8');

  const [usage] = await db
    .select({
      usedBytes: sql<number>`COALESCE(SUM(${interiorRenders.sizeBytes}), 0)::int`,
    })
    .from(interiorRenders)
    .where(and(eq(interiorRenders.userId, params.userId), gte(interiorRenders.expiresAt, now)));

  const quotaEval = evaluateStorageQuota(usage?.usedBytes ?? 0, params.storageQuotaMb, sizeBytes);
  if (!quotaEval.canStore) {
    const err = new Error(
      `Limite de armazenamento atingido (${params.storageQuotaMb} MB). Elimine alguma imagem antiga da sua galeria para guardar novas.`,
    );
    (err as { statusCode?: number; code?: string }).statusCode = 413;
    (err as { statusCode?: number; code?: string }).code = 'STORAGE_QUOTA_EXCEEDED';
    throw err;
  }

  const expiresAt = computeExpiresAt(now, params.retentionDays);
  const inserted = await db
    .insert(interiorRenders)
    .values({
      userId: params.userId,
      roomName: params.roomName.slice(0, 100) || 'Ambiente',
      dimensionsLabel: params.dimensionsLabel.slice(0, 120),
      styleLabel: params.styleLabel.slice(0, 80),
      paletteLabel: params.paletteLabel.slice(0, 80),
      aspectRatio: params.aspectRatio.slice(0, 16),
      editNote: params.editNote.slice(0, 260),
      mimeType: params.mimeType.slice(0, 32),
      imageDataUrl: params.imageDataUrl,
      sizeBytes,
      createdAt: now,
      expiresAt,
    })
    .returning({
      id: interiorRenders.id,
      roomName: interiorRenders.roomName,
      dimensionsLabel: interiorRenders.dimensionsLabel,
      styleLabel: interiorRenders.styleLabel,
      paletteLabel: interiorRenders.paletteLabel,
      aspectRatio: interiorRenders.aspectRatio,
      editNote: interiorRenders.editNote,
      mimeType: interiorRenders.mimeType,
      imageDataUrl: interiorRenders.imageDataUrl,
      sizeBytes: interiorRenders.sizeBytes,
      createdAt: interiorRenders.createdAt,
      expiresAt: interiorRenders.expiresAt,
    });

  return inserted[0];
}

export async function deleteInteriorRenderForUser(
  userId: number,
  renderId: number,
): Promise<boolean> {
  await ensureDatabaseSchema();
  const deleted = await db
    .delete(interiorRenders)
    .where(and(eq(interiorRenders.id, renderId), eq(interiorRenders.userId, userId)))
    .returning({ id: interiorRenders.id });
  return deleted.length > 0;
}

export async function recordInteriorGenerationForUser(
  userId: number,
  roomName: string,
): Promise<void> {
  await ensureDatabaseSchema();
  await db.insert(interiorGenerationLogs).values({
    userId,
    roomName: roomName.slice(0, 100) || 'Ambiente',
    createdAt: new Date(),
  });
}
