import {
  loginWithEmailPassword,
  registerWithEmailPassword,
  type EmailAccountProfile,
} from '../lib/firebase.ts';
import {
  normalizeOneLineName,
  normalizePhone,
  validateLoginInput,
  validateRegisterInput,
} from '../logic/validation.ts';
import { createOfficialGoogleButton } from './googleButton.ts';
import { createOfficialAppleButton } from './appleButton.ts';
import { withProcessing } from '../lib/loadingOverlay.ts';

export interface AuthSignInResult {
  ok: boolean;
  error?: string;
  redirected?: boolean;
}

export interface AuthModalCallbacks {
  onGoogleSignIn: () => Promise<AuthSignInResult>;
  onAppleSignIn: () => Promise<AuthSignInResult>;
  onEmailAuthenticated: (profile: EmailAccountProfile, isNewAccount: boolean) => void;
}

export function openAuthModal(
  initialMode: 'login' | 'register',
  callbacks: AuthModalCallbacks,
): void {
  let mode: 'login' | 'register' = initialMode;
  let busy = false;
  let errorMessage = '';
  let fieldErrors: Record<string, string> = {};
  let draft = {
    displayName: '',
    phone: '',
    email: '',
  };

  const backdrop = document.createElement('div');
  backdrop.className =
    'fixed inset-0 z-[2147483645] flex items-center justify-center bg-[#1D232A]/55 p-4 pointer-auto overflow-y-auto';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', 'Acesso e Cadastro no Habita Studio');

  const card = document.createElement('div');
  card.className =
    'my-auto w-full max-w-md rounded-2xl border border-[#DED9CF] bg-white p-6 md:p-7 shadow-2xl text-[#1D232A]';
  backdrop.append(card);

  const close = () => {
    backdrop.remove();
  };

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop && !busy) close();
  });

  const render = () => {
    card.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'flex items-start justify-between gap-3';

    const titleWrap = document.createElement('div');
    const kicker = document.createElement('p');
    kicker.className = 'text-xs font-medium text-[#165B68]';
    kicker.textContent = 'Habita Studio';

    const h2 = document.createElement('h2');
    h2.className = 'mt-0.5 font-display text-xl font-bold text-[#1D232A]';
    h2.textContent = mode === 'login' ? 'Entrar na sua conta' : 'Criar conta';
    titleWrap.append(kicker, h2);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className =
      'rounded-lg border border-[#DED9CF] px-3 py-1.5 text-xs font-semibold text-[#55606B] hover:bg-[#F2EFE8] normal-case whitespace-nowrap';
    closeBtn.textContent = 'Fechar';
    closeBtn.addEventListener('click', () => {
      if (!busy) close();
    });
    header.append(titleWrap, closeBtn);
    card.append(header);

    // Mode tabs: Entrar | Criar Conta
    const tabs = document.createElement('div');
    tabs.className = 'mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-[#F4F1EA] p-1';

    const loginTab = document.createElement('button');
    loginTab.type = 'button';
    loginTab.className =
      mode === 'login'
        ? 'rounded-lg bg-white py-2 text-xs font-semibold text-[#1D232A] shadow-sm normal-case'
        : 'rounded-lg py-2 text-xs font-medium text-[#55606B] hover:text-[#1D232A] normal-case';
    loginTab.textContent = 'Entrar';
    loginTab.addEventListener('click', () => {
      if (busy) return;
      mode = 'login';
      errorMessage = '';
      fieldErrors = {};
      render();
    });

    const regTab = document.createElement('button');
    regTab.type = 'button';
    regTab.className =
      mode === 'register'
        ? 'rounded-lg bg-white py-2 text-xs font-semibold text-[#1D232A] shadow-sm normal-case'
        : 'rounded-lg py-2 text-xs font-medium text-[#55606B] hover:text-[#1D232A] normal-case';
    regTab.textContent = 'Criar Conta';
    regTab.addEventListener('click', () => {
      if (busy) return;
      mode = 'register';
      errorMessage = '';
      fieldErrors = {};
      render();
    });

    tabs.append(loginTab, regTab);
    card.append(tabs);

    // Social Sign-In buttons (Google & Apple)
    const socialWrap = document.createElement('div');
    socialWrap.className = 'mt-4 space-y-2';

    const googleBtn = createOfficialGoogleButton(
      mode === 'login' ? 'Continuar com Google' : 'Criar conta com Google',
    );
    googleBtn.style.width = '100%';
    googleBtn.style.justifyContent = 'center';
    googleBtn.style.height = '44px';
    googleBtn.disabled = busy;
    googleBtn.addEventListener('click', async () => {
      busy = true;
      errorMessage = '';
      render();
      try {
        const result = await withProcessing(
          'A conectar com o Google...',
          () => callbacks.onGoogleSignIn(),
          'Verificando autenticação',
        );
        if (result.redirected) {
          return;
        }
        if (result.ok) {
          close();
          return;
        }
        errorMessage = result.error || 'Login com Google cancelado ou pop-up bloqueado.';
      } catch (err) {
        errorMessage =
          err instanceof Error && err.message
            ? err.message
            : 'Login com Google cancelado ou pop-up bloqueado.';
      } finally {
        busy = false;
        if (document.body.contains(backdrop)) render();
      }
    });

    socialWrap.append(googleBtn);

    const socialNote = document.createElement('p');
    socialNote.className = 'text-[11px] leading-snug text-[#606B76]';
    socialNote.textContent =
      'Ao entrar com Google, usamos automaticamente o seu e-mail e pedimos apenas seu nome e número de telefone em seguida.';
    socialWrap.append(socialNote);
    card.append(socialWrap);

    // Divider
    const divider = document.createElement('div');
    divider.className = 'my-4 flex items-center gap-3 text-[11px] text-[#6B7682]';
    const line1 = document.createElement('span');
    line1.className = 'h-px flex-1 bg-[#E5DFD2]';
    const labelSpan = document.createElement('span');
    labelSpan.textContent = 'ou use seu e-mail e senha';
    const line2 = document.createElement('span');
    line2.className = 'h-px flex-1 bg-[#E5DFD2]';
    divider.append(line1, labelSpan, line2);
    card.append(divider);

    if (errorMessage) {
      const errBox = document.createElement('div');
      errBox.className =
        'mb-3 rounded-lg border border-[#EBC0BC] bg-[#FDF1F0] px-3 py-2 text-xs font-medium text-[#A13028]';
      errBox.setAttribute('role', 'alert');
      errBox.textContent = errorMessage;
      card.append(errBox);
    }

    const form = document.createElement('form');
    form.className = 'space-y-3';
    form.noValidate = true;
    form.setAttribute('data-auth-form', mode);

    const makeInput = (opts: {
      id: string;
      name: string;
      label: string;
      type: string;
      placeholder: string;
      value?: string;
      minLength?: number;
      autocomplete?: string;
      onInput?: (v: string) => void;
    }) => {
      const wrap = document.createElement('div');
      const hasErr = Boolean(fieldErrors[opts.name]);
      const lbl = document.createElement('label');
      lbl.htmlFor = opts.id;
      lbl.className = 'block text-xs font-semibold text-[#2E3740]';
      lbl.textContent = `${opts.label} *`;

      const input = document.createElement('input');
      input.id = opts.id;
      input.name = opts.name;
      input.type = opts.type;
      input.required = true;
      input.setAttribute('aria-required', 'true');
      input.setAttribute('aria-invalid', String(hasErr));
      if (opts.value !== undefined) input.value = opts.value;
      input.placeholder = opts.placeholder;
      if (opts.minLength) input.minLength = opts.minLength;
      if (opts.autocomplete) input.setAttribute('autocomplete', opts.autocomplete);
      if (opts.onInput) {
        input.addEventListener('input', () => opts.onInput?.(input.value));
      }

      const borderCls = hasErr
        ? 'border-[#C23B32] bg-[#FFF8F7]'
        : 'border-[#D4CFC4] bg-[#FAF8F3]';

      if (opts.type === 'password') {
        input.className =
          `w-full rounded-lg border ${borderCls} py-2.5 pl-3 pr-11 text-sm text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none`;

        const fieldWrap = document.createElement('div');
        fieldWrap.className = 'relative mt-1';

        const eyeBtn = document.createElement('button');
        eyeBtn.type = 'button';
        eyeBtn.className =
          'absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-md text-[#5A6570] hover:bg-[#EAE5DA] hover:text-[#1D232A]';
        const eyeOpenSvg = `<svg viewBox="0 0 24 24" class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`;
        const eyeOffSvg = `<svg viewBox="0 0 24 24" class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.52 13.52 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>`;

        let visible = false;
        const syncEye = () => {
          input.type = visible ? 'text' : 'password';
          eyeBtn.innerHTML = visible ? eyeOffSvg : eyeOpenSvg;
          eyeBtn.setAttribute('aria-label', visible ? 'Ocultar senha' : 'Mostrar senha');
          eyeBtn.setAttribute('aria-pressed', String(visible));
        };
        syncEye();
        eyeBtn.addEventListener('click', () => {
          visible = !visible;
          syncEye();
        });

        fieldWrap.append(input, eyeBtn);
        wrap.append(lbl, fieldWrap);
        if (hasErr) {
          const fe = document.createElement('p');
          fe.className = 'mt-1 text-[11px] font-medium text-[#A13028]';
          fe.textContent = fieldErrors[opts.name];
          wrap.append(fe);
        }
        return wrap;
      }

      input.className =
        `mt-1 w-full rounded-lg border ${borderCls} px-3 py-2.5 text-sm text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none`;
      wrap.append(lbl, input);
      if (hasErr) {
        const fe = document.createElement('p');
        fe.className = 'mt-1 text-[11px] font-medium text-[#A13028]';
        fe.textContent = fieldErrors[opts.name];
        wrap.append(fe);
      }
      return wrap;
    };

    if (mode === 'register') {
      const reqNote = document.createElement('p');
      reqNote.className = 'text-[11px] font-medium text-[#55606B]';
      reqNote.textContent = 'Todos os campos marcados com * são obrigatórios para criar a conta.';
      form.append(
        reqNote,
        makeInput({
          id: 'auth-name',
          name: 'displayName',
          label: 'Nome (Primeiro e Último na mesma linha)',
          type: 'text',
          placeholder: 'Ex.: João Silva',
          value: draft.displayName,
          autocomplete: 'name',
          onInput: (v) => {
            draft.displayName = v;
          },
        }),
        makeInput({
          id: 'auth-phone',
          name: 'phone',
          label: 'Número de telefone / WhatsApp',
          type: 'tel',
          placeholder: 'Ex.: +244 923 000 000',
          value: draft.phone,
          autocomplete: 'tel',
          onInput: (v) => {
            draft.phone = v;
          },
        }),
        makeInput({
          id: 'auth-email',
          name: 'email',
          label: 'E-mail',
          type: 'email',
          placeholder: 'nome@exemplo.ao',
          value: draft.email,
          autocomplete: 'email',
          onInput: (v) => {
            draft.email = v;
          },
        }),
      );

      const passRow = document.createElement('div');
      passRow.className = 'grid grid-cols-1 sm:grid-cols-2 gap-3';
      passRow.append(
        makeInput({
          id: 'auth-pass',
          name: 'password',
          label: 'Senha',
          type: 'password',
          placeholder: 'Mín. 6 caracteres',
          minLength: 6,
          autocomplete: 'new-password',
        }),
        makeInput({
          id: 'auth-pass-confirm',
          name: 'confirmPassword',
          label: 'Confirmar senha',
          type: 'password',
          placeholder: 'Repita a senha',
          minLength: 6,
          autocomplete: 'new-password',
        }),
      );
      form.append(passRow);

      const info = document.createElement('p');
      info.className = 'text-[11px] leading-relaxed text-[#606B76]';
      info.textContent =
        'Após criar a conta, você será direcionado à página de pagamento em Kwanzas (Kz) para escolher o método e enviar o comprovativo.';
      form.append(info);
    } else {
      form.append(
        makeInput({
          id: 'auth-email',
          name: 'email',
          label: 'E-mail',
          type: 'email',
          placeholder: 'nome@exemplo.ao',
          value: draft.email,
          autocomplete: 'email',
          onInput: (v) => {
            draft.email = v;
          },
        }),
        makeInput({
          id: 'auth-pass',
          name: 'password',
          label: 'Senha',
          type: 'password',
          placeholder: 'Digite sua senha',
          autocomplete: 'current-password',
        }),
      );
    }

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.disabled = busy;
    submitBtn.className =
      'w-full rounded-xl bg-[#165B68] py-3 text-sm font-semibold text-white hover:bg-[#0F434D] disabled:opacity-60 normal-case';
    submitBtn.textContent =
      mode === 'register'
        ? busy
          ? 'Criando conta...'
          : 'Criar Conta e Avançar'
        : busy
          ? 'Entrando...'
          : 'Entrar';
    form.append(submitBtn);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (busy) return;
      const fd = new FormData(form);
      const email = String(fd.get('email') ?? '');
      const password = String(fd.get('password') ?? '');

      if (mode === 'register') {
        const displayName = normalizeOneLineName(String(fd.get('displayName') ?? ''));
        const phone = normalizePhone(String(fd.get('phone') ?? ''));
        const confirmPassword = String(fd.get('confirmPassword') ?? '');
        draft = { displayName, phone, email: email.trim() };
        const check = validateRegisterInput({
          displayName,
          phone,
          email: email.trim(),
          password,
          confirmPassword,
        });
        if (!check.valid) {
          fieldErrors = check.errors;
          errorMessage = 'Preencha corretamente todos os campos obrigatórios antes de criar a conta.';
          render();
          return;
        }
        fieldErrors = {};
        busy = true;
        errorMessage = '';
        render();
        try {
          const profile = await withProcessing(
            'A criar sua conta...',
            () =>
              registerWithEmailPassword({
                displayName,
                phone,
                email,
                password,
              }),
            'A preparar seu cadastro',
          );
          callbacks.onEmailAuthenticated(profile, true);
          close();
        } catch (err) {
          errorMessage = err instanceof Error ? err.message : 'Erro ao criar conta.';
          busy = false;
          render();
        }
      } else {
        const check = validateLoginInput({ email: email.trim(), password });
        draft.email = email.trim();
        if (!check.valid) {
          fieldErrors = check.errors;
          errorMessage = Object.values(check.errors)[0] ?? 'Informe e-mail e senha.';
          render();
          return;
        }
        fieldErrors = {};
        busy = true;
        errorMessage = '';
        render();
        try {
          const profile = await withProcessing(
            'A entrar na conta...',
            () => loginWithEmailPassword({ email, password }),
            'A validar seus dados',
          );
          callbacks.onEmailAuthenticated(profile, false);
          close();
        } catch (err) {
          errorMessage = err instanceof Error ? err.message : 'E-mail ou senha inválidos.';
          busy = false;
          render();
        }
      }
    });

    card.append(form);
  };

  render();
  document.body.append(backdrop);
}
