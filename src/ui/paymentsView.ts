import { formatKwanza } from '../logic/floorplan.ts';
import {
  PAYMENT_METHOD_LABELS,
  buildWhatsAppDirectChatUrl,
  type PaymentMethod,
  type PaymentSettings,
} from '../logic/paymentSettings.ts';

export interface ConfirmPaymentResult {
  ok: boolean;
  whatsappUrl?: string;
  whatsappMessage?: string;
  error?: string;
}

export interface PaymentsViewCallbacks {
  onConfirmPayment: (method: PaymentMethod) => Promise<ConfirmPaymentResult>;
  onOpenStudio: () => void;
  onSignOut: () => void;
}

export interface PaymentsViewState {
  settings: PaymentSettings;
  signedInName: string;
  signedInPhone: string;
  signedInEmail: string;
  approvalStatus: 'pendente' | 'aprovado';
  selectedPaymentMethod: PaymentMethod | null;
  paymentConfirmedAt: string | null;
  canAccessStudio: boolean;
}

const METHOD_OPTIONS: { id: PaymentMethod; subtitle: string; code: string }[] = [
  {
    id: 'multicaixa_express',
    code: '01',
    subtitle: 'Pagamento rápido pelo telemóvel',
  },
  {
    id: 'transferencia_iban',
    code: '02',
    subtitle: 'Transferência bancária em Kwanzas',
  },
  {
    id: 'referencia',
    code: '03',
    subtitle: 'ATM ou Multicaixa Express',
  },
];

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
  let lastWhatsAppUrl = '';
  let lastWhatsAppMessage = '';
  let confirmError = '';
  let isSubmitting = false;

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

  const renderMethodDetails = (settings: PaymentSettings): HTMLElement => {
    const card = document.createElement('div');
    card.className = 'rounded-2xl border border-[#DED9CF] bg-white p-5 sm:p-6 space-y-4';
    card.setAttribute('data-payment-method-details', chosenMethod);

    const header = document.createElement('div');
    header.className = 'flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE5DA] pb-3';

    const titleWrap = document.createElement('div');
    const title = document.createElement('h2');
    title.className = 'font-display text-lg font-bold text-[#1D232A]';
    title.textContent = PAYMENT_METHOD_LABELS[chosenMethod];
    const amt = document.createElement('p');
    amt.className = 'text-xs text-[#606B76] tabular-nums';
    amt.textContent = `Valor único (Acesso Vitalício): ${formatKwanza(settings.planPriceKz)}`;
    titleWrap.append(title, amt);

    header.append(titleWrap);
    card.append(header);

    if (chosenMethod === 'multicaixa_express') {
      const box = document.createElement('div');
      box.className = 'rounded-xl border border-[#EAE5DA] bg-[#FAF8F3] p-4 space-y-2';
      const lbl = document.createElement('div');
      lbl.className = 'text-xs font-medium text-[#606B76]';
      lbl.textContent = 'Número Multicaixa Express';
      const val = document.createElement('div');
      val.className = 'font-mono-tech text-2xl font-bold tracking-wide text-[#165B68] select-all tabular-nums';
      val.dataset.testid = 'payment-mcx-value';
      val.textContent = settings.multicaixaExpressNumber;
      const hint = document.createElement('p');
      hint.className = 'text-xs text-[#55606B]';
      hint.textContent = `Abra o Multicaixa Express, envie ${formatKwanza(settings.planPriceKz)} para o número acima e guarde o comprovativo.`;
      box.append(lbl, val, hint);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className =
        'min-h-[40px] rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-4 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#ECE8DF] normal-case whitespace-nowrap';
      copyBtn.textContent = 'Copiar número Express';
      copyBtn.addEventListener('click', () => {
        void copyValue(settings.multicaixaExpressNumber, copyBtn);
      });

      card.append(box, copyBtn);
      return card;
    }

    if (chosenMethod === 'transferencia_iban') {
      const box = document.createElement('div');
      box.className = 'rounded-xl border border-[#EAE5DA] bg-[#FAF8F3] p-4 space-y-3';

      const ibanWrap = document.createElement('div');
      const ibanLbl = document.createElement('div');
      ibanLbl.className = 'text-xs font-medium text-[#606B76]';
      ibanLbl.textContent = 'IBAN (Kwanzas)';
      const ibanVal = document.createElement('div');
      ibanVal.className = 'mt-0.5 font-mono-tech text-sm sm:text-base font-bold text-[#165B68] break-all select-all tabular-nums';
      ibanVal.dataset.testid = 'payment-iban-value';
      ibanVal.textContent = settings.iban;
      ibanWrap.append(ibanLbl, ibanVal);

      const holderWrap = document.createElement('div');
      holderWrap.className = 'border-t border-[#EAE5DA] pt-3';
      const holderLbl = document.createElement('div');
      holderLbl.className = 'text-xs font-medium text-[#606B76]';
      holderLbl.textContent = 'Titular da conta';
      const holderVal = document.createElement('div');
      holderVal.className = 'mt-0.5 text-sm font-semibold text-[#1D232A]';
      holderVal.dataset.testid = 'payment-iban-holder';
      holderVal.textContent = settings.ibanHolder;
      const bankSmall = document.createElement('div');
      bankSmall.className = 'mt-0.5 text-[11px] text-[#64707C]';
      bankSmall.dataset.testid = 'payment-bank-name';
      bankSmall.textContent = settings.bankName;
      holderWrap.append(holderLbl, holderVal, bankSmall);

      box.append(ibanWrap, holderWrap);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className =
        'min-h-[40px] rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-4 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#ECE8DF] normal-case whitespace-nowrap';
      copyBtn.textContent = 'Copiar IBAN';
      copyBtn.addEventListener('click', () => {
        void copyValue(settings.iban, copyBtn);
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
    entVal.textContent = settings.referenceEntityCode;
    entWrap.append(entLbl, entVal);

    const refWrap = document.createElement('div');
    const refLbl = document.createElement('div');
    refLbl.className = 'text-xs font-medium text-[#606B76]';
    refLbl.textContent = 'Referência';
    const refVal = document.createElement('div');
    refVal.className = 'mt-0.5 font-mono-tech text-xl font-bold text-[#165B68] select-all tabular-nums';
    refVal.dataset.testid = 'payment-ref-number';
    refVal.textContent = settings.referenceNumber;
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
    confirmName.textContent = settings.referenceEntityName;
    confirmBox.append(confirmLbl, confirmName);

    box.append(grid, confirmBox);

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className =
      'min-h-[40px] rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-4 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#ECE8DF] normal-case whitespace-nowrap';
    copyBtn.textContent = 'Copiar Entidade e Referência';
    copyBtn.addEventListener('click', () => {
      void copyValue(
        `Entidade: ${settings.referenceEntityCode} | Referência: ${settings.referenceNumber}`,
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
      paymentConfirmedAt,
      canAccessStudio,
    } = state;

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
    kicker.textContent = 'Ativação da Conta · Kwanza (Kz)';

    const h1 = document.createElement('h1');
    h1.className = 'mt-1 font-display text-2xl sm:text-3xl font-bold text-[#1D232A]';
    h1.textContent =
      approvalStatus === 'aprovado' ? 'Sua conta está aprovada' : 'Finalize seu pagamento';

    const lead = document.createElement('p');
    lead.className = 'mt-1.5 text-sm text-[#4E5A65]';
    lead.textContent =
      approvalStatus === 'aprovado'
        ? 'Você já pode acessar o Meu Estúdio e criar plantas 2D e maquetes 3D sem limites.'
        : 'Selecione um método de pagamento, efetue o valor abaixo e clique em Confirmar Pagamento para enviar o talão no WhatsApp.';
    titleWrap.append(kicker, h1, lead);

    const priceBox = document.createElement('div');
    priceBox.className = 'shrink-0 text-left sm:text-right';
    const priceLabel = document.createElement('div');
    priceLabel.className = 'text-xs text-[#606B76]';
    priceLabel.textContent = 'Acesso Vitalício';
    const priceVal = document.createElement('div');
    priceVal.className = 'font-display text-2xl sm:text-3xl font-bold text-[#165B68] tabular-nums';
    priceVal.textContent = formatKwanza(settings.planPriceKz);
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
    statusWrap.className = 'flex items-center gap-3 shrink-0';
    const statusText = document.createElement('span');
    statusText.className =
      approvalStatus === 'aprovado'
        ? 'font-mono-tech text-[11px] font-semibold uppercase tracking-wide text-[#14533C]'
        : 'font-mono-tech text-[11px] font-semibold uppercase tracking-wide text-[#9A5A16]';
    statusText.textContent =
      approvalStatus === 'aprovado' ? 'Aprovado' : 'Pendente de aprovação';
    statusWrap.append(statusText);

    accountBar.append(accInfo, statusWrap);
    container.append(accountBar);

    if (approvalStatus === 'aprovado' && canAccessStudio) {
      const approvedBox = document.createElement('div');
      approvedBox.className =
        'rounded-2xl border border-[#C6DEC9] bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4';
      const msg = document.createElement('p');
      msg.className = 'text-sm text-[#2E3740]';
      msg.textContent = 'A sua conta está ativa e pronta para uso.';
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

    // Step 1: Method selector (single choice)
    const selectorSection = document.createElement('div');
    selectorSection.className = 'space-y-2.5';

    const selLabel = document.createElement('div');
    selLabel.className = 'text-xs font-semibold text-[#2E3740]';
    selLabel.textContent = '1. Escolha o método de pagamento';

    const radioGroup = document.createElement('div');
    radioGroup.className = 'grid gap-3 sm:grid-cols-3';
    radioGroup.setAttribute('role', 'radiogroup');
    radioGroup.setAttribute('aria-label', 'Método de pagamento');

    for (const opt of METHOD_OPTIONS) {
      const isSelected = chosenMethod === opt.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(isSelected));
      btn.dataset.paymentMethodOption = opt.id;
      btn.className = isSelected
        ? 'min-h-[72px] rounded-xl border-2 border-[#165B68] bg-[#EEF6F8] p-3.5 text-left transition-colors normal-case'
        : 'min-h-[72px] rounded-xl border border-[#DED9CF] bg-white p-3.5 text-left hover:border-[#B9B3A5] transition-colors normal-case';

      const codeEl = document.createElement('div');
      codeEl.className = isSelected
        ? 'font-mono-tech text-[11px] font-semibold text-[#165B68]'
        : 'font-mono-tech text-[11px] text-[#7A848E]';
      codeEl.textContent = opt.code;

      const labelEl = document.createElement('div');
      labelEl.className = 'mt-0.5 text-sm font-bold text-[#1D232A]';
      labelEl.textContent =
        opt.id === 'transferencia_iban'
          ? 'Transferência (IBAN)'
          : opt.id === 'referencia'
            ? 'Referência'
            : 'Multicaixa Express';

      const subEl = document.createElement('div');
      subEl.className = 'mt-0.5 text-[11px] text-[#55606B]';
      subEl.textContent = opt.subtitle;

      btn.append(codeEl, labelEl, subEl);
      btn.addEventListener('click', () => {
        chosenMethod = opt.id;
        confirmError = '';
        render();
      });
      radioGroup.append(btn);
    }

    selectorSection.append(selLabel, radioGroup);
    container.append(selectorSection);

    // Step 2: Only selected method details
    const detailSection = document.createElement('div');
    detailSection.className = 'space-y-2.5';
    const detailLabel = document.createElement('div');
    detailLabel.className = 'text-xs font-semibold text-[#2E3740]';
    detailLabel.textContent = '2. Dados para efetuar o pagamento';
    detailSection.append(detailLabel, renderMethodDetails(settings));
    container.append(detailSection);

    // Step 3: Confirm payment -> WhatsApp handoff
    const confirmSection = document.createElement('div');
    confirmSection.className = 'rounded-2xl border border-[#DED9CF] bg-white p-5 sm:p-6 space-y-4';

    const confText = document.createElement('p');
    confText.className = 'text-sm text-[#4E5A65]';
    confText.textContent =
      'Após pagar, clique no botão abaixo. Vamos registar a sua confirmação e abrir o WhatsApp do suporte com a mensagem já pronta para anexar o seu talão ou comprovativo.';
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
      : 'Confirmar Pagamento';

    confirmBtn.addEventListener('click', async () => {
      confirmError = '';
      isSubmitting = true;
      render();
      const result = await callbacks.onConfirmPayment(chosenMethod);
      isSubmitting = false;
      if (!result.ok) {
        confirmError = result.error ?? 'Não foi possível confirmar agora. Tente novamente.';
        render();
        return;
      }
      if (result.whatsappUrl) {
        lastWhatsAppUrl = result.whatsappUrl;
        lastWhatsAppMessage = result.whatsappMessage ?? '';
        triggerExternalWhatsApp(result.whatsappUrl);
      }
      render();
    });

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
      state = next;
      if (methodChangedFromServer && next.selectedPaymentMethod) {
        chosenMethod = next.selectedPaymentMethod;
      }
      render();
    },
  };
}
