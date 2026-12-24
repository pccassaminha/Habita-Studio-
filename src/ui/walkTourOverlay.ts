import { getFloorName, type FloorPlanSpec } from '../logic/floorplan.ts';
import {
  buildWalkMinimapSvg,
  cycleWalkRoom,
  formatRoomMetricLabel,
  getWalkableRooms,
  type WalkViewerPose,
} from '../logic/walkTour.ts';

import type { BackgroundPreset } from '../logic/studioBackdrop.ts';

export type InteriorViewSubMode = 'walk' | 'interior' | 'top';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export interface WalkTourOverlayCallbacks {
  onSelectRoom: (roomId: string) => void;
  onSelectFloor: (floorIndex: number) => void;
  onChangeSubMode: (mode: InteriorViewSubMode) => void;
  onChangeBackground: (preset: BackgroundPreset) => void;
  onToggleDimensions: () => void;
  onZoomBy: (delta: number) => void;
  onOpenMaquette: () => void;
  onOpenFloorplan: () => void;
  onStepDirection: (right: number, forward: number) => void;
}

export interface WalkTourRenderState {
  spec: FloorPlanSpec;
  pose: WalkViewerPose;
  floorCount: number;
  subMode: InteriorViewSubMode;
  background: BackgroundPreset;
  showDimensions: boolean;
}

export interface WalkTourOverlayController {
  topBarEl: HTMLElement;
  minimapEl: HTMLElement;
  bottomBarEl: HTMLElement;
  setVisible: (visible: boolean) => void;
  update: (state: WalkTourRenderState) => void;
  updatePoseOnly: (state: WalkTourRenderState) => void;
}

