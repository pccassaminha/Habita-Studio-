/**
 * Creates a floating "↑ Topo" button bound to a scrollable container.
 * - Hidden when near the top of the container.
 * - Automatically hides while the user is actively scrolling.
 * - Smoothly appears once scrolling stops.
 */
export function createAutoHideScrollTopButton(scrollEl: HTMLElement): {
  button: HTMLButtonElement;
  setEnabled: (enabled: boolean) => void;
  dispose: () => void;
} {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', 'Voltar ao topo');
  button.innerHTML = `<span aria-hidden="true">↑</span><span>Topo</span>`;
  button.className =
    'pointer-events-none fixed bottom-[calc(1.1rem+env(safe-area-inset-bottom,0px))] right-4 sm:bottom-5 sm:right-5 z-40 inline-flex items-center gap-1.5 rounded-full border border-[#165B68]/20 bg-[#165B68] px-3.5 py-2.5 sm:px-4 text-xs font-semibold text-white shadow-[0_10px_28px_-6px_rgba(9,15,21,0.45)] opacity-0 translate-y-2 transition-all duration-200 hover:bg-[#0F434D] active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#165B68] normal-case';

  let enabled = true;
  let hideTimer: number | null = null;

  const hideNow = () => {
    button.classList.add('opacity-0', 'pointer-events-none', 'translate-y-2');
    button.classList.remove('opacity-100', 'pointer-events-auto', 'translate-y-0');
  };

  const showNow = () => {
    if (!enabled || scrollEl.scrollTop <= 220) {
      hideNow();
      return;
    }
    button.classList.remove('opacity-0', 'pointer-events-none', 'translate-y-2');
    button.classList.add('opacity-100', 'pointer-events-auto', 'translate-y-0');
  };

  const onScroll = () => {
    // Disappear while scrolling
    hideNow();
    if (hideTimer !== null) {
      window.clearTimeout(hideTimer);
    }
    if (!enabled || scrollEl.scrollTop <= 220) return;
    // Reappear once scrolling stops
    hideTimer = window.setTimeout(() => {
      showNow();
    }, 260);
  };

  const onClick = () => {
    hideNow();
    scrollEl.scrollTo({ top: 0, behavior: 'smooth' });
  };

  scrollEl.addEventListener('scroll', onScroll, { passive: true });
  button.addEventListener('click', onClick);

  return {
    button,
    setEnabled(next: boolean) {
      enabled = next;
      if (!enabled) {
        if (hideTimer !== null) {
          window.clearTimeout(hideTimer);
          hideTimer = null;
        }
        hideNow();
      } else if (scrollEl.scrollTop > 220) {
        showNow();
      }
    },
    dispose() {
      if (hideTimer !== null) {
        window.clearTimeout(hideTimer);
        hideTimer = null;
      }
      scrollEl.removeEventListener('scroll', onScroll);
      button.removeEventListener('click', onClick);
      button.remove();
    },
  };
}
