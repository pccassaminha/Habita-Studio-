import { formatKwanza } from '../logic/floorplan.ts';
import { runLockedAction } from '../lib/clickGuard.ts';
import {
  DEFAULT_PAYMENT_SETTINGS,
  PAYMENT_METHOD_LABELS,
  buildWhatsAppDirectChatUrl,
  isValidPaymentMethod,
  sanitizePaymentSettingsInput,
  type PaymentMethod,
  type PaymentSettings,
} from '../logic/paymentSettings.ts';
import {
  DOWNLOAD_FORMAT_LABELS,
  computeDownloadMetrics,
  filterDownloadEvents,
  formatDownloadHistoryCsv,
  type DownloadEventRecord,
  type DownloadFormat,
} from '../logic/downloadHistory.ts';
import {
  formatShortPlanDate,
  getPlanPriceForTier,
  getPlanQuotaStatus,
  PLAN_DEFAULTS,
  type PlanTier,
} from '../logic/plans.ts';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export interface AdminUserRow {
  id: number;
  email: string;
  displayName: string;
  phone: string;
  authProvider?: string;
  profileCompleted?: boolean;
  approvalStatus: 'pendente' | 'aprovado' | 'arquivado';
  planTier?: PlanTier;
  requestedPlanTier?: PlanTier | null;
  planExpiresAt?: string | null;
  generationsUsed?: number;
  selectedPaymentMethod: PaymentMethod | string | null;
  paymentConfirmedAt: string | null;
  role: string;
}

export interface AdminBillingEntryRow {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  userPhone: string;
  amountKz: number;
  paymentMethod: string;
  source: string;
  notes: string;
  paidAt: string;
}

export interface AdminBillingSummary {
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
  entries: AdminBillingEntryRow[];
}

export interface AdminPwaUserRow {
  id: number;
  email: string;
  displayName: string;
  phone: string;
  role: string;
  approvalStatus: string;
  pwaInstalled: boolean;
  pwaPlatform: string;
  pwaInstalledAt: string | null;
  pwaLastSeenAt: string | null;
  pwaNotificationsEnabled: boolean;
}

export interface AdminPwaEventRow {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  eventType: string;
  platform: string;
  createdAt: string;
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

export interface AdminViewCallbacks {
  onToggleUserApproval: (
    user: AdminUserRow,
    nextStatus: 'pendente' | 'aprovado' | 'arquivado',
    billing?: { amountKz: number; paymentMethod: PaymentMethod; planTier?: PlanTier },
  ) => Promise<void>;
  onUpdateUserPlan?: (
    user: AdminUserRow,
    params: {
      planTier: PlanTier;
      renewCycle: boolean;
      amountKz: number;
      paymentMethod: PaymentMethod;
    },
  ) => Promise<void>;
  onDeleteArchivedUser: (user: AdminUserRow) => Promise<void>;
  onCreateManualUser: (payload: {
    displayName: string;
    phone: string;
    email: string;
    password: string;
    approvalStatus: 'pendente' | 'aprovado';
    amountKz: number;
    paymentMethod: PaymentMethod;
  }) => Promise<{ ok: boolean; error?: string }>;
  onResetUserPassword: (
    userId: number,
    newPassword: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onSavePaymentSettings: (settings: PaymentSettings) => Promise<boolean>;
  onSelectTab?: (tab: AdminTab) => void;
  onRefreshData: (activeTab: AdminTab) => Promise<void>;
  onOpenUserArea: () => void;
}

export type AdminTab =
  | 'billing'
  | 'pending'
  | 'archived'
  | 'active'
  | 'downloads'
  | 'pwa'
  | 'settings';

const EMPTY_PWA_METRICS: AdminPwaMetrics = {
  totalUsers: 0,
  installedCount: 0,
  notInstalledCount: 0,
  installRate: 0,
  notificationsEnabledCount: 0,
  byPlatform: { android: 0, ios: 0, desktop: 0, desconhecido: 0 },
  users: [],
  recentEvents: [],
};

const EMPTY_BILLING: AdminBillingSummary = {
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

export function createAdminView(callbacks: AdminViewCallbacks): {
  element: HTMLElement;
  getActiveTab: () => AdminTab;
  update: (state: {
    users: AdminUserRow[];
    totalProjects: number;
    pwaInstalledCount?: number;
    paymentSettings: PaymentSettings;
    billingSummary?: AdminBillingSummary | null;
    pwaMetrics?: AdminPwaMetrics | null;
    downloadEvents?: DownloadEventRecord[] | null;
    signedInEmail: string | null;
    loading?: {
      bootstrap?: boolean;
      billing?: boolean;
      pwa?: boolean;
      downloads?: boolean;
      settings?: boolean;
    };
    loaded?: {
      bootstrap?: boolean;
      billing?: boolean;
      pwa?: boolean;
      downloads?: boolean;
      settings?: boolean;
    };
  }) => void;
} {
  const wrapper = document.createElement('section');
  wrapper.className =
    'pointer-auto fixed inset-x-0 top-14 bottom-0 z-30 overflow-y-auto bg-[#F6F4EF] text-[#1D232A]';
  wrapper.setAttribute('aria-label', 'Área Administrativa do Habita Studio');

  let activeTab: AdminTab = 'pending';
  let billingPeriod: 'month' | 'all' = 'month';
  let searchQuery = '';
  let pwaFilter: 'all' | 'installed' | 'not_installed' = 'all';
  let downloadSearchQuery = '';
  let downloadSelectedUserKey = 'all';
  let downloadFormatFilter: 'all' | DownloadFormat = 'all';

  let modalMode:
    | 'none'
    | 'create_user'
    | 'reset_password'
    | 'approve_user'
    | 'change_plan'
    | 'delete_archived' = 'none';
  let targetUser: AdminUserRow | null = null;

  let currentState = {
    users: [] as AdminUserRow[],
    totalProjects: 0,
    pwaInstalledCount: 0,
    paymentSettings: { ...DEFAULT_PAYMENT_SETTINGS } as PaymentSettings,
    billingSummary: EMPTY_BILLING as AdminBillingSummary,
    pwaMetrics: EMPTY_PWA_METRICS as AdminPwaMetrics,
    downloadEvents: [] as DownloadEventRecord[],
    signedInEmail: null as string | null,
    loading: { bootstrap: false, billing: false, pwa: false, downloads: false, settings: false },
    loaded: { bootstrap: false, billing: false, pwa: false, downloads: false, settings: false },
  };

  const formatTimestamp = (iso: string | null): string => {
    if (!iso) return 'Não confirmado';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const closeModal = () => {
    modalMode = 'none';
    targetUser = null;
    render();
  };

  const renderModal = (): HTMLElement | null => {
    if (modalMode === 'none') return null;

    const backdrop = document.createElement('div');
    backdrop.className =
      'fixed inset-0 z-50 flex items-center justify-center bg-[#1D232A]/60 p-4 backdrop-blur-xs';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });

    const card = document.createElement('div');
    card.className =
      'w-full max-w-md rounded-2xl border border-[#DED9CF] bg-white p-6 shadow-2xl space-y-4';

    const makeInput = (
      id: string,
      label: string,
      type: string,
      placeholder: string,
      value = '',
      required = true,
    ) => {
      const box = document.createElement('div');
      const lbl = document.createElement('label');
      lbl.htmlFor = id;
      lbl.className = 'block text-xs font-semibold text-[#2E3740]';
      lbl.textContent = label;
      const inp = document.createElement('input');
      inp.id = id;
      inp.type = type;
      inp.value = value;
      inp.placeholder = placeholder;
      inp.required = required;
      inp.className =
        'mt-1 min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-sm text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none';
      box.append(lbl, inp);
      return { box, inp };
    };

    if (modalMode === 'create_user') {
      const h = document.createElement('h3');
      h.className = 'font-display text-lg font-bold text-[#1D232A]';
      h.textContent = 'Cadastrar Usuário Manualmente';
      const p = document.createElement('p');
      p.className = 'text-xs text-[#606B76]';
      p.textContent =
        'Crie uma conta com e-mail e senha para o cliente. Se marcar como Aprovado, o pagamento entra direto no Faturamento.';

      const form = document.createElement('form');
      form.className = 'space-y-3';
      const nameF = makeInput('adm-new-name', 'Nome completo (1 linha)', 'text', 'Ex.: João Silva');
      const phoneF = makeInput('adm-new-phone', 'Telefone / WhatsApp', 'tel', '+244 923 000 000');
      const emailF = makeInput('adm-new-email', 'E-mail', 'email', 'cliente@email.com');
      const passF = makeInput('adm-new-pass', 'Senha inicial (mín. 6 caracteres)', 'password', '••••••');

      const statusBox = document.createElement('div');
      const statusLbl = document.createElement('label');
      statusLbl.htmlFor = 'adm-new-status';
      statusLbl.className = 'block text-xs font-semibold text-[#2E3740]';
      statusLbl.textContent = 'Status da Conta';
      const statusSel = document.createElement('select');
      statusSel.id = 'adm-new-status';
      statusSel.className =
        'mt-1 min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-sm text-[#1D232A]';
      statusSel.innerHTML = `
        <option value="aprovado">Aprovado (já pagou / liberar agora)</option>
        <option value="pendente">Pendente (aguardando pagamento)</option>
      `;
      statusBox.append(statusLbl, statusSel);

      const billingWrap = document.createElement('div');
      billingWrap.className = 'grid grid-cols-2 gap-2.5';
      const amtF = makeInput(
        'adm-new-amount',
        'Valor pago (Kz)',
        'number',
        String(currentState.paymentSettings.planPriceKz),
        String(currentState.paymentSettings.planPriceKz),
      );
      const methBox = document.createElement('div');
      const methLbl = document.createElement('label');
      methLbl.htmlFor = 'adm-new-method';
      methLbl.className = 'block text-xs font-semibold text-[#2E3740]';
      methLbl.textContent = 'Método';
      const methSel = document.createElement('select');
      methSel.id = 'adm-new-method';
      methSel.className =
        'mt-1 min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-2.5 py-2 text-xs text-[#1D232A]';
      methSel.innerHTML = `
        <option value="multicaixa_express">Multicaixa Express</option>
        <option value="transferencia_iban">Transferência (IBAN)</option>
        <option value="referencia">Referência</option>
      `;
      methBox.append(methLbl, methSel);
      billingWrap.append(amtF.box, methBox);

      statusSel.addEventListener('change', () => {
        billingWrap.classList.toggle('hidden', statusSel.value !== 'aprovado');
      });

      const errEl = document.createElement('p');
      errEl.className = 'text-xs font-medium text-[#B93B32] hidden';

      const btnRow = document.createElement('div');
      btnRow.className = 'flex items-center justify-end gap-2 pt-2';
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className =
        'min-h-[44px] rounded-lg border border-[#D4CFC4] bg-white px-4 py-2 text-xs font-semibold text-[#4E5A65] normal-case';
      cancelBtn.textContent = 'Cancelar';
      cancelBtn.addEventListener('click', closeModal);

      const submitBtn = document.createElement('button');
      submitBtn.type = 'submit';
      submitBtn.className =
        'min-h-[44px] rounded-lg bg-[#165B68] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case';
      submitBtn.textContent = 'Cadastrar Usuário';
      btnRow.append(cancelBtn, submitBtn);

      form.append(nameF.box, phoneF.box, emailF.box, passF.box, statusBox, billingWrap, errEl, btnRow);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        errEl.classList.add('hidden');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Salvando...';
        const res = await callbacks.onCreateManualUser({
          displayName: nameF.inp.value,
          phone: phoneF.inp.value,
          email: emailF.inp.value,
          password: passF.inp.value,
          approvalStatus: statusSel.value as 'pendente' | 'aprovado',
          amountKz: Number(amtF.inp.value) || currentState.paymentSettings.planPriceKz,
          paymentMethod: methSel.value as PaymentMethod,
        });
        submitBtn.disabled = false;
        submitBtn.textContent = 'Cadastrar Usuário';
        if (!res.ok) {
          errEl.textContent = res.error ?? 'Erro ao cadastrar.';
          errEl.classList.remove('hidden');
          return;
        }
        closeModal();
      });

      card.append(h, p, form);
    } else if (modalMode === 'reset_password' && targetUser) {
      const u = targetUser;
      const h = document.createElement('h3');
      h.className = 'font-display text-lg font-bold text-[#1D232A]';
      h.textContent = 'Alterar Senha do Usuário';
      const p = document.createElement('p');
      p.className = 'text-xs text-[#606B76]';
      p.textContent = `Definir nova senha para ${u.displayName || u.email} (${u.email}).`;

      const form = document.createElement('form');
      form.className = 'space-y-3';
      const passF = makeInput('adm-reset-pass', 'Nova senha (mín. 6 caracteres)', 'password', '••••••');
      const errEl = document.createElement('p');
      errEl.className = 'text-xs font-medium text-[#B93B32] hidden';

      const btnRow = document.createElement('div');
      btnRow.className = 'flex items-center justify-end gap-2 pt-2';
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className =
        'min-h-[44px] rounded-lg border border-[#D4CFC4] bg-white px-4 py-2 text-xs font-semibold text-[#4E5A65] normal-case';
      cancelBtn.textContent = 'Cancelar';
      cancelBtn.addEventListener('click', closeModal);

      const submitBtn = document.createElement('button');
      submitBtn.type = 'submit';
      submitBtn.className =
        'min-h-[44px] rounded-lg bg-[#165B68] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case';
      submitBtn.textContent = 'Atualizar Senha';
      btnRow.append(cancelBtn, submitBtn);

      form.append(passF.box, errEl, btnRow);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        errEl.classList.add('hidden');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Atualizando...';
        const res = await callbacks.onResetUserPassword(u.id, passF.inp.value);
        submitBtn.disabled = false;
        submitBtn.textContent = 'Atualizar Senha';
        if (!res.ok) {
          errEl.textContent = res.error ?? 'Não foi possível alterar a senha.';
          errEl.classList.remove('hidden');
          return;
        }
        closeModal();
      });

