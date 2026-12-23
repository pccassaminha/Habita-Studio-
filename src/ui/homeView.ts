import DOMPurify from 'dompurify';
import {
  ARCHITECTURAL_STYLE_PALETTES,
  BUILDING_TYPE_LABELS,
  FLOORPLAN_PRESETS,
  PLAN_PRICES_KZ,
  buildEditableLayeredSvg,
  estimateConstructionCost,
  formatKwanza,
  getFloorName,
  getStoryLabel,
  type ArchitecturalStyle,
} from '../logic/floorplan.ts';
import type { AccessGate } from '../logic/validation.ts';
import { IsoPreviewCanvas } from './isoPreviewCanvas.ts';
import {
  DEFAULT_PROJECT_TEMPLATES,
  getFeaturedHomeTemplates,
  instantiateProjectTemplate,
  type CatalogProjectTemplate,
} from '../logic/projectCatalog.ts';
import { createAutoHideScrollTopButton } from './scrollTopButton.ts';
import { renderBookmarkIconSvg } from './saveIcon.ts';
import heroArchBackdrop from '../assets/images/hero_arch_backdrop_1797993845722.jpg';
import interiorDesignShowcase from '../assets/images/interior_design_showcase_1798018798304.jpg';

export type HomeDemoPresetKey =
  | 'casa_terrea'
  | 'sobrado_moderno'
  | 'igreja_templo'
  | 'escritorio_corp'
  | 'loja_comercial';

export interface HomeViewCallbacks {
  onOpenUserArea: (
    subTab?: 'maquette' | 'floorplan' | 'interiores' | 'drive' | 'account',
    presetKey?: HomeDemoPresetKey,
    template?: CatalogProjectTemplate,
  ) => void;
  onOpenAuthModal: (mode: 'login' | 'register') => void;
  onOpenPaymentsPage: () => void;
  onOpenCompleteProfile: () => void;
  onSaveTemplate?: (tpl: CatalogProjectTemplate) => Promise<boolean> | boolean;
}

