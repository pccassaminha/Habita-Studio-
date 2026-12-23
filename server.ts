import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  extractAuthToken,
  requireAuth,
  SESSION_COOKIE_NAME,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  checkDatabaseConnection,
  getDatabaseConfigurationIssue,
  isDatabaseConfigured,
} from './src/db/index.ts';
import { describeDatabaseError } from './src/logic/databaseUrl.ts';
import {
  completeUserProfile,
  countAllProjects,
  createAdminUser,
  createProjectForUser,
  deleteArchivedUserTransaction,
  deleteInteriorRenderForUser,
  deleteProjectForUid,
  findAccountProviderByEmail,
  findEmailUserForLogin,
  getAdminBootstrap,
  getAdminPwaMetrics,
  getBillingSummary,
  getInteriorQuotaStatusForUser,
  getOrCreateUser,
  getPaymentSettings,
  listAllUsers,
  listInteriorRendersForUser,
  listProjectsForUid,
  purgeExpiredInteriorRenders,
  recordInteriorGenerationForUser,
  recordUserInteriorPaymentConfirmation,
  recordUserPaymentConfirmation,
  recordUserPwaStatus,
  registerEmailUser,
  saveInteriorRenderForUser,
  savePaymentSettings,
  setUserApprovalStatus,
  setUserInteriorApprovalStatus,
  updateProjectForUid,
  updateUserDriveFolder,
  updateUserPasswordHash,
  type PwaEventType,
  type PwaPlatform,
} from './src/db/queries.ts';
import {
  normalizeOneLineName,
  normalizePhone,
  validateCompleteProfileInput,
  validateLoginInput,
  validateRegisterInput,
} from './src/logic/validation.ts';
import {
  buildWhatsAppInteriorPaymentMessage,
  buildWhatsAppPaymentMessage,
  buildWhatsAppPaymentUrl,
  isValidPaymentMethod,
  sanitizePaymentSettingsInput,
  type PaymentMethod,
} from './src/logic/paymentSettings.ts';
import {
  buildInteriorDesignPrompt,
  canAccessInteriorStudio,
  isValidInteriorAccessStatus,
  type InteriorAspectRatio,
  type InteriorCameraAngleId,
  type InteriorFlooringId,
  type InteriorLightingId,
  type InteriorPaletteId,
  type InteriorStyleId,
} from './src/logic/interiorDesign.ts';
import { isUploadWithinLimit, parseImageDataUrl } from './src/logic/interiorQuota.ts';
import {
  ARCHETYPE_LABELS,
  ARCHITECTURAL_STYLE_LABELS,
  ARCHITECTURAL_STYLE_PROMPTS,
  BUILDING_TYPE_LABELS,
  LAYOUT_STRATEGIES,
  MODULE_LABELS,
  normalizeFloorPlanSpec,
  type ArchitecturalStyle,
  type BuildingArchetype,
  type BuildingType,
  type ProjectModule,
} from './src/logic/floorplan.ts';
import {
  hashPassword,
  isLocalSessionToken,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './src/lib/sessionAuth.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env['PORT'] || 3000);
const isProduction = process.env['NODE_ENV'] === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const isVercel = Boolean(process.env['VERCEL']);

export const app = express();
app.use(express.json({ limit: '12mb' }));

// Optional CORS allowlist for split deployments (e.g. Cloudflare Pages frontend -> Vercel/Node API)
const allowedOrigins = new Set(
  String(process.env['ALLOWED_ORIGINS'] ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
);
if (allowedOrigins.size > 0) {
  app.use((req, res, next) => {
    const origin = String(req.headers.origin ?? '');
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });
}

function isHttpsRequest(req: Request): boolean {
  return req.secure || req.headers['x-forwarded-proto'] === 'https' || isProduction || isVercel;
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${60 * 60 * 12}`,
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response) {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

app.get('/api/health', async (req, res) => {
  const dbIssue = getDatabaseConfigurationIssue();
  const payload: Record<string, unknown> = {
    ok: true,
    service: 'habita-studio',
    dbConfigured: isDatabaseConfigured(),
    dbConfigValid: dbIssue === null,
    ...(dbIssue ? { dbIssue } : {}),
  };
  if (req.query['checkDb'] === '1' || req.query['checkDb'] === 'true') {
    const check = await checkDatabaseConnection();
    payload['dbConnected'] = check.ok;
    if (!check.ok && check.error) {
      payload['dbError'] = check.error;
    }
  }
  res.json(payload);
});

function registerRoutes() {

  // Public non-sensitive plan prices for the landing page
  app.get('/api/public-plan', async (_req, res) => {
    try {
      const settings = await getPaymentSettings();
      res.json({
        planPriceKz: settings.planPriceKz,
        interiorPriceKz: settings.interiorPriceKz,
      });
    } catch (error) {
      console.error('GET /api/public-plan failed:', error);
      res.json({ planPriceKz: 4900, interiorPriceKz: 1600 });
    }
  });

  // =========================================================================
  // Email/Password Registration & Login (PostgreSQL + scrypt + HttpOnly Cookie)
  // =========================================================================
  app.get('/api/auth/session', async (req, res) => {
    const token = extractAuthToken(req);
    if (!token) {
      res.json({ user: null });
      return;
    }
    try {
      if (isLocalSessionToken(token)) {
        const payload = verifySessionToken(token);
        if (!payload) {
          clearSessionCookie(req, res);
          res.json({ user: null });
          return;
        }
        const profile = await getOrCreateUser(payload.uid, payload.email, payload.name);
        res.json({ user: profile, token });
        return;
      }
      const decoded = await adminAuth.verifyIdToken(token);
      const profile = await getOrCreateUser(decoded.uid, decoded.email ?? '', decoded.name ?? '');
      res.json({ user: profile });
    } catch {
      res.json({ user: null });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.post('/api/auth/register', async (req, res) => {
    const dbIssue = getDatabaseConfigurationIssue();
    if (dbIssue) {
      res.status(503).json({ error: dbIssue });
      return;
    }
    try {
      const displayName = normalizeOneLineName(String(req.body?.displayName ?? ''));
      const phone = normalizePhone(String(req.body?.phone ?? ''));
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');
      const check = validateRegisterInput({ displayName, phone, email, password });
      if (!check.valid) {
        const firstErr = Object.values(check.errors)[0] ?? 'Verifique os dados informados.';
        res.status(400).json({ error: firstErr, errors: check.errors });
        return;
      }

      const passwordHash = hashPassword(password);
      const user = await registerEmailUser({ displayName, phone, email, passwordHash });
      const token = signSessionToken({
        uid: user.uid,
        email: user.email,
        name: user.displayName,
      });
      setSessionCookie(req, res, token);
      res.status(201).json({ token, user });
    } catch (error: unknown) {
      const statusCode = (error as { statusCode?: number })?.statusCode ?? 500;
      const rawMessage = error instanceof Error ? error.message : 'Erro ao criar conta.';
      if (statusCode >= 500) {
        console.error('POST /api/auth/register failed:', error);
      }
      const message =
        statusCode >= 500
          ? describeDatabaseError(error, rawMessage)
          : rawMessage;
      res.status(statusCode).json({ error: message });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const dbIssue = getDatabaseConfigurationIssue();
    if (dbIssue) {
      res.status(503).json({ error: dbIssue });
      return;
    }
    try {
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');
      const check = validateLoginInput({ email, password });
      if (!check.valid) {
        res.status(400).json({ error: 'Informe um e-mail e senha válidos.' });
        return;
      }

      const account = await findEmailUserForLogin(email);
      if (!account) {
        const existingProvider = await findAccountProviderByEmail(email);
        if (existingProvider === 'google') {
          res.status(401).json({
            error: 'Esta conta foi criada com Google. Clique em "Continuar com Google" para entrar.',
          });
          return;
        }
        res.status(401).json({ error: 'E-mail ou senha inválidos.' });
        return;
      }
      if (!verifyPassword(password, account.passwordHash)) {
        res.status(401).json({ error: 'E-mail ou senha inválidos.' });
        return;
      }

      const { passwordHash: _omitted, ...safeUser } = account;
      const token = signSessionToken({
        uid: safeUser.uid,
        email: safeUser.email,
        name: safeUser.displayName,
      });
      setSessionCookie(req, res, token);
      res.json({ token, user: safeUser });
    } catch (error: unknown) {
      console.error('POST /api/auth/login failed:', error);
      res.status(503).json({
        error: describeDatabaseError(
          error,
          'Banco de dados temporariamente indisponível no servidor. Verifique DATABASE_URL e tente novamente.',
        ),
      });
    }
  });

  // =========================================================================
  // Authenticated User Profile, Onboarding & Payment Confirmation
  // =========================================================================
  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const displayName = req.user!.name ?? '';
      const profile = await getOrCreateUser(uid, email, displayName);
      res.json({ user: profile });
    } catch (error: unknown) {
      console.error('GET /api/me failed:', error);
      const message = error instanceof Error ? error.message : 'Erro ao carregar perfil.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/me/complete-profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const displayName = normalizeOneLineName(String(req.body?.displayName ?? ''));
      const phone = normalizePhone(String(req.body?.phone ?? ''));
      const check = validateCompleteProfileInput({ displayName, phone });
      if (!check.valid) {
        const firstErr = Object.values(check.errors)[0] ?? 'Preencha nome completo e telefone.';
        res.status(400).json({ error: firstErr, errors: check.errors });
        return;
      }

      await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      const updated = await completeUserProfile(req.user!.uid, displayName, phone);
      res.json({ user: updated });
    } catch (error: unknown) {
      console.error('POST /api/me/complete-profile failed:', error);
      const message = error instanceof Error ? error.message : 'Erro ao salvar dados.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/me/change-password', requireAuth, async (req: AuthRequest, res) => {
    try {
      const currentPassword = String(req.body?.currentPassword ?? '');
      const newPassword = String(req.body?.newPassword ?? '');
      if (!currentPassword || !newPassword) {
        res.status(400).json({ error: 'Preencha a senha atual e a nova senha.' });
        return;
      }
      if (newPassword.length < 6) {
        res.status(400).json({ error: 'A nova senha deve ter pelo menos 6 caracteres.' });
        return;
      }
      const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (me.authProvider !== 'email') {
        res.status(400).json({
          error: 'Sua conta entra com Google. A senha é gerenciada diretamente pela sua conta Google.',
        });
        return;
      }
      const account = await findEmailUserForLogin(me.email);
      if (!account || !verifyPassword(currentPassword, account.passwordHash)) {
        res.status(401).json({ error: 'A senha atual está incorreta.' });
        return;
      }
      await updateUserPasswordHash(account.id, hashPassword(newPassword));
      res.json({ ok: true });
    } catch (error: unknown) {
      console.error('POST /api/me/change-password failed:', error);
      const message = error instanceof Error ? error.message : 'Erro ao alterar senha.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/payment-settings', requireAuth, async (_req: AuthRequest, res) => {
    try {
      const settings = await getPaymentSettings();
      res.json({ settings });
    } catch (error: unknown) {
      console.error('GET /api/payment-settings failed:', error);
      res.status(500).json({ error: 'Não foi possível carregar os dados de pagamento.' });
    }
  });

  app.post('/api/me/confirm-payment', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rawMethod = req.body?.method;
      if (!isValidPaymentMethod(rawMethod)) {
        res.status(400).json({ error: 'Selecione um método de pagamento válido.' });
        return;
      }

      const existing = await getOrCreateUser(
        req.user!.uid,
        req.user!.email ?? '',
        req.user!.name ?? '',
      );
      if (!existing.displayName || !existing.phone) {
        res.status(400).json({
          error: 'Complete seu nome completo e número de telefone antes de confirmar.',
        });
        return;
      }

      const [updated, settings] = await Promise.all([
        recordUserPaymentConfirmation(req.user!.uid, rawMethod),
        getPaymentSettings(),
      ]);

      const message = buildWhatsAppPaymentMessage({
        displayName: updated?.displayName ?? existing.displayName,
        phone: updated?.phone ?? existing.phone,
        email: updated?.email ?? existing.email,
        method: rawMethod,
        planPriceKz: settings.planPriceKz,
        referenceEntityName: settings.referenceEntityName,
      });
      const whatsappUrl = buildWhatsAppPaymentUrl(settings.whatsappSupportNumber, message);

      res.json({
        user: updated,
        whatsappUrl,
        whatsappMessage: message,
      });
    } catch (error: unknown) {
      console.error('POST /api/me/confirm-payment failed:', error);
      const message =
        error instanceof Error ? error.message : 'Erro ao confirmar pagamento.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/me/confirm-interior-payment', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rawMethod = req.body?.method;
      if (!isValidPaymentMethod(rawMethod)) {
        res.status(400).json({ error: 'Selecione um método de pagamento válido.' });
        return;
      }

      const existing = await getOrCreateUser(
        req.user!.uid,
        req.user!.email ?? '',
        req.user!.name ?? '',
      );
      if (existing.role !== 'admin' && existing.approvalStatus !== 'aprovado') {
        res.status(403).json({
          error: 'Ative primeiro a sua conta principal no Habita Studio antes de desbloquear Interiores.',
        });
        return;
      }

      const [updated, settings] = await Promise.all([
        recordUserInteriorPaymentConfirmation(req.user!.uid, rawMethod),
        getPaymentSettings(),
      ]);

      const message = buildWhatsAppInteriorPaymentMessage({
        displayName: updated?.displayName ?? existing.displayName ?? existing.email,
        phone: updated?.phone ?? existing.phone ?? '',
        email: updated?.email ?? existing.email,
        method: rawMethod,
        interiorPriceKz: settings.interiorPriceKz,
        referenceEntityName: settings.referenceEntityName,
      });
      const whatsappUrl = buildWhatsAppPaymentUrl(settings.whatsappSupportNumber, message);

      res.json({
        user: updated,
        whatsappUrl,
        whatsappMessage: message,
      });
    } catch (error: unknown) {
      console.error('POST /api/me/confirm-interior-payment failed:', error);
      const message =
        error instanceof Error ? error.message : 'Erro ao confirmar pagamento de Interiores.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/me/drive-folder', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email ?? '',
        req.user!.name ?? '',
      );
      if (user.role !== 'admin' && user.approvalStatus !== 'aprovado') {
        res.status(403).json({ error: 'Acesso disponível após aprovação do pagamento.' });
        return;
      }
      const driveFolderId = String(req.body?.driveFolderId ?? '').trim();
      if (!driveFolderId) {
        res.status(400).json({ error: 'ID da pasta do Google Drive é obrigatório.' });
        return;
      }
      const updated = await updateUserDriveFolder(req.user!.uid, driveFolderId);
      res.json({ user: updated });
    } catch (error: unknown) {
      console.error('POST /api/me/drive-folder failed:', error);
      const message =
        error instanceof Error ? error.message : 'Erro ao vincular pasta do Drive.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/me/pwa-status', requireAuth, async (req: AuthRequest, res) => {
    try {
      await getOrCreateUser(
        req.user!.uid,
        req.user!.email ?? '',
        req.user!.name ?? '',
      );

      const allowedPlatforms = new Set<PwaPlatform>(['android', 'ios', 'desktop', 'desconhecido']);
      const allowedEvents = new Set<PwaEventType>([
        'installed',
        'standalone_open',
        'manual_install_confirm',
        'notifications_enabled',
        'notifications_disabled',
      ]);

      const rawPlatform = typeof req.body?.platform === 'string' ? req.body.platform.trim() : '';
      const rawEvent = typeof req.body?.eventType === 'string' ? req.body.eventType.trim() : '';

      const platform = allowedPlatforms.has(rawPlatform as PwaPlatform)
        ? (rawPlatform as PwaPlatform)
        : undefined;
      const eventType = allowedEvents.has(rawEvent as PwaEventType)
        ? (rawEvent as PwaEventType)
        : undefined;
      const installed =
        typeof req.body?.installed === 'boolean' ? req.body.installed : undefined;
      const notificationsEnabled =
        typeof req.body?.notificationsEnabled === 'boolean'
          ? req.body.notificationsEnabled
          : undefined;

      const updated = await recordUserPwaStatus({
        uid: req.user!.uid,
        installed,
        platform,
        notificationsEnabled,
        eventType,
      });

      res.json({ user: updated });
    } catch (error: unknown) {
      console.error('POST /api/me/pwa-status failed:', error);
      const message =
        error instanceof Error ? error.message : 'Erro ao registrar estado do aplicativo.';
      res.status(500).json({ error: message });
    }
  });

  // =========================================================================
  // Admin User Approval & Payment/WhatsApp Settings (Admin Role Required)
  // =========================================================================
  app.get('/api/admin/bootstrap', requireAuth, async (req: AuthRequest, res) => {
    try {
      const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (me.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const data = await getAdminBootstrap();
      res.json(data);
    } catch (error: unknown) {
      console.error('GET /api/admin/bootstrap failed:', error);
      res.status(500).json({ error: 'Erro ao carregar lista básica de usuários.' });
    }
  });

  app.get('/api/admin/overview', requireAuth, async (req: AuthRequest, res) => {
    try {
      const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (me.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const settings = await getPaymentSettings();
      const [userRows, totalProjects, billingSummary, pwaMetrics] = await Promise.all([
        listAllUsers(),
        countAllProjects(),
        getBillingSummary(settings.planPriceKz),
        getAdminPwaMetrics(),
      ]);
      res.json({
        users: userRows,
        totalProjects,
        paymentSettings: settings,
        billingSummary,
        pwaMetrics,
      });
    } catch (error: unknown) {
      console.error('GET /api/admin/overview failed:', error);
      res.status(500).json({ error: 'Erro ao carregar resumo administrativo.' });
    }
  });

  app.get('/api/admin/pwa-metrics', requireAuth, async (req: AuthRequest, res) => {
    try {
      const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (me.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const pwaMetrics = await getAdminPwaMetrics();
      res.json({ pwaMetrics });
    } catch (error: unknown) {
      console.error('GET /api/admin/pwa-metrics failed:', error);
      res.status(500).json({ error: 'Erro ao carregar métricas de instalação.' });
    }
  });

  app.get('/api/admin/billing-summary', requireAuth, async (req: AuthRequest, res) => {
    try {
      const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (me.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const settings = await getPaymentSettings();
      const billingSummary = await getBillingSummary(settings.planPriceKz);
      res.json({ billingSummary, planPriceKz: settings.planPriceKz });
    } catch (error: unknown) {
      console.error('GET /api/admin/billing-summary failed:', error);
      res.status(500).json({ error: 'Erro ao carregar faturamento.' });
    }
  });

  app.post('/api/admin/users', requireAuth, async (req: AuthRequest, res) => {
    try {
      const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (me.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const displayName = normalizeOneLineName(String(req.body?.displayName ?? ''));
      const phone = normalizePhone(String(req.body?.phone ?? ''));
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');
      const check = validateRegisterInput({ displayName, phone, email, password });
      if (!check.valid) {
        const firstErr = Object.values(check.errors)[0] ?? 'Verifique os dados informados.';
        res.status(400).json({ error: firstErr, errors: check.errors });
        return;
      }

      const approvalStatus: 'pendente' | 'aprovado' =
        req.body?.approvalStatus === 'aprovado' ? 'aprovado' : 'pendente';
      const settings = await getPaymentSettings();
      const rawAmt = Number(req.body?.amountKz);
      const amountKz =
        approvalStatus === 'aprovado'
          ? Number.isFinite(rawAmt) && rawAmt >= 0
            ? Math.round(rawAmt)
            : settings.planPriceKz
          : 0;
      const paymentMethod: PaymentMethod = isValidPaymentMethod(req.body?.paymentMethod)
        ? req.body.paymentMethod
        : 'multicaixa_express';
      const notes = String(req.body?.notes ?? '').trim().slice(0, 240);

      const passwordHash = hashPassword(password);
      const user = await createAdminUser({
        displayName,
        phone,
        email,
        passwordHash,
        approvalStatus,
        amountKz,
        paymentMethod,
        notes: notes || 'Cadastro manual pelo administrador',
      });
      res.status(201).json({ user });
    } catch (error: unknown) {
      const statusCode = (error as { statusCode?: number })?.statusCode ?? 500;
      const message = error instanceof Error ? error.message : 'Erro ao cadastrar usuário.';
      if (statusCode >= 500) {
        console.error('POST /api/admin/users failed:', error);
      }
      res.status(statusCode).json({ error: message });
    }
  });

  app.patch('/api/admin/users/:id/password', requireAuth, async (req: AuthRequest, res) => {
    try {
      const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (me.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const userId = Number.parseInt(String(req.params.id), 10);
      const newPassword = String(req.body?.newPassword ?? '');
      if (!Number.isFinite(userId)) {
        res.status(400).json({ error: 'ID de usuário inválido.' });
        return;
      }
      if (newPassword.length < 6) {
        res.status(400).json({ error: 'A nova senha deve ter pelo menos 6 caracteres.' });
        return;
      }
      const passwordHash = hashPassword(newPassword);
      const updated = await updateUserPasswordHash(userId, passwordHash);
      res.json({ user: updated });
    } catch (error: unknown) {
      const statusCode = (error as { statusCode?: number })?.statusCode ?? 500;
      const message = error instanceof Error ? error.message : 'Erro ao alterar senha.';
      if (statusCode >= 500) {
        console.error('PATCH /api/admin/users/:id/password failed:', error);
      }
      res.status(statusCode).json({ error: message });
    }
  });

  app.get('/api/admin/users', requireAuth, async (req: AuthRequest, res) => {
    try {
      const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (me.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const rows = await listAllUsers();
      res.json({ users: rows });
    } catch (error: unknown) {
      console.error('GET /api/admin/users failed:', error);
      const message = error instanceof Error ? error.message : 'Erro ao listar usuários.';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/admin/payment-settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (me.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const check = sanitizePaymentSettingsInput(req.body ?? {});
      if (!check.valid) {
        const firstErr =
          Object.values(check.errors)[0] ?? 'Verifique os dados de pagamento informados.';
        res.status(400).json({ error: firstErr, errors: check.errors });
        return;
      }
      const saved = await savePaymentSettings(check.data);
      res.json({ settings: saved });
    } catch (error: unknown) {
      console.error('PUT /api/admin/payment-settings failed:', error);
      const message =
        error instanceof Error ? error.message : 'Erro ao salvar dados de pagamento.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/admin/users/:id/approval', requireAuth, async (req: AuthRequest, res) => {
    try {
      const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (me.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const userId = Number.parseInt(String(req.params.id), 10);
      const status = req.body?.approvalStatus;
      if (
        !Number.isInteger(userId) ||
        userId <= 0 ||
        (status !== 'pendente' && status !== 'aprovado' && status !== 'arquivado')
      ) {
        res.status(400).json({ error: 'Parâmetros de aprovação inválidos.' });
        return;
      }
      const settings = await getPaymentSettings();
      const rawAmount = Number(req.body?.amountKz);
      const amountKz =
        status === 'aprovado'
          ? Number.isFinite(rawAmount) && rawAmount > 0
            ? Math.round(rawAmount)
            : settings.planPriceKz
          : 0;
      const paymentMethod = isValidPaymentMethod(req.body?.paymentMethod)
        ? req.body.paymentMethod
        : undefined;
      const notes =
        typeof req.body?.notes === 'string' && req.body.notes.trim()
          ? req.body.notes.trim().slice(0, 240)
          : undefined;

      const updated = await setUserApprovalStatus(userId, status, {
        amountKz,
        paymentMethod,
        notes,
      });
      if (!updated) {
        res.status(404).json({ error: 'Usuário não encontrado.' });
        return;
      }
      res.json({ user: updated });
    } catch (error: unknown) {
      console.error('PATCH /api/admin/users/:id/approval failed:', error);
      const message = error instanceof Error ? error.message : 'Erro ao aprovar usuário.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/admin/users/:id/interior-approval', requireAuth, async (req: AuthRequest, res) => {
    try {
      const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (me.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const userId = Number.parseInt(String(req.params.id), 10);
      const status = req.body?.interiorAccessStatus;
      if (!Number.isInteger(userId) || userId <= 0 || !isValidInteriorAccessStatus(status)) {
        res.status(400).json({ error: 'Parâmetros de aprovação de Interiores inválidos.' });
        return;
      }
      const settings = await getPaymentSettings();
      const rawAmount = Number(req.body?.amountKz);
      const amountKz =
        status === 'aprovado'
          ? Number.isFinite(rawAmount) && rawAmount > 0
            ? Math.round(rawAmount)
            : settings.interiorPriceKz
          : 0;
      const paymentMethod = isValidPaymentMethod(req.body?.paymentMethod)
        ? req.body.paymentMethod
        : undefined;
      const notes =
        typeof req.body?.notes === 'string' && req.body.notes.trim()
          ? req.body.notes.trim().slice(0, 240)
          : undefined;

      const updated = await setUserInteriorApprovalStatus(userId, status, {
        amountKz,
        paymentMethod,
        notes,
      });
      if (!updated) {
        res.status(404).json({ error: 'Usuário não encontrado.' });
        return;
      }
      res.json({ user: updated });
    } catch (error: unknown) {
      console.error('PATCH /api/admin/users/:id/interior-approval failed:', error);
      const message =
        error instanceof Error
          ? error.message
          : 'Erro ao atualizar acesso de Design de Interiores.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/admin/users/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (me.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const userId = Number.parseInt(String(req.params.id), 10);
      if (!Number.isInteger(userId) || userId <= 0) {
        res.status(400).json({ error: 'Identificador inválido.' });
        return;
      }
      if (userId === me.id) {
        res.status(400).json({ error: 'Não é possível eliminar a sua própria conta.' });
        return;
      }
      const outcome = await deleteArchivedUserTransaction(userId);
      if (!outcome.deleted) {
        if (outcome.reason === 'not_found') {
          res.status(404).json({ error: 'Transação não encontrada.' });
          return;
        }
        if (outcome.reason === 'forbidden_admin') {
          res.status(403).json({ error: 'Não é possível eliminar uma conta de administrador.' });
          return;
        }
        res.status(400).json({
          error: 'Recuse e mova para Arquivados antes de eliminar esta transação.',
        });
        return;
      }
      res.json({ deleted: true, email: outcome.email });
    } catch (error: unknown) {
      console.error('DELETE /api/admin/users/:id failed:', error);
      const message =
        error instanceof Error ? error.message : 'Erro ao eliminar transação arquivada.';
      res.status(500).json({ error: message });
    }
  });

  // =========================================================================
  // Projects linked to Google Drive (Approved Users or Admin Only)
  // =========================================================================
  app.get('/api/projects', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (user.role !== 'admin' && user.approvalStatus !== 'aprovado') {
        res.status(403).json({ error: 'Acesso disponível após aprovação do pagamento.' });
        return;
      }
      const rows = await listProjectsForUid(req.user!.uid);
      res.json({ projects: rows });
    } catch (error: unknown) {
      console.error('GET /api/projects failed:', error);
      const message = error instanceof Error ? error.message : 'Erro ao listar projetos.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/projects', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (user.role !== 'admin' && user.approvalStatus !== 'aprovado') {
        res.status(403).json({ error: 'Acesso disponível após aprovação do pagamento.' });
        return;
      }
      const title = String(req.body?.title ?? '').trim();
      if (!title) {
        res.status(400).json({ error: 'Informe um título para o projeto.' });
        return;
      }
      const saved = await createProjectForUser({
        userId: user.id,
        title,
        projectType: String(req.body?.projectType ?? 'casa'),
        driveFileId: String(req.body?.driveFileId ?? ''),
        driveWebViewLink: String(req.body?.driveWebViewLink ?? ''),
        summary: String(req.body?.summary ?? ''),
        payloadJson:
          typeof req.body?.payloadJson === 'string'
            ? req.body.payloadJson
            : JSON.stringify(req.body?.payload ?? {}),
      });
      res.status(201).json({ project: saved });
    } catch (error: unknown) {
      console.error('POST /api/projects failed:', error);
      const message = error instanceof Error ? error.message : 'Erro ao salvar projeto.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/projects/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (user.role !== 'admin' && user.approvalStatus !== 'aprovado') {
        res.status(403).json({ error: 'Acesso disponível após aprovação do pagamento.' });
        return;
      }
      const id = Number.parseInt(String(req.params.id), 10);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: 'ID de projeto inválido.' });
        return;
      }
      const title = typeof req.body?.title === 'string' ? req.body.title.trim() : undefined;
      const summary = typeof req.body?.summary === 'string' ? req.body.summary : undefined;
      const projectType = typeof req.body?.projectType === 'string' ? req.body.projectType : undefined;
      const payloadJson =
        typeof req.body?.payloadJson === 'string'
          ? req.body.payloadJson
          : req.body?.payload !== undefined
            ? JSON.stringify(req.body.payload)
            : undefined;

      if (title !== undefined && !title) {
        res.status(400).json({ error: 'O nome do projeto não pode ficar vazio.' });
        return;
      }

      const updated = await updateProjectForUid(req.user!.uid, id, {
        title,
        summary,
        projectType,
        payloadJson,
      });
      if (!updated) {
        res.status(404).json({ error: 'Projeto não encontrado.' });
        return;
      }
      res.json({ project: updated });
    } catch (error: unknown) {
      console.error('PATCH /api/projects/:id failed:', error);
      const message = error instanceof Error ? error.message : 'Erro ao atualizar projeto.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/projects/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number.parseInt(String(req.params.id), 10);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: 'ID de projeto inválido.' });
        return;
      }
      const deleted = await deleteProjectForUid(req.user!.uid, id);
      if (!deleted) {
        res.status(404).json({ error: 'Projeto não encontrado.' });
        return;
      }
      res.json({ deleted: true });
    } catch (error: unknown) {
      console.error('DELETE /api/projects/:id failed:', error);
      const message = error instanceof Error ? error.message : 'Erro ao excluir projeto.';
      res.status(500).json({ error: message });
    }
  });

  // =========================================================================
  // Server-side Gemini Intelligence (Approved Users or Admin Only)
  // =========================================================================
  app.post('/api/ai/floorplan', requireAuth, async (req: AuthRequest, res) => {
    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
    if (me.role !== 'admin' && me.approvalStatus !== 'aprovado') {
      res.status(403).json({ error: 'Acesso disponível após aprovação do pagamento.' });
      return;
    }

    const brief = String(req.body?.prompt ?? '').trim();
    const projectName = String(req.body?.projectName ?? '').trim().slice(0, 90);
    const customExtras = String(req.body?.customExtras ?? '').trim().slice(0, 280);
    const previousSummary = String(req.body?.previousSummary ?? '').trim().slice(0, 420);
    const rawVariation = Number(req.body?.variationIndex);
    const variationIndex =
      Number.isFinite(rawVariation) && rawVariation >= 0 ? Math.floor(rawVariation) : 0;
    const rawSeed = Number(req.body?.seed);
    const seed =
      Number.isFinite(rawSeed) && rawSeed > 0
        ? Math.floor(rawSeed) % 2_000_000_000
        : Math.floor(Math.random() * 1_000_000_000) + 1;

    const rawStyle = String(req.body?.architecturalStyle ?? 'livre');
    const architecturalStyle: ArchitecturalStyle =
      rawStyle in ARCHITECTURAL_STYLE_LABELS ? (rawStyle as ArchitecturalStyle) : 'livre';

    const rawType = String(req.body?.buildingType ?? 'casa');
    const buildingType: BuildingType =
      rawType in BUILDING_TYPE_LABELS ? (rawType as BuildingType) : 'casa';
    const rawArchetype = String(req.body?.archetype ?? '');
    const archetype: BuildingArchetype | undefined =
      rawArchetype in ARCHETYPE_LABELS ? (rawArchetype as BuildingArchetype) : undefined;
    const rawModules = Array.isArray(req.body?.modules) ? req.body.modules : [];
    const modules: ProjectModule[] = rawModules.filter(
      (m: unknown): m is ProjectModule => typeof m === 'string' && m in MODULE_LABELS,
    );

    const requestedWidth = Number(req.body?.plotWidth);
    const requestedDepth = Number(req.body?.plotDepth);
    const requestedStories = Number(req.body?.stories);
    const safeWidth =
      Number.isFinite(requestedWidth) && requestedWidth >= 6 && requestedWidth <= 60
        ? Math.round(requestedWidth * 10) / 10
        : null;
    const safeDepth =
      Number.isFinite(requestedDepth) && requestedDepth >= 8 && requestedDepth <= 80
        ? Math.round(requestedDepth * 10) / 10
        : null;
    const safeStories =
      Number.isFinite(requestedStories) && requestedStories >= 1 && requestedStories <= 10
        ? Math.round(requestedStories)
        : null;

    if (!brief && !customExtras && modules.length === 0) {
      res.status(400).json({ error: 'Descreva sua ideia ou escolha ao menos um extra para gerar a planta.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Chave Gemini não configurada no servidor. Verifique Configurações > Segredos.',
      });
      return;
    }

    const strategy = LAYOUT_STRATEGIES[variationIndex % LAYOUT_STRATEGIES.length];

    try {
      const moduleLabelsText =
        modules.length > 0 ? modules.map((m) => MODULE_LABELS[m]).join(', ') : 'nenhum extra marcado';
      const constraints = [
        projectName ? `Nome escolhido pelo cliente para o projeto: "${projectName}".` : '',
        `Tipo de edificação: ${BUILDING_TYPE_LABELS[buildingType]} (${buildingType}).`,
        archetype ? `Base sugerida: ${ARCHETYPE_LABELS[archetype]}.` : '',
        `Estilo arquitetônico internacional (opcional): ${ARCHITECTURAL_STYLE_LABELS[architecturalStyle]}. ${ARCHITECTURAL_STYLE_PROMPTS[architecturalStyle]}`,
        `Estratégia espacial desta opção (Ideia #${variationIndex + 1} — ${strategy.label}): ${strategy.instruction}`,
        `Extras selecionados: ${moduleLabelsText}.`,
        customExtras ? `Extras e cômodos pedidos livremente pelo cliente: ${customExtras}.` : '',
        safeWidth && safeDepth
          ? `Dimensões exatas do lote: ${safeWidth}m de largura por ${safeDepth}m de comprimento.`
          : '',
        safeStories
          ? `Quantidade de pavimentos: ${safeStories} (1=Térreo, 2=Térreo+1º Andar, ..., até ${safeStories} pisos).`
          : '',
        previousSummary
          ? `OBRIGATÓRIO VARIAR: NÃO repita o mesmo desenho anterior (${previousSummary}). Proponha uma distribuição espacial realmente diferente, mudando posição das zonas, orientação da sala/cozinha/quartos e proporções.`
          : '',
      ]
        .filter(Boolean)
        .join(' ');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Você é um arquiteto premiado do Habita Studio com domínio de arquitetura contemporânea da Europa, Estados Unidos, Mediterrâneo, Japão e Trópicos. Sua missão é criar plantas baixas originais, humanas e NÃO padronizadas (nunca repita o mesmo retângulo genérico). Respeite rigorosamente as dimensões em metros do lote, com 5 a 12 compartimentos SEM sobreposição (cada x+width <= plotWidth-0.6 e z+depth <= plotDepth-0.6, mínimo 0.6m de recuo). Paredes externas 0.20m e internas 0.15m. Use kinds válidos: living, kitchen, bedroom, bath, office, terrace, nave, altar, retail, storage, dining, garage, corridor, closet, annex. Tudo em Português.',
        input: `${constraints} Pedido do cliente: ${brief || 'Crie uma planta moderna, funcional e bem iluminada para este terreno.'}`,
        generation_config: { seed },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              subtitle: { type: 'string' },
              plotWidth: { type: 'number' },
              plotDepth: { type: 'number' },
              wallHeight: { type: 'number' },
              stories: { type: 'integer' },
              hasPool: { type: 'boolean' },
              hasPergola: { type: 'boolean' },
              wallColor: { type: 'string' },
              roofColor: { type: 'string' },
              accentColor: { type: 'string' },
              memorial: { type: 'string' },
              rooms: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    name: { type: 'string' },
                    x: { type: 'number' },
                    z: { type: 'number' },
                    width: { type: 'number' },
                    depth: { type: 'number' },
                    kind: { type: 'string' },
                    floorColor: { type: 'string' },
                  },
                  required: ['id', 'name', 'x', 'z', 'width', 'depth', 'kind', 'floorColor'],
                },
              },
            },
            required: [
              'title',
              'subtitle',
              'plotWidth',
              'plotDepth',
              'wallHeight',
              'stories',
              'hasPool',
              'hasPergola',
              'wallColor',
              'roofColor',
              'accentColor',
              'memorial',
              'rooms',
            ],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'A IA não retornou uma planta válida.' });
        return;
      }
      const parsed = JSON.parse(raw);
      const normalized = normalizeFloorPlanSpec(parsed, {
        title: projectName || undefined,
        buildingType,
        archetype,
        architecturalStyle,
        layoutStrategy: strategy.label,
        customExtras: customExtras || undefined,
        modules,
        plotWidth: safeWidth ?? undefined,
        plotDepth: safeDepth ?? undefined,
        stories: safeStories ?? undefined,
      });
      res.json({ floorplan: normalized, strategy: strategy.label, seed });
    } catch (error: unknown) {
      console.error('POST /api/ai/floorplan failed:', error);
      res.status(502).json({
        error: 'Não foi possível gerar a planta com Gemini agora. Tente novamente.',
      });
    }
  });

  app.post('/api/ai/chat-floorplan', requireAuth, async (req: AuthRequest, res) => {
    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
    if (me.role !== 'admin' && me.approvalStatus !== 'aprovado') {
      res.status(403).json({ error: 'Acesso disponível após aprovação do pagamento.' });
      return;
    }

    const message = String(req.body?.message ?? '').trim().slice(0, 600);
    if (!message) {
      res.status(400).json({ error: 'Escreva o que você deseja no projeto.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Chave Gemini não configurada no servidor. Verifique Configurações > Segredos.',
      });
      return;
    }

    const currentPlan = req.body?.currentFloorPlan && typeof req.body.currentFloorPlan === 'object'
      ? req.body.currentFloorPlan
      : null;
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
    const historySummary = rawHistory
      .map((m: { role?: unknown; text?: unknown }) => {
        const who = m?.role === 'assistant' ? 'Arquiteto' : 'Cliente';
        return `${who}: ${String(m?.text ?? '').trim().slice(0, 220)}`;
      })
      .filter(Boolean)
      .join('\n');

    const currentSummary = currentPlan
      ? `Projeto atual: "${String(currentPlan.title ?? 'Projeto')}", tipo=${String(currentPlan.buildingType ?? 'casa')}, estilo=${String(currentPlan.architecturalStyle ?? 'livre')}, lote=${Number(currentPlan.plotWidth) || 12}m x ${Number(currentPlan.plotDepth) || 18}m, pisos=${Number(currentPlan.stories) || 1}, piscina=${Boolean(currentPlan.hasPool)}. Cômodos atuais: ${
          Array.isArray(currentPlan.rooms)
            ? currentPlan.rooms
                .slice(0, 14)
                .map((r: { name?: unknown; x?: unknown; z?: unknown; width?: unknown; depth?: unknown; kind?: unknown }) =>
                  `${String(r?.name ?? '')}(${Number(r?.x ?? 0).toFixed(1)},${Number(r?.z ?? 0).toFixed(1)} ${Number(r?.width ?? 0).toFixed(1)}x${Number(r?.depth ?? 0).toFixed(1)} ${String(r?.kind ?? '')})`,
                )
                .join('; ')
            : 'nenhum'
        }.`
      : '';

    const seed = Math.floor(Math.random() * 1_900_000_000) + 1;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Você é o arquiteto simpático e direto do Habita Studio, falando em Português simples com pessoas leigas. ' +
          'Quando o cliente pedir para criar, alterar, mudar o estilo (livre, europeu, americano, tropical, mediterraneo, japones), adicionar cômodos, piscina, loja, anexo, varanda ou mudar andares/medidas: defina shouldUpdatePlan=true e retorne uma planta COMPLETA e coerente em floorplan (5 a 12 cômodos SEM sobreposição, respeitando x+width <= plotWidth-0.6 e z+depth <= plotDepth-0.6, recuo mínimo 0.6m). ' +
          'Quando o cliente apenas fizer uma dúvida ou pergunta de opinião (sem pedir mudança na planta): defina shouldUpdatePlan=false e responda de forma útil e curta em reply (2 a 3 frases). ' +
          'Tipos válidos (buildingType): casa, igreja, escritorio, loja, restaurante. Estilos válidos (architecturalStyle): livre, europeu, americano, tropical, mediterraneo, japones. Kinds válidos: living, kitchen, bedroom, bath, office, terrace, nave, altar, retail, storage, dining, garage, corridor, closet, annex. ' +
          'Responda sempre de forma calorosa, curta e clara em Português.',
        input: [
          currentSummary,
          historySummary ? `Histórico recente:\n${historySummary}` : '',
          `Nova mensagem do cliente: ${message}`,
        ]
          .filter(Boolean)
          .join('\n\n'),
        generation_config: { seed },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string' },
              shouldUpdatePlan: { type: 'boolean' },
              floorplan: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  subtitle: { type: 'string' },
                  buildingType: { type: 'string' },
                  architecturalStyle: { type: 'string' },
                  plotWidth: { type: 'number' },
                  plotDepth: { type: 'number' },
                  wallHeight: { type: 'number' },
                  stories: { type: 'integer' },
                  hasPool: { type: 'boolean' },
                  hasPergola: { type: 'boolean' },
                  wallColor: { type: 'string' },
                  roofColor: { type: 'string' },
                  accentColor: { type: 'string' },
                  memorial: { type: 'string' },
                  rooms: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'string' },
                        name: { type: 'string' },
                        x: { type: 'number' },
                        z: { type: 'number' },
                        width: { type: 'number' },
                        depth: { type: 'number' },
                        kind: { type: 'string' },
                        floorColor: { type: 'string' },
                      },
                      required: ['id', 'name', 'x', 'z', 'width', 'depth', 'kind', 'floorColor'],
                    },
                  },
                },
                required: ['rooms'],
              },
            },
            required: ['reply', 'shouldUpdatePlan'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Não recebi resposta agora. Tente novamente.' });
        return;
      }
      const parsed = JSON.parse(raw) as {
        reply?: string;
        shouldUpdatePlan?: boolean;
        floorplan?: Record<string, unknown>;
      };

      const reply = String(parsed.reply ?? '').trim() || 'Entendido! Atualizei seu projeto.';
      const rawFp = parsed.floorplan;
      const hasValidRooms =
        Boolean(parsed.shouldUpdatePlan) &&
        rawFp &&
        Array.isArray(rawFp.rooms) &&
        rawFp.rooms.length >= 3;

      if (!hasValidRooms || !rawFp) {
        res.json({ reply, shouldUpdatePlan: false });
        return;
      }

      const candidateStyle = String(rawFp.architecturalStyle ?? currentPlan?.architecturalStyle ?? 'livre');
      const architecturalStyle: ArchitecturalStyle =
        candidateStyle in ARCHITECTURAL_STYLE_LABELS
          ? (candidateStyle as ArchitecturalStyle)
          : 'livre';
      const candidateType = String(rawFp.buildingType ?? currentPlan?.buildingType ?? 'casa');
      const buildingType: BuildingType =
        candidateType in BUILDING_TYPE_LABELS ? (candidateType as BuildingType) : 'casa';

      const normalized = normalizeFloorPlanSpec(rawFp, {
        title: String(currentPlan?.title ?? rawFp.title ?? '').trim() || undefined,
        buildingType,
        architecturalStyle,
        layoutStrategy: 'Chat do Projeto',
      });
      res.json({ reply, shouldUpdatePlan: true, floorplan: normalized });
    } catch (error: unknown) {
      console.error('POST /api/ai/chat-floorplan failed:', error);
      res.status(502).json({
        error: 'Não consegui responder agora no chat. Tente novamente em instantes.',
      });
    }
  });

  app.post('/api/ai/svg-layers', requireAuth, async (req: AuthRequest, res) => {
    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
    if (me.role !== 'admin' && me.approvalStatus !== 'aprovado') {
      res.status(403).json({ error: 'Acesso disponível após aprovação do pagamento.' });
      return;
    }

    const prompt = String(req.body?.prompt ?? '').trim();
    if (!prompt) {
      res.status(400).json({ error: 'Descreva o desenho arquitetônico em camadas SVG.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Chave Gemini não configurada no servidor.',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Você gera ilustrações arquitetônicas vetoriais limpas em SVG (viewBox="0 0 720 480") com 4 a 5 camadas <g id="layer-..." data-layer-name="..."> bem organizadas e textos <text data-editable-text="true"> em Português. Responda APENAS com JSON contendo { "title": string, "svg": string }.',
        input: `Gere um desenho arquitetônico em camadas SVG editáveis: ${prompt}`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              svg: { type: 'string' },
            },
            required: ['title', 'svg'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'A IA não retornou um SVG válido.' });
        return;
      }
      const parsed = JSON.parse(raw);
      res.json({ title: parsed.title, svg: parsed.svg });
    } catch (error: unknown) {
      console.error('POST /api/ai/svg-layers failed:', error);
      res.status(502).json({ error: 'Falha ao gerar camadas SVG com IA.' });
    }
  });

  app.post('/api/ai/email-draft', requireAuth, async (req: AuthRequest, res) => {
    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
    if (me.role !== 'admin' && me.approvalStatus !== 'aprovado') {
      res.status(403).json({ error: 'Acesso disponível após aprovação do pagamento.' });
      return;
    }

    const projectTitle = String(req.body?.projectTitle ?? 'Projeto Residencial');
    const summary = String(req.body?.summary ?? '');
    const driveLink = String(req.body?.driveLink ?? '');

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'Chave Gemini não configurada no servidor.' });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Redija um e-mail profissional, cordial e objetivo em Português em nome de um estúdio de arquitetura (Habita Studio) apresentando um projeto ao cliente. Retorne JSON { "subject": string, "body": string }.',
        input: `Projeto: ${projectTitle}. Resumo: ${summary}. Link no Google Drive: ${driveLink || '(será anexado)'}.`,
        store: false,
        generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              subject: { type: 'string' },
              body: { type: 'string' },
            },
            required: ['subject', 'body'],
          },
        },
      });
      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({ subject: parsed.subject, body: parsed.body });
    } catch (error: unknown) {
      console.error('POST /api/ai/email-draft failed:', error);
      res.status(502).json({ error: 'Não foi possível gerar o rascunho de e-mail com IA.' });
    }
  });

  // =========================================================================
  // Interior Design Gallery Storage (Per-User MB Quota + Auto-Expiry Cleanup)
  // =========================================================================
  app.get('/api/interior-renders', requireAuth, async (req: AuthRequest, res) => {
    try {
      const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (me.role !== 'admin' && me.approvalStatus !== 'aprovado') {
        res.status(403).json({ error: 'Acesso disponível após aprovação da conta.' });
        return;
      }
      if (!canAccessInteriorStudio(me.role, me.interiorAccessStatus)) {
        res.status(403).json({
          code: 'INTERIOR_LOCKED',
          error: 'O módulo Design de Interiores requer desbloqueio pago para esta conta.',
        });
        return;
      }
      const settings = await getPaymentSettings();
      const { renders, purgedCount } = await listInteriorRendersForUser(me.id);
      const quota = await getInteriorQuotaStatusForUser(me.id, me.role, settings);
      res.json({ renders, quota, purgedExpiredCount: purgedCount });
    } catch (error: unknown) {
      console.error('GET /api/interior-renders failed:', error);
      res.status(500).json({ error: 'Não foi possível carregar a galeria de interiores.' });
    }
  });

  app.post('/api/interior-renders', requireAuth, async (req: AuthRequest, res) => {
    try {
      const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (me.role !== 'admin' && me.approvalStatus !== 'aprovado') {
        res.status(403).json({ error: 'Acesso disponível após aprovação da conta.' });
        return;
      }
      if (!canAccessInteriorStudio(me.role, me.interiorAccessStatus)) {
        res.status(403).json({
          code: 'INTERIOR_LOCKED',
          error: 'O módulo Design de Interiores requer desbloqueio pago para esta conta.',
        });
        return;
      }
      const settings = await getPaymentSettings();
      const body = req.body ?? {};
      const parsed = parseImageDataUrl(body.imageDataUrl);
      if (!parsed) {
        res.status(400).json({ error: 'Imagem inválida. Use formato JPG, PNG ou WebP.' });
        return;
      }
      if (!isUploadWithinLimit(parsed.decodedBytes, settings.interiorMaxUploadKb)) {
        res.status(413).json({
          code: 'UPLOAD_TOO_LARGE',
          error: `A imagem ultrapassa o limite permitido de ${settings.interiorMaxUploadKb} KB.`,
        });
        return;
      }

      const canonicalDataUrl = `data:${parsed.mimeType};base64,${parsed.base64}`;
      const saved = await saveInteriorRenderForUser({
        userId: me.id,
        roomName: String(body.roomName ?? 'Ambiente').trim(),
        dimensionsLabel: String(body.dimensionsLabel ?? '').trim(),
        styleLabel: String(body.styleLabel ?? 'Moderno Quente').trim(),
        paletteLabel: String(body.paletteLabel ?? 'Areia & Terracota').trim(),
        aspectRatio: String(body.aspectRatio ?? '16:9').trim(),
        editNote: String(body.editNote ?? '').trim(),
        mimeType: parsed.mimeType,
        imageDataUrl: canonicalDataUrl,
        storageQuotaMb: settings.interiorStorageQuotaMb,
        retentionDays: settings.interiorRetentionDays,
      });

      const quota = await getInteriorQuotaStatusForUser(me.id, me.role, settings);
      res.status(201).json({ render: saved, quota });
    } catch (error: unknown) {
      const statusCode = (error as { statusCode?: number })?.statusCode ?? 500;
      const code = (error as { code?: string })?.code;
      const message =
        error instanceof Error ? error.message : 'Não foi possível guardar a imagem na galeria.';
      if (statusCode >= 500) {
        console.error('POST /api/interior-renders failed:', error);
      }
      res.status(statusCode).json({ error: message, code });
    }
  });

  app.delete('/api/interior-renders/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (me.role !== 'admin' && me.approvalStatus !== 'aprovado') {
        res.status(403).json({ error: 'Acesso disponível após aprovação da conta.' });
        return;
      }
      const renderId = Number.parseInt(String(req.params.id), 10);
      if (!Number.isInteger(renderId) || renderId <= 0) {
        res.status(400).json({ error: 'Identificador de imagem inválido.' });
        return;
      }
      const deleted = await deleteInteriorRenderForUser(me.id, renderId);
      if (!deleted) {
        res.status(404).json({ error: 'Imagem não encontrada na sua galeria.' });
        return;
      }
      const settings = await getPaymentSettings();
      const quota = await getInteriorQuotaStatusForUser(me.id, me.role, settings);
      res.json({ deleted: true, quota });
    } catch (error: unknown) {
      console.error('DELETE /api/interior-renders/:id failed:', error);
      res.status(500).json({ error: 'Erro ao remover imagem da galeria.' });
    }
  });

  // =========================================================================
  // Paid Interior Design Studio powered by Nano Banana (gemini-3.1-flash-lite-image)
  // =========================================================================
  app.post('/api/ai/interior-design', requireAuth, async (req: AuthRequest, res) => {
    try {
      const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name ?? '');
      if (me.role !== 'admin' && me.approvalStatus !== 'aprovado') {
        res.status(403).json({ error: 'Acesso disponível após aprovação da conta.' });
        return;
      }
      if (!canAccessInteriorStudio(me.role, me.interiorAccessStatus)) {
        res.status(403).json({
          code: 'INTERIOR_LOCKED',
          error: 'O módulo Design de Interiores requer desbloqueio pago para esta conta.',
        });
        return;
      }

      const settings = await getPaymentSettings();
      await purgeExpiredInteriorRenders();
      const preQuota = await getInteriorQuotaStatusForUser(me.id, me.role, settings);
      if (!preQuota.isUnlimited && preQuota.usedThisMonth >= preQuota.monthlyLimit) {
        res.status(429).json({
          code: 'MONTHLY_GEN_LIMIT',
          error: `Atingiu o limite mensal de ${preQuota.monthlyLimit} gerações de Design de Interiores. O seu limite renova no início do próximo mês.`,
          quota: preQuota,
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'A chave GEMINI_API_KEY ainda não está configurada no servidor. Verifique em Settings → Secrets.',
        });
        return;
      }

      const body = req.body ?? {};
      const validAspectRatios = new Set<InteriorAspectRatio>(['16:9', '4:3', '1:1', '3:4']);
      const aspectRatio: InteriorAspectRatio = validAspectRatios.has(body.aspectRatio)
        ? body.aspectRatio
        : '16:9';

      const promptText = buildInteriorDesignPrompt({
        projectTitle: String(body.projectTitle ?? 'Residência Habita Studio'),
        architecturalStyle: body.architecturalStyle ? String(body.architecturalStyle) : undefined,
        roomName: String(body.roomName ?? 'Sala de Estar & Jantar'),
        roomCategory: body.roomCategory ? String(body.roomCategory) : undefined,
        roomWidthM:
          typeof body.roomWidthM === 'number' && Number.isFinite(body.roomWidthM)
            ? body.roomWidthM
            : undefined,
        roomDepthM:
          typeof body.roomDepthM === 'number' && Number.isFinite(body.roomDepthM)
            ? body.roomDepthM
            : undefined,
        floorLabel: body.floorLabel ? String(body.floorLabel) : undefined,
        furnitureNames: Array.isArray(body.furnitureNames)
          ? body.furnitureNames.map((f: unknown) => String(f)).slice(0, 10)
          : undefined,
        windowCount:
          typeof body.windowCount === 'number' && Number.isFinite(body.windowCount)
            ? body.windowCount
            : undefined,
        doorCount:
          typeof body.doorCount === 'number' && Number.isFinite(body.doorCount)
            ? body.doorCount
            : undefined,
        styleId: (body.styleId || 'moderno_quente') as InteriorStyleId,
        paletteId: (body.paletteId || 'areia_terracota') as InteriorPaletteId,
        flooringId: (body.flooringId || 'porcelanato_claro') as InteriorFlooringId,
        lightingId: (body.lightingId || 'manha_natural') as InteriorLightingId,
        angleId: (body.angleId || 'ampla') as InteriorCameraAngleId,
        customColors: body.customColors ? String(body.customColors) : undefined,
        customNotes: body.customNotes ? String(body.customNotes) : undefined,
        editInstruction: body.editInstruction ? String(body.editInstruction) : undefined,
      });

      // Optional iterative edit OR user-uploaded reference room photo (validated up to interiorMaxUploadKb)
      const sourceDataUrl =
        typeof body.sourceImageDataUrl === 'string' ? body.sourceImageDataUrl.trim() : '';
      const referenceDataUrl =
        typeof body.referenceImageDataUrl === 'string' ? body.referenceImageDataUrl.trim() : '';

      let imageInput:
        | string
        | Array<
            | { type: 'image'; data: string; mime_type: string }
            | { type: 'text'; text: string }
          > = promptText;

      if (sourceDataUrl && body.editInstruction) {
        const parsed = parseImageDataUrl(sourceDataUrl);
        if (!parsed) {
          res.status(400).json({ error: 'Imagem base inválida para ajuste.' });
          return;
        }
        imageInput = [
          {
            type: 'image',
            mime_type: parsed.mimeType,
            data: parsed.base64,
          },
          {
            type: 'text',
            text: promptText,
          },
        ];
      } else if (referenceDataUrl) {
        const parsedRef = parseImageDataUrl(referenceDataUrl);
        if (!parsedRef) {
          res.status(400).json({
            error: 'Foto de referência inválida. Envie uma imagem JPG, PNG ou WebP.',
          });
          return;
        }
        if (!isUploadWithinLimit(parsedRef.decodedBytes, settings.interiorMaxUploadKb)) {
          res.status(413).json({
            code: 'UPLOAD_TOO_LARGE',
            error: `A foto enviada excede o limite de ${settings.interiorMaxUploadKb} KB. Reduza a imagem e tente novamente.`,
          });
          return;
        }
        imageInput = [
          {
            type: 'image',
            mime_type: parsedRef.mimeType,
            data: parsedRef.base64,
          },
          {
            type: 'text',
            text: `Use the uploaded photo as spatial/visual reference of the room structure, walls, and lighting proportions, and redesign its interior decor according to these specifications: ${promptText}`,
          },
        ];
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-3.1-flash-lite-image',
        input: imageInput,
        response_format: {
          type: 'image',
          aspect_ratio: aspectRatio,
        },
        store: false,
      });

      let imgData = interaction.output_image?.data;
      let imgMime = interaction.output_image?.mime_type || 'image/png';

      if (!imgData) {
        for (const step of interaction.steps ?? []) {
          if (step.type === 'model_output') {
            for (const block of step.content ?? []) {
              if (block.type === 'image' && block.data) {
                imgData = block.data;
                imgMime = block.mime_type || 'image/png';
                break;
              }
            }
          }
          if (imgData) break;
        }
      }

      if (!imgData) {
        res.status(502).json({
          error:
            'O modelo Nano Banana não retornou imagem para este pedido. Tente ajustar a descrição e gerar novamente.',
        });
        return;
      }

      const resolvedRoomName = String(body.roomName ?? 'Ambiente');
      await recordInteriorGenerationForUser(me.id, resolvedRoomName);
      const updatedQuota = await getInteriorQuotaStatusForUser(me.id, me.role, settings);

      res.json({
        imageDataUrl: `data:${imgMime};base64,${imgData}`,
        mimeType: imgMime,
        roomName: resolvedRoomName,
        aspectRatio,
        quota: updatedQuota,
      });
    } catch (error: unknown) {
      console.error('POST /api/ai/interior-design failed:', error);
      const rawMsg = error instanceof Error ? error.message : String(error ?? '');
      const lower = rawMsg.toLowerCase();
      if (lower.includes('api_key') || lower.includes('permission_denied') || lower.includes('403')) {
        res.status(403).json({
          error:
            'A chave Gemini configurada não tem permissão para gerar imagens (Nano Banana). Confirme a chave paga em Settings → Secrets.',
        });
        return;
      }
      if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
        res.status(429).json({
          error:
            'Limite de cota da chave Gemini atingido no momento. Verifique o faturamento da chave em Settings → Secrets ou tente novamente em instantes.',
        });
        return;
      }
      res.status(502).json({
        error: 'Não foi possível gerar o design de interiores agora. Tente novamente.',
      });
    }
  });

  if (!isVercel) {
    const cleanupTimer = setInterval(() => {
      if (isDatabaseConfigured()) {
        void purgeExpiredInteriorRenders();
      }
    }, 6 * 60 * 60 * 1000);
    cleanupTimer.unref();
  }

}

registerRoutes();

app.use('/api', (err: unknown, _req: Request, res: Response, _next: express.NextFunction) => {
  console.error('Unhandled /api error:', err);
  if (res.headersSent) return;
  const status =
    err && typeof err === 'object' && 'status' in err && typeof (err as { status?: unknown }).status === 'number'
      ? (err as { status: number }).status
      : 500;
  const message =
    err instanceof Error && err.message
      ? err.message
      : 'Erro interno no servidor da API.';
  res.status(status).json({ error: message });
});

async function startServer() {
  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Habita Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

if (!isVercel) {
  startServer().catch((err) => {
    console.error('Failed to start Habita Studio server:', err);
    process.exit(1);
  });
}

export default app;
