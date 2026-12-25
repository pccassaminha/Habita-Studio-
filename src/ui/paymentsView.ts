import { formatKwanza } from '../logic/floorplan.ts';
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_SHORT_LABELS,
  PAYMENT_METHOD_SUBTITLES,
  buildWhatsAppDirectChatUrl,
  buildWhatsAppPaymentMessage,
  buildWhatsAppPaymentUrl,
  getActivePaymentMethods,
  getCleanPaymentMethodLabel,
  isRedundantMethodLabel,
  type PaymentMethod,
  type PaymentMethodItem,
  type PaymentSettings,
} from '../logic/paymentSettings.ts';
import { getPlanPriceForTier, type PlanTier } from '../logic/plans.ts';

export interface ConfirmPaymentResult {
  ok: boolean;
  whatsappUrl?: string;
  whatsappMessage?: string;
  error?: string;
}

export interface PaymentsViewCallbacks {
  onConfirmPayment: (
    method: PaymentMethod,
    planTier: PlanTier,
    isUpgrade?: boolean,
    selectedMethodItem?: PaymentMethodItem,
  ) => Promise<ConfirmPaymentResult>;
  onPaymentInteraction?: (event: {
    action: 'select' | 'copy';
    method: PaymentMethod;
    planTier: PlanTier;
    selectedMethodItem: PaymentMethodItem;
  }) => void;
  onOpenStudio: () => void;
  onSignOut: () => void;
  onCheckApprovalStatus?: () => Promise<boolean>;
}

export interface PaymentsViewState {
  settings: PaymentSettings;
  signedInName: string;
  signedInPhone: string;
  signedInEmail: string;
  approvalStatus: 'pendente' | 'aprovado';
  planTier: PlanTier;
  requestedPlanTier: PlanTier | null;
  planExpiresAt: string | null;
  generationsUsed: number;
  quotaReason?: 'ok' | 'limit_reached' | 'expired' | 'not_approved';
  preferredPlanTier?: PlanTier | null;
  selectedPaymentMethod: PaymentMethod | null;
  paymentConfirmedAt: string | null;
  canAccessStudio: boolean;
}