export function createHomeView(callbacks: HomeViewCallbacks): {
  element: HTMLElement;
  setAccessGate: (gate: AccessGate) => void;
  setPlanPriceKz: (priceKz: number) => void;
  setSavedTemplateIds: (ids: string[]) => void;
} {
  const wrapper = document.createElement('section');
  wrapper.className =
    'pointer-auto fixed inset-x-0 top-14 bottom-0 z-30 overflow-y-auto overflow-x-hidden bg-[#F6F4EF] text-[#1D232A]';
  wrapper.setAttribute('aria-label', 'Página Inicial do Habita Studio');

  let accessGate: AccessGate = 'guest';
  let planPriceKz: number = PLAN_PRICES_KZ.acessoCompleto;
  let activePreset: HomeDemoPresetKey = 'casa_terrea';
  let activeStyle: ArchitecturalStyle = 'livre';
  let stageMode: '3d' | '2d' = '3d';
  let activeFloorIndex = 0;
  let showFurnitureLayer = false;
  let isoPreview: IsoPreviewCanvas | null = null;
  let savedTemplateIds = new Set<string>();
  const savingTemplateIds = new Set<string>();
  let refreshCatalogFn: (() => void) | null = null;

  const featuredPreviewCache = new Map<string, { svg: string; areaM2: number }>();

  const getFeaturedPreview = (tpl: CatalogProjectTemplate): { svg: string; areaM2: number } => {
    const cached = featuredPreviewCache.get(tpl.id);
    if (cached) return cached;
    const spec = instantiateProjectTemplate(tpl);
    const cost = estimateConstructionCost(spec);
    const rawSvg = buildEditableLayeredSvg(spec, 0);
    const cleanSvg = DOMPurify.sanitize(rawSvg, {
      USE_PROFILES: { svg: true, svgFilters: true },
      ADD_ATTR: [
        'data-habita-svg',
        'data-layer-name',
        'data-editable-text',
        'data-room-id',
        'data-room-floor',
      ],
    });
    const entry = { svg: cleanSvg, areaM2: cost.areaM2 };
    featuredPreviewCache.set(tpl.id, entry);
    return entry;
  };

  const canEnterStudio = () => accessGate === 'approved' || accessGate === 'admin';

  const handleRestrictedAction = (
    subTab: 'maquette' | 'floorplan' | 'interiores' = 'maquette',
    template?: CatalogProjectTemplate,
    useDemoPreset = false,
  ) => {
    if (canEnterStudio()) {
      callbacks.onOpenUserArea(
        subTab,
        template || !useDemoPreset ? undefined : activePreset,
        template,
      );
      return;
    }
    if (accessGate === 'needs_profile') {
      callbacks.onOpenCompleteProfile();
      return;
    }
    if (accessGate === 'pending_payment') {
      callbacks.onOpenPaymentsPage();
      return;
    }
    callbacks.onOpenAuthModal('register');
  };

  const getStyledDemoSpec = () => {
    const base = FLOORPLAN_PRESETS[activePreset] ?? FLOORPLAN_PRESETS.casa_terrea;
    if (base.buildingType === 'igreja') return base;
    const palette = ARCHITECTURAL_STYLE_PALETTES[activeStyle];
    return {
      ...base,
      architecturalStyle: activeStyle,
      wallColor: palette.wallColor,
      roofColor: palette.roofColor,
      accentColor: palette.accentColor,
    };
  };

  const updateShowcase = () => {
    const spec = getStyledDemoSpec();
    const cost = estimateConstructionCost(spec);
    const stage3d = wrapper.querySelector('[data-home-3d-stage]') as HTMLElement | null;
    const stage2d = wrapper.querySelector('[data-home-svg-stage]') as HTMLElement | null;
    const metaEl = wrapper.querySelector('[data-home-demo-meta]') as HTMLElement | null;
    const controls3d = wrapper.querySelector('[data-home-3d-controls]') as HTMLElement | null;
    const controls2d = wrapper.querySelector('[data-home-2d-controls]') as HTMLElement | null;
    const toggleFurnBtn = wrapper.querySelector('[data-home-toggle-furn]') as HTMLButtonElement | null;
    const cutawayBtn = wrapper.querySelector('[data-home-iso-cutaway]') as HTMLButtonElement | null;

    if (stage3d && stage2d) {
      stage3d.classList.toggle('hidden', stageMode !== '3d');
      stage2d.classList.toggle('hidden', stageMode !== '2d');
    }
    if (controls3d && controls2d) {
      controls3d.classList.toggle('hidden', stageMode !== '3d');
      controls2d.classList.toggle('hidden', stageMode !== '2d');
    }

    if (stageMode === '3d' && stage3d) {
      if (!isoPreview) {
        isoPreview = new IsoPreviewCanvas(stage3d, spec);
      } else {
        isoPreview.setSpec(spec);
        isoPreview.resize();
        isoPreview.draw();
      }
      if (cutawayBtn) {
        cutawayBtn.textContent = isoPreview.isCutaway() ? 'Por fora' : 'Por dentro';
      }
      const modeNow = isoPreview.getViewMode();
      wrapper.querySelectorAll<HTMLButtonElement>('[data-home-view-mode]').forEach((btn) => {
        const isSelected = btn.dataset.homeViewMode === modeNow;
        btn.className = isSelected
          ? 'min-h-[34px] rounded-lg bg-[#165B68] px-2.5 py-1 text-[11px] font-semibold text-white normal-case whitespace-nowrap'
          : 'min-h-[34px] rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-2.5 py-1 text-[11px] font-medium text-[#2E3740] hover:bg-[#ECE8DF] normal-case whitespace-nowrap';
      });
    }

    if (stageMode === '2d' && stage2d) {
      activeFloorIndex = Math.max(0, Math.min(spec.stories - 1, activeFloorIndex));
      const rawSvg = buildEditableLayeredSvg(spec, activeFloorIndex);
      const cleanSvg = DOMPurify.sanitize(rawSvg, {
        USE_PROFILES: { svg: true, svgFilters: true },
        ADD_ATTR: [
          'data-habita-svg',
          'data-layer-name',
          'data-editable-text',
          'data-room-id',
          'data-room-floor',
        ],
      });
      stage2d.innerHTML = cleanSvg;
      const furnLayer = stage2d.querySelector('#layer-mobiliario') as SVGGElement | null;
      if (furnLayer) {
        furnLayer.style.display = showFurnitureLayer ? '' : 'none';
      }
      if (toggleFurnBtn) {
        toggleFurnBtn.textContent = showFurnitureLayer ? 'Ocultar mobiliário' : 'Mostrar mobiliário';
      }
      const floorTabsHost = wrapper.querySelector('[data-home-floor-tabs]') as HTMLElement | null;
      if (floorTabsHost) {
        if (spec.stories > 1) {
          floorTabsHost.classList.remove('hidden');
          floorTabsHost.innerHTML = Array.from({ length: spec.stories }, (_, fi) => {
            const sel = fi === activeFloorIndex;
            return `<button type="button" data-home-floor-idx="${fi}" class="min-h-[28px] shrink-0 rounded-md px-2.5 py-0.5 text-[11px] font-semibold normal-case whitespace-nowrap ${sel ? 'bg-[#165B68] text-white' : 'border border-[#D4CFC4] bg-[#FAF8F3] text-[#4E5A65] hover:bg-[#ECE8DF]'}">${getFloorName(fi)}</button>`;
          }).join('');
          floorTabsHost.querySelectorAll<HTMLButtonElement>('[data-home-floor-idx]').forEach((fbtn) => {
            fbtn.addEventListener('click', () => {
              activeFloorIndex = Number.parseInt(fbtn.dataset.homeFloorIdx ?? '0', 10) || 0;
              updateShowcase();
            });
          });
        } else {
          floorTabsHost.classList.add('hidden');
          floorTabsHost.innerHTML = '';
        }
      }
    }

    if (metaEl) {
      metaEl.textContent = `${BUILDING_TYPE_LABELS[spec.buildingType]} · ${spec.plotWidth}×${spec.plotDepth}m · ${getStoryLabel(spec.stories)} · ${cost.areaM2} m²`;
    }

    wrapper.querySelectorAll<HTMLButtonElement>('[data-home-preset]').forEach((btn) => {
      const isSelected = btn.dataset.homePreset === activePreset;
      btn.className = isSelected
        ? 'rounded-lg bg-[#165B68] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap normal-case transition-colors'
        : 'rounded-lg bg-[#F1EEE7] px-3 py-1.5 text-xs font-medium text-[#4E5A65] hover:bg-[#E7E2D8] whitespace-nowrap normal-case transition-colors';
    });

    const styleBar = wrapper.querySelector('[data-home-style-bar]') as HTMLElement | null;
    if (styleBar) {
      styleBar.classList.toggle('hidden', spec.buildingType === 'igreja');
    }

    wrapper.querySelectorAll<HTMLButtonElement>('[data-home-style]').forEach((btn) => {
      const isSelected = btn.dataset.homeStyle === activeStyle;
      btn.className = isSelected
        ? 'min-h-[30px] rounded-md bg-[#1D232A] px-2.5 py-1 text-[11px] font-semibold text-white whitespace-nowrap normal-case transition-colors'
        : 'min-h-[30px] rounded-md border border-[#DED9CF] bg-[#FAF8F3] px-2.5 py-1 text-[11px] font-medium text-[#4E5A65] hover:bg-[#ECE8DF] whitespace-nowrap normal-case transition-colors';
    });

    wrapper.querySelectorAll<HTMLButtonElement>('[data-home-stage-mode]').forEach((btn) => {
      const isSelected = btn.dataset.homeStageMode === stageMode;
      btn.className = isSelected
        ? 'rounded-md bg-white px-3 py-1 text-xs font-semibold text-[#1D232A] normal-case whitespace-nowrap'
        : 'rounded-md px-3 py-1 text-xs font-medium text-[#55606B] hover:text-[#1D232A] normal-case whitespace-nowrap';
    });
  };

  const renderPrimaryCtaMarkup = (lowTicket: string) => {
    if (accessGate === 'approved' || accessGate === 'admin') {
      return `
        <button
          type="button"
          data-home-primary-cta
          class="min-h-[46px] w-full sm:w-auto rounded-xl bg-[#165B68] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0F434D] normal-case transition-colors text-center whitespace-nowrap"
        >
          Abrir Meu Estúdio
        </button>
      `;
    }
    if (accessGate === 'pending_payment') {
      return `
        <button
          type="button"
          data-home-primary-cta
          class="min-h-[46px] w-full sm:w-auto rounded-xl bg-[#165B68] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0F434D] normal-case transition-colors text-center whitespace-nowrap"
        >
          Continuar para Pagamento
        </button>
      `;
    }
    if (accessGate === 'needs_profile') {
      return `
        <button
          type="button"
          data-home-primary-cta
          class="min-h-[46px] w-full sm:w-auto rounded-xl bg-[#165B68] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0F434D] normal-case transition-colors text-center whitespace-nowrap"
        >
          Completar Cadastro
        </button>
      `;
    }
    return '';
  };

  const render = () => {
    isoPreview?.dispose();
    isoPreview = null;

    const lowTicket = formatKwanza(planPriceKz);
    const editLabel = canEnterStudio() ? 'Editar em 2D' : 'Personalizar este projeto';
    const xrLabel = canEnterStudio() ? 'Abrir em XR 3D' : 'Criar conta para salvar';

    const primaryCtaHtml = renderPrimaryCtaMarkup(lowTicket).trim();

    wrapper.innerHTML = `
      <!-- Full-bleed High-Contrast Architectural Hero Band -->
      <div class="relative overflow-hidden bg-[#0B1117]">
        <img
          src="${heroArchBackdrop}"
          alt="Residência moderna de dois andares iluminada ao entardecer"
          referrerpolicy="no-referrer"
          class="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
        <!-- Measured dark contrast scrims so every letter remains ultra-crisp -->
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 bg-[#0B1117]/55 lg:bg-transparent"
        ></div>
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#090F15]/92 via-[#0C151E]/82 to-[#090F15]/48"
        ></div>
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090F15]/85 via-transparent to-[#090F15]/55"
        ></div>

        <div class="relative z-10 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10 md:px-10 md:py-14">
          <!-- Hero + Live 3D / 2D Interactive Project Showcase -->
          <div class="grid gap-5 sm:gap-6 lg:gap-9 lg:grid-cols-12 lg:items-center min-w-0">
            <div class="lg:col-span-5 min-w-0 space-y-3 sm:space-y-4">
              <h1
                class="font-display text-[1.55rem] sm:text-4xl md:text-[2.65rem] font-bold leading-[1.12] tracking-tight text-white break-words"
                style="text-wrap: balance; text-shadow: 0 2px 18px rgba(0, 0, 0, 0.35);"
              >
                Plantas prontas para construir — ou crie a sua sob medida.
              </h1>

              <p class="text-[13px] sm:text-[15px] leading-relaxed text-[#E4EBF2]">
                <strong class="font-semibold text-white">Esqueça pacotes de PDFs fixos que não servem no seu terreno.</strong> Escolha entre <strong class="font-semibold text-white">${DEFAULT_PROJECT_TEMPLATES.length} projetos prontos (T0 a T4, anexos, lojas e mais)</strong> ou personalize tudo: <strong class="font-semibold text-white">medidas exatas do lote, sala aberta ou corredor, varanda, garagem, até 10 pisos</strong>, estilos <strong class="font-semibold text-white">África do Sul, Brasil, Dubai, Americano e Europeu</strong> e <strong class="font-semibold text-white">PDF A3 oficial com o seu nome</strong>.
              </p>

              ${
                primaryCtaHtml
                  ? `<div class="grid grid-cols-1 sm:flex sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">${primaryCtaHtml}</div>`
                  : ''
              }
            </div>

            <!-- Interactive 3D & 2D Architectural Demo Preview -->
            <div class="lg:col-span-7 min-w-0 max-w-full">
              <div class="w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-white/20 bg-white p-3 sm:p-5 space-y-3 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.62)]">
                <div class="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 min-w-0">
                  <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full pb-0.5 sm:pb-0 sm:flex-wrap" role="tablist" aria-label="Tipos de projeto de demonstração">
                    <button type="button" data-home-preset="casa_terrea">Casa</button>
                    <button type="button" data-home-preset="sobrado_moderno">Vários Andares</button>
                    <button type="button" data-home-preset="escritorio_corp">Escritório</button>
                    <button type="button" data-home-preset="loja_comercial">Loja</button>
                    <button type="button" data-home-preset="igreja_templo">Igreja</button>
                  </div>

                  <div class="inline-flex self-start sm:self-auto items-center gap-1 rounded-lg bg-[#F1EEE7] p-1 shrink-0" role="tablist" aria-label="Alternar vista 3D e 2D">
                    <button type="button" data-home-stage-mode="3d">Projeto 3D</button>
                    <button type="button" data-home-stage-mode="2d">Planta 2D</button>
                  </div>
                </div>

                <div data-home-style-bar class="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full pb-0.5" role="group" aria-label="Estilos de arquitetura da maquete 3D">
                  <span class="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-[#6A7580] mr-0.5">Estilo:</span>
                  <button type="button" data-home-style="livre">Moderno</button>
                  <button type="button" data-home-style="africa_sul">África do Sul</button>
                  <button type="button" data-home-style="brasil">Brasil</button>
                  <button type="button" data-home-style="dubai">Dubai</button>
                  <button type="button" data-home-style="americano">Americano</button>
                  <button type="button" data-home-style="europeu">Europeu</button>
                  <button type="button" data-home-style="tropical">Tropical</button>
                  <button type="button" data-home-style="mediterraneo">Mediterrâneo</button>
                  <button type="button" data-home-style="japones">Japonês</button>
                  <button type="button" data-home-style="chines">Chinês</button>
                </div>

                <div class="relative w-full min-w-0 overflow-hidden rounded-xl border border-[#ECE7DC]">
                  <div
                    data-home-3d-stage
                    class="h-[230px] sm:h-[340px] w-full bg-[#EAF0F2]"
                    aria-label="Demonstração interativa do projeto em 3D"
                  ></div>

                  <div
                    data-home-svg-stage
                    class="hidden w-full bg-[#FAF8F3] p-2 sm:p-2.5 [&_svg]:w-full [&_svg]:h-auto"
                    aria-label="Demonstração interativa da planta baixa em 2D"
                  ></div>
                </div>

                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 pt-0.5 min-w-0">
                  <div class="space-y-1.5 min-w-0">
                    <div data-home-demo-meta class="font-mono-tech text-[10px] sm:text-[11px] text-[#4E5A65] tabular-nums truncate"></div>
                    <div data-home-3d-controls class="flex flex-wrap items-center gap-1.5">
                      <button type="button" data-home-view-mode="exterior">Por fora</button>
                      <button type="button" data-home-view-mode="interior">Por dentro</button>
                      <button type="button" data-home-view-mode="top">De cima</button>
                      <button
                        type="button"
                        data-home-iso-zoom-out
                        aria-label="Afastar maquete 3D"
                        class="min-h-[34px] min-w-[34px] shrink-0 rounded-lg border border-[#D4CFC4] bg-white px-2 text-sm font-bold text-[#2E3740] hover:bg-[#ECE8DF]"
                      >
                        −
                      </button>
                      <button
                        type="button"
                        data-home-iso-zoom-in
                        aria-label="Aproximar maquete 3D"
                        class="min-h-[34px] min-w-[34px] shrink-0 rounded-lg border border-[#D4CFC4] bg-white px-2 text-sm font-bold text-[#2E3740] hover:bg-[#ECE8DF]"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        data-home-iso-rotate
                        class="min-h-[34px] shrink-0 rounded-lg border border-[#D4CFC4] bg-white px-2.5 text-[11px] font-medium text-[#2E3740] hover:bg-[#ECE8DF] normal-case whitespace-nowrap"
                      >
                        Girar
                      </button>
                    </div>
                    <div data-home-2d-controls class="hidden flex flex-wrap items-center gap-2.5">
                      <div data-home-floor-tabs class="hidden flex items-center gap-1 overflow-x-auto no-scrollbar"></div>
                      <button
                        type="button"
                        data-home-toggle-furn
                        class="text-xs font-medium text-[#165B68] hover:underline normal-case whitespace-nowrap"
                      >
                        Mostrar mobiliário
                      </button>
                    </div>
                  </div>

                  <div class="grid grid-cols-1 sm:flex items-center gap-2 shrink-0 w-full sm:w-auto">
                    <button
                      type="button"
                      data-home-edit-demo
                      class="min-h-[42px] w-full sm:w-auto rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3.5 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#ECE8DF] normal-case text-center"
                    >
                      ${editLabel}
                    </button>
                    <button
                      type="button"
                      data-home-3d-demo
                      class="min-h-[42px] w-full sm:w-auto rounded-lg bg-[#1D232A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2F3944] normal-case text-center"
                    >
                      ${xrLabel}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <!-- End Hero Band -->

      <div class="relative z-10 bg-[#F6F4EF] overflow-x-hidden">
        <div class="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 md:px-10 md:py-14 space-y-10 md:space-y-14">
          <!-- Curated International Highlights (3 diverse cards with live 2D floorplan previews) -->
          <div class="space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
              <div class="space-y-1 max-w-2xl">
                <p class="text-xs font-semibold text-[#165B68]">
                  +${DEFAULT_PROJECT_TEMPLATES.length} Projetos Prontos na Vitrine · Lotes 15×15m, 20×20m e mais
                </p>
                <h2 class="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#1D232A]" style="text-wrap: balance;">
                  Destaques com planta 2D prontos para adaptar ao seu terreno
                </h2>
              </div>
              <button
                type="button"
                data-home-explore-catalog
                class="self-start sm:self-auto min-h-[38px] rounded-lg border border-[#165B68] bg-white px-4 py-1.5 text-xs font-semibold text-[#165B68] hover:bg-[#165B68] hover:text-white transition-colors normal-case whitespace-nowrap"
              >
                Ver os ${DEFAULT_PROJECT_TEMPLATES.length} modelos →
              </button>
            </div>

            <div data-home-catalog-grid class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"></div>
          </div>

          <!-- Promotional Showcase: Interior Design Studio (What's Included, no separate price shown) -->
          <section
            aria-label="Destaque do Módulo Design de Interiores"
            data-home-interior-promo="true"
            class="overflow-hidden rounded-2xl border border-[#DED9CF] bg-white shadow-[0_12px_36px_-22px_rgba(29,35,42,0.35)]"
          >
            <div class="grid gap-0 lg:grid-cols-12 items-stretch">
              <div class="lg:col-span-6 flex flex-col bg-[#1D232A]">
                <div class="relative flex-1 min-h-[220px] sm:min-h-[290px] overflow-hidden">
                  <img
                    src="${interiorDesignShowcase}"
                    alt="Exemplo de sala de estar e jantar decorada no estilo Moderno Quente gerada com base na planta"
                    loading="lazy"
                    decoding="async"
                    referrerpolicy="no-referrer"
                    class="h-full w-full object-cover object-center"
                  />
                </div>
                <div class="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#171C22] px-4 py-3 text-[11px] text-[#D7DFE6]">
                  <span class="font-medium text-white">Exemplo: Sala de Estar &amp; Jantar · Moderno Quente</span>
                  <span class="flex items-center gap-1.5" aria-label="Paleta Areia e Terracota">
                    <span class="inline-block h-3 w-3 rounded-full border border-white/30" style="background:#F2ECE1"></span>
                    <span class="inline-block h-3 w-3 rounded-full border border-white/30" style="background:#C47A53"></span>
                    <span class="inline-block h-3 w-3 rounded-full border border-white/30" style="background:#2F3A3F"></span>
                    <span class="font-mono-tech text-[10px] text-[#AEB9C4]">Areia &amp; Terracota</span>
                  </span>
                </div>
              </div>

              <div class="lg:col-span-6 p-5 sm:p-7 md:p-8 flex flex-col justify-between gap-5">
                <div class="space-y-3">
                  <p class="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9A5A16]">
                    Novidade · Módulo Adicional no Estúdio
                  </p>
                  <h2
                    class="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#1D232A] leading-snug"
                    style="text-wrap: balance;"
                  >
                    Design de Interiores fotorrealista a partir da sua planta
                  </h2>
                  <p class="text-sm leading-relaxed text-[#55606B]">
                    Antes de comprar tintas, pisos ou mobiliário, visualize como cada divisão da sua casa vai ficar por dentro — com as cores, materiais e iluminação que escolher.
                  </p>

                  <div class="pt-1">
                    <div class="text-xs font-bold uppercase tracking-wide text-[#165B68]">
                      O que está incluído neste módulo
                    </div>
                    <ul class="mt-2.5 grid gap-2.5 sm:grid-cols-2 text-xs text-[#2E3740]">
                      <li class="rounded-xl border border-[#EAE5DA] bg-[#FAF8F3] p-3 space-y-0.5">
                        <div class="font-semibold text-[#1D232A]">Baseado na planta real</div>
                        <p class="text-[11px] leading-relaxed text-[#55606B]">
                          Lê automaticamente os cómodos, medidas em m², janelas e mobiliário do seu projeto.
                        </p>
                      </li>
                      <li class="rounded-xl border border-[#EAE5DA] bg-[#FAF8F3] p-3 space-y-0.5">
                        <div class="font-semibold text-[#1D232A]">6 estilos e cores livres</div>
                        <p class="text-[11px] leading-relaxed text-[#55606B]">
                          Moderno Quente, Luxo, Tropical, Industrial, paletas prontas e cores exatas para paredes.
                        </p>
                      </li>
                      <li class="rounded-xl border border-[#EAE5DA] bg-[#FAF8F3] p-3 space-y-0.5">
                        <div class="font-semibold text-[#1D232A]">Pisos, luz e ângulos</div>
                        <p class="text-[11px] leading-relaxed text-[#55606B]">
                          Porcelanato, madeira ou mármore; luz da manhã, entardecer dourado ou LED noturno.
                        </p>
                      </li>
                      <li class="rounded-xl border border-[#EAE5DA] bg-[#FAF8F3] p-3 space-y-0.5">
                        <div class="font-semibold text-[#1D232A]">Ajustes ao vivo e PNG</div>
                        <p class="text-[11px] leading-relaxed text-[#55606B]">
                          Peça alterações mantendo a perspetiva (paredes, sofá, cortinas) e baixe em alta definição.
                        </p>
                      </li>
                    </ul>
                  </div>
                </div>

                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#EAE5DA] pt-4">
                  <span class="text-[11px] text-[#606B76]">
                    Funcionalidade opcional · Disponível para desbloqueio dentro do Meu Estúdio
                  </span>
                  <button
                    type="button"
                    data-home-open-interiores
                    class="min-h-[42px] w-full sm:w-auto rounded-xl bg-[#9A5A16] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#7D4912] transition-colors normal-case whitespace-nowrap text-center shrink-0"
                  >
                    ${
                      canEnterStudio()
                        ? 'Explorar Design de Interiores'
                        : accessGate === 'pending_payment'
                          ? 'Continuar para Pagamento'
                          : accessGate === 'needs_profile'
                            ? 'Completar Cadastro'
                            : 'Criar Conta e Descobrir'
                    }
                  </button>
                </div>
              </div>
            </div>
          </section>

          <!-- 3 Calm Steps -->
          <div class="border-t border-[#DED9CF] pt-10">
            <div class="grid gap-7 md:grid-cols-3">
              <div class="space-y-1.5">
                <div class="font-mono-tech text-xs font-semibold text-[#165B68]">01.</div>
                <h2 class="font-display text-base font-bold text-[#1D232A]">Crie sua conta e ative em Kz</h2>
                <p class="text-sm leading-relaxed text-[#55606B]">
                  Cadastre-se com Google ou E-mail informando nome completo e telefone, escolha o método de pagamento e confirme direto no WhatsApp.
                </p>
              </div>
              <div class="space-y-1.5">
                <div class="font-mono-tech text-xs font-semibold text-[#165B68]">02.</div>
                <h2 class="font-display text-base font-bold text-[#1D232A]">Escolha uma planta pronta ou crie a sua</h2>
                <p class="text-sm leading-relaxed text-[#55606B]">
                  Parta de um modelo T0–T4, anexo, loja ou escritório — ou informe as medidas exatas, escolha sala aberta ou corredor, varanda, garagem e até 10 pisos.
                </p>
              </div>
              <div class="space-y-1.5">
                <div class="font-mono-tech text-xs font-semibold text-[#165B68]">03.</div>
                <h2 class="font-display text-base font-bold text-[#1D232A]">Baixe o PDF A3 e salve no Google Drive</h2>
                <p class="text-sm leading-relaxed text-[#55606B]">
                  Exporte a planta técnica oficial em A3 limpa com o seu nome e guarde todos os seus projetos direto na sua pasta pessoal.
                </p>
              </div>
            </div>
          </div>

          <!-- Simple Single Offer Strip -->
          <div class="rounded-2xl border border-[#DED9CF] bg-white p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div class="space-y-2 max-w-xl">
              <div class="text-xs font-semibold text-[#165B68]">Acesso Vitalício · Pagamento Único</div>
              <h2 class="font-display text-2xl font-bold text-[#1D232A]">
                +${DEFAULT_PROJECT_TEMPLATES.length} plantas prontas + personalização total
              </h2>
              <p class="text-sm text-[#55606B]">
                Pagamento único em Kwanzas, sem mensalidades. Muito além de PDFs parados: adapte o projeto ao seu terreno real, escolha sala aberta ou corredor, portas, janelas, móveis, fachada em 3D e gere o PDF A3 limpo com o seu nome.
              </p>
            </div>
          <div class="flex flex-col items-center gap-2.5 shrink-0 w-full md:w-auto">
            <div class="font-display text-3xl font-bold text-[#1D232A] tabular-nums text-center">
              ${lowTicket}
            </div>
            <button
              type="button"
              data-home-offer-cta
              class="w-full md:w-auto min-w-[220px] min-h-[44px] rounded-xl bg-[#165B68] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0F434D] normal-case whitespace-nowrap text-center"
            >
              ${
                canEnterStudio()
                  ? 'Abrir Meu Estúdio'
                  : accessGate === 'pending_payment'
                    ? 'Continuar para Pagamento'
                    : accessGate === 'needs_profile'
                      ? 'Completar Cadastro'
                      : 'Criar Conta e Começar'
              }
            </button>
            <div class="text-sm font-normal text-[#606B76] text-center">
              pagamento único
            </div>
          </div>
        </div>

        <!-- Quiet Minimal Footer -->
        <footer class="border-t border-[#DED9CF] pt-6 pb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#64707C]">
          <div>Habita Studio · Moeda: Kwanza (Kz)</div>
          ${
            accessGate === 'guest'
              ? `<div class="flex items-center gap-4">
                  <button type="button" data-footer-login class="hover:text-[#1D232A] normal-case">Entrar</button>
                  <button type="button" data-footer-register class="hover:text-[#1D232A] normal-case">Criar Conta</button>
                </div>`
              : ''
          }
        </footer>
        </div>
      </div>
    `;

    const renderHomeCatalog = () => {
      const grid = wrapper.querySelector('[data-home-catalog-grid]') as HTMLElement | null;
      if (!grid) return;

      const visible = getFeaturedHomeTemplates();

      grid.innerHTML = visible
        .map((tpl) => {
          const styleShort = ARCHITECTURAL_STYLE_PALETTES[tpl.architecturalStyle].shortLabel;
          const isSaved = savedTemplateIds.has(tpl.id);
          const isSaving = savingTemplateIds.has(tpl.id);
          const preview = getFeaturedPreview(tpl);
          return `<div class="flex flex-col justify-between gap-3 rounded-xl border border-[#DED9CF] bg-white p-3.5 transition-shadow hover:shadow-sm">
            <div class="space-y-2.5 min-w-0">
              <button
                type="button"
                data-home-open-tpl="${tpl.id}"
                aria-label="Abrir planta 2D de ${tpl.title}"
                class="group relative flex h-44 sm:h-48 w-full items-center justify-center overflow-hidden rounded-lg border border-[#EAE5DC] bg-[#FAF8F3] p-2 text-left transition-colors hover:border-[#165B68]"
              >
                <div class="flex h-full w-full items-center justify-center [&_svg]:max-h-full [&_svg]:max-w-full [&_svg]:h-full [&_svg]:w-auto [&_#layer-mobiliario]:hidden">
                  ${preview.svg}
                </div>
                <span class="pointer-events-none absolute right-2 top-2 rounded bg-white/90 px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-[#165B68] border border-[#DED9CF]">
                  Planta 2D
                </span>
              </button>

              <div class="space-y-1 min-w-0">
                <div class="text-[11px] font-semibold text-[#165B68]">${tpl.typologyTag} · ${styleShort}</div>
                <h3 class="font-display text-sm font-bold text-[#1D232A] leading-snug">${tpl.title}</h3>
                <div class="font-mono-tech text-[11px] text-[#606B76] tabular-nums">
                  Lote ${tpl.plotWidth}×${tpl.plotDepth}m · ${getStoryLabel(tpl.stories)} · ${preview.areaM2} m²
                </div>
                <p class="text-[11px] leading-relaxed text-[#55606B] line-clamp-2">${tpl.shortDesc}</p>
              </div>
            </div>

            <div class="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                data-home-open-tpl="${tpl.id}"
                class="min-h-[40px] flex-1 rounded-lg border border-[#165B68] bg-[#FAF8F3] px-3 py-1.5 text-xs font-semibold text-[#165B68] hover:bg-[#165B68] hover:text-white transition-colors normal-case whitespace-nowrap"
              >
                ${canEnterStudio() ? 'Abrir planta' : 'Personalizar'}
              </button>
              <button
                type="button"
                data-home-save-tpl="${tpl.id}"
                aria-label="${isSaved ? 'Salvo nos meus projetos' : 'Salvar nos meus projetos'}"
                title="${isSaved ? 'Salvo nos meus projetos' : 'Salvar nos meus projetos'}"
                aria-pressed="${isSaved ? 'true' : 'false'}"
                ${isSaving ? 'disabled' : ''}
                class="inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-lg border transition-colors active:scale-95 disabled:opacity-50 ${
                  isSaved
                    ? 'border-[#165B68] bg-[#165B68] text-white'
                    : 'border-[#D4CFC4] bg-white text-[#165B68] hover:bg-[#EEF6F8] hover:border-[#165B68]'
                }"
              >
                ${renderBookmarkIconSvg(isSaved)}
              </button>
            </div>
          </div>`;
        })
        .join('');

      grid.querySelectorAll<HTMLButtonElement>('[data-home-open-tpl]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tplId = btn.dataset.homeOpenTpl ?? '';
          const tpl = DEFAULT_PROJECT_TEMPLATES.find((t) => t.id === tplId);
          handleRestrictedAction('floorplan', tpl);
        });
      });

      grid.querySelectorAll<HTMLButtonElement>('[data-home-save-tpl]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const tplId = btn.dataset.homeSaveTpl ?? '';
          const tpl = DEFAULT_PROJECT_TEMPLATES.find((t) => t.id === tplId);
          if (!tpl) return;
          if (!canEnterStudio()) {
            handleRestrictedAction('floorplan', tpl);
            return;
          }
          if (!callbacks.onSaveTemplate || savingTemplateIds.has(tpl.id)) return;
          savingTemplateIds.add(tpl.id);
          renderHomeCatalog();
          try {
            const ok = await callbacks.onSaveTemplate(tpl);
            if (ok) {
              savedTemplateIds.add(tpl.id);
            }
          } finally {
            savingTemplateIds.delete(tpl.id);
            renderHomeCatalog();
          }
        });
      });
    };
    refreshCatalogFn = renderHomeCatalog;

    wrapper.querySelector('[data-home-explore-catalog]')?.addEventListener('click', () => {
      handleRestrictedAction('floorplan');
    });

    updateShowcase();
    renderHomeCatalog();

    wrapper.querySelectorAll<HTMLButtonElement>('[data-home-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activePreset = btn.dataset.homePreset as HomeDemoPresetKey;
        activeFloorIndex = 0;
        updateShowcase();
      });
    });

    wrapper.querySelectorAll<HTMLButtonElement>('[data-home-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeStyle = btn.dataset.homeStyle as ArchitecturalStyle;
        updateShowcase();
      });
    });

    wrapper.querySelectorAll<HTMLButtonElement>('[data-home-stage-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stageMode = btn.dataset.homeStageMode as '3d' | '2d';
        updateShowcase();
      });
    });

    wrapper.querySelectorAll<HTMLButtonElement>('[data-home-view-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.homeViewMode as 'exterior' | 'interior' | 'top';
        isoPreview?.setViewMode(mode);
        updateShowcase();
      });
    });

    wrapper.querySelector('[data-home-iso-zoom-in]')?.addEventListener('click', () => {
      isoPreview?.zoomBy(0.34);
    });

    wrapper.querySelector('[data-home-iso-zoom-out]')?.addEventListener('click', () => {
      isoPreview?.zoomBy(-0.28);
    });

    wrapper.querySelector('[data-home-iso-rotate]')?.addEventListener('click', () => {
      isoPreview?.rotateStep(0.6);
    });

    wrapper.querySelector('[data-home-iso-cutaway]')?.addEventListener('click', () => {
      isoPreview?.toggleCutaway();
      updateShowcase();
    });

    wrapper.querySelector('[data-home-toggle-furn]')?.addEventListener('click', () => {
      showFurnitureLayer = !showFurnitureLayer;
      updateShowcase();
    });

    wrapper.querySelector('[data-home-primary-cta]')?.addEventListener('click', () => {
      handleRestrictedAction('maquette');
    });

    wrapper.querySelector('[data-home-login-cta]')?.addEventListener('click', () => {
      callbacks.onOpenAuthModal('login');
    });

    wrapper.querySelector('[data-home-edit-demo]')?.addEventListener('click', () => {
      handleRestrictedAction('floorplan', undefined, true);
    });

    wrapper.querySelector('[data-home-3d-demo]')?.addEventListener('click', () => {
      handleRestrictedAction('maquette', undefined, true);
    });

    wrapper.querySelector('[data-home-offer-cta]')?.addEventListener('click', () => {
      handleRestrictedAction('maquette');
    });

    wrapper.querySelector('[data-home-open-interiores]')?.addEventListener('click', () => {
      handleRestrictedAction('interiores');
    });

    wrapper.querySelector('[data-footer-login]')?.addEventListener('click', () => {
      callbacks.onOpenAuthModal('login');
    });

    wrapper.querySelector('[data-footer-register]')?.addEventListener('click', () => {
      callbacks.onOpenAuthModal('register');
    });
  };

  render();

  const scrollTop = createAutoHideScrollTopButton(wrapper);
  wrapper.append(scrollTop.button);

  // Re-append scroll-to-top button after each full innerHTML render
  const originalRender = render;
  const rerender = () => {
    originalRender();
    wrapper.append(scrollTop.button);
  };

  return {
    element: wrapper,
    setAccessGate(gate) {
      if (accessGate !== gate) {
        accessGate = gate;
        rerender();
      }
    },
    setPlanPriceKz(priceKz) {
      if (planPriceKz !== priceKz) {
        planPriceKz = priceKz;
        rerender();
      }
    },
    setSavedTemplateIds(ids) {
      savedTemplateIds = new Set(ids);
      refreshCatalogFn?.();
    },
  };
}
