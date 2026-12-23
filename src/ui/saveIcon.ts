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

export function renderDownloadIconSvg(loading = false): string {
  if (loading) {
    return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" class="shrink-0 animate-spin">
      <circle cx="12" cy="12" r="9" stroke-opacity="0.25"/>
      <path d="M21 12a9 9 0 0 0-9-9" stroke-linecap="round"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="shrink-0">
    <path d="M12 3v12"/>
    <path d="m7 10 5 5 5-5"/>
    <path d="M5 20h14"/>
  </svg>`;
}

export function renderCube3DIconSvg(): string {
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="shrink-0">
    <path d="M12 2.5 3.5 7v10L12 21.5 20.5 17V7L12 2.5Z"/>
    <path d="M3.5 7 12 11.5 20.5 7"/>
    <path d="M12 11.5v10"/>
  </svg>`;
}