export function createPaymentsView(callbacks: PaymentsViewCallbacks): {
  element: HTMLElement;
  update: (state: PaymentsViewState) => void;
} {
  const wrapper = document.createElement('section');
  wrapper.className =
    'pointer-auto fixed inset-x-0 top-14 bottom-0 z-30 overflow-y-auto bg-[#F6F4EF] text-[#1D232A]';
  wrapper.setAttribute('aria-label', 'Página de Pagamento e Ativação');

  let state: PaymentsViewState | null = null;
  let chosenMethod: PaymentMethod = 'multicaixa_express';
  let chosenMethodItemId: string | null = null;
  let chosenPlan: PlanTier = 'mensal_1000';
  let lastWhatsAppUrl = '';
  let lastWhatsAppMessage = '';
  let confirmError = '';
  let isSubmitting = false;
  let showDetailsWhenAwaiting = false;
  let isCheckingApproval = false;
  let upgradedFromMonthlyInCheckout = false;

  const resolveSelectedMethodItem = (settings: PaymentSettings): PaymentMethodItem => {
    const active = getActivePaymentMethods(settings);
    const byId = chosenMethodItemId ? active.find((m) => m.id === chosenMethodItemId) : undefined;
    if (byId) return byId;
    const byType = active.find((m) => m.type === chosenMethod);
    return byType ?? active[0];
  };

  const copyValue = async (text: string, btn: HTMLButtonElement) => {
    const prev = btn.textContent;
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = 'Copiado';
    } catch {
      btn.textContent = 'Selecionado';
    }
    window.setTimeout(() => {
      btn.textContent = prev;
    }, 1800);
  };

  const formatDateTime = (iso: string): string => {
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

  const formatDateOnly = (iso: string | null): string => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  const triggerExternalWhatsApp = (url: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.append(link);
    link.click();
    link.remove();
  };

  const renderMethodDetails = (
    settings: PaymentSettings,
    selectedItem: PaymentMethodItem,
    planTier: PlanTier,
    activePriceKz: number,
    isUpgrade = false,
  ): HTMLElement => {
    const card = document.createElement('div');
    card.className = 'rounded-2xl border border-[#DED9CF] bg-white p-5 sm:p-6 space-y-4';
    card.setAttribute('data-payment-method-details', selectedItem.type);
    card.setAttribute('data-payment-method-item-id', selectedItem.id);
    // Capture native mobile long-press / keyboard copy of Express, IBAN, or Reference text
    card.addEventListener('copy', () => {
      callbacks.onPaymentInteraction?.({
        action: 'copy',
        method: selectedItem.type,
        planTier,
        selectedMethodItem: selectedItem,
      });
    });

    const header = document.createElement('div');
    header.className = 'flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE5DA] pb-3';

    const titleWrap = document.createElement('div');
    const title = document.createElement('h2');
    title.className = 'font-display text-lg font-bold text-[#1D232A]';
    const cleanCardTitle = getCleanPaymentMethodLabel(selectedItem.type, selectedItem.label);
    title.textContent = cleanCardTitle;
    const amt = document.createElement('p');
    amt.className = 'text-xs text-[#606B76] tabular-nums';
    amt.textContent =
      isUpgrade
        ? `Atualização para Vitalício (diferença de valor): ${formatKwanza(activePriceKz)}`
        : planTier === 'mensal_1000'
          ? `Plano Mensal (1 mês · até ${settings.monthlyPlanLimit} plantas): ${formatKwanza(activePriceKz)}`
          : `Plano Vitalício (plantas ilimitadas · pagamento único): ${formatKwanza(activePriceKz)}`;
    titleWrap.append(title, amt);

    header.append(titleWrap);
    if (!isRedundantMethodLabel(selectedItem.type, selectedItem.label)) {
      const typeChip = document.createElement('span');
      typeChip.className =
        selectedItem.type === 'referencia'
          ? 'rounded bg-[#FBF6EC] border border-[#E6D5B8] px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-[#9A5A16]'
          : selectedItem.type === 'transferencia_iban'
            ? 'rounded bg-[#F4F0E8] border border-[#DED9CF] px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-[#4E5A65]'
            : 'rounded bg-[#EEF6F8] border border-[#BFD9DF] px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-[#165B68]';
      typeChip.textContent = PAYMENT_METHOD_SHORT_LABELS[selectedItem.type];
      header.append(typeChip);
    }
    card.append(header);

    const appendCustomNote = (parent: HTMLElement) => {
      if (!selectedItem.instructions) return;
      const note = document.createElement('div');
      note.className =
        'rounded-lg border border-[#BFD9DF] bg-[#EEF6F8] px-3 py-2 text-[11px] text-[#165B68]';
      note.textContent = selectedItem.instructions;
      parent.append(note);
    };

    if (selectedItem.type === 'multicaixa_express') {
      const box = document.createElement('div');
      box.className = 'rounded-xl border border-[#EAE5DA] bg-[#FAF8F3] p-4 space-y-2';
      const lbl = document.createElement('div');
      lbl.className = 'text-xs font-medium text-[#606B76]';
      lbl.textContent = 'Número Multicaixa Express';
      const val = document.createElement('div');
      val.className = 'font-mono-tech text-2xl font-bold tracking-wide text-[#165B68] select-all tabular-nums';
      val.dataset.testid = 'payment-mcx-value';
      val.textContent = selectedItem.accountValue;
      box.append(lbl, val);

      if (selectedItem.holderName) {
        const holder = document.createElement('div');
        holder.className = 'text-xs font-semibold text-[#1D232A]';
        holder.textContent = `Titular: ${selectedItem.holderName}`;
        box.append(holder);
      }

      const hint = document.createElement('p');
      hint.className = 'text-xs text-[#55606B]';
      hint.textContent = `Abra o Multicaixa Express, envie ${formatKwanza(activePriceKz)} para o número acima e guarde o comprovativo.`;
      box.append(hint);
      appendCustomNote(box);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className =
        'min-h-[40px] rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-4 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#ECE8DF] normal-case whitespace-nowrap';
      copyBtn.textContent = 'Copiar número Express';
      copyBtn.addEventListener('click', () => {
        callbacks.onPaymentInteraction?.({
          action: 'copy',
          method: selectedItem.type,
          planTier,
          selectedMethodItem: selectedItem,
        });
        void copyValue(selectedItem.accountValue, copyBtn);
      });

      card.append(box, copyBtn);
      return card;
    }

    if (selectedItem.type === 'transferencia_iban') {
      const box = document.createElement('div');
      box.className = 'rounded-xl border border-[#EAE5DA] bg-[#FAF8F3] p-4 space-y-3';

      const ibanWrap = document.createElement('div');
      const ibanLbl = document.createElement('div');
      ibanLbl.className = 'text-xs font-medium text-[#606B76]';
      ibanLbl.textContent = `IBAN (Kwanzas) · Valor: ${formatKwanza(activePriceKz)}`;
      const ibanVal = document.createElement('div');
      ibanVal.className = 'mt-0.5 font-mono-tech text-sm sm:text-base font-bold text-[#165B68] break-all select-all tabular-nums';
      ibanVal.dataset.testid = 'payment-iban-value';
      ibanVal.textContent = selectedItem.accountValue;
      ibanWrap.append(ibanLbl, ibanVal);

      const holderWrap = document.createElement('div');
      holderWrap.className = 'border-t border-[#EAE5DA] pt-3';
      const holderLbl = document.createElement('div');
      holderLbl.className = 'text-xs font-medium text-[#606B76]';
      holderLbl.textContent = 'Titular da conta';
      const holderVal = document.createElement('div');
      holderVal.className = 'mt-0.5 text-sm font-semibold text-[#1D232A]';
      holderVal.dataset.testid = 'payment-iban-holder';
      holderVal.textContent = selectedItem.holderName;
      const bankSmall = document.createElement('div');
      bankSmall.className = 'mt-0.5 text-[11px] text-[#64707C]';
      bankSmall.dataset.testid = 'payment-bank-name';
      bankSmall.textContent = selectedItem.bankOrEntity;
      holderWrap.append(holderLbl, holderVal, bankSmall);

      const notice = document.createElement('div');
      notice.className = 'rounded-lg border border-[#E6D5B8] bg-[#FBF6EC] px-3 py-2 text-[11px] text-[#9A5A16]';
      notice.textContent = 'Atenção: Transferências de outros bancos demoram até 24h. Use transferência instantânea via KWIK para cair na hora ou escolha Multicaixa Express / Referência.';

      box.append(ibanWrap, holderWrap, notice);
      appendCustomNote(box);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className =
        'min-h-[40px] rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-4 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#ECE8DF] normal-case whitespace-nowrap';
      copyBtn.textContent = 'Copiar IBAN';
      copyBtn.addEventListener('click', () => {
        callbacks.onPaymentInteraction?.({
          action: 'copy',
          method: selectedItem.type,
          planTier,
          selectedMethodItem: selectedItem,
        });
        void copyValue(selectedItem.accountValue, copyBtn);
      });

      card.append(box, copyBtn);
      return card;
    }

    // referencia
    const box = document.createElement('div');
    box.className = 'rounded-xl border border-[#EAE5DA] bg-[#FAF8F3] p-4 space-y-3';

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-4';

    const entWrap = document.createElement('div');
    const entLbl = document.createElement('div');
    entLbl.className = 'text-xs font-medium text-[#606B76]';
    entLbl.textContent = 'Entidade';
    const entVal = document.createElement('div');
    entVal.className = 'mt-0.5 font-mono-tech text-xl font-bold text-[#1D232A] select-all tabular-nums';
    entVal.dataset.testid = 'payment-entity-code';
    entVal.textContent = selectedItem.bankOrEntity;
    entWrap.append(entLbl, entVal);

    const refWrap = document.createElement('div');
    const refLbl = document.createElement('div');
    refLbl.className = 'text-xs font-medium text-[#606B76]';
    refLbl.textContent = `Referência (${formatKwanza(activePriceKz)})`;
    const refVal = document.createElement('div');
    refVal.className = 'mt-0.5 font-mono-tech text-xl font-bold text-[#165B68] select-all tabular-nums';
    refVal.dataset.testid = 'payment-ref-number';
    refVal.textContent = selectedItem.accountValue;
    refWrap.append(refLbl, refVal);

    grid.append(entWrap, refWrap);

    const confirmBox = document.createElement('div');
    confirmBox.className = 'rounded-lg border border-[#E6D5B8] bg-[#FBF6EC] px-3.5 py-2.5';
    const confirmLbl = document.createElement('div');
    confirmLbl.className = 'text-[11px] font-semibold text-[#9A5A16]';
    confirmLbl.textContent = 'Confirme o nome da entidade ao pagar';
    const confirmName = document.createElement('div');
    confirmName.className = 'mt-0.5 text-sm font-bold text-[#1D232A]';
    confirmName.dataset.testid = 'payment-entity-name';
    confirmName.textContent = selectedItem.holderName;
    confirmBox.append(confirmLbl, confirmName);

    box.append(grid, confirmBox);
    appendCustomNote(box);

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className =
      'min-h-[40px] rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-4 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#ECE8DF] normal-case whitespace-nowrap';
    copyBtn.textContent = 'Copiar Entidade e Referência';
    copyBtn.addEventListener('click', () => {
      callbacks.onPaymentInteraction?.({
        action: 'copy',
        method: selectedItem.type,
        planTier,
        selectedMethodItem: selectedItem,
      });
      void copyValue(
        `Entidade: ${selectedItem.bankOrEntity} | Referência: ${selectedItem.accountValue}`,
        copyBtn,
      );
    });

    card.append(box, copyBtn);
    return card;
  };

  const render = () => {
    if (!state) return;
    const {
      settings,
      signedInName,
      signedInPhone,
      signedInEmail,
      approvalStatus,
      planTier,
      requestedPlanTier,
      planExpiresAt,
      generationsUsed,
      quotaReason,
      selectedPaymentMethod,
      paymentConfirmedAt,
      canAccessStudio,
    } = state;

    const isMonthlyUpgradeOrRenewal =
      approvalStatus === 'aprovado' && planTier === 'mensal_1000';
    const isUpgradeCheckout =
      (isMonthlyUpgradeOrRenewal || upgradedFromMonthlyInCheckout) &&
      chosenPlan === 'vitalicio_3500';
    const upgradeDifferenceKz = Math.max(
      0,
      settings.planPriceKz - settings.monthlyPlanPriceKz,
    );
    const activePriceKz = isUpgradeCheckout
      ? upgradeDifferenceKz
      : getPlanPriceForTier(chosenPlan, settings);

    wrapper.innerHTML = '';

    const container = document.createElement('div');
    container.className = 'mx-auto max-w-3xl px-4 py-8 sm:px-6 md:py-10 space-y-6';

    // Top Header
    const header = document.createElement('div');
    header.className =
      'flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#DED9CF] pb-5';

    const titleWrap = document.createElement('div');
    const kicker = document.createElement('p');
    kicker.className = 'font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#165B68]';
    kicker.textContent = 'Planos e Ativação · Kwanza (Kz)';

    const h1 = document.createElement('h1');
    h1.className = 'mt-1 font-display text-2xl sm:text-3xl font-bold text-[#1D232A]';
    if (approvalStatus === 'aprovado' && planTier === 'vitalicio_3500') {
      h1.textContent = 'Plano Vitalício ativo';
    } else if (isMonthlyUpgradeOrRenewal) {
      h1.textContent =
        quotaReason === 'limit_reached' || quotaReason === 'expired'
          ? 'Renove ou atualize para o Plano Vitalício'
          : 'Atualize para o Plano Vitalício';
    } else {
      h1.textContent = 'Escolha o seu plano e pague em Kz';
    }

    const lead = document.createElement('p');
    lead.className = 'mt-1.5 text-sm text-[#4E5A65]';
    if (approvalStatus === 'aprovado' && planTier === 'vitalicio_3500') {
      lead.textContent =
        'Você já possui o Plano Vitalício com gerações de plantas ilimitadas.';
    } else if (isMonthlyUpgradeOrRenewal) {
      lead.textContent =
        'Faça o upgrade único para ter plantas ilimitadas sem validade ou renove mais 1 mês do Plano Mensal.';
    } else {
      lead.textContent =
        'Selecione o Plano Mensal ou Vitalício, escolha como pagar e clique em Confirmar Pagamento para enviar o talão no WhatsApp.';
    }
    titleWrap.append(kicker, h1, lead);

    const priceBox = document.createElement('div');
    priceBox.className = 'shrink-0 text-left sm:text-right';
    const priceLabel = document.createElement('div');
    priceLabel.className = 'text-xs text-[#606B76]';
    priceLabel.textContent = isUpgradeCheckout
      ? 'Diferença de Upgrade Vitalício'
      : chosenPlan === 'mensal_1000'
        ? 'Plano Mensal (30 dias)'
        : 'Plano Vitalício';
    const priceVal = document.createElement('div');
    priceVal.className = 'font-display text-2xl sm:text-3xl font-bold text-[#165B68] tabular-nums';
    priceVal.dataset.testid = 'payment-selected-price';
    priceVal.textContent = formatKwanza(activePriceKz);
    priceBox.append(priceLabel, priceVal);

    header.append(titleWrap, priceBox);
    container.append(header);

    // Account summary row
    const accountBar = document.createElement('div');
    accountBar.className =
      'rounded-xl border border-[#DED9CF] bg-white px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs';

    const accInfo = document.createElement('div');
    accInfo.className = 'space-y-0.5';
    const accName = document.createElement('div');
    accName.className = 'font-semibold text-sm text-[#1D232A]';
    accName.textContent = signedInName;
    const accMeta = document.createElement('div');
    accMeta.className = 'text-[#55606B] tabular-nums';
    accMeta.textContent = [signedInPhone, signedInEmail].filter(Boolean).join(' · ');
    accInfo.append(accName, accMeta);

    const statusWrap = document.createElement('div');
    statusWrap.className = 'flex flex-wrap items-center gap-2 shrink-0';
    const statusText = document.createElement('span');
    statusText.className =
      approvalStatus === 'aprovado'
        ? quotaReason === 'expired' || quotaReason === 'limit_reached'
          ? 'font-mono-tech text-[11px] font-semibold uppercase tracking-wide text-[#9A5A16]'
          : 'font-mono-tech text-[11px] font-semibold uppercase tracking-wide text-[#14533C]'
        : 'font-mono-tech text-[11px] font-semibold uppercase tracking-wide text-[#9A5A16]';
    statusText.textContent =
      approvalStatus === 'aprovado'
        ? planTier === 'vitalicio_3500'
          ? 'Vitalício Ativo'
          : quotaReason === 'expired'
            ? 'Mensal Expirado'
            : quotaReason === 'limit_reached'
              ? `Limite ${generationsUsed}/${settings.monthlyPlanLimit} atingido`
              : `Mensal Ativo (${generationsUsed}/${settings.monthlyPlanLimit})`
        : 'Pendente de aprovação';
    statusWrap.append(statusText);

    if (canAccessStudio && isMonthlyUpgradeOrRenewal) {
      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className =
        'rounded-lg border border-[#165B68] bg-[#FAF8F3] px-3 py-1.5 text-[11px] font-semibold text-[#165B68] hover:bg-[#165B68] hover:text-white normal-case';
      backBtn.textContent = 'Voltar ao Estúdio';
      backBtn.addEventListener('click', () => callbacks.onOpenStudio());
      statusWrap.append(backBtn);
    }

    accountBar.append(accInfo, statusWrap);
    container.append(accountBar);

    if (approvalStatus === 'aprovado' && planTier === 'vitalicio_3500' && canAccessStudio) {
      const approvedBox = document.createElement('div');
      approvedBox.className =
        'rounded-2xl border border-[#C6DEC9] bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4';
      const msg = document.createElement('p');
      msg.className = 'text-sm text-[#2E3740]';
      msg.textContent = 'O seu Plano Vitalício está ativo com plantas ilimitadas e pronto para uso.';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'min-h-[42px] rounded-xl bg-[#165B68] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F434D] normal-case whitespace-nowrap';
      btn.textContent = 'Abrir Meu Estúdio';
      btn.addEventListener('click', () => callbacks.onOpenStudio());
      approvedBox.append(msg, btn);
      container.append(approvedBox);
      wrapper.append(container);
      return;
    }

    const isUpgradePendingApproval =
      approvalStatus === 'aprovado' &&
      planTier === 'mensal_1000' &&
      requestedPlanTier === 'vitalicio_3500' &&
      Boolean(paymentConfirmedAt || lastWhatsAppUrl);

    const isAwaitingApproval =
      (approvalStatus === 'pendente' && Boolean(paymentConfirmedAt || lastWhatsAppUrl)) ||
      isUpgradePendingApproval;

    if (isAwaitingApproval && !showDetailsWhenAwaiting) {
      const pendingHero = document.createElement('div');
      pendingHero.className =
        'rounded-2xl border-2 border-[#165B68] bg-[#EEF6F8] p-6 sm:p-8 space-y-5 text-center shadow-md';

      const iconPulse = document.createElement('div');
      iconPulse.className =
        'mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#165B68] text-white text-3xl shadow-sm animate-pulse';
      iconPulse.textContent = '⏳';

      const heroHead = document.createElement('div');
      heroHead.className = 'space-y-1.5';
      const badge = document.createElement('span');
      badge.className =
        'inline-block rounded-full bg-[#165B68]/15 px-3 py-1 font-mono-tech text-xs font-semibold uppercase tracking-wider text-[#165B68]';
      badge.textContent = isUpgradePendingApproval
        ? 'Comprovativo de Upgrade em Verificação'
        : 'Comprovativo em Verificação';

      const h2 = document.createElement('h2');
      h2.className = 'font-display text-2xl sm:text-3xl font-bold text-[#1D232A]';
      h2.textContent = isUpgradePendingApproval
        ? 'Estamos a verificar o seu comprovativo de upgrade'
        : 'Estamos a verificar o seu comprovativo';

      const desc = document.createElement('p');
      desc.className = 'text-xs sm:text-sm text-[#4E5A65] max-w-md mx-auto';
      desc.textContent = isUpgradePendingApproval
        ? 'O seu comprovativo da diferença para o Plano Vitalício foi enviado com sucesso! O administrador irá validar a transação para liberar o acesso definitivo sem limites.'
        : 'O seu comprovativo de pagamento foi enviado com sucesso! A nossa equipa administrativa está a validar os dados para ativar a sua conta.';

      heroHead.append(badge, h2, desc);

      const summaryCard = document.createElement('div');
      summaryCard.className =
        'rounded-xl border border-[#BFD9DF] bg-white p-4 max-w-md mx-auto text-left text-xs space-y-2 text-[#2E3740] shadow-sm';

      const effectiveTier = requestedPlanTier || chosenPlan;
      const isUpgradeSummary =
        isUpgradePendingApproval ||
        upgradedFromMonthlyInCheckout ||
        (planTier === 'mensal_1000' && effectiveTier === 'vitalicio_3500');
      const requestedTierTitle =
        isUpgradeSummary
          ? 'Atualização para Vitalício (Plantas Ilimitadas)'
          : effectiveTier === 'vitalicio_3500'
            ? 'Plano Vitalício (Plantas Ilimitadas)'
            : `Plano Mensal (Até ${settings.monthlyPlanLimit} plantas · 30 dias)`;
      const effectiveMethod: PaymentMethod =
        selectedPaymentMethod && selectedPaymentMethod in PAYMENT_METHOD_LABELS
          ? selectedPaymentMethod
          : chosenMethod;
      const activeMethodLabel = PAYMENT_METHOD_LABELS[effectiveMethod] || 'Multicaixa Express';
      const chosenPrice = isUpgradeSummary
        ? upgradeDifferenceKz
        : getPlanPriceForTier(effectiveTier, settings);

      summaryCard.innerHTML = `
        <div class="font-semibold text-sm text-[#165B68] border-b border-[#EAE5DA] pb-1.5 mb-2">Resumo do Pedido</div>
        <div class="flex items-center justify-between">
          <span class="text-[#64707C]">Plano Solicitado:</span>
          <span class="font-bold text-[#1D232A]">${requestedTierTitle}</span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-[#64707C]">${isUpgradeSummary ? 'Diferença a Pagar:' : 'Valor:'}</span>
          <span class="font-mono-tech font-bold text-[#165B68] text-sm tabular-nums">${formatKwanza(chosenPrice)}</span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-[#64707C]">Método Escolhido:</span>
          <span class="font-semibold text-[#1D232A]">${activeMethodLabel}</span>
        </div>
        ${
          paymentConfirmedAt
            ? `<div class="flex items-center justify-between">
                 <span class="text-[#64707C]">Enviado em:</span>
                 <span class="font-mono-tech text-[11px] text-[#55606B]">${formatDateTime(paymentConfirmedAt)}</span>
               </div>`
            : ''
        }
      `;

      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'flex flex-col sm:flex-row items-center justify-center gap-3 pt-2';

      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.disabled = isCheckingApproval;
      checkBtn.className =
        'w-full sm:w-auto min-h-[46px] rounded-xl bg-[#165B68] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#0F434D] shadow-sm normal-case whitespace-nowrap disabled:opacity-60';
      checkBtn.textContent = isCheckingApproval ? 'Verificando...' : 'Verificar se já foi aprovado';
      checkBtn.addEventListener('click', async () => {
        isCheckingApproval = true;
        render();
        const approved = await callbacks.onCheckApprovalStatus?.();
        isCheckingApproval = false;
        if (!approved) {
          confirmError =
            'O comprovativo ainda está em análise pelo suporte. Caso ainda não tenha enviado o comprovativo no WhatsApp, clique no botão ao lado.';
        }
        render();
      });

      const waHref =
        lastWhatsAppUrl ||
        buildWhatsAppPaymentUrl(
          settings.whatsappSupportNumber,
          buildWhatsAppPaymentMessage({
            displayName: signedInName,
            phone: signedInPhone,
            email: signedInEmail,
            method: effectiveMethod,
            planPriceKz: chosenPrice,
            planTier: effectiveTier,
            isUpgrade: isUpgradeSummary,
            monthlyPlanLimit: settings.monthlyPlanLimit,
            referenceEntityName: settings.referenceEntityName,
          }),
        );

      const waBtn = document.createElement('a');
      waBtn.href = waHref;
      waBtn.target = '_blank';
      waBtn.rel = 'noopener noreferrer';
      waBtn.className =
        'w-full sm:w-auto inline-flex min-h-[46px] items-center justify-center rounded-xl bg-[#1D6B4F] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#15523C] shadow-sm whitespace-nowrap';
      waBtn.textContent = 'Enviar / Reenviar no WhatsApp';

      actionsWrap.append(checkBtn, waBtn);

      if (canAccessStudio && isUpgradePendingApproval) {
        const studioBtn = document.createElement('button');
        studioBtn.type = 'button';
        studioBtn.className =
          'w-full sm:w-auto min-h-[46px] rounded-xl border border-[#165B68] bg-white px-5 py-2.5 text-sm font-semibold text-[#165B68] hover:bg-[#EEF6F8] shadow-sm normal-case whitespace-nowrap';
        studioBtn.textContent = 'Voltar ao Estúdio';
        studioBtn.addEventListener('click', () => callbacks.onOpenStudio());
        actionsWrap.append(studioBtn);
      }

      const toggleDetailsBtn = document.createElement('button');
      toggleDetailsBtn.type = 'button';
      toggleDetailsBtn.className =
        'mt-2 text-xs font-semibold text-[#165B68] hover:underline normal-case block mx-auto';
      toggleDetailsBtn.textContent = 'Ver dados bancários e métodos de pagamento novamente';
      toggleDetailsBtn.addEventListener('click', () => {
        showDetailsWhenAwaiting = true;
        render();
      });

      if (confirmError) {
        const err = document.createElement('p');
        err.className =
          'text-xs text-[#9A5A16] font-medium bg-[#FBF6EC] p-2.5 rounded-lg border border-[#E6D5B8] max-w-md mx-auto';
        err.textContent = confirmError;
        pendingHero.append(iconPulse, heroHead, summaryCard, err, actionsWrap, toggleDetailsBtn);
      } else {
        pendingHero.append(iconPulse, heroHead, summaryCard, actionsWrap, toggleDetailsBtn);
      }

      container.append(pendingHero);

      const foot = document.createElement('div');
      foot.className = 'flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-[#64707C]';
      const supportUrl = buildWhatsAppDirectChatUrl(
        settings.whatsappSupportNumber,
        `Olá suporte Habita Studio, aguardo a aprovação da minha conta (${signedInEmail}).`,
      );
      if (supportUrl) {
        const supLink = document.createElement('a');
        supLink.href = supportUrl;
        supLink.target = '_blank';
        supLink.rel = 'noopener noreferrer';
        supLink.className = 'font-medium text-[#165B68] hover:underline';
        supLink.textContent = `Suporte no WhatsApp (${settings.whatsappSupportNumber})`;
        foot.append(supLink);
      }
      const outBtn = document.createElement('button');
      outBtn.type = 'button';
      outBtn.className = 'font-medium text-[#55606B] hover:text-[#1D232A] hover:underline normal-case';
      outBtn.textContent = 'Sair desta conta';
      outBtn.addEventListener('click', () => callbacks.onSignOut());
      foot.append(outBtn);
      container.append(foot);

      wrapper.append(container);
      return;
    }

    if (isAwaitingApproval && showDetailsWhenAwaiting) {
      const returnNotice = document.createElement('div');
      returnNotice.className =
        'rounded-xl border border-[#165B68]/30 bg-[#EEF6F8] p-3.5 flex items-center justify-between gap-2 text-xs text-[#165B68]';
      returnNotice.innerHTML = `
        <span>⏳ O seu comprovativo já foi registado e está aguardando aprovação.</span>
      `;
      const returnBtn = document.createElement('button');
      returnBtn.type = 'button';
      returnBtn.className =
        'rounded-md bg-[#165B68] px-3 py-1 font-semibold text-white hover:bg-[#0F434D] normal-case shrink-0';
      returnBtn.textContent = 'Voltar à tela de verificação';
      returnBtn.addEventListener('click', () => {
        showDetailsWhenAwaiting = false;
        render();
      });
      returnNotice.append(returnBtn);
      container.append(returnNotice);
    }

    // Contextual alert for Monthly quota / expiry / upgrade
    if (isMonthlyUpgradeOrRenewal) {
      const notice = document.createElement('div');
      notice.className =
        quotaReason === 'limit_reached' || quotaReason === 'expired'
          ? 'rounded-xl border border-[#E6D5B8] bg-[#FBF6EC] p-4 space-y-1.5'
          : 'rounded-xl border border-[#BFD9DF] bg-[#EEF6F8] p-4 space-y-1.5';
      const nTitle = document.createElement('div');
      nTitle.className = 'text-sm font-bold text-[#1D232A]';
      if (quotaReason === 'expired') {
        nTitle.textContent = `O seu Plano Mensal expirou em ${formatDateOnly(planExpiresAt)}.`;
      } else if (quotaReason === 'limit_reached') {
        nTitle.textContent = `Você utilizou todas as ${settings.monthlyPlanLimit} gerações do seu Plano Mensal.`;
      } else {
        nTitle.textContent = `Você está no Plano Mensal (${generationsUsed} de ${settings.monthlyPlanLimit} plantas usadas${planExpiresAt ? ` · válido até ${formatDateOnly(planExpiresAt)}` : ''}).`;
      }
      const nBody = document.createElement('p');
      nBody.className = 'text-xs text-[#4E5A65]';
      nBody.textContent =
        requestedPlanTier === 'vitalicio_3500' && paymentConfirmedAt
          ? `Já registámos o seu comprovativo da diferença de upgrade para o Plano Vitalício (${formatKwanza(upgradeDifferenceKz)}). Assim que o administrador validar a transação, o acesso ilimitado será liberado.`
          : `Atualize para o Plano Vitalício pagando apenas a diferença de ${formatKwanza(upgradeDifferenceKz)} (${formatKwanza(settings.planPriceKz)} - ${formatKwanza(settings.monthlyPlanPriceKz)}) para gerar plantas ilimitadas para sempre, ou renove mais 1 mês por ${formatKwanza(settings.monthlyPlanPriceKz)}.`;
      notice.append(nTitle, nBody);
      container.append(notice);
    }

    // Step 1: Plan Selector (Mensal 1.000 Kz vs Vitalício 3.500 Kz)
    const planSection = document.createElement('div');
    planSection.className = 'space-y-2.5';

    const planSelLabel = document.createElement('div');
    planSelLabel.className = 'text-xs font-semibold text-[#2E3740]';
    planSelLabel.textContent = '1. Escolha o seu plano';

    const planGrid = document.createElement('div');
    planGrid.className = 'grid gap-3 sm:grid-cols-2';
    planGrid.setAttribute('role', 'radiogroup');
    planGrid.setAttribute('aria-label', 'Seleção de plano');

    const planChoices: {
      id: PlanTier;
      title: string;
      price: number;
      tag: string;
      subtitle: string;
    }[] = [
      {
        id: 'mensal_1000',
        title: isMonthlyUpgradeOrRenewal ? 'Renovar Plano Mensal' : 'Plano Mensal',
        price: settings.monthlyPlanPriceKz,
        tag: `1 mês · até ${settings.monthlyPlanLimit} plantas`,
        subtitle: `Validade de 30 dias com até ${settings.monthlyPlanLimit} gerações de plantas.`,
      },
      {
        id: 'vitalicio_3500',
        title:
          isMonthlyUpgradeOrRenewal || upgradedFromMonthlyInCheckout
            ? 'Atualizar para Vitalício'
            : 'Plano Vitalício',
        price:
          isMonthlyUpgradeOrRenewal || upgradedFromMonthlyInCheckout
            ? upgradeDifferenceKz
            : settings.planPriceKz,
        tag:
          isMonthlyUpgradeOrRenewal || upgradedFromMonthlyInCheckout
            ? 'Pague apenas a diferença'
            : 'Recomendado · Ilimitado',
        subtitle:
          isMonthlyUpgradeOrRenewal || upgradedFromMonthlyInCheckout
            ? `Diferença de ${formatKwanza(upgradeDifferenceKz)} (${formatKwanza(settings.planPriceKz)} - ${formatKwanza(settings.monthlyPlanPriceKz)}) para acesso vitalício definitivo sem mensalidades.`
            : 'Pagamento único, sem mensalidades e plantas 100% ilimitadas.',
      },
    ];

    for (const p of planChoices) {
      const isSelected = chosenPlan === p.id;
      const cardBtn = document.createElement('button');
      cardBtn.type = 'button';
      cardBtn.setAttribute('role', 'radio');
      cardBtn.setAttribute('aria-checked', String(isSelected));
      cardBtn.dataset.paymentPlanOption = p.id;
      cardBtn.className = isSelected
        ? 'rounded-xl border-2 border-[#165B68] bg-[#EEF6F8] p-4 text-left transition-colors normal-case space-y-1.5'
        : 'rounded-xl border border-[#DED9CF] bg-white p-4 text-left hover:border-[#B9B3A5] transition-colors normal-case space-y-1.5';

      const topRow = document.createElement('div');
      topRow.className = 'flex items-center justify-between gap-2';
      const pName = document.createElement('span');
      pName.className = 'text-sm font-bold text-[#1D232A]';
      pName.textContent = p.title;
      const pTag = document.createElement('span');
      pTag.className =
        p.id === 'vitalicio_3500'
          ? 'rounded bg-[#165B68] px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-white'
          : 'rounded bg-[#EFECE3] px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-[#4E5A65]';
      pTag.textContent = p.tag;
      topRow.append(pName, pTag);

      const pPrice = document.createElement('div');
      pPrice.className = 'font-display text-xl font-bold text-[#165B68] tabular-nums';
      pPrice.textContent = formatKwanza(p.price);

      const pSub = document.createElement('div');
      pSub.className = 'text-xs text-[#4E5A65] leading-relaxed';
      pSub.textContent = p.subtitle;

      cardBtn.append(topRow, pPrice, pSub);
      cardBtn.addEventListener('click', () => {
        chosenPlan = p.id;
        if (p.id === 'mensal_1000') {
          upgradedFromMonthlyInCheckout = false;
        }
        confirmError = '';
        render();
      });
      planGrid.append(cardBtn);
    }

    planSection.append(planSelLabel, planGrid);
    container.append(planSection);

    // Step 2: Method selector (all active configured methods)
    const activeMethods = getActivePaymentMethods(settings);
    const selectedMethodItem = resolveSelectedMethodItem(settings);
    chosenMethod = selectedMethodItem.type;
    chosenMethodItemId = selectedMethodItem.id;

    const selectorSection = document.createElement('div');
    selectorSection.className = 'space-y-2.5';

    const selLabel = document.createElement('div');
    selLabel.className = 'text-xs font-semibold text-[#2E3740]';
    selLabel.textContent = '2. Escolha o método de pagamento';

    const radioGroup = document.createElement('div');
    radioGroup.className =
      activeMethods.length === 1
        ? 'grid gap-3'
        : activeMethods.length === 2
          ? 'grid gap-3 sm:grid-cols-2'
          : 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3';
    radioGroup.setAttribute('role', 'radiogroup');
    radioGroup.setAttribute('aria-label', 'Método de pagamento');

    activeMethods.forEach((item, index) => {
      const isSelected = selectedMethodItem.id === item.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(isSelected));
      btn.dataset.paymentMethodOption = item.type;
      btn.dataset.paymentMethodItemId = item.id;
      btn.className = isSelected
        ? 'min-h-[76px] rounded-xl border-2 border-[#165B68] bg-[#EEF6F8] p-3.5 text-left transition-colors normal-case'
        : 'min-h-[76px] rounded-xl border border-[#DED9CF] bg-white p-3.5 text-left hover:border-[#B9B3A5] transition-colors normal-case';

      const topMeta = document.createElement('div');
      topMeta.className = 'flex items-center justify-between gap-2';

      const codeEl = document.createElement('span');
      codeEl.className = isSelected
        ? 'font-mono-tech text-[11px] font-semibold text-[#165B68] tabular-nums'
        : 'font-mono-tech text-[11px] text-[#7A848E] tabular-nums';
      codeEl.textContent = String(index + 1).padStart(2, '0');

      const kindTag = document.createElement('span');
      kindTag.className =
        item.type === 'referencia'
          ? 'rounded bg-[#FBF6EC] px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-[#9A5A16]'
          : item.type === 'transferencia_iban'
            ? 'rounded bg-[#F4F0E8] px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-[#4E5A65]'
            : 'rounded bg-[#E3F0F3] px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-[#165B68]';
      kindTag.textContent =
        item.type === 'transferencia_iban'
          ? 'IBAN'
          : item.type === 'referencia'
            ? 'Ref.'
            : 'Express';

      topMeta.append(codeEl, kindTag);

      const labelEl = document.createElement('div');
      labelEl.className = 'mt-1 text-sm font-bold text-[#1D232A]';
      labelEl.textContent = getCleanPaymentMethodLabel(item.type, item.label);

      const subEl = document.createElement('div');
      subEl.className = 'mt-0.5 text-[11px] text-[#55606B] truncate';
      subEl.textContent =
        item.type === 'transferencia_iban' && item.bankOrEntity
          ? item.bankOrEntity
          : item.type === 'multicaixa_express' && item.accountValue
            ? item.accountValue
            : item.type === 'referencia' && item.bankOrEntity
              ? `Entidade ${item.bankOrEntity}`
              : PAYMENT_METHOD_SUBTITLES[item.type];

      btn.append(topMeta, labelEl, subEl);
      btn.addEventListener('click', () => {
        chosenMethod = item.type;
        chosenMethodItemId = item.id;
        confirmError = '';
        callbacks.onPaymentInteraction?.({
          action: 'select',
          method: item.type,
          planTier: chosenPlan,
          selectedMethodItem: item,
        });
        render();
      });
      radioGroup.append(btn);
    });

    selectorSection.append(selLabel, radioGroup);
    container.append(selectorSection);

    if (upgradedFromMonthlyInCheckout && !isMonthlyUpgradeOrRenewal && chosenPlan === 'vitalicio_3500') {
      const diffNotice = document.createElement('div');
      diffNotice.className = 'rounded-xl border border-[#BFD9DF] bg-[#EEF6F8] p-4 space-y-1 text-xs text-[#2E3740]';
      diffNotice.innerHTML = `
        <div class="text-sm font-bold text-[#165B68]">Upgrade para o Plano Vitalício selecionado</div>
        <p>Como já iniciou no Plano Mensal (${formatKwanza(settings.monthlyPlanPriceKz)}), transfira apenas a diferença de <strong>${formatKwanza(upgradeDifferenceKz)}</strong> usando os dados abaixo e clique em Confirmar para enviar o comprovativo ao administrador.</p>
      `;
      container.append(diffNotice);
    }

    // Step 3: Only selected method details
    const detailSection = document.createElement('div');
    detailSection.className = 'space-y-2.5';
    const detailLabel = document.createElement('div');
    detailLabel.className = 'text-xs font-semibold text-[#2E3740]';
    detailLabel.textContent = '3. Dados para efetuar o pagamento';
    detailSection.append(
      detailLabel,
      renderMethodDetails(settings, selectedMethodItem, chosenPlan, activePriceKz, isUpgradeCheckout),
    );
    container.append(detailSection);

    // Step 4: Confirm payment -> WhatsApp handoff
    const confirmSection = document.createElement('div');
    confirmSection.className = 'rounded-2xl border border-[#DED9CF] bg-white p-5 sm:p-6 space-y-4';

    const confText = document.createElement('p');
    confText.className = 'text-sm text-[#4E5A65]';
    confText.textContent = isUpgradeCheckout
      ? `Após transferir a diferença de ${formatKwanza(activePriceKz)}, clique no botão abaixo para registar o pedido de upgrade e enviar o comprovativo no WhatsApp do suporte.`
      : `Após efetuar o pagamento de ${formatKwanza(activePriceKz)}, clique no botão abaixo para registar o pedido e enviar o comprovativo no WhatsApp do suporte.`;
    confirmSection.append(confText);

    if (paymentConfirmedAt && !lastWhatsAppUrl) {
      const prevInfo = document.createElement('div');
      prevInfo.className = 'text-xs font-medium text-[#165B68]';
      prevInfo.textContent = `Última confirmação enviada em ${formatDateTime(paymentConfirmedAt)}.`;
      confirmSection.append(prevInfo);
    }

    if (confirmError) {
      const errEl = document.createElement('p');
      errEl.className = 'text-xs font-medium text-[#B93B32]';
      errEl.textContent = confirmError;
      confirmSection.append(errEl);
    }

    const actionsRow = document.createElement('div');
    actionsRow.className = 'flex flex-col sm:flex-row sm:items-center gap-3';

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.disabled = isSubmitting;
    confirmBtn.dataset.testid = 'confirm-payment-btn';
    confirmBtn.className =
      'min-h-[46px] rounded-xl bg-[#165B68] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0F434D] disabled:opacity-60 normal-case whitespace-nowrap';
    confirmBtn.textContent = isSubmitting
      ? 'Registrando...'
      : isUpgradeCheckout
        ? `Confirmar Atualização Vitalício (${formatKwanza(activePriceKz)})`
        : `Confirmar Pagamento (${formatKwanza(activePriceKz)})`;

    confirmBtn.addEventListener('click', async () => {
      if (chosenPlan === 'mensal_1000') {
        const { showLifetimeUpgradeModal } = await import('./upgradeModal.ts');
        showLifetimeUpgradeModal({
          monthlyPriceKz: activePriceKz,
          vitalicioPriceKz: getPlanPriceForTier('vitalicio_3500', settings),
          settings,
          onConfirmUpgrade: () => {
            chosenPlan = 'vitalicio_3500';
            upgradedFromMonthlyInCheckout = true;
            render();
            wrapper.scrollTo({ top: 0, behavior: 'smooth' });
          },
          onDismiss: () => {
            upgradedFromMonthlyInCheckout = false;
            void executePaymentSubmission();
          },
        });
        return;
      }
      await executePaymentSubmission();
    });

    const executePaymentSubmission = async () => {
      confirmError = '';
      isSubmitting = true;
      render();
      const result = await callbacks.onConfirmPayment(
        chosenMethod,
        chosenPlan,
        isUpgradeCheckout,
        selectedMethodItem,
      );
      isSubmitting = false;
      if (!result.ok) {
        confirmError = result.error ?? 'Não foi possível confirmar agora. Tente novamente.';
        render();
        return;
      }
      if (result.whatsappUrl) {
        lastWhatsAppUrl = result.whatsappUrl;
        lastWhatsAppMessage = result.whatsappMessage ?? '';
        showDetailsWhenAwaiting = false;
        triggerExternalWhatsApp(result.whatsappUrl);
      }
      render();
    };

    actionsRow.append(confirmBtn);
    confirmSection.append(actionsRow);

    if (lastWhatsAppUrl) {
      const waCard = document.createElement('div');
      waCard.className = 'rounded-xl border border-[#BFD9DF] bg-[#EEF6F8] p-4 space-y-3';
      waCard.setAttribute('data-whatsapp-handoff-card', 'true');

      const waTitle = document.createElement('div');
      waTitle.className = 'text-sm font-bold text-[#1D232A]';
      waTitle.textContent = 'Confirmação registada — envie o talão no WhatsApp';

      const waHint = document.createElement('p');
      waHint.className = 'text-xs text-[#4E5A65]';
      waHint.textContent =
        'Se o WhatsApp não abriu automaticamente, clique no botão abaixo para enviar a mensagem pronta ao suporte.';

      const waButtons = document.createElement('div');
      waButtons.className = 'flex flex-wrap items-center gap-2.5';

      const waLink = document.createElement('a');
      waLink.href = lastWhatsAppUrl;
      waLink.target = '_blank';
      waLink.rel = 'noopener noreferrer';
      waLink.className =
        'inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#1D6B4F] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#15523C] whitespace-nowrap';
      waLink.textContent = 'Enviar Comprovativo no WhatsApp';

      const copyMsgBtn = document.createElement('button');
      copyMsgBtn.type = 'button';
      copyMsgBtn.className =
        'min-h-[42px] rounded-xl border border-[#BFD9DF] bg-white px-4 py-2.5 text-xs font-semibold text-[#165B68] hover:bg-[#F7FAFB] normal-case whitespace-nowrap';
      copyMsgBtn.textContent = 'Copiar mensagem';
      copyMsgBtn.addEventListener('click', () => {
        void copyValue(lastWhatsAppMessage, copyMsgBtn);
      });

      waButtons.append(waLink, copyMsgBtn);
      waCard.append(waTitle, waHint, waButtons);
      confirmSection.append(waCard);
    }

    container.append(confirmSection);

    // Subtle footer with support WhatsApp link and sign out
    const foot = document.createElement('div');
    foot.className = 'flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-[#64707C]';

    const supportUrl = buildWhatsAppDirectChatUrl(
      settings.whatsappSupportNumber,
      `Olá suporte Habita Studio, preciso de ajuda com o pagamento da minha conta (${signedInEmail}).`,
    );
    if (supportUrl) {
      const supLink = document.createElement('a');
      supLink.href = supportUrl;
      supLink.target = '_blank';
      supLink.rel = 'noopener noreferrer';
      supLink.className = 'font-medium text-[#165B68] hover:underline';
      supLink.textContent = `Suporte no WhatsApp (${settings.whatsappSupportNumber})`;
      foot.append(supLink);
    }

    const outBtn = document.createElement('button');
    outBtn.type = 'button';
    outBtn.className = 'font-medium text-[#55606B] hover:text-[#1D232A] hover:underline normal-case';
    outBtn.textContent = 'Sair desta conta';
    outBtn.addEventListener('click', () => callbacks.onSignOut());
    foot.append(outBtn);

    container.append(foot);
    wrapper.append(container);
  };

  return {
    element: wrapper,
    update(next) {
      const methodChangedFromServer =
        next.selectedPaymentMethod &&
        (!state || state.selectedPaymentMethod !== next.selectedPaymentMethod);
      const isFirstLoad = !state;
      state = next;
      if (methodChangedFromServer && next.selectedPaymentMethod) {
        chosenMethod = next.selectedPaymentMethod;
      }
      if (next.preferredPlanTier) {
        chosenPlan = next.preferredPlanTier;
      } else if (isFirstLoad) {
        if (next.approvalStatus === 'aprovado' && next.planTier === 'mensal_1000') {
          chosenPlan = 'vitalicio_3500';
        } else if (next.requestedPlanTier) {
          chosenPlan = next.requestedPlanTier;
        } else if (next.planTier) {
          chosenPlan = next.planTier;
        }
      }
      render();
    },
  };
}
