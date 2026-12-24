export function createOfficialAppleButton(label = 'Continuar com Apple'): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className =
    'inline-flex h-[44px] w-full items-center justify-center gap-2.5 rounded-lg bg-[#111417] px-4 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#1E2429] active:scale-[0.99] disabled:opacity-60 normal-case whitespace-nowrap';
  btn.innerHTML = `
    <span class="inline-flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">
      <svg viewBox="0 0 24 24" class="h-4 w-4 fill-current" xmlns="http://www.w3.org/2000/svg">
        <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z"/>
      </svg>
    </span>
    <span></span>
  `;
  const span = btn.querySelector('span:last-child');
  if (span) span.textContent = label;
  return btn;
}
