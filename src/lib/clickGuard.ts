const inFlightActions = new Set<string>();
const lastClickByButton = new WeakMap<Element, number>();
let globalGuardInstalled = false;

const DEFAULT_COOLDOWN_MS = 450;

function isRapidExemptButton(btn: HTMLElement): boolean {
  if (btn.dataset.allowRapid === 'true') return true;
  if (
    btn.hasAttribute('data-zoom-in') ||
    btn.hasAttribute('data-zoom-out') ||
    btn.hasAttribute('data-lb-zoom-in') ||
    btn.hasAttribute('data-lb-zoom-out') ||
    btn.hasAttribute('data-walk-dir') ||
    btn.hasAttribute('data-hist-prev') ||
    btn.hasAttribute('data-hist-next') ||
    btn.hasAttribute('data-tpl-page-prev') ||
    btn.hasAttribute('data-tpl-page-next')
  ) {
    return true;
  }
  return false;
}

/**
 * Installs a single capture-phase guard that blocks accidental double-clicks / double-taps
 * on buttons within 450ms and prevents clicks on buttons marked busy.
 */
export function installGlobalDoubleClickGuard(cooldownMs = DEFAULT_COOLDOWN_MS): void {
  if (globalGuardInstalled || typeof document === 'undefined') return;
  globalGuardInstalled = true;

  document.addEventListener(
    'click',
    (ev) => {
      const target = ev.target as Element | null;
      if (!target) return;
      const btn = target.closest('button, [role="button"]') as HTMLElement | null;
      if (!btn) return;

      if (btn.dataset.busy === 'true' || (btn as HTMLButtonElement).disabled) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        return;
      }

      if (isRapidExemptButton(btn)) return;

      const now = Date.now();
      const prev = lastClickByButton.get(btn) ?? 0;
      if (now - prev < cooldownMs) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        return;
      }
      lastClickByButton.set(btn, now);
    },
    true,
  );
}

/**
 * Prevents concurrent duplicate execution of an async action (by key) and
 * disables the trigger button while the request is in flight.
 */
export async function runLockedAction<T>(
  key: string,
  action: () => Promise<T>,
  triggerEl?: HTMLElement | null,
): Promise<T | undefined> {
  if (inFlightActions.has(key)) {
    return undefined;
  }
  inFlightActions.add(key);

  const btn = triggerEl instanceof HTMLButtonElement ? triggerEl : null;
  const prevDisabled = btn ? btn.disabled : false;
  if (triggerEl) {
    triggerEl.dataset.busy = 'true';
    triggerEl.setAttribute('aria-busy', 'true');
  }
  if (btn) {
    btn.disabled = true;
  }

  try {
    return await action();
  } finally {
    inFlightActions.delete(key);
    if (triggerEl) {
      delete triggerEl.dataset.busy;
      triggerEl.removeAttribute('aria-busy');
    }
    if (btn && btn.isConnected) {
      btn.disabled = prevDisabled;
    }
  }
}

export function isActionLocked(key: string): boolean {
  return inFlightActions.has(key);
}
