import {
  normalizeOneLineName,
  normalizePhone,
  validateCompleteProfileInput,
} from '../logic/validation.ts';

export interface CompleteProfileCallbacks {
  onSubmit: (displayName: string, phone: string) => Promise<{ ok: boolean; error?: string }>;
  onSignOut: () => Promise<void>;
}

export function createCompleteProfileView(callbacks: CompleteProfileCallbacks): {
  element: HTMLElement;
  update: (state: {
    displayName: string;
    phone: string;
    email: string;
    authProvider?: 'google' | 'apple' | 'email';
  }) => void;
} {
  const wrapper = document.createElement('section');
  wrapper.className =
    'pointer-auto fixed inset-x-0 top-14 bottom-0 z-30 overflow-y-auto bg-[#F6F4EF] text-[#1D232A] flex items-start md:items-center justify-center p-4';
  wrapper.setAttribute('aria-label', 'Completar cadastro obrigatório');

  let state: {
    displayName: string;
    phone: string;
    email: string;
    authProvider?: 'google' | 'apple' | 'email';
  } = { displayName: '', phone: '', email: '', authProvider: 'google' };
  let busy = false;
  let errorMsg = '';

  const render = () => {
    wrapper.innerHTML = '';

    const card = document.createElement('div');
    card.className =
      'my-6 w-full max-w-md rounded-2xl border border-[#DED9CF] bg-white p-6 md:p-8 shadow-sm space-y-5';

    const head = document.createElement('div');
    head.className = 'space-y-1.5';
    const kicker = document.createElement('p');
    kicker.className = 'text-xs font-medium text-[#165B68]';
    kicker.textContent = 'Passo obrigatório · Cadastro';
    const h1 = document.createElement('h1');
    h1.className = 'font-display text-2xl font-bold text-[#1D232A]';
    h1.textContent = 'Complete seus dados';
    const providerName =
      state.authProvider === 'apple'
        ? 'Apple'
        : state.authProvider === 'email'
          ? 'E-mail'
          : 'Google';
    const desc = document.createElement('p');
    desc.className = 'text-sm text-[#55606B] leading-relaxed';
    desc.textContent =
      `O seu e-mail da conta ${providerName} já foi associado automaticamente. Defina abaixo seu nome (primeiro e último) e seu número de telefone / WhatsApp para escolher o seu plano.`;
    head.append(kicker, h1, desc);

    const accountLine = document.createElement('div');
    accountLine.className =
      'rounded-xl bg-[#FAF8F3] border border-[#EAE5DA] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs';
    const accLeft = document.createElement('div');
    accLeft.className = 'min-w-0';
    const accLbl = document.createElement('div');
    accLbl.className = 'text-[10px] font-semibold uppercase tracking-wide text-[#64707C]';
    accLbl.textContent = `E-mail conectado (${providerName})`;
    const accVal = document.createElement('div');
    accVal.className = 'font-medium text-[#1D232A] truncate';
    accVal.textContent = state.email || 'Conectada';
    accLeft.append(accLbl, accVal);
    const accBadge = document.createElement('span');
    accBadge.className =
      'shrink-0 rounded-md bg-[#EEF6F8] px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-[#165B68]';
    accBadge.textContent = 'Confirmado';
    accountLine.append(accLeft, accBadge);

    const form = document.createElement('form');
    form.className = 'space-y-4';
    form.setAttribute('data-complete-profile-form', 'true');

    if (errorMsg) {
      const errBox = document.createElement('div');
      errBox.className =
        'rounded-lg border border-[#EBC0BC] bg-[#FDF1F0] px-3 py-2 text-xs font-medium text-[#A13028]';
      errBox.setAttribute('role', 'alert');
      errBox.textContent = errorMsg;
      form.append(errBox);
    }

    const nameWrap = document.createElement('div');
    const nameLbl = document.createElement('label');
    nameLbl.htmlFor = 'cp-display-name';
    nameLbl.className = 'block text-xs font-semibold text-[#2E3740]';
    nameLbl.textContent = 'Nome (Primeiro e Último na mesma linha)';
    const nameInput = document.createElement('input');
    nameInput.id = 'cp-display-name';
    nameInput.type = 'text';
    nameInput.required = true;
    nameInput.value = state.displayName;
    nameInput.placeholder = 'Ex.: João Silva';
    nameInput.autocomplete = 'name';
    nameInput.className =
      'mt-1 w-full rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-3.5 py-2.5 text-sm text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none';
    nameWrap.append(nameLbl, nameInput);

    const phoneWrap = document.createElement('div');
    const phoneLbl = document.createElement('label');
    phoneLbl.htmlFor = 'cp-phone';
    phoneLbl.className = 'block text-xs font-semibold text-[#2E3740]';
    phoneLbl.textContent = 'Número de telefone / WhatsApp';
    const phoneInput = document.createElement('input');
    phoneInput.id = 'cp-phone';
    phoneInput.type = 'tel';
    phoneInput.required = true;
    phoneInput.value = state.phone;
    phoneInput.placeholder = 'Ex.: +244 923 000 000';
    phoneInput.autocomplete = 'tel';
    phoneInput.className =
      'mt-1 w-full rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-3.5 py-2.5 text-sm text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none';
    phoneWrap.append(phoneLbl, phoneInput);

    const btnRow = document.createElement('div');
    btnRow.className = 'flex flex-col gap-2.5 pt-1';

    const saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.disabled = busy;
    saveBtn.className =
      'w-full rounded-xl bg-[#165B68] py-3 text-sm font-semibold text-white hover:bg-[#0F434D] disabled:opacity-60 normal-case';
    saveBtn.textContent = busy ? 'Salvando...' : 'Salvar e Escolher Plano';

    const outBtn = document.createElement('button');
    outBtn.type = 'button';
    outBtn.disabled = busy;
    outBtn.className =
      'w-full rounded-xl border border-[#D4CFC4] bg-white py-2.5 text-xs font-semibold text-[#55606B] hover:bg-[#EFECE3] normal-case';
    outBtn.textContent = 'Sair desta conta';
    outBtn.addEventListener('click', () => {
      void callbacks.onSignOut();
    });

    btnRow.append(saveBtn, outBtn);
    form.append(nameWrap, phoneWrap, btnRow);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (busy) return;
      const cleanName = normalizeOneLineName(nameInput.value);
      const cleanPhone = normalizePhone(phoneInput.value);
      const check = validateCompleteProfileInput({
        displayName: cleanName,
        phone: cleanPhone,
      });
      if (!check.valid) {
        errorMsg = Object.values(check.errors)[0] ?? 'Verifique seu nome e telefone.';
        state = { ...state, displayName: nameInput.value, phone: phoneInput.value };
        render();
        return;
      }

      busy = true;
      errorMsg = '';
      state = { ...state, displayName: cleanName, phone: cleanPhone };
      render();
      const result = await callbacks.onSubmit(cleanName, cleanPhone);
      busy = false;
      if (!result.ok) {
        errorMsg = result.error ?? 'Não foi possível salvar seus dados.';
        render();
      }
    });

    card.append(head, accountLine, form);
    wrapper.append(card);
  };

  render();

  return {
    element: wrapper,
    update(next) {
      state = { ...next };
      errorMsg = '';
      render();
    },
  };
}
