export interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export function showConfirmDialog(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className =
      'fixed inset-0 z-[2147483645] flex items-center justify-center bg-black/50 p-4 pointer-auto';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', options.title);

    const card = document.createElement('div');
    card.className =
      'w-full max-w-md rounded-xl border border-[#DED9CF] bg-white p-6 shadow-2xl text-[#1D232A]';

    const titleEl = document.createElement('h2');
    titleEl.className = 'font-display text-lg font-semibold text-[#1D232A] m-0';
    titleEl.textContent = options.title;

    const descEl = document.createElement('p');
    descEl.className = 'mt-2 text-sm leading-relaxed text-[#4E5A65] whitespace-pre-line';
    descEl.textContent = options.description;

    const actions = document.createElement('div');
    actions.className = 'mt-6 flex items-center justify-end gap-2.5';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className =
      'rounded-lg border border-[#D4CFC4] bg-[#F7F5F0] px-4 py-2 text-xs font-semibold text-[#2A323B] hover:bg-[#ECE8DF] normal-case';
    cancelBtn.textContent = options.cancelLabel ?? 'Cancelar';

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = options.danger
      ? 'rounded-lg bg-[#B93B32] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9C2E26] normal-case'
      : 'rounded-lg bg-[#165B68] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case';
    confirmBtn.textContent = options.confirmLabel ?? 'Confirmar';

    const cleanup = (result: boolean) => {
      backdrop.remove();
      resolve(result);
    };

    cancelBtn.addEventListener('click', () => cleanup(false));
    confirmBtn.addEventListener('click', () => cleanup(true));
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) cleanup(false);
    });

    actions.append(cancelBtn, confirmBtn);
    card.append(titleEl, descEl, actions);
    backdrop.append(card);
    document.body.append(backdrop);
    confirmBtn.focus();
  });
}