export function createWalkTourOverlay(
  callbacks: WalkTourOverlayCallbacks,
): WalkTourOverlayController {
  let visible = false;
  let minimapOpen = typeof window !== 'undefined' ? window.innerWidth >= 640 : true;
  let dockCollapsed = false;
  let lastRoomKey = '';
  let lastFloorIndex = -1;
  let lastSpecTitle = '';
  let lastSubMode: InteriorViewSubMode = 'walk';
  let lastBackground: BackgroundPreset = 'padrao';
  let lastShowDims = false;
  let latestState: WalkTourRenderState | null = null;

  // Top floating bar positioned right under the single h-14 header
  const topBarEl = document.createElement('div');
  topBarEl.dataset.testid = 'walk-tour-topbar';
  topBarEl.className =
    'pointer-auto fixed inset-x-3 sm:inset-x-4 top-[4.2rem] z-30 flex flex-wrap items-center justify-between gap-2 hidden';

  // Floating clickable 2D SVG Mini-map (top-right, dynamically positioned below topBarEl)
  const minimapEl = document.createElement('div');
  minimapEl.dataset.testid = 'walk-tour-minimap';
  minimapEl.className =
    'pointer-auto fixed right-3 sm:right-4 top-[7.8rem] z-30 w-[164px] sm:w-[224px] rounded-xl border border-[#D4CFC4] bg-white p-2 shadow-lg hidden';

  // Bottom Interior Control & Room Navigator Dock
  const bottomBarEl = document.createElement('div');
  bottomBarEl.dataset.testid = 'walk-tour-bottombar';
  bottomBarEl.className =
    'pointer-auto fixed bottom-3 left-1/2 z-30 w-[min(980px,95vw)] -translate-x-1/2 hidden';

  const syncMinimapOffset = () => {
    if (!visible || !minimapOpen) return;
    const rect = topBarEl.getBoundingClientRect();
    if (rect.height > 0) {
      minimapEl.style.top = `${Math.round(rect.bottom + 8)}px`;
    }
  };

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => syncMinimapOffset());
    ro.observe(topBarEl);
  }
  window.addEventListener('resize', () => syncMinimapOffset());

  const syncVisibility = () => {
    topBarEl.classList.toggle('hidden', !visible);
    bottomBarEl.classList.toggle('hidden', !visible);
    minimapEl.classList.toggle('hidden', !(visible && minimapOpen));
    if (visible && minimapOpen) {
      window.requestAnimationFrame(syncMinimapOffset);
    }
  };

  const renderMinimap = (state: WalkTourRenderState) => {
    const floorLabel = getFloorName(state.pose.floorIndex);
    const svgMarkup = buildWalkMinimapSvg(state.spec, state.pose.floorIndex, state.pose, {
      width: 212,
      height: 158,
    });
    minimapEl.innerHTML = `
      <div class="mb-1 flex items-center justify-between gap-1 px-0.5">
        <span class="text-[10px] font-semibold uppercase tracking-wide text-[#165B68]">${escapeHtml(floorLabel)}</span>
        <button type="button" data-close-minimap aria-label="Fechar minimapa" class="rounded px-1.5 py-0.5 text-[10px] font-semibold text-[#5A6570] hover:bg-[#EFECE3] normal-case">Ocultar</button>
      </div>
      <div data-minimap-svg-host class="overflow-hidden rounded-lg border border-[#ECE7DC] bg-[#FAF8F3]">
        ${svgMarkup}
      </div>
      <p class="mt-1 text-center text-[10px] text-[#5B6671]">Toque num cômodo para entrar</p>
    `;

    minimapEl.querySelector('[data-close-minimap]')?.addEventListener('click', () => {
      minimapOpen = false;
      syncVisibility();
      if (latestState) renderTopBar(latestState);
    });

    minimapEl.querySelectorAll<SVGGElement>('[data-walk-map-room]').forEach((node) => {
      node.addEventListener('click', () => {
        const roomId = node.getAttribute('data-walk-map-room');
        if (roomId) callbacks.onSelectRoom(roomId);
      });
    });
  };

  const renderTopBar = (state: WalkTourRenderState) => {
    const floorRooms = getWalkableRooms(state.spec, state.pose.floorIndex);
    const currentRoom = state.pose.roomId
      ? floorRooms.find((r) => r.id === state.pose.roomId) ?? null
      : null;
    const floorName = getFloorName(state.pose.floorIndex);

    const badgeCode =
      state.subMode === 'walk' ? '360' : state.subMode === 'top' ? 'TOP' : '3D';
    const roomTitle =
      state.subMode === 'walk'
        ? (currentRoom ? currentRoom.name : 'Exterior / Circulação')
        : state.subMode === 'top'
          ? `Vista de Cima · ${floorName}`
          : `Corte Interior · ${floorName}`;
    const roomSub =
      state.subMode === 'walk' && currentRoom
        ? `${formatRoomMetricLabel(currentRoom)} · ${floorName}`
        : `${state.spec.plotWidth}×${state.spec.plotDepth} m · ${floorRooms.length} cômodos`;

    const floorButtons =
      state.floorCount > 1
        ? `<div class="inline-flex items-center gap-0.5 rounded-lg border border-[#D4CFC4] bg-white/95 p-0.5 shadow-sm" role="group" aria-label="Escolher piso">
            ${Array.from({ length: state.floorCount }, (_, idx) => {
              const active = state.pose.floorIndex === idx;
              return `<button type="button" data-walk-floor="${idx}" class="min-h-[30px] rounded-md px-2 py-0.5 text-[11px] font-semibold normal-case whitespace-nowrap ${
                active
                  ? 'bg-[#165B68] text-white'
                  : 'text-[#2A323B] hover:bg-[#EFECE3]'
              }">${escapeHtml(getFloorName(idx))}</button>`;
            }).join('')}
          </div>`
        : '';

    topBarEl.innerHTML = `
      <div class="flex min-w-0 items-center gap-2 rounded-xl border border-[#165B68]/35 bg-white px-2.5 sm:px-3 py-1.5 shadow-sm">
        <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#165B68] text-[10px] font-bold text-white" aria-hidden="true">${badgeCode}</div>
        <div class="min-w-0">
          <div data-walk-room-title class="truncate text-xs sm:text-sm font-bold text-[#1D232A]">${escapeHtml(roomTitle)}</div>
          <div data-walk-room-sub class="truncate font-mono-tech text-[10px] sm:text-[11px] text-[#55606B]">${escapeHtml(roomSub)}</div>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        ${floorButtons}
        <button type="button" data-toggle-minimap aria-pressed="${minimapOpen ? 'true' : 'false'}" class="min-h-[36px] rounded-lg border px-2.5 py-1 text-xs font-semibold shadow-sm normal-case whitespace-nowrap ${
          minimapOpen
            ? 'border-[#165B68] bg-[#EEF6F8] text-[#165B68]'
            : 'border-[#D4CFC4] bg-white text-[#2A323B] hover:bg-[#EFECE3]'
        }">${minimapOpen ? 'Mapa' : 'Mapa'}</button>
        <button type="button" data-walk-to-maquette class="inline-flex min-h-[36px] items-center rounded-lg border border-[#D4CFC4] bg-white px-2.5 py-1 text-xs font-semibold text-[#1D232A] shadow-sm hover:bg-[#EFECE3] normal-case whitespace-nowrap"><span class="sm:hidden">3D</span><span class="hidden sm:inline">Exterior 3D</span></button>
        <button type="button" data-walk-to-2d class="inline-flex min-h-[36px] items-center rounded-lg bg-[#1D232A] px-2.5 py-1 text-xs font-semibold text-white shadow-sm hover:bg-[#2E3843] normal-case whitespace-nowrap"><span class="sm:hidden">2D</span><span class="hidden sm:inline">Planta 2D</span></button>
      </div>
    `;
    window.requestAnimationFrame(syncMinimapOffset);

    topBarEl.querySelectorAll<HTMLButtonElement>('[data-walk-floor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number.parseInt(btn.dataset.walkFloor ?? '0', 10);
        if (!Number.isNaN(idx)) callbacks.onSelectFloor(idx);
      });
    });

    topBarEl.querySelector('[data-toggle-minimap]')?.addEventListener('click', () => {
      minimapOpen = !minimapOpen;
      syncVisibility();
      if (latestState) {
        renderTopBar(latestState);
        if (minimapOpen) renderMinimap(latestState);
      }
    });

    topBarEl.querySelector('[data-walk-to-maquette]')?.addEventListener('click', () => {
      callbacks.onOpenMaquette();
    });

    topBarEl.querySelector('[data-walk-to-2d]')?.addEventListener('click', () => {
      callbacks.onOpenFloorplan();
    });
  };

  const renderBottomBar = (state: WalkTourRenderState) => {
    const rooms = getWalkableRooms(state.spec, state.pose.floorIndex);
    const isWalk = state.subMode === 'walk';

    const modeTabsHtml = `
      <div class="inline-flex items-center gap-1 rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] p-0.5" role="group" aria-label="Modo de visualização interior">
        <button type="button" data-interior-mode="walk" class="min-h-[30px] rounded-md px-2.5 py-0.5 text-[11px] font-semibold normal-case whitespace-nowrap ${
          state.subMode === 'walk'
            ? 'bg-[#165B68] text-white'
            : 'text-[#2A323B] hover:bg-[#EFECE3]'
        }">Caminhar</button>
        <button type="button" data-interior-mode="interior" class="min-h-[30px] rounded-md px-2.5 py-0.5 text-[11px] font-semibold normal-case whitespace-nowrap ${
          state.subMode === 'interior'
            ? 'bg-[#C87D2B] text-white'
            : 'text-[#2A323B] hover:bg-[#EFECE3]'
        }">Corte 3D</button>
        <button type="button" data-interior-mode="top" class="min-h-[30px] rounded-md px-2.5 py-0.5 text-[11px] font-semibold normal-case whitespace-nowrap ${
          state.subMode === 'top'
            ? 'bg-[#1D232A] text-white'
            : 'text-[#2A323B] hover:bg-[#EFECE3]'
        }">De cima</button>
      </div>
    `;

    const secondaryControlsHtml = isWalk
      ? `
        <div class="flex items-center gap-1.5">
          <button type="button" data-tour-prev aria-label="Cômodo anterior" class="min-h-[32px] rounded-lg border border-[#D4CFC4] bg-white px-2.5 py-1 text-xs font-semibold text-[#1D232A] hover:bg-[#EFECE3] normal-case whitespace-nowrap">← Anterior</button>
          <button type="button" data-tour-next aria-label="Próximo cômodo" class="min-h-[32px] rounded-lg bg-[#165B68] px-3 py-1 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case whitespace-nowrap">Próximo →</button>
        </div>
      `
      : `
        <div class="flex items-center gap-1.5">
          <button type="button" data-interior-dims aria-pressed="${state.showDimensions ? 'true' : 'false'}" class="min-h-[32px] rounded-lg border px-2.5 py-1 text-xs font-semibold normal-case whitespace-nowrap ${
            state.showDimensions
              ? 'border-[#165B68] bg-[#165B68] text-white'
              : 'border-[#D4CFC4] bg-white text-[#2A323B] hover:bg-[#EFECE3]'
          }">${state.showDimensions ? 'Dimensões: ON' : 'Dimensões'}</button>
          <button type="button" data-interior-zoom-out aria-label="Afastar vista interior" class="min-h-[32px] min-w-[32px] rounded-lg border border-[#D4CFC4] bg-white text-sm font-bold text-[#2A323B] hover:bg-[#EFECE3]">−</button>
          <button type="button" data-interior-zoom-in aria-label="Aproximar vista interior" class="min-h-[32px] min-w-[32px] rounded-lg border border-[#D4CFC4] bg-white text-sm font-bold text-[#2A323B] hover:bg-[#EFECE3]">+</button>
        </div>
      `;

    const chipsHtml = rooms
      .map((r) => {
        const active = isWalk && r.id === state.pose.roomId;
        return `<button type="button" data-tour-room="${escapeHtml(r.id)}" class="min-h-[32px] shrink-0 rounded-lg border px-3 py-1 text-xs font-semibold normal-case whitespace-nowrap transition-colors ${
          active
            ? 'border-[#165B68] bg-[#165B68] text-white shadow-sm'
            : 'border-[#D4CFC4] bg-[#FAF8F3] text-[#1D232A] hover:bg-[#E7F2F4] hover:border-[#9BC2C9]'
        }">${escapeHtml(r.name)}</button>`;
      })
      .join('');

    const bgControlsHtml = `
      <div class="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-1.5 py-0.5" role="group" aria-label="Cor de fundo 3D">
        <span class="px-1 text-[10px] font-semibold text-[#5B6671] whitespace-nowrap">Fundo:</span>
        <button type="button" data-walk-bg="padrao" title="Fundo padrão do estúdio" class="inline-flex min-h-[24px] items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold normal-case whitespace-nowrap ${
          state.background === 'padrao' ? 'bg-[#165B68] text-white' : 'bg-white text-[#2A323B] hover:bg-[#EFECE3]'
        }">
          <span class="inline-block h-2 w-2 rounded-full border border-[#C6BEB0] bg-[#EDEAE2]"></span>
          Padrão
        </button>
        <button type="button" data-walk-bg="branco" title="Fundo branco" class="inline-flex min-h-[24px] items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold normal-case whitespace-nowrap ${
          state.background === 'branco' ? 'bg-[#165B68] text-white' : 'bg-white text-[#2A323B] hover:bg-[#EFECE3]'
        }">
          <span class="inline-block h-2 w-2 rounded-full border border-[#9AA4AE] bg-white"></span>
          Branco
        </button>
        <button type="button" data-walk-bg="preto" title="Fundo preto" class="inline-flex min-h-[24px] items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold normal-case whitespace-nowrap ${
          state.background === 'preto' ? 'bg-[#1D232A] text-white' : 'bg-white text-[#2A323B] hover:bg-[#EFECE3]'
        }">
          <span class="inline-block h-2 w-2 rounded-full border border-[#4B5563] bg-[#090B0E]"></span>
          Preto
        </button>
      </div>
    `;

    if (dockCollapsed) {
      bottomBarEl.innerHTML = `
        <div class="flex justify-center">
          <button type="button" data-toggle-walk-dock class="min-h-[40px] rounded-xl border border-[#165B68] bg-white px-4 py-2 text-xs font-semibold text-[#165B68] shadow-lg hover:bg-[#EEF6F8] normal-case whitespace-nowrap">
            ▴ Mostrar Controles e Cômodos
          </button>
        </div>
      `;
      bottomBarEl.querySelector('[data-toggle-walk-dock]')?.addEventListener('click', () => {
        dockCollapsed = false;
        if (latestState) renderBottomBar(latestState);
      });
      return;
    }

    bottomBarEl.innerHTML = `
      <div class="rounded-2xl border border-[#D4CFC4] bg-white px-3 py-2.5 sm:px-4 sm:py-3 shadow-xl space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-1.5">
            ${modeTabsHtml}
            <button type="button" data-toggle-walk-dock aria-label="Recolher barra de controles" class="min-h-[32px] rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-2 py-1 text-[11px] font-semibold text-[#4E5A65] hover:bg-[#EFECE3] normal-case whitespace-nowrap">▾ Ocultar</button>
          </div>
          <div class="dock-scroll-x flex items-center gap-1.5 pb-0.5">
            ${secondaryControlsHtml}
            ${bgControlsHtml}
          </div>
          <span class="hidden lg:inline text-[11px] text-[#5B6671]">${
            isWalk
              ? 'Arraste para olhar 360° · <strong>WASD</strong> / Joystick para andar'
              : '1 dedo gira · 2 dedos zoom/mover · clique num cômodo abaixo'
          }</span>
        </div>
        <div class="dock-scroll-x flex items-center gap-1.5 pb-0.5" role="group" aria-label="Cômodos disponíveis neste piso">
          ${chipsHtml || '<span class="text-xs text-[#606B76]">Nenhum cômodo disponível neste piso.</span>'}
        </div>
      </div>
    `;

    bottomBarEl.querySelector('[data-toggle-walk-dock]')?.addEventListener('click', () => {
      dockCollapsed = true;
      if (latestState) renderBottomBar(latestState);
    });

    bottomBarEl.querySelectorAll<HTMLButtonElement>('[data-walk-bg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextBg = btn.dataset.walkBg as BackgroundPreset;
        if (nextBg === 'padrao' || nextBg === 'branco' || nextBg === 'preto') {
          callbacks.onChangeBackground(nextBg);
        }
      });
    });

    bottomBarEl.querySelectorAll<HTMLButtonElement>('[data-interior-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.interiorMode as InteriorViewSubMode;
        if (nextMode === 'walk' || nextMode === 'interior' || nextMode === 'top') {
          callbacks.onChangeSubMode(nextMode);
        }
      });
    });

    bottomBarEl.querySelector('[data-interior-dims]')?.addEventListener('click', () => {
      callbacks.onToggleDimensions();
    });

    bottomBarEl.querySelector('[data-interior-zoom-out]')?.addEventListener('click', () => {
      callbacks.onZoomBy(-0.3);
    });

    bottomBarEl.querySelector('[data-interior-zoom-in]')?.addEventListener('click', () => {
      callbacks.onZoomBy(0.36);
    });

    bottomBarEl.querySelector('[data-tour-prev]')?.addEventListener('click', () => {
      const next = cycleWalkRoom(rooms, latestState?.pose.roomId ?? null, -1);
      if (next) callbacks.onSelectRoom(next.id);
    });

    bottomBarEl.querySelector('[data-tour-next]')?.addEventListener('click', () => {
      const next = cycleWalkRoom(rooms, latestState?.pose.roomId ?? null, 1);
      if (next) callbacks.onSelectRoom(next.id);
    });

    bottomBarEl.querySelectorAll<HTMLButtonElement>('[data-tour-room]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const roomId = btn.dataset.tourRoom;
        if (roomId) callbacks.onSelectRoom(roomId);
      });
    });
  };

  return {
    topBarEl,
    minimapEl,
    bottomBarEl,
    setVisible(nextVisible: boolean) {
      visible = nextVisible;
      syncVisibility();
    },
    update(state: WalkTourRenderState) {
      latestState = state;
      lastRoomKey = state.pose.roomId ?? '__none__';
      lastFloorIndex = state.pose.floorIndex;
      lastSpecTitle = state.spec.title;
      lastSubMode = state.subMode;
      lastBackground = state.background;
      lastShowDims = state.showDimensions;
      renderTopBar(state);
      renderBottomBar(state);
      if (minimapOpen) renderMinimap(state);
    },
    updatePoseOnly(state: WalkTourRenderState) {
      latestState = state;
      if (!visible) return;
      const roomKey = state.pose.roomId ?? '__none__';
      const changed =
        state.pose.floorIndex !== lastFloorIndex ||
        state.spec.title !== lastSpecTitle ||
        roomKey !== lastRoomKey ||
        state.subMode !== lastSubMode ||
        state.background !== lastBackground ||
        state.showDimensions !== lastShowDims;

      if (changed) {
        lastRoomKey = roomKey;
        lastFloorIndex = state.pose.floorIndex;
        lastSpecTitle = state.spec.title;
        lastSubMode = state.subMode;
        lastBackground = state.background;
        lastShowDims = state.showDimensions;
        renderTopBar(state);
        renderBottomBar(state);
      }

      if (minimapOpen) {
        const host = minimapEl.querySelector('[data-minimap-svg-host]');
        if (host) {
          host.innerHTML = buildWalkMinimapSvg(state.spec, state.pose.floorIndex, state.pose, {
            width: 212,
            height: 158,
          });
          host.querySelectorAll<SVGGElement>('[data-walk-map-room]').forEach((node) => {
            node.addEventListener('click', () => {
              const roomId = node.getAttribute('data-walk-map-room');
              if (roomId) callbacks.onSelectRoom(roomId);
            });
          });
        } else {
          renderMinimap(state);
        }
      }
    },
  };
}
