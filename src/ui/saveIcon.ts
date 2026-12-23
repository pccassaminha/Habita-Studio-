/**
 * Minimal crisp bookmark icon markup used across public project cards
 * (Studio Vitrine, preview modal, and Home catalog) so mobile users
 * can save any project directly into "Meus Projetos" with one tap.
 */
export function renderBookmarkIconSvg(saved: boolean): string {
  if (saved) {
    return `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true" class="shrink-0">
      <path d="M6 3.5A2.5 2.5 0 0 1 8.5 1h7A2.5 2.5 0 0 1 18 3.5v17.25a.75.75 0 0 1-1.18.61L12 18.02l-4.82 3.34A.75.75 0 0 1 6 20.75V3.5Zm9.53 5.28a.75.75 0 1 0-1.06-1.06l-3.22 3.22-1.22-1.22a.75.75 0 1 0-1.06 1.06l1.75 1.75a.75.75 0 0 0 1.06 0l3.75-3.75Z"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="shrink-0">
    <path d="M6.5 3.5A2 2 0 0 1 8.5 1.5h7a2 2 0 0 1 2 2v17.2a.5.5 0 0 1-.8.4L12 17.6l-4.7 3.5a.5.5 0 0 1-.8-.4V3.5Z"/>
  </svg>`;
}
