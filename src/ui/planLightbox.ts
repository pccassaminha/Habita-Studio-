import DOMPurify from 'dompurify';

export interface PlanLightboxOptions {
  title: string;
  subtitle?: string;
  svgMarkup: string;
  showFurniture?: boolean;
  onToggleFurniture?: (nextShow: boolean) => string;
  stories?: number;
  activeFloorIndex?: number;
  onSelectFloor?: (floorIndex: number, showFurniture: boolean) => {
    svgMarkup: string;
    subtitle?: string;
  };
}

const SVG_SANITIZE_CONFIG = {
  USE_PROFILES: { svg: true },
  ADD_ATTR: [
    'data-layer-name',
    'data-editable-text',
    'data-room-id',
    'data-room-floor',
    'data-habita-svg',
    'data-opening-id',
    'data-furniture-id',
    'data-electrical-id',
    'data-electrical-mode',
    'data-element-kind',
    'pointer-events',
    'transform',
    'style',
  ],
};

function sanitizePlanSvg(rawSvg: string): string {
  return DOMPurify.sanitize(rawSvg, SVG_SANITIZE_CONFIG);
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function openPlanPreviewLightbox(options: PlanLightboxOptions): void {
  const existing = document.getElementById('habita-plan-lightbox');
  existing?.remove();

  const overlay = document.createElement('div');
  overlay.id = 'habita-plan-lightbox';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', `Pré-visualizar ${options.title}`);
  overlay.className =
    'fixed inset-0 flex flex-col bg-[#12161B]/95 text-white select-none pointer-auto';
  overlay.style.zIndex = '2147483647';

  let showFurniture = Boolean(options.showFurniture);
  let activeFloor = Math.max(0, options.activeFloorIndex ?? 0);
  const totalStories = Math.max(1, options.stories ?? 1);
  const canSwitchFloor = totalStories > 1 && typeof options.onSelectFloor === 'function';
  const canToggleFurniture =
    typeof options.onToggleFurniture === 'function' || typeof options.onSelectFloor === 'function';
  const floorLabel = (fi: number) => (fi <= 0 ? 'Térreo' : `${fi}º Andar`);

  overlay.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#181E25] px-3 py-2.5 sm:px-5">
      <div class="min-w-0">
        <div class="font-display text-sm sm:text-base font-bold text-white truncate">${escapeHtml(options.title)}</div>
        ${
          options.subtitle
            ? `<div data-lb-subtitle class="font-mono-tech text-[10px] sm:text-[11px] text-[#B8C4CE] truncate">${escapeHtml(options.subtitle)}</div>`
            : `<div data-lb-subtitle class="hidden font-mono-tech text-[10px] sm:text-[11px] text-[#B8C4CE] truncate"></div>`
        }
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        ${
          canToggleFurniture
            ? `<button type="button" data-lb-furn class="min-h-[36px] rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20 normal-case whitespace-nowrap">
                ${showFurniture ? 'Sem Móveis' : 'Com Móveis'}
              </button>`
            : ''
        }
        <button type="button" data-lb-close class="min-h-[36px] rounded-lg bg-white px-3.5 py-1 text-xs font-bold text-[#1D232A] hover:bg-[#EFECE3] normal-case whitespace-nowrap">
          Fechar
        </button>
      </div>
      ${
        canSwitchFloor
          ? `<div data-lb-floor-bar class="w-full flex items-center gap-1.5 overflow-x-auto pt-1">
              ${Array.from({ length: totalStories }, (_, fi) => {
                const active = fi === activeFloor;
                return `<button type="button" data-lb-floor="${fi}" class="min-h-[32px] shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold normal-case whitespace-nowrap ${
                  active
                    ? 'bg-[#165B68] text-white'
                    : 'border border-white/20 bg-white/10 text-white/85 hover:bg-white/20'
                }">${floorLabel(fi)}</button>`;
              }).join('')}
            </div>`
          : ''
      }
    </div>

    <div
      data-lb-viewport
      class="relative flex-1 overflow-hidden bg-[#ECE8DF] cursor-grab active:cursor-grabbing"
      style="touch-action: none;"
    >
      <div
        data-lb-canvas
        class="flex h-full w-full items-center justify-center p-3 sm:p-6 origin-center will-change-transform"
      >
        <div
          data-lb-svg-host
          class="flex h-full w-full items-center justify-center [&_svg]:max-h-full [&_svg]:max-w-full [&_svg]:h-auto [&_svg]:w-auto [&_svg]:rounded-lg [&_svg]:bg-white [&_svg]:shadow-2xl"
        ></div>
      </div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#181E25] px-3 py-2.5 sm:px-5 pb-[calc(env(safe-area-inset-bottom,0px)+10px)]">
      <span class="hidden sm:inline text-[11px] text-[#B8C4CE]">
        Use a roda do mouse, dois dedos ou os botões para aproximar até 500% · arraste para explorar cada cómodo.
      </span>
      <span class="sm:hidden text-[10px] text-[#B8C4CE]">
        Pinça com 2 dedos ou toque duplo para zoom · arraste para mover
      </span>
      <div class="flex items-center gap-1.5 ml-auto">
        <button type="button" data-lb-zoom-out aria-label="Diminuir zoom" class="min-h-[38px] min-w-[38px] rounded-lg border border-white/20 bg-white/10 px-2.5 text-base font-bold text-white hover:bg-white/20">−</button>
        <span data-lb-zoom-label class="min-w-[54px] text-center font-mono-tech text-xs font-semibold text-white tabular-nums">100%</span>
        <button type="button" data-lb-zoom-in aria-label="Aumentar zoom" class="min-h-[38px] min-w-[38px] rounded-lg border border-white/20 bg-white/10 px-2.5 text-base font-bold text-white hover:bg-white/20">+</button>
        <button type="button" data-lb-reset class="min-h-[38px] rounded-lg border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20 normal-case whitespace-nowrap">Ajustar</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  const prevOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';

  const viewport = overlay.querySelector('[data-lb-viewport]') as HTMLElement;
  const canvas = overlay.querySelector('[data-lb-canvas]') as HTMLElement;
  const svgHost = overlay.querySelector('[data-lb-svg-host]') as HTMLElement;
  const zoomLabel = overlay.querySelector('[data-lb-zoom-label]') as HTMLElement;
  const subtitleEl = overlay.querySelector('[data-lb-subtitle]') as HTMLElement | null;
  const furnBtn = overlay.querySelector('[data-lb-furn]') as HTMLButtonElement | null;

  const mountSvgMarkup = (raw: string) => {
    svgHost.innerHTML = sanitizePlanSvg(raw);
    const svg = svgHost.querySelector('svg');
    if (svg) {
      svg.style.display = 'block';
      svg.style.pointerEvents = 'none';
    }
  };
  mountSvgMarkup(options.svgMarkup);

  const MIN_SCALE = 1;
  const MAX_SCALE = 5;
  let scale = 1;
  let tx = 0;
  let ty = 0;

  const clampPan = () => {
    if (scale <= 1.01) {
      tx = 0;
      ty = 0;
      return;
    }
    const rect = viewport.getBoundingClientRect();
    const maxX = (rect.width * (scale - 1)) * 0.65 + 80;
    const maxY = (rect.height * (scale - 1)) * 0.65 + 80;
    tx = Math.max(-maxX, Math.min(maxX, tx));
    ty = Math.max(-maxY, Math.min(maxY, ty));
  };

  const applyTransform = () => {
    clampPan();
    canvas.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
    zoomLabel.textContent = `${Math.round(scale * 100)}%`;
  };

  const zoomAtPoint = (nextScaleRaw: number, clientX: number, clientY: number) => {
    const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, nextScaleRaw));
    if (Math.abs(nextScale - scale) < 0.001) return;

    const rect = viewport.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const px = clientX - cx;
    const py = clientY - cy;

    const ratio = nextScale / scale;
    tx = px - (px - tx) * ratio;
    ty = py - (py - ty) * ratio;
    scale = nextScale;
    applyTransform();
  };

  const zoomCenter = (factor: number) => {
    const rect = viewport.getBoundingClientRect();
    zoomAtPoint(scale * factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
  };

  const resetView = () => {
    scale = 1;
    tx = 0;
    ty = 0;
    applyTransform();
  };

  // Multi-touch pinch + 1-finger/mouse pan tracking
  const pointers = new Map<number, { x: number; y: number }>();
  let pinchStartDist = 0;
  let pinchStartScale = 1;
  let lastTapTime = 0;
  let lastTapX = 0;
  let lastTapY = 0;
  let movedDuringPointer = false;

  const getPinchMetrics = () => {
    const pts = Array.from(pointers.values());
    const dx = pts[1].x - pts[0].x;
    const dy = pts[1].y - pts[0].y;
    return {
      dist: Math.hypot(dx, dy),
      midX: (pts[0].x + pts[1].x) / 2,
      midY: (pts[0].y + pts[1].y) / 2,
    };
  };

  const onPointerDown = (e: PointerEvent) => {
    e.preventDefault();
    viewport.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    movedDuringPointer = false;

    if (pointers.size === 2) {
      const m = getPinchMetrics();
      pinchStartDist = Math.max(10, m.dist);
      pinchStartScale = scale;
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    if (Math.hypot(dx, dy) > 3) movedDuringPointer = true;

    if (pointers.size === 1) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (scale > 1.01) {
        tx += dx;
        ty += dy;
        applyTransform();
      }
    } else if (pointers.size === 2) {
      const prevM = getPinchMetrics();
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const nextM = getPinchMetrics();
      tx += nextM.midX - prevM.midX;
      ty += nextM.midY - prevM.midY;
      const desired = pinchStartScale * (nextM.dist / Math.max(10, pinchStartDist));
      zoomAtPoint(desired, nextM.midX, nextM.midY);
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    const wasSingle = pointers.size === 1;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) {
      pinchStartDist = 0;
    }

    // Quick double-tap / double-click zoom toggle
    if (wasSingle && !movedDuringPointer) {
      const now = Date.now();
      if (now - lastTapTime < 300 && Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) < 40) {
        lastTapTime = 0;
        if (scale > 1.4) {
          resetView();
        } else {
          zoomAtPoint(2.6, e.clientX, e.clientY);
        }
      } else {
        lastTapTime = now;
        lastTapX = e.clientX;
        lastTapY = e.clientY;
      }
    }
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    zoomAtPoint(scale * factor, e.clientX, e.clientY);
  };

  const cleanup = () => {
    document.body.style.overflow = prevOverflow;
    window.removeEventListener('keydown', onKeyDown);
    overlay.remove();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (typeof e.key !== 'string') return;
    if (e.key === 'Escape') {
      cleanup();
    } else if (e.key === '+' || e.key === '=') {
      zoomCenter(1.25);
    } else if (e.key === '-' || e.key === '_') {
      zoomCenter(1 / 1.25);
    } else if (e.key === '0') {
      resetView();
    }
  };

  viewport.addEventListener('pointerdown', onPointerDown);
  viewport.addEventListener('pointermove', onPointerMove);
  viewport.addEventListener('pointerup', onPointerUp);
  viewport.addEventListener('pointercancel', onPointerUp);
  viewport.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKeyDown);

  overlay.querySelector('[data-lb-close]')?.addEventListener('click', cleanup);
  overlay.querySelector('[data-lb-zoom-in]')?.addEventListener('click', () => zoomCenter(1.3));
  overlay.querySelector('[data-lb-zoom-out]')?.addEventListener('click', () => zoomCenter(1 / 1.3));
  overlay.querySelector('[data-lb-reset]')?.addEventListener('click', resetView);

  furnBtn?.addEventListener('click', () => {
    showFurniture = !showFurniture;
    furnBtn.textContent = showFurniture ? 'Sem Móveis' : 'Com Móveis';
    if (options.onSelectFloor) {
      const updated = options.onSelectFloor(activeFloor, showFurniture);
      mountSvgMarkup(updated.svgMarkup);
      if (subtitleEl && updated.subtitle) {
        subtitleEl.textContent = updated.subtitle;
        subtitleEl.classList.remove('hidden');
      }
      return;
    }
    if (!options.onToggleFurniture) return;
    const updatedSvg = options.onToggleFurniture(showFurniture);
    mountSvgMarkup(updatedSvg);
  });

  overlay.querySelectorAll<HTMLButtonElement>('[data-lb-floor]').forEach((fBtn) => {
    fBtn.addEventListener('click', () => {
      if (!options.onSelectFloor) return;
      activeFloor = Number.parseInt(fBtn.dataset.lbFloor ?? '0', 10) || 0;
      const updated = options.onSelectFloor(activeFloor, showFurniture);
      mountSvgMarkup(updated.svgMarkup);
      if (subtitleEl && updated.subtitle) {
        subtitleEl.textContent = updated.subtitle;
        subtitleEl.classList.remove('hidden');
      }
      overlay.querySelectorAll<HTMLButtonElement>('[data-lb-floor]').forEach((b) => {
        const isSel = Number.parseInt(b.dataset.lbFloor ?? '0', 10) === activeFloor;
        b.className = `min-h-[32px] shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold normal-case whitespace-nowrap ${
          isSel
            ? 'bg-[#165B68] text-white'
            : 'border border-white/20 bg-white/10 text-white/85 hover:bg-white/20'
        }`;
      });
    });
  });

  applyTransform();
}