      card.append(h, p, form);
    } else if (modalMode === 'approve_user' && targetUser) {
      const u = targetUser;
      const defaultMethod: PaymentMethod =
        u.selectedPaymentMethod && isValidPaymentMethod(u.selectedPaymentMethod)
          ? u.selectedPaymentMethod
          : 'multicaixa_express';
      const defaultTier: PlanTier =
        u.requestedPlanTier === 'vitalicio_3500' || u.planTier === 'vitalicio_3500'
          ? 'vitalicio_3500'
          : 'mensal_1000';
      const initialPrice = getPlanPriceForTier(defaultTier, currentState.paymentSettings);

      const h = document.createElement('h3');
      h.className = 'font-display text-lg font-bold text-[#1D232A]';
      h.textContent = 'Aprovar e Registrar Pagamento';
      const p = document.createElement('p');
      p.className = 'text-xs text-[#606B76]';
      p.textContent = `Confirme o plano e o valor recebido de ${u.displayName || u.email} para liberar o estúdio e lançar no Faturamento.`;

      const form = document.createElement('form');
      form.className = 'space-y-3';

      const planBox = document.createElement('div');
      const planLbl = document.createElement('label');
      planLbl.htmlFor = 'adm-app-plan';
      planLbl.className = 'block text-xs font-semibold text-[#2E3740]';
      planLbl.textContent = 'Plano Contratado';
      const planSel = document.createElement('select');
      planSel.id = 'adm-app-plan';
      planSel.className =
        'mt-1 min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-sm text-[#1D232A]';
      const mPrice = currentState.paymentSettings.monthlyPlanPriceKz ?? PLAN_DEFAULTS.monthlyPriceKz;
      const mLimit = currentState.paymentSettings.monthlyPlanLimit ?? PLAN_DEFAULTS.monthlyLimit;
      const lPrice = currentState.paymentSettings.planPriceKz ?? PLAN_DEFAULTS.lifetimePriceKz;
      planSel.innerHTML = `
        <option value="mensal_1000" ${defaultTier === 'mensal_1000' ? 'selected' : ''}>Plano Mensal — ${formatKwanza(mPrice)} (30 dias · ${mLimit} plantas)</option>
        <option value="vitalicio_3500" ${defaultTier === 'vitalicio_3500' ? 'selected' : ''}>Plano Vitalício — ${formatKwanza(lPrice)} (Ilimitado)</option>
      `;
      planBox.append(planLbl, planSel);

      const amtF = makeInput(
        'adm-app-amt',
        'Valor confirmado (Kz)',
        'number',
        String(initialPrice),
        String(initialPrice),
      );
      planSel.addEventListener('change', () => {
        const tier = planSel.value === 'vitalicio_3500' ? 'vitalicio_3500' : 'mensal_1000';
        amtF.inp.value = String(getPlanPriceForTier(tier, currentState.paymentSettings));
      });

      const methBox = document.createElement('div');
      const methLbl = document.createElement('label');
      methLbl.htmlFor = 'adm-app-method';
      methLbl.className = 'block text-xs font-semibold text-[#2E3740]';
      methLbl.textContent = 'Método de Pagamento';
      const methSel = document.createElement('select');
      methSel.id = 'adm-app-method';
      methSel.className =
        'mt-1 min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-sm text-[#1D232A]';
      methSel.innerHTML = `
        <option value="multicaixa_express" ${defaultMethod === 'multicaixa_express' ? 'selected' : ''}>Multicaixa Express</option>
        <option value="transferencia_iban" ${defaultMethod === 'transferencia_iban' ? 'selected' : ''}>Transferência (IBAN)</option>
        <option value="referencia" ${defaultMethod === 'referencia' ? 'selected' : ''}>Pagamento por Referência</option>
      `;
      methBox.append(methLbl, methSel);

      const btnRow = document.createElement('div');
      btnRow.className = 'flex items-center justify-end gap-2 pt-2';
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className =
        'min-h-[44px] rounded-lg border border-[#D4CFC4] bg-white px-4 py-2 text-xs font-semibold text-[#4E5A65] normal-case';
      cancelBtn.textContent = 'Cancelar';
      cancelBtn.addEventListener('click', closeModal);

      const submitBtn = document.createElement('button');
      submitBtn.type = 'submit';
      submitBtn.className =
        'min-h-[44px] rounded-lg bg-[#14533C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F2D] normal-case';
      submitBtn.textContent = 'Confirmar e Liberar';
      btnRow.append(cancelBtn, submitBtn);

      form.append(planBox, amtF.box, methBox, btnRow);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const chosenTier: PlanTier =
          planSel.value === 'vitalicio_3500' ? 'vitalicio_3500' : 'mensal_1000';
        submitBtn.disabled = true;
        submitBtn.textContent = 'Aprovando...';
        await callbacks.onToggleUserApproval(u, 'aprovado', {
          amountKz: Number(amtF.inp.value) || getPlanPriceForTier(chosenTier, currentState.paymentSettings),
          paymentMethod: methSel.value as PaymentMethod,
          planTier: chosenTier,
        });
        submitBtn.disabled = false;
        closeModal();
      });

      card.append(h, p, form);
    } else if (modalMode === 'change_plan' && targetUser) {
      const u = targetUser;
      const defaultMethod: PaymentMethod =
        u.selectedPaymentMethod && isValidPaymentMethod(u.selectedPaymentMethod)
          ? u.selectedPaymentMethod
          : 'multicaixa_express';
      const mPrice = currentState.paymentSettings.monthlyPlanPriceKz ?? PLAN_DEFAULTS.monthlyPriceKz;
      const mLimit = currentState.paymentSettings.monthlyPlanLimit ?? PLAN_DEFAULTS.monthlyLimit;
      const lPrice = currentState.paymentSettings.planPriceKz ?? PLAN_DEFAULTS.lifetimePriceKz;
      const upgradeDiff = Math.max(0, lPrice - mPrice);
      const isUpgradingFromMonthly = u.planTier === 'mensal_1000';
      const suggestedTier: PlanTier =
        u.requestedPlanTier === 'vitalicio_3500' || u.planTier === 'vitalicio_3500'
          ? 'vitalicio_3500'
          : 'mensal_1000';
      const suggestedAmount =
        suggestedTier === 'vitalicio_3500' && isUpgradingFromMonthly
          ? upgradeDiff
          : u.planTier === 'mensal_1000'
            ? mPrice
            : 0;

      const h = document.createElement('h3');
      h.className = 'font-display text-lg font-bold text-[#1D232A]';
      h.textContent = 'Gerir Plano do Cliente';
      const p = document.createElement('p');
      p.className = 'text-xs text-[#606B76]';
      p.textContent = `Atualize para o Plano Vitalício ou renove o ciclo mensal de ${u.displayName || u.email}.`;

      const form = document.createElement('form');
      form.className = 'space-y-3';

      const planBox = document.createElement('div');
      const planLbl = document.createElement('label');
      planLbl.htmlFor = 'adm-chg-plan';
      planLbl.className = 'block text-xs font-semibold text-[#2E3740]';
      planLbl.textContent = 'Plano';
      const planSel = document.createElement('select');
      planSel.id = 'adm-chg-plan';
      planSel.className =
        'mt-1 min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-sm text-[#1D232A]';
      planSel.innerHTML = `
        <option value="mensal_1000" ${suggestedTier === 'mensal_1000' ? 'selected' : ''}>Plano Mensal — ${formatKwanza(mPrice)} (30 dias · ${mLimit} plantas)</option>
        <option value="vitalicio_3500" ${suggestedTier === 'vitalicio_3500' ? 'selected' : ''}>${isUpgradingFromMonthly ? `Upgrade Vitalício — Diferença ${formatKwanza(upgradeDiff)} (Ilimitado)` : `Plano Vitalício — ${formatKwanza(lPrice)} (Ilimitado)`}</option>
      `;
      planBox.append(planLbl, planSel);

      const renewRow = document.createElement('label');
      renewRow.className = 'flex items-center gap-2 rounded-lg border border-[#EAE5DA] bg-[#FAF8F3] px-3 py-2.5 text-xs text-[#2E3740] cursor-pointer';
      const renewCb = document.createElement('input');
      renewCb.type = 'checkbox';
      renewCb.checked = suggestedTier === 'mensal_1000';
      renewCb.className = 'h-4 w-4 accent-[#165B68]';
      const renewText = document.createElement('span');
      renewText.textContent = 'Renovar ciclo (+30 dias e zerar contagem de gerações)';
      renewRow.append(renewCb, renewText);

      const amtF = makeInput(
        'adm-chg-amt',
        'Valor a lançar no Faturamento (Kz, 0 para não lançar)',
        'number',
        String(suggestedAmount),
        String(suggestedAmount),
        false,
      );
      planSel.addEventListener('change', () => {
        const tier = planSel.value === 'vitalicio_3500' ? 'vitalicio_3500' : 'mensal_1000';
        amtF.inp.value = String(
          tier === 'vitalicio_3500' && isUpgradingFromMonthly
            ? upgradeDiff
            : getPlanPriceForTier(tier, currentState.paymentSettings),
        );
        renewCb.checked = tier === 'mensal_1000';
      });

      const methBox = document.createElement('div');
      const methLbl = document.createElement('label');
      methLbl.htmlFor = 'adm-chg-method';
      methLbl.className = 'block text-xs font-semibold text-[#2E3740]';
      methLbl.textContent = 'Método de Pagamento';
      const methSel = document.createElement('select');
      methSel.id = 'adm-chg-method';
      methSel.className =
        'mt-1 min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-sm text-[#1D232A]';
      methSel.innerHTML = `
        <option value="multicaixa_express" ${defaultMethod === 'multicaixa_express' ? 'selected' : ''}>Multicaixa Express</option>
        <option value="transferencia_iban" ${defaultMethod === 'transferencia_iban' ? 'selected' : ''}>Transferência (IBAN)</option>
        <option value="referencia" ${defaultMethod === 'referencia' ? 'selected' : ''}>Pagamento por Referência</option>
      `;
      methBox.append(methLbl, methSel);

      const btnRow = document.createElement('div');
      btnRow.className = 'flex items-center justify-end gap-2 pt-2';
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className =
        'min-h-[44px] rounded-lg border border-[#D4CFC4] bg-white px-4 py-2 text-xs font-semibold text-[#4E5A65] normal-case';
      cancelBtn.textContent = 'Cancelar';
      cancelBtn.addEventListener('click', closeModal);

      const submitBtn = document.createElement('button');
      submitBtn.type = 'submit';
      submitBtn.className =
        'min-h-[44px] rounded-lg bg-[#165B68] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case';
      submitBtn.textContent = 'Aplicar Plano';
      btnRow.append(cancelBtn, submitBtn);

      form.append(planBox, renewRow, amtF.box, methBox, btnRow);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!callbacks.onUpdateUserPlan) {
          closeModal();
          return;
        }
        const chosenTier: PlanTier =
          planSel.value === 'vitalicio_3500' ? 'vitalicio_3500' : 'mensal_1000';
        submitBtn.disabled = true;
        submitBtn.textContent = 'A guardar...';
        await callbacks.onUpdateUserPlan(u, {
          planTier: chosenTier,
          renewCycle: renewCb.checked,
          amountKz: Math.max(0, Math.round(Number(amtF.inp.value) || 0)),
          paymentMethod: methSel.value as PaymentMethod,
        });
        submitBtn.disabled = false;
        closeModal();
      });

      card.append(h, p, form);
    } else if (modalMode === 'delete_archived' && targetUser) {
      const u = targetUser;
      const h = document.createElement('h3');
      h.className = 'font-display text-lg font-bold text-[#1D232A]';
      h.textContent = 'Eliminar Transação Arquivada';
      const p = document.createElement('p');
      p.className = 'text-xs leading-relaxed text-[#55606B]';
      p.textContent = `Tem certeza que deseja eliminar definitivamente o registro de ${u.displayName || u.email} (${u.email})? Esta ação não pode ser desfeita.`;

      const btnRow = document.createElement('div');
      btnRow.className = 'flex items-center justify-end gap-2 pt-3';
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className =
        'min-h-[44px] rounded-lg border border-[#D4CFC4] bg-white px-4 py-2 text-xs font-semibold text-[#4E5A65] normal-case';
      cancelBtn.textContent = 'Cancelar';
      cancelBtn.addEventListener('click', closeModal);

      const confirmBtn = document.createElement('button');
      confirmBtn.type = 'button';
      confirmBtn.className =
        'min-h-[44px] rounded-lg bg-[#B93B32] px-4 py-2 text-xs font-semibold text-white hover:bg-[#962D26] normal-case';
      confirmBtn.textContent = 'Eliminar Definitivamente';
      confirmBtn.addEventListener('click', async () => {
        confirmBtn.disabled = true;
        confirmBtn.textContent = 'Eliminando...';
        await callbacks.onDeleteArchivedUser(u);
        confirmBtn.disabled = false;
        closeModal();
      });

      btnRow.append(cancelBtn, confirmBtn);
      card.append(h, p, btnRow);
    }

    backdrop.append(card);
    return backdrop;
  };

  const renderBillingTab = (container: HTMLElement) => {
    const b = currentState.billingSummary ?? EMPTY_BILLING;
    const billedMain = billingPeriod === 'month' ? b.currentMonthBilledKz : b.totalBilledKz;
    const billedLabel = billingPeriod === 'month' ? 'Faturado (Mês Atual)' : 'Faturado (Total Acumulado)';

    const topControls = document.createElement('div');
    topControls.className = 'flex flex-wrap items-center justify-between gap-3';
    const subTitle = document.createElement('div');
    subTitle.innerHTML = `
      <h2 class="font-display text-base font-bold text-[#1D232A]">Resumo de Faturamento (Kz)</h2>
      <p class="text-xs text-[#606B76]">Valores reais registrados nas aprovações e cadastros confirmados.</p>
    `;

    const periodToggle = document.createElement('div');
    periodToggle.className = 'flex items-center gap-1 rounded-lg bg-[#EFECE5] p-1';
    for (const opt of [
      { id: 'month' as const, label: 'Mês atual' },
      { id: 'all' as const, label: 'Total' },
    ]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        billingPeriod === opt.id
          ? 'min-h-[34px] rounded-md bg-white px-3 py-1 text-xs font-semibold text-[#1D232A] normal-case whitespace-nowrap'
          : 'min-h-[34px] rounded-md px-3 py-1 text-xs font-medium text-[#55606B] normal-case whitespace-nowrap';
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        billingPeriod = opt.id;
        render();
      });
      periodToggle.append(btn);
    }
    topControls.append(subTitle, periodToggle);
    container.append(topControls);

    // KPI Cards
    const kpiGrid = document.createElement('div');
    kpiGrid.className = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-4';
    const kpis = [
      {
        label: billedLabel,
        value: formatKwanza(billedMain),
        accent: 'text-[#14533C]',
        hint: `Total histórico: ${formatKwanza(b.totalBilledKz)}`,
      },
      {
        label: 'Pendente a Receber',
        value: formatKwanza(b.pendingPotentialKz),
        accent: 'text-[#9A5A16]',
        hint: `${b.pendingCount} cliente(s) na fila`,
      },
      {
        label: 'Clientes Pagos / Ativos',
        value: String(b.approvedCount),
        accent: 'text-[#165B68]',
        hint: `${b.totalUsersCount} cadastrados no total`,
      },
      {
        label: 'Taxa de Conversão',
        value: `${b.conversionRate}%`,
        accent: 'text-[#1D232A]',
        hint: 'De cadastro para pago',
      },
    ];
    for (const kpi of kpis) {
      const card = document.createElement('div');
      card.className = 'rounded-2xl border border-[#DED9CF] bg-white p-5';
      const l = document.createElement('div');
      l.className = 'font-mono-tech text-[11px] uppercase text-[#606B76]';
      l.textContent = kpi.label;
      const v = document.createElement('div');
      v.className = `mt-2 font-display text-2xl font-bold tabular-nums ${kpi.accent}`;
      v.textContent = kpi.value;
      const h = document.createElement('div');
      h.className = 'mt-1 text-[11px] text-[#6A7580]';
      h.textContent = kpi.hint;
      card.append(l, v, h);
      kpiGrid.append(card);
    }
    container.append(kpiGrid);

    const grid = document.createElement('div');
    grid.className = 'grid gap-6 lg:grid-cols-12 items-start';

    // Left: Ledger list
    const ledgerCard = document.createElement('div');
    ledgerCard.className =
      'lg:col-span-8 rounded-2xl border border-[#DED9CF] bg-white p-5 md:p-6 space-y-4';
    const lh = document.createElement('div');
    lh.innerHTML = `
      <h3 class="font-display text-base font-bold text-[#1D232A]">Lançamentos Recebidos</h3>
      <p class="text-xs text-[#606B76]">Histórico real de pagamentos aprovados no banco de dados.</p>
    `;
    ledgerCard.append(lh);

    const ul = document.createElement('ul');
    ul.className = 'divide-y divide-[#EAE5DA] border-t border-[#EAE5DA]';
    const entries = b.entries ?? [];
    if (entries.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'py-8 text-center text-xs text-[#606B76]';
      empty.textContent =
        'Ainda não há pagamentos faturados. Aprove um usuário na aba Aprovações Pendentes para registrar o primeiro lançamento.';
      ul.append(empty);
    } else {
      for (const e of entries) {
        const li = document.createElement('li');
        li.className = 'py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2';
        const info = document.createElement('div');
        info.className = 'space-y-0.5 min-w-0';
        const title = document.createElement('div');
        title.className = 'text-sm font-semibold text-[#1D232A]';
        title.textContent = e.userName || e.userEmail;
        const meta = document.createElement('div');
        meta.className = 'text-xs text-[#606B76]';
        const mLabel = isValidPaymentMethod(e.paymentMethod)
          ? PAYMENT_METHOD_LABELS[e.paymentMethod]
          : e.paymentMethod;
        const sourceTag =
          e.source === 'cadastro_manual' || e.source === 'cadastro_admin'
            ? 'Cadastro manual'
            : 'Plano Principal';
        meta.textContent = `${sourceTag} · ${mLabel} · ${formatTimestamp(e.paidAt)}`;
        info.append(title, meta);

        const amt = document.createElement('div');
        amt.className = 'font-mono-tech text-sm font-bold text-[#14533C] tabular-nums shrink-0';
        amt.textContent = formatKwanza(e.amountKz);

        li.append(info, amt);
        ul.append(li);
      }
    }
    ledgerCard.append(ul);

    // Right: Breakdown by method
    const breakCard = document.createElement('aside');
    breakCard.className =
      'lg:col-span-4 rounded-2xl border border-[#DED9CF] bg-[#FDFBF7] p-5 space-y-4';
    const bh = document.createElement('div');
    bh.className = 'font-mono-tech text-[11px] uppercase text-[#165B68]';
    bh.textContent = 'Por Método de Pagamento';
    breakCard.append(bh);

    const methods = [
      { label: 'Multicaixa Express', amount: b.byMethod.multicaixa_express },
      { label: 'Transferência (IBAN)', amount: b.byMethod.transferencia_iban },
      { label: 'Pagamento por Referência', amount: b.byMethod.referencia },
    ];
    for (const m of methods) {
      const pct = b.totalBilledKz > 0 ? Math.round((m.amount / b.totalBilledKz) * 100) : 0;
      const row = document.createElement('div');
      row.className = 'space-y-1.5';
      const top = document.createElement('div');
      top.className = 'flex items-center justify-between text-xs';
      const lbl = document.createElement('span');
      lbl.className = 'font-medium text-[#2E3740]';
      lbl.textContent = m.label;
      const val = document.createElement('span');
      val.className = 'font-mono-tech font-bold text-[#1D232A] tabular-nums';
      val.textContent = `${formatKwanza(m.amount)} (${pct}%)`;
      top.append(lbl, val);

      const bar = document.createElement('div');
      bar.className = 'h-2 w-full rounded-full bg-[#E8E2D6] overflow-hidden';
      const fill = document.createElement('div');
      fill.className = 'h-full rounded-full bg-[#165B68]';
      fill.style.width = `${pct}%`;
      bar.append(fill);

      row.append(top, bar);
      breakCard.append(row);
    }

    const projStat = document.createElement('div');
    projStat.className = 'border-t border-[#E6E0D3] pt-3 text-[11px] text-[#606B76] tabular-nums';
    projStat.textContent = `Projetos criados na plataforma: ${currentState.totalProjects}`;
    breakCard.append(projStat);

    grid.append(ledgerCard, breakCard);
    container.append(grid);
  };

  const renderUserRows = (
    container: HTMLElement,
    users: AdminUserRow[],
    mode: 'pending' | 'archived' | 'active',
  ) => {
    const card = document.createElement('div');
    card.className = 'rounded-2xl border border-[#DED9CF] bg-white p-5 md:p-6 space-y-4';

    const header = document.createElement('div');
    header.className = 'flex flex-wrap items-center justify-between gap-3';
    const titleBox = document.createElement('div');
    const h2 = document.createElement('h2');
    h2.className = 'font-display text-base font-bold text-[#1D232A]';
    h2.textContent =
      mode === 'pending'
        ? `Fila de Aprovações Pendentes (${users.length})`
        : mode === 'archived'
          ? `Arquivados / Recusados (${users.length})`
          : `Clientes Ativos e Faturados (${users.length})`;
    const p = document.createElement('p');
    p.className = 'text-xs text-[#606B76]';
    p.textContent =
      mode === 'pending'
        ? 'Confira o talão no WhatsApp. Aprove quem pagou ou recuse quem ainda não efetuou o pagamento.'
        : mode === 'archived'
          ? 'Pedidos recusados por falta de pagamento. Se o cliente pagar depois, confirme o pagamento aqui — ou elimine a transação.'
          : 'Contas com acesso completo ao Habita Studio. Você pode redefinir senhas de contas por e-mail.';
    titleBox.append(h2, p);

    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.value = searchQuery;
    searchInput.placeholder = 'Buscar nome, telefone ou e-mail...';
    searchInput.setAttribute('aria-label', 'Buscar usuário');
    searchInput.className =
      'min-h-[40px] w-full sm:w-64 rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-1.5 text-xs text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none';
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      render();
    });

    header.append(titleBox, searchInput);
    card.append(header);

    const q = searchQuery.trim().toLowerCase();
    const filtered = users.filter((u) => {
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q)
      );
    });

    const ul = document.createElement('ul');
    ul.className = 'divide-y divide-[#EAE5DA] border-t border-[#EAE5DA]';

    if (filtered.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'py-10 text-center text-xs text-[#606B76]';
      empty.textContent =
        mode === 'pending'
          ? 'Nenhum usuário aguardando aprovação neste momento.'
          : mode === 'archived'
            ? 'Nenhuma transação recusada ou arquivada.'
            : 'Nenhum cliente ativo encontrado com este filtro.';
      ul.append(empty);
    } else {
      for (const u of filtered) {
        const li = document.createElement('li');
        li.className = 'py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3';

        const info = document.createElement('div');
        info.className = 'space-y-1 min-w-0';

        const topRow = document.createElement('div');
        topRow.className = 'flex flex-wrap items-center gap-x-2.5 gap-y-1';
        const nm = document.createElement('span');
        nm.className = 'font-display text-sm font-bold text-[#1D232A]';
        nm.textContent = u.displayName || u.email;
        const prov = document.createElement('span');
        prov.className = 'font-mono-tech text-[10px] uppercase text-[#64707C]';
        prov.textContent =
          u.authProvider === 'apple'
            ? 'Apple'
            : u.authProvider === 'email'
              ? 'E-mail'
              : 'Google';
        topRow.append(nm, prov);

        if (u.profileCompleted === false) {
          const profTag = document.createElement('span');
          profTag.className =
            'rounded-md bg-[#FFF5E8] border border-[#E7CFAF] px-2 py-0.5 text-[10px] font-semibold text-[#9A5A16]';
          profTag.textContent = 'Falta nome/telefone';
          topRow.append(profTag);
        }

        if (
          u.approvalStatus === 'aprovado' &&
          u.planTier === 'mensal_1000' &&
          u.requestedPlanTier === 'vitalicio_3500'
        ) {
          const upgTag = document.createElement('span');
          upgTag.className =
            'rounded-md bg-[#EEF6F8] border border-[#BFD9DF] px-2 py-0.5 text-[10px] font-semibold text-[#165B68]';
          upgTag.textContent = 'Pediu Upgrade Vitalício';
          topRow.append(upgTag);
        }

        const contact = document.createElement('div');
        contact.className = 'flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#55606B]';
        const em = document.createElement('span');
        em.className = 'truncate';
        em.textContent = u.email;
        contact.append(em);
        if (u.phone) {
          const wa = buildWhatsAppDirectChatUrl(
            u.phone,
            `Olá ${u.displayName || ''}, estamos a falar do suporte Habita Studio.`,
          );
          if (wa) {
            const a = document.createElement('a');
            a.href = wa;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.className = 'font-medium text-[#1D6B4F] hover:underline tabular-nums';
            a.textContent = `WhatsApp: ${u.phone}`;
            contact.append(a);
          } else {
            const sp = document.createElement('span');
            sp.className = 'tabular-nums';
            sp.textContent = u.phone;
            contact.append(sp);
          }
        }

        const pay = document.createElement('div');
        pay.className = 'font-mono-tech text-[11px] text-[#165B68]';
        const mLabel =
          u.selectedPaymentMethod && isValidPaymentMethod(u.selectedPaymentMethod)
            ? PAYMENT_METHOD_LABELS[u.selectedPaymentMethod]
            : 'Método não informado';

        const activeTier: PlanTier = u.planTier ?? 'mensal_1000';
        const reqTier: PlanTier = u.requestedPlanTier ?? activeTier;
        const limit = currentState.paymentSettings.monthlyPlanLimit ?? PLAN_DEFAULTS.monthlyLimit;
        let planDesc = '';
        if (mode === 'pending' || mode === 'archived') {
          const reqLabel =
            reqTier === 'vitalicio_3500'
              ? `Plano Vitalício (${formatKwanza(currentState.paymentSettings.planPriceKz)})`
              : `Plano Mensal (${formatKwanza(currentState.paymentSettings.monthlyPlanPriceKz ?? PLAN_DEFAULTS.monthlyPriceKz)})`;
          planDesc = `${reqLabel} · `;
        } else {
          const q = getPlanQuotaStatus({
            role: u.role,
            approvalStatus: u.approvalStatus,
            planTier: activeTier,
            planExpiresAt: u.planExpiresAt ?? null,
            generationsUsed: u.generationsUsed ?? 0,
            monthlyLimit: limit,
          });
          planDesc =
            activeTier === 'vitalicio_3500'
              ? 'Plano Vitalício · Ilimitado · '
              : `Plano Mensal · ${q.used}/${limit} plantas${u.planExpiresAt ? ` (vence ${formatShortPlanDate(u.planExpiresAt)})` : ''}${q.reasonIfBlocked ? ' [EXPIRADO/ESGOTADO]' : ''} · `;
        }
        pay.textContent = `${planDesc}${mLabel} · ${formatTimestamp(u.paymentConfirmedAt)}`;

        info.append(topRow, contact, pay);

        const btns = document.createElement('div');
        btns.className = 'flex flex-wrap items-center gap-2 shrink-0';

        if (mode === 'pending') {
          const approveBtn = document.createElement('button');
          approveBtn.type = 'button';
          approveBtn.className =
            'min-h-[44px] rounded-lg bg-[#14533C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F2D] normal-case whitespace-nowrap';
          approveBtn.textContent = 'Aprovar e Faturar';
          approveBtn.addEventListener('click', () => {
            targetUser = u;
            modalMode = 'approve_user';
            render();
          });

          const refuseBtn = document.createElement('button');
          refuseBtn.type = 'button';
          refuseBtn.className =
            'min-h-[44px] rounded-lg border border-[#E6C5C2] bg-white px-4 py-2 text-xs font-semibold text-[#B93B32] hover:bg-[#FDF2F2] normal-case whitespace-nowrap';
          refuseBtn.textContent = 'Recusar';
          refuseBtn.addEventListener('click', () => {
            void callbacks.onToggleUserApproval(u, 'arquivado');
          });
          btns.append(approveBtn, refuseBtn);
        } else if (mode === 'archived') {
          const confirmBtn = document.createElement('button');
          confirmBtn.type = 'button';
          confirmBtn.className =
            'min-h-[44px] rounded-lg bg-[#14533C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F2D] normal-case whitespace-nowrap';
          confirmBtn.textContent = 'Confirmar Pagamento';
          confirmBtn.addEventListener('click', () => {
            targetUser = u;
            modalMode = 'approve_user';
            render();
          });

          const restoreBtn = document.createElement('button');
          restoreBtn.type = 'button';
          restoreBtn.className =
            'min-h-[44px] rounded-lg border border-[#D4CFC4] bg-white px-3.5 py-2 text-xs font-semibold text-[#47535E] hover:bg-[#EFECE3] normal-case whitespace-nowrap';
          restoreBtn.textContent = 'Voltar p/ Pendente';
          restoreBtn.addEventListener('click', () => {
            void callbacks.onToggleUserApproval(u, 'pendente');
          });

          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className =
            'min-h-[44px] rounded-lg border border-[#E6C5C2] bg-white px-3.5 py-2 text-xs font-semibold text-[#B93B32] hover:bg-[#FDF2F2] normal-case whitespace-nowrap';
          delBtn.textContent = 'Eliminar';
          delBtn.addEventListener('click', () => {
            targetUser = u;
            modalMode = 'delete_archived';
            render();
          });

          btns.append(confirmBtn, restoreBtn, delBtn);
        } else {
          const planBtn = document.createElement('button');
          planBtn.type = 'button';
          planBtn.className =
            u.requestedPlanTier === 'vitalicio_3500' && u.planTier === 'mensal_1000'
              ? 'min-h-[44px] rounded-lg bg-[#9A5A16] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#7D4912] normal-case whitespace-nowrap'
              : 'min-h-[44px] rounded-lg border border-[#165B68] bg-white px-3.5 py-2 text-xs font-semibold text-[#165B68] hover:bg-[#EEF6F8] normal-case whitespace-nowrap';
          planBtn.textContent =
            u.requestedPlanTier === 'vitalicio_3500' && u.planTier === 'mensal_1000'
              ? 'Liberar Vitalício'
              : 'Gerir Plano';
          planBtn.addEventListener('click', () => {
            targetUser = u;
            modalMode = 'change_plan';
            render();
          });
          btns.append(planBtn);

          if (u.authProvider === 'email') {
            const pwdBtn = document.createElement('button');
            pwdBtn.type = 'button';
            pwdBtn.className =
              'min-h-[44px] rounded-lg border border-[#165B68] bg-white px-3.5 py-2 text-xs font-semibold text-[#165B68] hover:bg-[#EEF6F8] normal-case whitespace-nowrap';
            pwdBtn.textContent = 'Alterar Senha';
            pwdBtn.addEventListener('click', () => {
              targetUser = u;
              modalMode = 'reset_password';
              render();
            });
            btns.append(pwdBtn);
          }

          const revertBtn = document.createElement('button');
          revertBtn.type = 'button';
          revertBtn.className =
            'min-h-[44px] rounded-lg border border-[#D4CFC4] bg-white px-3.5 py-2 text-xs font-semibold text-[#47535E] hover:bg-[#EFECE3] normal-case whitespace-nowrap';
          revertBtn.textContent = 'Voltar p/ Pendente';
          revertBtn.addEventListener('click', () => {
            void callbacks.onToggleUserApproval(u, 'pendente');
          });
          btns.append(revertBtn);
        }

        li.append(info, btns);
        ul.append(li);
      }
    }

    card.append(ul);
    container.append(card);
  };

  const renderSettingsTab = (container: HTMLElement) => {
    const s = currentState.paymentSettings;
    const layout = document.createElement('div');
    layout.className = 'grid gap-6 lg:grid-cols-12 items-start';

    const formCard = document.createElement('div');
    formCard.className =
      'lg:col-span-7 rounded-2xl border border-[#DED9CF] bg-white p-5 md:p-6 space-y-5';

    const head = document.createElement('div');
    const h2 = document.createElement('h2');
    h2.className = 'font-display text-lg font-bold text-[#1D232A]';
    h2.textContent = 'Configurações de Pagamento & Suporte';
    const desc = document.createElement('p');
    desc.className = 'mt-1 text-xs text-[#606B76]';
    desc.textContent =
      'Os dados abaixo aparecem na página de Pagamentos dos usuários e definem o WhatsApp que recebe os comprovativos.';
    head.append(h2, desc);

    const form = document.createElement('form');
    form.className = 'space-y-4';
    form.setAttribute('data-admin-payment-settings-form', 'true');

    const makeField = (opts: {
      id: string;
      label: string;
      value: string;
      placeholder: string;
      type?: string;
    }) => {
      const box = document.createElement('div');
      const lbl = document.createElement('label');
      lbl.htmlFor = opts.id;
      lbl.className = 'block text-xs font-semibold text-[#2E3740]';
      lbl.textContent = opts.label;
      const input = document.createElement('input');
      input.id = opts.id;
      input.type = opts.type ?? 'text';
      input.value = opts.value;
      input.placeholder = opts.placeholder;
      input.required = true;
      input.className =
        'mt-1 min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-sm text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none';
      box.append(lbl, input);
      return { box, input };
    };

    const monthlyPriceField = makeField({
      id: 'cfg-monthly-price',
      label: 'Plano Mensal (Kz / 1 mês)',
      type: 'number',
      value: String(s.monthlyPlanPriceKz ?? PLAN_DEFAULTS.monthlyPriceKz),
      placeholder: '1000',
    });
    const monthlyLimitField = makeField({
      id: 'cfg-monthly-limit',
      label: 'Limite de gerações (Plano Mensal)',
      type: 'number',
      value: String(s.monthlyPlanLimit ?? PLAN_DEFAULTS.monthlyLimit),
      placeholder: '10',
    });
    const priceField = makeField({
      id: 'cfg-plan-price',
      label: 'Plano Vitalício em Kwanzas (Kz)',
      type: 'number',
      value: String(s.planPriceKz),
      placeholder: '3500',
    });
    const whatsappField = makeField({
      id: 'cfg-whatsapp',
      label: 'WhatsApp / Suporte (recebe comprovativos)',
      value: s.whatsappSupportNumber,
      placeholder: '+244 923 000 410',
    });
    const ibanField = makeField({
      id: 'cfg-iban',
      label: 'IBAN',
      value: s.iban,
      placeholder: 'AO06 0040 0000 4829 1034 1015 8',
    });
    const holderField = makeField({
      id: 'cfg-iban-holder',
      label: 'Titular da Conta',
      value: s.ibanHolder,
      placeholder: 'Habita Studio Angola, Lda',
    });
    const bankField = makeField({
      id: 'cfg-bank-name',
      label: 'Nome do Banco (pequeno)',
      value: s.bankName,
      placeholder: 'Banco BAI',
    });
    const mcxField = makeField({
      id: 'cfg-mcx-number',
      label: 'Número Multicaixa Express',
      value: s.multicaixaExpressNumber,
      placeholder: '923 000 410',
    });
    const entityCodeField = makeField({
      id: 'cfg-entity-code',
      label: 'Entidade (código)',
      value: s.referenceEntityCode,
      placeholder: '00348',
    });
    const refNumberField = makeField({
      id: 'cfg-reference-number',
      label: 'Referência',
      value: s.referenceNumber,
      placeholder: '840 192 305',
    });
    const entityNameField = makeField({
      id: 'cfg-entity-name',
      label: 'Nome da Entidade (confirmação do cliente)',
      value: s.referenceEntityName,
      placeholder: 'HABITA STUDIO TECNOLOGIA LDA',
    });

    const rowPlans = document.createElement('div');
    rowPlans.className = 'grid gap-3 sm:grid-cols-2';
    rowPlans.append(monthlyPriceField.box, monthlyLimitField.box);

    const row1 = document.createElement('div');
    row1.className = 'grid gap-3 sm:grid-cols-2';
    row1.append(priceField.box, whatsappField.box);

    const row2 = document.createElement('div');
    row2.className = 'grid gap-3 sm:grid-cols-2';
    row2.append(holderField.box, bankField.box);

    const row3 = document.createElement('div');
    row3.className = 'grid gap-3 sm:grid-cols-2';
    row3.append(entityCodeField.box, refNumberField.box);

    const errMsg = document.createElement('p');
    errMsg.className = 'text-xs font-medium text-[#B93B32] hidden';

    const saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.className =
      'min-h-[44px] rounded-xl bg-[#165B68] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case whitespace-nowrap';
    saveBtn.textContent = 'Salvar Configurações';

    form.append(
      rowPlans,
      row1,
      ibanField.box,
      row2,
      mcxField.box,
      row3,
      entityNameField.box,
      errMsg,
      saveBtn,
    );
    formCard.append(head, form);

    const previewCard = document.createElement('aside');
    previewCard.className =
      'lg:col-span-5 rounded-2xl border border-[#DED9CF] bg-[#FDFBF7] p-5 space-y-3 text-xs';
    previewCard.innerHTML = `
      <div class="font-mono-tech text-[11px] uppercase text-[#165B68]">Dados Ativos no App</div>
      <div class="rounded-xl border border-[#EAE5DA] bg-white p-3.5 space-y-2">
        <div class="font-semibold text-[#1D232A]">Planos &amp; Limites</div>
        <div class="flex items-center justify-between text-xs">
          <span class="text-[#55606B]">Plano Mensal (${s.monthlyPlanLimit ?? PLAN_DEFAULTS.monthlyLimit} plantas / 30 dias)</span>
          <span class="font-mono-tech font-bold text-[#1D232A] tabular-nums">${formatKwanza(s.monthlyPlanPriceKz ?? PLAN_DEFAULTS.monthlyPriceKz)}</span>
        </div>
        <div class="flex items-center justify-between text-xs">
          <span class="text-[#55606B]">Plano Vitalício (Ilimitado)</span>
          <span class="font-mono-tech font-bold text-[#165B68] tabular-nums">${formatKwanza(s.planPriceKz)}</span>
        </div>
      </div>
      <div class="rounded-xl border border-[#EAE5DA] bg-white p-3.5 space-y-1">
        <div class="font-semibold text-[#1D232A]">WhatsApp de Suporte</div>
        <div class="font-mono-tech text-sm font-bold text-[#1D6B4F] tabular-nums">${escapeHtml(s.whatsappSupportNumber)}</div>
      </div>
      <div class="rounded-xl border border-[#EAE5DA] bg-white p-3.5 space-y-1">
        <div class="font-semibold text-[#1D232A]">Transferência (IBAN)</div>
        <div class="font-mono-tech text-xs text-[#165B68] break-all">${escapeHtml(s.iban)}</div>
        <div class="text-xs font-medium text-[#1D232A]">${escapeHtml(s.ibanHolder)}</div>
        <div class="text-[11px] text-[#64707C]">${escapeHtml(s.bankName)}</div>
      </div>
      <div class="rounded-xl border border-[#EAE5DA] bg-white p-3.5 space-y-1">
        <div class="font-semibold text-[#1D232A]">Multicaixa Express</div>
        <div class="font-mono-tech text-sm font-bold text-[#165B68] tabular-nums">${escapeHtml(s.multicaixaExpressNumber)}</div>
      </div>
      <div class="rounded-xl border border-[#EAE5DA] bg-white p-3.5 space-y-1">
        <div class="font-semibold text-[#1D232A]">Referência</div>
        <div class="font-mono-tech text-xs text-[#1D232A] tabular-nums">Entidade: ${escapeHtml(s.referenceEntityCode)} · Ref: ${escapeHtml(s.referenceNumber)}</div>
        <div class="text-[11px] text-[#9A5A16] font-semibold">${escapeHtml(s.referenceEntityName)}</div>
      </div>
    `;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const check = sanitizePaymentSettingsInput({
        planPriceKz: priceField.input.value,
        monthlyPlanPriceKz: monthlyPriceField.input.value,
        monthlyPlanLimit: monthlyLimitField.input.value,
        whatsappSupportNumber: whatsappField.input.value,
        iban: ibanField.input.value,
        ibanHolder: holderField.input.value,
        bankName: bankField.input.value,
        multicaixaExpressNumber: mcxField.input.value,
        referenceEntityCode: entityCodeField.input.value,
        referenceEntityName: entityNameField.input.value,
        referenceNumber: refNumberField.input.value,
      });

      if (!check.valid) {
        errMsg.textContent = Object.values(check.errors)[0] ?? 'Verifique os campos obrigatórios.';
        errMsg.classList.remove('hidden');
        return;
      }
      errMsg.classList.add('hidden');
      saveBtn.disabled = true;
      saveBtn.textContent = 'Salvando...';
      await callbacks.onSavePaymentSettings(check.data);
      saveBtn.disabled = false;
      saveBtn.textContent = 'Salvar Configurações';
    });

    layout.append(formCard, previewCard);
    container.append(layout);
  };

  const render = () => {
    const activeEl = document.activeElement;
    const focusedInputId =
      activeEl instanceof HTMLInputElement && wrapper.contains(activeEl) && activeEl.id
        ? activeEl.id
        : null;
    const selStart = activeEl instanceof HTMLInputElement ? activeEl.selectionStart : null;
    const selEnd = activeEl instanceof HTMLInputElement ? activeEl.selectionEnd : null;

    const clientUsers = currentState.users.filter((u) => u.role !== 'admin');
    const pendingUsers = clientUsers.filter((u) => u.approvalStatus === 'pendente');
    const archivedUsers = clientUsers.filter((u) => u.approvalStatus === 'arquivado');
    const activeUsers = clientUsers.filter((u) => u.approvalStatus === 'aprovado');

    wrapper.innerHTML = '';
    const container = document.createElement('div');
    container.className = 'mx-auto max-w-7xl px-4 py-6 md:px-10 space-y-6';

    // Top bar
    const topBar = document.createElement('div');
    topBar.className =
      'flex flex-wrap items-center justify-between gap-4 border-b border-[#DED9CF] pb-5';
    const titleBox = document.createElement('div');
    titleBox.innerHTML = `
      <p class="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#9A5A16]">Área Exclusiva do Administrador</p>
      <h1 class="mt-1 font-display text-2xl md:text-3xl font-bold text-[#1D232A]">Painel Administrativo</h1>
      <p class="mt-1 text-xs text-[#55606B]">${currentState.signedInEmail ? `Conectado como ${escapeHtml(currentState.signedInEmail)}` : 'Dados sincronizados com Firebase Firestore'}</p>
    `;

    const actions = document.createElement('div');
    actions.className = 'flex flex-wrap items-center gap-2';

    const createBtn = document.createElement('button');
    createBtn.type = 'button';
    createBtn.className =
      'min-h-[44px] rounded-lg bg-[#9A5A16] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7D4912] normal-case whitespace-nowrap';
    createBtn.textContent = '+ Cadastrar Usuário';
    createBtn.addEventListener('click', () => {
      modalMode = 'create_user';
      targetUser = null;
      render();
    });

    const refreshBtn = document.createElement('button');
    refreshBtn.type = 'button';
    refreshBtn.className =
      'min-h-[44px] rounded-lg border border-[#D4CFC4] bg-white px-3.5 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#EFECE4] disabled:opacity-50 normal-case whitespace-nowrap';
    refreshBtn.textContent = 'Atualizar';
    refreshBtn.addEventListener('click', () => {
      void runLockedAction(
        'admin:refresh',
        async () => {
          refreshBtn.textContent = 'Atualizando...';
          try {
            await callbacks.onRefreshData(activeTab);
          } finally {
            if (refreshBtn.isConnected) refreshBtn.textContent = 'Atualizar';
          }
        },
        refreshBtn,
      );
    });

    const studioBtn = document.createElement('button');
    studioBtn.type = 'button';
    studioBtn.className =
      'min-h-[44px] rounded-lg bg-[#165B68] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case whitespace-nowrap';
    studioBtn.textContent = 'Meu Estúdio';
    studioBtn.addEventListener('click', () => callbacks.onOpenUserArea());

    actions.append(createBtn, refreshBtn, studioBtn);
    topBar.append(titleBox, actions);
    container.append(topBar);

    // Tabs (lightweight basic user tabs first; heavy analytics tabs load strictly on demand)
    const tabBar = document.createElement('div');
    tabBar.className = 'flex items-center gap-2 overflow-x-auto pb-1';
    tabBar.setAttribute('role', 'tablist');
    const pwaInstalledTotal = currentState.loaded.pwa
      ? currentState.pwaMetrics.installedCount
      : currentState.pwaInstalledCount;
    const tabs: { id: AdminTab; label: string }[] = [
      { id: 'pending', label: `Aprovações Pendentes (${pendingUsers.length})` },
      { id: 'active', label: `Clientes Ativos (${activeUsers.length})` },
      { id: 'archived', label: `Arquivados (${archivedUsers.length})` },
      {
        id: 'downloads',
        label: currentState.loaded.downloads
          ? `Histórico de Extrações (${currentState.downloadEvents.length})`
          : 'Histórico de Extrações',
      },
      { id: 'billing', label: 'Faturamento' },
      { id: 'pwa', label: `App & Instalações (${pwaInstalledTotal})` },
      { id: 'settings', label: 'Configurações' },
    ];
    for (const t of tabs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(activeTab === t.id));
      btn.className =
        activeTab === t.id
          ? 'min-h-[44px] rounded-lg bg-[#1D232A] px-4 py-2 text-xs font-semibold text-white normal-case whitespace-nowrap shrink-0'
          : 'min-h-[44px] rounded-lg border border-[#D4CFC4] bg-white px-4 py-2 text-xs font-semibold text-[#4E5A65] hover:bg-[#EFECE3] normal-case whitespace-nowrap shrink-0';
      btn.textContent = t.label;
      btn.addEventListener('click', () => {
        if (activeTab === t.id) return;
        activeTab = t.id;
        callbacks.onSelectTab?.(t.id);
        render();
      });
      tabBar.append(btn);
    }
    container.append(tabBar);

    const renderPwaTab = (host: HTMLElement) => {
      const m = currentState.pwaMetrics;
      const platformLabel = (p: string): string => {
        if (p === 'android') return 'Android';
        if (p === 'ios') return 'iOS (iPhone/iPad)';
        if (p === 'desktop') return 'Computador';
        return 'Não identificado';
      };
      const eventLabel = (ev: string): string => {
        if (ev === 'installed') return 'Instalou o app';
        if (ev === 'standalone_open') return 'Abriu pelo app instalado';
        if (ev === 'manual_install_confirm') return 'Confirmou instalação (iOS/ecrã inicial)';
        if (ev === 'notifications_enabled') return 'Ativou notificações';
        if (ev === 'notifications_disabled') return 'Desativou notificações';
        return ev;
      };

      const intro = document.createElement('div');
      intro.innerHTML = `
        <h2 class="font-display text-base font-bold text-[#1D232A]">Instalações do Aplicativo (PWA)</h2>
        <p class="text-xs text-[#606B76]">Acompanhe quem já instalou o Habita Studio no telemóvel ou computador, dispositivo e histórico.</p>
      `;
      host.append(intro);

      // Summary KPI Cards
      const kpiGrid = document.createElement('div');
      kpiGrid.className = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-4';
      const kpis: Array<{
        label: string;
        value: string;
        hint: string;
        dotColor?: string;
        accent: string;
      }> = [
        {
          label: 'Total de Utilizadores',
          value: String(m.totalUsers),
          hint: `${m.notificationsEnabledCount} com notificações ativas`,
          accent: 'text-[#1D232A]',
        },
        {
          label: 'App Instalado',
          value: String(m.installedCount),
          hint: 'Clientes que instalaram',
          dotColor: '#15803D',
          accent: 'text-[#15803D]',
        },
        {
          label: 'Ainda Não Instalado',
          value: String(m.notInstalledCount),
          hint: 'Apenas no navegador',
          dotColor: '#DC2626',
          accent: 'text-[#DC2626]',
        },
        {
          label: 'Taxa de Instalação',
          value: `${m.installRate}%`,
          hint: 'Conversão para o app',
          accent: 'text-[#165B68]',
        },
      ];
      for (const kpi of kpis) {
        const card = document.createElement('div');
        card.className = 'rounded-2xl border border-[#DED9CF] bg-white p-5';
        const l = document.createElement('div');
        l.className = 'flex items-center gap-2 font-mono-tech text-[11px] uppercase text-[#606B76]';
        if (kpi.dotColor) {
          const dot = document.createElement('span');
          dot.className = 'inline-block h-2.5 w-2.5 rounded-full shrink-0';
          dot.style.backgroundColor = kpi.dotColor;
          l.append(dot);
        }
        const lt = document.createElement('span');
        lt.textContent = kpi.label;
        l.append(lt);
        const v = document.createElement('div');
        v.className = `mt-2 font-display text-2xl font-bold tabular-nums ${kpi.accent}`;
        v.textContent = kpi.value;
        const h = document.createElement('div');
        h.className = 'mt-1 text-[11px] text-[#6A7580]';
        h.textContent = kpi.hint;
        card.append(l, v, h);
        kpiGrid.append(card);
      }
      host.append(kpiGrid);

      // Device breakdown + Filters
      const grid = document.createElement('div');
      grid.className = 'grid gap-6 lg:grid-cols-12 items-start';

      const listCard = document.createElement('div');
      listCard.className =
        'lg:col-span-8 rounded-2xl border border-[#DED9CF] bg-white p-4 sm:p-6 space-y-4 min-w-0';

      const listHeader = document.createElement('div');
      listHeader.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-3';
      const lhTitle = document.createElement('div');
      lhTitle.innerHTML = `
        <h3 class="font-display text-base font-bold text-[#1D232A]">Estado por Utilizador</h3>
        <p class="text-xs text-[#606B76]">Bolinha verde = instalado · Bolinha vermelha = ainda não instalado.</p>
      `;

      const filterBar = document.createElement('div');
      filterBar.className = 'flex flex-wrap items-center gap-1.5 rounded-lg bg-[#EFECE5] p-1';
      for (const opt of [
        { id: 'all' as const, label: `Todos (${m.users.length})` },
        { id: 'installed' as const, label: `Instalados (${m.installedCount})` },
        { id: 'not_installed' as const, label: `Não instalados (${m.notInstalledCount})` },
      ]) {
        const fb = document.createElement('button');
        fb.type = 'button';
        fb.className =
          pwaFilter === opt.id
            ? 'min-h-[34px] rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1D232A] normal-case whitespace-nowrap'
            : 'min-h-[34px] rounded-md px-2.5 py-1 text-[11px] font-medium text-[#55606B] normal-case whitespace-nowrap';
        fb.textContent = opt.label;
        fb.addEventListener('click', () => {
          pwaFilter = opt.id;
          render();
        });
        filterBar.append(fb);
      }
      listHeader.append(lhTitle, filterBar);
      listCard.append(listHeader);

      const filtered = m.users.filter((u) => {
        if (pwaFilter === 'installed' && !u.pwaInstalled) return false;
        if (pwaFilter === 'not_installed' && u.pwaInstalled) return false;
        return true;
      });

      if (filtered.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'py-8 text-center text-xs text-[#606B76] border-t border-[#EAE5DA]';
        empty.textContent = 'Nenhum utilizador encontrado neste filtro.';
        listCard.append(empty);
      } else {
        // Mobile cards + Desktop table layout
        const mobileList = document.createElement('ul');
        mobileList.className = 'divide-y divide-[#EAE5DA] border-t border-[#EAE5DA]';
        for (const u of filtered) {
          const li = document.createElement('li');
          li.className = 'py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5';

          const left = document.createElement('div');
          left.className = 'flex items-start gap-2.5 min-w-0';
          const dot = document.createElement('span');
          dot.className = 'mt-1.5 inline-block h-2.5 w-2.5 rounded-full shrink-0';
          dot.style.backgroundColor = u.pwaInstalled ? '#15803D' : '#DC2626';
          dot.setAttribute('aria-label', u.pwaInstalled ? 'App instalado' : 'App não instalado');

          const info = document.createElement('div');
          info.className = 'min-w-0 space-y-0.5';
          const name = document.createElement('div');
          name.className = 'text-sm font-semibold text-[#1D232A] truncate';
          name.textContent = u.displayName || u.email;
          const contact = document.createElement('div');
          contact.className = 'text-xs text-[#606B76] truncate';
          contact.textContent = u.phone ? `${u.email} · ${u.phone}` : u.email;
          const meta = document.createElement('div');
          meta.className = 'flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#5A6570]';
          const stateTxt = u.pwaInstalled ? 'Instalado' : 'Não instalado';
          const instDate = u.pwaInstalledAt ? formatTimestamp(u.pwaInstalledAt) : '—';
          const lastSeen = u.pwaLastSeenAt ? formatTimestamp(u.pwaLastSeenAt) : '—';
          meta.textContent = `${stateTxt} · ${platformLabel(u.pwaPlatform)} · Instalação: ${instDate} · Último acesso: ${lastSeen}`;
          info.append(name, contact, meta);
          left.append(dot, info);

          const right = document.createElement('div');
          right.className = 'flex items-center gap-2 pl-5 sm:pl-0 shrink-0 text-[11px]';
          const notifBadge = document.createElement('span');
          notifBadge.className = u.pwaNotificationsEnabled
            ? 'font-mono-tech font-semibold text-[#165B68] whitespace-nowrap'
            : 'font-mono-tech text-[#828B94] whitespace-nowrap';
          notifBadge.textContent = u.pwaNotificationsEnabled ? 'Notif. ativas' : 'Sem notif.';
          right.append(notifBadge);

          li.append(left, right);
          mobileList.append(li);
        }
        listCard.append(mobileList);
      }

      // Right column: Device breakdown + Event history
      const side = document.createElement('aside');
      side.className = 'lg:col-span-4 space-y-5 min-w-0';

      const breakCard = document.createElement('div');
      breakCard.className = 'rounded-2xl border border-[#DED9CF] bg-[#FDFBF7] p-5 space-y-3.5';
      const bh = document.createElement('div');
      bh.className = 'font-mono-tech text-[11px] uppercase text-[#165B68]';
      bh.textContent = 'Por Dispositivo (Instalados)';
      breakCard.append(bh);

      const platforms = [
        { label: 'Android', count: m.byPlatform.android },
        { label: 'iOS (iPhone / iPad)', count: m.byPlatform.ios },
        { label: 'Computador (Desktop)', count: m.byPlatform.desktop },
        { label: 'Outro', count: m.byPlatform.desconhecido },
      ];
      for (const p of platforms) {
        const pct = m.installedCount > 0 ? Math.round((p.count / m.installedCount) * 100) : 0;
        const row = document.createElement('div');
        row.className = 'space-y-1';
        const top = document.createElement('div');
        top.className = 'flex items-center justify-between text-xs';
        const lbl = document.createElement('span');
        lbl.className = 'font-medium text-[#2E3740]';
        lbl.textContent = p.label;
        const val = document.createElement('span');
        val.className = 'font-mono-tech font-bold text-[#1D232A] tabular-nums';
        val.textContent = `${p.count} (${pct}%)`;
        top.append(lbl, val);
        const bar = document.createElement('div');
        bar.className = 'h-2 w-full rounded-full bg-[#E8E2D7] overflow-hidden';
        const fill = document.createElement('div');
        fill.className = 'h-full rounded-full bg-[#165B68]';
        fill.style.width = `${pct}%`;
        bar.append(fill);
        row.append(top, bar);
        breakCard.append(row);
      }
      side.append(breakCard);

      const evCard = document.createElement('div');
      evCard.className = 'rounded-2xl border border-[#DED9CF] bg-white p-5 space-y-3';
      const eh = document.createElement('div');
      eh.className = 'font-mono-tech text-[11px] uppercase text-[#165B68]';
      eh.textContent = 'Histórico Recente';
      evCard.append(eh);

      const evList = document.createElement('ul');
      evList.className = 'divide-y divide-[#EFECE4] max-h-80 overflow-y-auto';
      if (m.recentEvents.length === 0) {
        const emptyEv = document.createElement('li');
        emptyEv.className = 'py-4 text-xs text-[#606B76]';
        emptyEv.textContent = 'Ainda sem eventos de instalação registados.';
        evList.append(emptyEv);
      } else {
        for (const ev of m.recentEvents.slice(0, 20)) {
          const li = document.createElement('li');
          li.className = 'py-2.5 space-y-0.5 text-xs';
          const who = document.createElement('div');
          who.className = 'font-semibold text-[#1D232A] truncate';
          who.textContent = ev.userName || ev.userEmail;
          const desc = document.createElement('div');
          desc.className = 'text-[11px] text-[#5A6570]';
          desc.textContent = `${eventLabel(ev.eventType)} · ${platformLabel(ev.platform)} · ${formatTimestamp(ev.createdAt)}`;
          li.append(who, desc);
          evList.append(li);
        }
      }
      evCard.append(evList);
      side.append(evCard);

      grid.append(listCard, side);
      host.append(grid);
    };

    const renderDownloadsTab = (host: HTMLElement) => {
      const metrics = computeDownloadMetrics(currentState.downloadEvents);
      const selectedSummary =
        downloadSelectedUserKey !== 'all'
          ? metrics.userSummaries.find((u) => u.userKey === downloadSelectedUserKey) ?? null
          : null;
      const filteredEvents = filterDownloadEvents(metrics.events, {
        searchQuery: downloadSearchQuery,
        selectedUserKey: downloadSelectedUserKey,
        formatFilter: downloadFormatFilter,
      });

      const intro = document.createElement('div');
      intro.className = 'flex flex-wrap items-center justify-between gap-3';
      intro.innerHTML = `
        <div>
          <h2 class="font-display text-base font-bold text-[#1D232A]">Histórico de Extrações & Recorrência</h2>
          <p class="text-xs text-[#606B76]">Acompanhe dia, hora, nome do projeto e quantas vezes cada cliente baixou para avaliar a recorrência mensal.</p>
        </div>
      `;
      const csvBtn = document.createElement('button');
      csvBtn.type = 'button';
      csvBtn.className =
        'min-h-[40px] rounded-lg border border-[#165B68] bg-white px-3.5 py-2 text-xs font-semibold text-[#165B68] hover:bg-[#EEF6F8] normal-case whitespace-nowrap';
      csvBtn.textContent = 'Exportar CSV';
      csvBtn.addEventListener('click', () => {
        const csv = formatDownloadHistoryCsv(filteredEvents);
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `historico-extracoes-habita-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      });
      intro.append(csvBtn);
      host.append(intro);

      // KPI Summary Cards
      const kpiGrid = document.createElement('div');
      kpiGrid.className = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-4';
      const kpis = [
        {
          label: 'Total de Extrações',
          value: String(metrics.totalDownloads),
          hint: `${metrics.byFormat.pdf_a3} PDF A3 · ${metrics.byFormat.png_3d} Fotos 3D`,
          accent: 'text-[#1D232A]',
        },
        {
          label: 'Últimos 30 Dias',
          value: String(metrics.last30DaysDownloads),
          hint: 'Indicador de recorrência mensal',
          accent: 'text-[#165B68]',
        },
        {
          label: 'Clientes que Baixaram',
          value: String(metrics.uniqueUsers),
          hint: `${currentState.users.filter((u) => u.role !== 'admin').length} contas cadastradas`,
          accent: 'text-[#14533C]',
        },
        {
          label: 'Maior Recorrência',
          value: metrics.topUser ? `${metrics.topUser.totalCount}×` : '0×',
          hint: metrics.topUser
            ? `${metrics.topUser.userName} (${metrics.topUser.last30DaysCount} nos últimos 30d)`
            : 'Nenhuma extração ainda',
          accent: 'text-[#9A5A16]',
        },
      ];
      for (const kpi of kpis) {
        const card = document.createElement('div');
        card.className = 'rounded-2xl border border-[#DED9CF] bg-white p-5';
        const l = document.createElement('div');
        l.className = 'font-mono-tech text-[11px] uppercase text-[#606B76]';
        l.textContent = kpi.label;
        const v = document.createElement('div');
        v.className = `mt-2 font-display text-2xl font-bold tabular-nums ${kpi.accent}`;
        v.textContent = kpi.value;
        const h = document.createElement('div');
        h.className = 'mt-1 text-[11px] text-[#6A7580] truncate';
        h.textContent = kpi.hint;
        card.append(l, v, h);
        kpiGrid.append(card);
      }
      host.append(kpiGrid);

      // Search + User Selector + Format Filter Toolbar
      const filterCard = document.createElement('div');
      filterCard.className =
        'rounded-2xl border border-[#DED9CF] bg-white p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-12 items-end';

      const userSelBox = document.createElement('div');
      userSelBox.className = 'lg:col-span-4 space-y-1';
      const userLbl = document.createElement('label');
      userLbl.htmlFor = 'adm-dl-user';
      userLbl.className = 'block text-[11px] font-semibold text-[#2E3740]';
      userLbl.textContent = 'Selecionar Cliente (ver quantas vezes baixou)';
      const userSel = document.createElement('select');
      userSel.id = 'adm-dl-user';
      userSel.className =
        'min-h-[42px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-xs font-medium text-[#1D232A]';
      userSel.innerHTML = `<option value="all">Todos os usuários (${metrics.totalDownloads} extrações)</option>`;
      for (const u of metrics.userSummaries) {
        const opt = document.createElement('option');
        opt.value = u.userKey;
        opt.textContent = `${u.userName} — ${u.totalCount}× (${u.last30DaysCount} nos últimos 30d)`;
        if (downloadSelectedUserKey === u.userKey) opt.selected = true;
        userSel.append(opt);
      }
      userSel.addEventListener('change', () => {
        downloadSelectedUserKey = userSel.value || 'all';
        render();
      });
      userSelBox.append(userLbl, userSel);

      const searchBox = document.createElement('div');
      searchBox.className = 'lg:col-span-4 space-y-1';
      const searchLbl = document.createElement('label');
      searchLbl.htmlFor = 'adm-dl-search';
      searchLbl.className = 'block text-[11px] font-semibold text-[#2E3740]';
      searchLbl.textContent = 'Pesquisar por nome, e-mail ou projeto';
      const searchInp = document.createElement('input');
      searchInp.id = 'adm-dl-search';
      searchInp.type = 'search';
      searchInp.value = downloadSearchQuery;
      searchInp.placeholder = 'Ex.: Vivenda T3, João, 20×20m...';
      searchInp.className =
        'min-h-[42px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-xs text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none';
      searchInp.addEventListener('input', () => {
        downloadSearchQuery = searchInp.value;
        render();
      });
      searchBox.append(searchLbl, searchInp);

      const fmtBox = document.createElement('div');
      fmtBox.className = 'lg:col-span-2 space-y-1';
      const fmtLbl = document.createElement('label');
      fmtLbl.htmlFor = 'adm-dl-format';
      fmtLbl.className = 'block text-[11px] font-semibold text-[#2E3740]';
      fmtLbl.textContent = 'Formato';
      const fmtSel = document.createElement('select');
      fmtSel.id = 'adm-dl-format';
      fmtSel.className =
        'min-h-[42px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-2.5 py-2 text-xs text-[#1D232A]';
      fmtSel.innerHTML = `
        <option value="all" ${downloadFormatFilter === 'all' ? 'selected' : ''}>Todos os formatos</option>
        <option value="pdf_a3" ${downloadFormatFilter === 'pdf_a3' ? 'selected' : ''}>PDF A3</option>
        <option value="png_3d" ${downloadFormatFilter === 'png_3d' ? 'selected' : ''}>Foto 3D</option>
        <option value="svg_2d" ${downloadFormatFilter === 'svg_2d' ? 'selected' : ''}>Planta 2D (SVG)</option>
        <option value="drive_pdf" ${downloadFormatFilter === 'drive_pdf' ? 'selected' : ''}>Salvo no Drive</option>
      `;
      fmtSel.addEventListener('change', () => {
        downloadFormatFilter = fmtSel.value as 'all' | DownloadFormat;
        render();
      });
      fmtBox.append(fmtLbl, fmtSel);

      const resetBox = document.createElement('div');
      resetBox.className = 'lg:col-span-2 flex justify-end';
      const hasFilter =
        downloadSelectedUserKey !== 'all' ||
        downloadSearchQuery.trim() !== '' ||
        downloadFormatFilter !== 'all';
      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.disabled = !hasFilter;
      clearBtn.className =
        'min-h-[42px] w-full rounded-lg border border-[#D4CFC4] bg-white px-3 py-2 text-xs font-semibold text-[#47535E] hover:bg-[#EFECE3] disabled:opacity-45 normal-case';
      clearBtn.textContent = 'Limpar Filtros';
      clearBtn.addEventListener('click', () => {
        downloadSelectedUserKey = 'all';
        downloadSearchQuery = '';
        downloadFormatFilter = 'all';
        render();
      });
      resetBox.append(clearBtn);

      filterCard.append(userSelBox, searchBox, fmtBox, resetBox);
      host.append(filterCard);

      // Highlight card when a specific user is selected
      if (selectedSummary) {
        const userSpot = document.createElement('div');
        userSpot.className =
          'rounded-2xl border border-[#BFD9DF] bg-[#EEF6F8] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3';
        userSpot.innerHTML = `
          <div class="space-y-1">
            <div class="font-mono-tech text-[11px] uppercase text-[#165B68]">Resumo de Recorrência do Cliente Selecionado</div>
            <div class="font-display text-lg font-bold text-[#1D232A]">${escapeHtml(selectedSummary.userName)} <span class="text-xs font-normal text-[#55606B]">(${escapeHtml(selectedSummary.userEmail)})</span></div>
            <div class="text-xs text-[#2E3740]">
              Total: <strong>${selectedSummary.totalCount} extraç${selectedSummary.totalCount === 1 ? 'ão' : 'ões'}</strong> ·
              Últimos 30 dias: <strong>${selectedSummary.last30DaysCount}</strong> ·
              Última extração: <strong>${escapeHtml(formatTimestamp(selectedSummary.lastDownloadedAt))}</strong>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2 font-mono-tech text-[11px] text-[#165B68] shrink-0">
            <span class="rounded-lg bg-white px-2.5 py-1.5 border border-[#BFD9DF]">PDF A3: ${selectedSummary.byFormat.pdf_a3}</span>
            <span class="rounded-lg bg-white px-2.5 py-1.5 border border-[#BFD9DF]">Foto 3D: ${selectedSummary.byFormat.png_3d}</span>
            <span class="rounded-lg bg-white px-2.5 py-1.5 border border-[#BFD9DF]">SVG 2D: ${selectedSummary.byFormat.svg_2d}</span>
            <span class="rounded-lg bg-white px-2.5 py-1.5 border border-[#BFD9DF]">Drive: ${selectedSummary.byFormat.drive_pdf}</span>
          </div>
        `;
        host.append(userSpot);
      }

      const grid = document.createElement('div');
      grid.className = 'grid gap-6 lg:grid-cols-12 items-start';

      // Left column: Chronological extraction history
      const logCard = document.createElement('div');
      logCard.className =
        'lg:col-span-8 rounded-2xl border border-[#DED9CF] bg-white p-5 md:p-6 space-y-4 min-w-0';
      const logHead = document.createElement('div');
      logHead.innerHTML = `
        <h3 class="font-display text-base font-bold text-[#1D232A]">Registo de Extrações (${filteredEvents.length})</h3>
        <p class="text-xs text-[#606B76]">Clique no nome de qualquer usuário na lista para ver a recorrência individual dele.</p>
      `;
      logCard.append(logHead);

      const logUl = document.createElement('ul');
      logUl.className = 'divide-y divide-[#EAE5DA] border-t border-[#EAE5DA]';
      if (filteredEvents.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'py-10 text-center text-xs text-[#606B76]';
        empty.textContent =
          metrics.totalDownloads === 0
            ? 'Ainda não existem extrações registadas. Sempre que um cliente baixar PDF A3, Foto 3D, Planta SVG ou salvar no Drive, aparecerá aqui com dia e hora.'
            : 'Nenhuma extração encontrada com os filtros selecionados.';
        logUl.append(empty);
      } else {
        for (const ev of filteredEvents) {
          const li = document.createElement('li');
          li.className = 'py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5';

          const left = document.createElement('div');
          left.className = 'min-w-0 space-y-1';

          const topLine = document.createElement('div');
          topLine.className = 'flex flex-wrap items-center gap-2';

          const fmtBadge = document.createElement('span');
          const fmtCls =
            ev.format === 'pdf_a3'
              ? 'bg-[#FFF5E8] text-[#9A5A16] border-[#E7CFAF]'
              : ev.format === 'png_3d'
                ? 'bg-[#EEF6F8] text-[#165B68] border-[#BFD9DF]'
                : ev.format === 'drive_pdf'
                  ? 'bg-[#EDF7F1] text-[#14533C] border-[#BBDAC8]'
                  : 'bg-[#F2EFE8] text-[#2A323B] border-[#D4CFC4]';
          fmtBadge.className = `rounded-md border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${fmtCls}`;
          fmtBadge.textContent = DOWNLOAD_FORMAT_LABELS[ev.format] ?? ev.format;

          const projTitle = document.createElement('span');
          projTitle.className = 'font-display text-sm font-bold text-[#1D232A]';
          projTitle.textContent = ev.projectTitle;

          topLine.append(fmtBadge, projTitle);

          const metaLine = document.createElement('div');
          metaLine.className = 'flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#55606B]';

          const userBtn = document.createElement('button');
          userBtn.type = 'button';
          userBtn.className = 'font-semibold text-[#165B68] hover:underline normal-case';
          userBtn.textContent = ev.userName || ev.userEmail;
          userBtn.addEventListener('click', () => {
            const key = ev.userId || ev.userEmail.toLowerCase();
            downloadSelectedUserKey = downloadSelectedUserKey === key ? 'all' : key;
            render();
          });

          const detailsSpan = document.createElement('span');
          detailsSpan.className = 'text-[#606B76]';
          const bits = [ev.userEmail, ev.projectType, ev.plotSummary].filter(Boolean);
          detailsSpan.textContent = bits.join(' · ');

          metaLine.append(userBtn, detailsSpan);
          left.append(topLine, metaLine);

          const dtCol = document.createElement('div');
          dtCol.className = 'font-mono-tech text-[11px] font-medium text-[#47535E] tabular-nums shrink-0';
          dtCol.textContent = formatTimestamp(ev.createdAt);

          li.append(left, dtCol);
          logUl.append(li);
        }
      }
      logCard.append(logUl);

      // Right column: Recurrence Ranking by User
      const rankCard = document.createElement('aside');
      rankCard.className =
        'lg:col-span-4 rounded-2xl border border-[#DED9CF] bg-[#FDFBF7] p-5 space-y-3.5 min-w-0';
      rankCard.innerHTML = `
        <div>
          <div class="font-mono-tech text-[11px] uppercase text-[#165B68]">Recorrência por Usuário</div>
          <p class="mt-0.5 text-[11px] text-[#606B76]">Toque em um cliente para filtrar o histórico e ver o total de downloads.</p>
        </div>
      `;

      const rankUl = document.createElement('ul');
      rankUl.className = 'divide-y divide-[#EAE5DA] max-h-[420px] overflow-y-auto';
      if (metrics.userSummaries.length === 0) {
        const emptyR = document.createElement('li');
        emptyR.className = 'py-6 text-center text-xs text-[#606B76]';
        emptyR.textContent = 'Sem usuários com extrações ainda.';
        rankUl.append(emptyR);
      } else {
        for (const u of metrics.userSummaries) {
          const isSel = downloadSelectedUserKey === u.userKey;
          const li = document.createElement('li');
          li.className = 'py-2';
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = isSel
            ? 'w-full rounded-xl border border-[#165B68] bg-[#EEF6F8] px-3 py-2.5 text-left transition-colors normal-case'
            : 'w-full rounded-xl border border-transparent hover:border-[#D4CFC4] hover:bg-white px-3 py-2.5 text-left transition-colors normal-case';
          btn.innerHTML = `
            <div class="flex items-center justify-between gap-2">
              <span class="font-semibold text-xs text-[#1D232A] truncate">${escapeHtml(u.userName)}</span>
              <span class="rounded-md bg-[#165B68] px-2 py-0.5 font-mono-tech text-[11px] font-bold text-white tabular-nums shrink-0">${u.totalCount}×</span>
            </div>
            <div class="mt-0.5 flex items-center justify-between gap-2 text-[10px] text-[#606B76]">
              <span class="truncate">${escapeHtml(u.userEmail)}</span>
              <span class="shrink-0 font-mono-tech">30d: ${u.last30DaysCount}×</span>
            </div>
          `;
          btn.addEventListener('click', () => {
            downloadSelectedUserKey = isSel ? 'all' : u.userKey;
            render();
          });
          li.append(btn);
          rankUl.append(li);
        }
      }
      rankCard.append(rankUl);

      grid.append(logCard, rankCard);
      host.append(grid);
    };

    const renderTabLoading = (host: HTMLElement, label: string) => {
      const box = document.createElement('div');
      box.className =
        'flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#DED9CF] bg-white p-10 text-center text-xs font-medium text-[#5A6570]';
      const spinner = document.createElement('div');
      spinner.className = 'habita-spinner-ring';
      spinner.setAttribute('aria-hidden', 'true');
      const text = document.createElement('span');
      text.textContent = label;
      box.append(spinner, text);
      host.append(box);
    };

    if (activeTab === 'billing') {
      if (currentState.loading.billing && !currentState.loaded.billing) {
        renderTabLoading(container, 'Carregando dados de faturamento...');
      } else {
        renderBillingTab(container);
      }
    } else if (activeTab === 'pending') {
      if (currentState.loading.bootstrap && !currentState.loaded.bootstrap) {
        renderTabLoading(container, 'Carregando aprovações pendentes...');
      } else {
        renderUserRows(container, pendingUsers, 'pending');
      }
    } else if (activeTab === 'archived') {
      if (currentState.loading.bootstrap && !currentState.loaded.bootstrap) {
        renderTabLoading(container, 'Carregando arquivados...');
      } else {
        renderUserRows(container, archivedUsers, 'archived');
      }
    } else if (activeTab === 'active') {
      if (currentState.loading.bootstrap && !currentState.loaded.bootstrap) {
        renderTabLoading(container, 'Carregando clientes ativos...');
      } else {
        renderUserRows(container, activeUsers, 'active');
      }
    } else if (activeTab === 'downloads') {
      if (currentState.loading.downloads && !currentState.loaded.downloads) {
        renderTabLoading(container, 'Carregando histórico de extrações...');
      } else {
        renderDownloadsTab(container);
      }
    } else if (activeTab === 'pwa') {
      if (currentState.loading.pwa && !currentState.loaded.pwa) {
        renderTabLoading(container, 'Carregando métricas de instalação do app...');
      } else {
        renderPwaTab(container);
      }
    } else {
      if (currentState.loading.settings && !currentState.loaded.settings) {
        renderTabLoading(container, 'Carregando configurações de pagamento...');
      } else {
        renderSettingsTab(container);
      }
    }

    wrapper.append(container);

    const modalEl = renderModal();
    if (modalEl) wrapper.append(modalEl);

    if (focusedInputId) {
      const nextInp = wrapper.querySelector<HTMLInputElement>(`#${CSS.escape(focusedInputId)}`);
      if (nextInp) {
        nextInp.focus();
        if (typeof selStart === 'number' && typeof selEnd === 'number') {
          try {
            nextInp.setSelectionRange(selStart, selEnd);
          } catch {
            // Ignore non-selectable input types
          }
        }
      }
    }
  };

  render();

  return {
    element: wrapper,
    getActiveTab() {
      return activeTab;
    },
    update(next) {
      currentState = {
        ...next,
        pwaInstalledCount:
          typeof next.pwaInstalledCount === 'number'
            ? next.pwaInstalledCount
            : next.pwaMetrics?.installedCount ?? currentState.pwaInstalledCount,
        billingSummary: next.billingSummary ?? EMPTY_BILLING,
        pwaMetrics: next.pwaMetrics ?? EMPTY_PWA_METRICS,
        downloadEvents: next.downloadEvents ?? [],
        loading: {
          bootstrap: Boolean(next.loading?.bootstrap),
          billing: Boolean(next.loading?.billing),
          pwa: Boolean(next.loading?.pwa),
          downloads: Boolean(next.loading?.downloads),
          settings: Boolean(next.loading?.settings),
        },
        loaded: {
          bootstrap: Boolean(next.loaded?.bootstrap),
          billing: Boolean(next.loaded?.billing),
          pwa: Boolean(next.loaded?.pwa),
          downloads: Boolean(next.loaded?.downloads),
          settings: Boolean(next.loaded?.settings),
        },
      };
      render();
    },
  };
}
