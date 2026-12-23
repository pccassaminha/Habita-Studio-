import { formatKwanza, type FloorPlanSpec } from '../logic/floorplan.ts';
import {
  INTERIOR_ANGLES,
  INTERIOR_ASPECT_RATIOS,
  INTERIOR_FLOORINGS,
  INTERIOR_LIGHTING,
  INTERIOR_PALETTES,
  INTERIOR_STYLES,
  canAccessInteriorStudio,
  extractRoomContextForInterior,
  type InteriorAccessStatus,
  type InteriorAspectRatio,
  type InteriorCameraAngleId,
  type InteriorFlooringId,
  type InteriorLightingId,
  type InteriorPaletteId,
  type InteriorStyleId,
} from '../logic/interiorDesign.ts';
import {
  PAYMENT_METHOD_LABELS,
  buildWhatsAppDirectChatUrl,
  buildWhatsAppInteriorPaymentMessage,
  buildWhatsAppPaymentUrl,
  type PaymentMethod,
  type PaymentSettings,
} from '../logic/paymentSettings.ts';
import { authFetch } from '../lib/firebase.ts';
import { withProcessing } from '../lib/loadingOverlay.ts';
import {
  compressImageDataUrlForStorage,
  compressImageFile,
} from '../lib/imageCompress.ts';
import { daysUntilExpiry, formatBytesPt } from '../logic/interiorQuota.ts';
import type { ConfirmPaymentResult } from './paymentsView.ts';

export interface InteriorDesignViewState {
  floorPlan: FloorPlanSpec;
  settings: PaymentSettings;
  signedInName: string;
  signedInPhone: string;
  signedInEmail: string;
  role: string;
  interiorAccessStatus: InteriorAccessStatus;
  interiorPaymentMethod: PaymentMethod | null;
  interiorPaymentConfirmedAt: string | null;
}

export interface InteriorDesignViewCallbacks {
  onConfirmInteriorPayment: (method: PaymentMethod) => Promise<ConfirmPaymentResult>;
  onRefreshStatus: () => Promise<void>;
  onNotify: (msg: string) => void;
}

interface QuotaSnapshot {
  usedBytes: number;
  quotaBytes: number;
  remainingBytes: number;
  percentUsed: number;
  savedCount: number;
  usedThisMonth: number;
  monthlyLimit: number;
  remainingGenerations: number;
  isUnlimited: boolean;
  maxUploadKb: number;
  storageQuotaMb: number;
  retentionDays: number;
}

interface ReferencePhotoState {
  fileName: string;
  dataUrl: string;
  originalBytes: number;
  compressedBytes: number;
}

interface GeneratedRenderItem {
  id: string;
  dbId?: number;
  imageDataUrl: string;
  roomName: string;
  dimensionsLabel: string;
  styleLabel: string;
  paletteLabel: string;
  aspectRatio: InteriorAspectRatio;
  editNote?: string;
  sizeBytes?: number;
  createdAt: string;
  expiresAt?: string;
}

const METHOD_OPTIONS: { id: PaymentMethod; subtitle: string; code: string }[] = [
  { id: 'multicaixa_express', code: '01', subtitle: 'Pagamento rápido pelo telemóvel' },
  { id: 'transferencia_iban', code: '02', subtitle: 'Transferência bancária em Kwanzas' },
  { id: 'referencia', code: '03', subtitle: 'ATM ou Multicaixa Express' },
];

export function createInteriorDesignView(callbacks: InteriorDesignViewCallbacks): {
  element: HTMLElement;
  update: (state: InteriorDesignViewState) => void;
} {
  const wrapper = document.createElement('section');
  wrapper.className =
    'pointer-auto fixed inset-x-0 top-[6.25rem] bottom-0 z-30 overflow-y-auto overflow-x-hidden bg-[#F6F4EF] text-[#1D232A]';
  wrapper.setAttribute('aria-label', 'Estúdio de Design de Interiores');

  let state: InteriorDesignViewState | null = null;

  // Paywall state
  let chosenMethod: PaymentMethod = 'multicaixa_express';
  let lastWhatsAppUrl = '';
  let lastWhatsAppMessage = '';
  let confirmError = '';
  let isConfirmingPayment = false;

  // Studio design controls state
  let selectedRoomId = '';
  let customRoomName = 'Sala de Estar & Jantar';
  let styleId: InteriorStyleId = 'moderno_quente';
  let paletteId: InteriorPaletteId = 'areia_terracota';
  let flooringId: InteriorFlooringId = 'porcelanato_claro';
  let lightingId: InteriorLightingId = 'manha_natural';
  let angleId: InteriorCameraAngleId = 'ampla';
  let aspectRatio: InteriorAspectRatio = '16:9';
  let customColors = '';
  let customNotes = '';
  let editDraft = '';
  let generationError = '';
  let quotaNotice = '';
  let isGenerating = false;

  // Reference photo + persistent gallery + quota state
  let referencePhoto: ReferencePhotoState | null = null;
  let referenceError = '';
  let quota: QuotaSnapshot | null = null;
  let galleryLoadedForEmail = '';
  let isLoadingGallery = false;
  let deletingRenderDbId: number | null = null;
  let savingRenderId: string | null = null;

  let history: GeneratedRenderItem[] = [];
  let activeRenderId: string | null = null;

  const copyValue = async (text: string, btn: HTMLButtonElement) => {
    const prev = btn.textContent;
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = 'Copiado';
    } catch {
      btn.textContent = 'Selecionado';
    }
    window.setTimeout(() => {
      if (btn.isConnected) btn.textContent = prev;
    }, 1800);
  };

  const triggerExternalLink = (url: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.append(link);
    link.click();
    link.remove();
  };

  const formatDateTime = (iso: string): string => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const ensureValidSelectedRoom = (plan: FloorPlanSpec) => {
    if (selectedRoomId === '__custom__') return;
    const exists = plan.rooms.some((r) => r.id === selectedRoomId);
    if (!exists) {
      selectedRoomId = plan.rooms[0]?.id ?? '__custom__';
    }
  };

  const downloadRenderPng = (item: GeneratedRenderItem) => {
    const slug = item.roomName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const a = document.createElement('a');
    a.href = item.imageDataUrl;
    a.download = `habita-interior-${slug || 'ambiente'}.png`;
    document.body.append(a);
    a.click();
    a.remove();
    callbacks.onNotify('Imagem do design de interiores transferida!');
  };

  const getFallbackQuota = (s: InteriorDesignViewState): QuotaSnapshot => ({
    usedBytes: 0,
    quotaBytes: s.settings.interiorStorageQuotaMb * 1024 * 1024,
    remainingBytes: s.settings.interiorStorageQuotaMb * 1024 * 1024,
    percentUsed: 0,
    savedCount: 0,
    usedThisMonth: 0,
    monthlyLimit: s.settings.interiorMonthlyGenLimit,
    remainingGenerations: s.settings.interiorMonthlyGenLimit,
    isUnlimited: s.role === 'admin',
    maxUploadKb: s.settings.interiorMaxUploadKb,
    storageQuotaMb: s.settings.interiorStorageQuotaMb,
    retentionDays: s.settings.interiorRetentionDays,
  });

  const loadSavedGallery = async (force = false) => {
    if (!state) return;
    if (!canAccessInteriorStudio(state.role, state.interiorAccessStatus)) return;
    const emailKey = state.signedInEmail || 'anon';
    if (!force && (isLoadingGallery || galleryLoadedForEmail === emailKey)) return;

    isLoadingGallery = true;
    try {
      const res = await authFetch('/api/interior-renders');
      if (!res.ok) return;
      const data = (await res.json().catch(() => ({}))) as {
        renders?: Array<{
          id: number;
          roomName: string;
          dimensionsLabel: string;
          styleLabel: string;
          paletteLabel: string;
          aspectRatio: InteriorAspectRatio;
          editNote?: string;
          imageDataUrl: string;
          sizeBytes: number;
          createdAt: string;
          expiresAt: string;
        }>;
        quota?: QuotaSnapshot;
      };
      galleryLoadedForEmail = emailKey;
      if (data.quota) {
        quota = data.quota;
      }
      if (Array.isArray(data.renders)) {
        const persisted: GeneratedRenderItem[] = data.renders.map((r) => ({
          id: `db_${r.id}`,
          dbId: r.id,
          imageDataUrl: r.imageDataUrl,
          roomName: r.roomName,
          dimensionsLabel: r.dimensionsLabel || 'Ambiente guardado',
          styleLabel: r.styleLabel,
          paletteLabel: r.paletteLabel,
          aspectRatio: r.aspectRatio || '16:9',
          editNote: r.editNote || undefined,
          sizeBytes: r.sizeBytes,
          createdAt: r.createdAt,
          expiresAt: r.expiresAt,
        }));
        const unsavedLocal = history.filter((item) => !item.dbId);
        history = [...unsavedLocal, ...persisted];
        if (!activeRenderId && history[0]) {
          activeRenderId = history[0].id;
        }
      }
    } catch {
      // Non-fatal; studio remains usable with fallback quota
    } finally {
      isLoadingGallery = false;
      render();
    }
  };

  const persistRenderToGallery = async (
    item: GeneratedRenderItem,
    silentOnQuotaFull = false,
  ): Promise<boolean> => {
    if (!state) return false;
    savingRenderId = item.id;
    render();
    try {
      const compressed = await compressImageDataUrlForStorage(item.imageDataUrl, {
        maxDimension: 1280,
        targetMaxBytes: 340 * 1024,
      });
      const res = await authFetch('/api/interior-renders', {
        method: 'POST',
        body: JSON.stringify({
          roomName: item.roomName,
          dimensionsLabel: item.dimensionsLabel,
          styleLabel: item.styleLabel,
          paletteLabel: item.paletteLabel,
          aspectRatio: item.aspectRatio,
          editNote: item.editNote ?? '',
          imageDataUrl: compressed.dataUrl,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        render?: { id: number; sizeBytes: number; expiresAt: string; createdAt: string };
        quota?: QuotaSnapshot;
        code?: string;
        error?: string;
      };
      if (data.quota) {
        quota = data.quota;
      }
      if (!res.ok || !data.render) {
        if (data.code === 'STORAGE_QUOTA_EXCEEDED') {
          quotaNotice =
            data.error ??
            `A sua galeria de ${state.settings.interiorStorageQuotaMb} MB está cheia. Baixe o PNG ou elimine uma imagem antiga para guardar esta proposta.`;
        } else if (!silentOnQuotaFull) {
          quotaNotice = data.error ?? 'Não foi possível guardar na galeria agora.';
        }
        return false;
      }
      item.dbId = data.render.id;
      item.sizeBytes = data.render.sizeBytes;
      item.expiresAt = data.render.expiresAt;
      quotaNotice = '';
      if (!silentOnQuotaFull) {
        callbacks.onNotify('Imagem guardada na galeria do estúdio!');
      }
      return true;
    } catch {
      if (!silentOnQuotaFull) {
        quotaNotice = 'Erro ao guardar imagem na galeria.';
      }
      return false;
    } finally {
      savingRenderId = null;
      render();
    }
  };

  const deleteSavedRender = async (item: GeneratedRenderItem) => {
    if (!item.dbId || deletingRenderDbId === item.dbId) return;
    deletingRenderDbId = item.dbId;
    render();
    try {
      const res = await authFetch(`/api/interior-renders/${item.dbId}`, { method: 'DELETE' });
      const data = (await res.json().catch(() => ({}))) as {
        deleted?: boolean;
        quota?: QuotaSnapshot;
        error?: string;
      };
      if (!res.ok) {
        generationError = data.error ?? 'Não foi possível eliminar a imagem.';
        return;
      }
      if (data.quota) {
        quota = data.quota;
      }
      history = history.filter((h) => h.id !== item.id);
      if (activeRenderId === item.id) {
        activeRenderId = history[0]?.id ?? null;
      }
      quotaNotice = '';
      callbacks.onNotify('Imagem removida e espaço libertado na sua cota.');
    } catch {
      generationError = 'Erro de ligação ao eliminar a imagem.';
    } finally {
      deletingRenderDbId = null;
      render();
    }
  };

  const handleReferenceFileSelected = async (file: File) => {
    if (!state) return;
    referenceError = '';
    const maxUploadKb = quota?.maxUploadKb ?? state.settings.interiorMaxUploadKb;
    try {
      const compressed = await compressImageFile(file, {
        maxInputBytes: maxUploadKb * 1024,
        maxDimension: 1280,
        targetMaxBytes: 340 * 1024,
      });
      referencePhoto = {
        fileName: file.name,
        dataUrl: compressed.dataUrl,
        originalBytes: compressed.originalBytes,
        compressedBytes: compressed.compressedBytes,
      };
      callbacks.onNotify(
        `Foto pronta (${formatBytesPt(compressed.originalBytes)} → ${formatBytesPt(compressed.compressedBytes)}).`,
      );
    } catch (err) {
      referenceError =
        err instanceof Error ? err.message : 'Não foi possível processar a foto selecionada.';
    }
    render();
  };

  const requestInteriorGeneration = async (opts?: { editFrom?: GeneratedRenderItem }) => {
    if (!state || isGenerating) return;
    const isEdit = Boolean(opts?.editFrom && editDraft.trim());
    const editInstruction = isEdit ? editDraft.trim() : undefined;

    if (opts?.editFrom && !editInstruction) {
      generationError = 'Escreva o ajuste desejado (ex.: "trocar a cor da parede para verde sálvia").';
      render();
      return;
    }

    const activeQuota = quota ?? getFallbackQuota(state);
    if (!activeQuota.isUnlimited && activeQuota.usedThisMonth >= activeQuota.monthlyLimit) {
      generationError = `Atingiu o limite mensal de ${activeQuota.monthlyLimit} gerações. O contador renova automaticamente no próximo mês.`;
      render();
      return;
    }

    const roomCtx =
      selectedRoomId !== '__custom__'
        ? extractRoomContextForInterior(state.floorPlan, selectedRoomId)
        : null;

    const resolvedRoomName = isEdit
      ? opts!.editFrom!.roomName
      : roomCtx?.roomName ?? (customRoomName.trim() || 'Sala de Estar');

    generationError = '';
    quotaNotice = '';
    isGenerating = true;
    render();

    const styleObj = INTERIOR_STYLES.find((s) => s.id === styleId) ?? INTERIOR_STYLES[0];
    const paletteObj = INTERIOR_PALETTES.find((p) => p.id === paletteId) ?? INTERIOR_PALETTES[0];

    await withProcessing(
      isEdit ? 'A aplicar ajuste no interior...' : 'A desenhar interior com IA...',
      async () => {
        try {
          const res = await authFetch('/api/ai/interior-design', {
            method: 'POST',
            body: JSON.stringify({
              projectTitle: state!.floorPlan.title,
              architecturalStyle: state!.floorPlan.architecturalStyle,
              roomName: resolvedRoomName,
              roomCategory: roomCtx?.roomCategory,
              roomWidthM: roomCtx?.roomWidthM,
              roomDepthM: roomCtx?.roomDepthM,
              floorLabel: roomCtx?.floorLabel,
              furnitureNames: roomCtx?.furnitureNames,
              windowCount: roomCtx?.windowCount,
              doorCount: roomCtx?.doorCount,
              styleId,
              paletteId,
              flooringId,
              lightingId,
              angleId,
              aspectRatio: isEdit ? opts!.editFrom!.aspectRatio : aspectRatio,
              customColors: customColors.trim() || undefined,
              customNotes: customNotes.trim() || undefined,
              editInstruction,
              sourceImageDataUrl: isEdit ? opts!.editFrom!.imageDataUrl : undefined,
              referenceImageDataUrl: !isEdit && referencePhoto ? referencePhoto.dataUrl : undefined,
            }),
          });

          const data = (await res.json().catch(() => ({}))) as {
            imageDataUrl?: string;
            roomName?: string;
            aspectRatio?: InteriorAspectRatio;
            quota?: QuotaSnapshot;
            code?: string;
            error?: string;
          };

          if (data.quota) {
            quota = data.quota;
          }

          if (!res.ok || !data.imageDataUrl) {
            if (data.code === 'INTERIOR_LOCKED') {
              await callbacks.onRefreshStatus();
            }
            generationError =
              data.error ?? 'Não foi possível gerar o design de interiores. Tente novamente.';
            return;
          }

          const newItem: GeneratedRenderItem = {
            id: `int_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            imageDataUrl: data.imageDataUrl,
            roomName: data.roomName || resolvedRoomName,
            dimensionsLabel: roomCtx
              ? `${roomCtx.roomWidthM.toFixed(1)} × ${roomCtx.roomDepthM.toFixed(1)} m · ${roomCtx.floorLabel}`
              : 'Ambiente personalizado',
            styleLabel: styleObj.label,
            paletteLabel: paletteObj.label,
            aspectRatio: data.aspectRatio ?? aspectRatio,
            editNote: editInstruction,
            createdAt: new Date().toISOString(),
          };

          history = [newItem, ...history];
          activeRenderId = newItem.id;
          if (isEdit) {
            editDraft = '';
          }
          callbacks.onNotify(
            isEdit
              ? 'Ajuste aplicado ao design de interiores!'
              : `Interior de "${newItem.roomName}" gerado com sucesso!`,
          );

          // Automatically compress and persist to user's DB gallery (subject to MB quota)
          await persistRenderToGallery(newItem, true);
        } catch {
          generationError = 'Erro de ligação ao servidor de geração de interiores. Tente novamente.';
        } finally {
          isGenerating = false;
          render();
        }
      },
      isEdit
        ? 'A atualizar cores, materiais e detalhes mantendo o espaço'
        : 'A renderizar iluminação, cores e mobiliário com base na planta',
    );
  };

  const renderMethodDetails = (settings: PaymentSettings): HTMLElement => {
    const card = document.createElement('div');
    card.className = 'rounded-2xl border border-[#DED9CF] bg-white p-5 space-y-4';
    card.setAttribute('data-interior-payment-details', chosenMethod);

    const header = document.createElement('div');
    header.className = 'flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE5DA] pb-3';

    const titleWrap = document.createElement('div');
    const title = document.createElement('h3');
    title.className = 'font-display text-base font-bold text-[#1D232A]';
    title.textContent = PAYMENT_METHOD_LABELS[chosenMethod];
    const amt = document.createElement('p');
    amt.className = 'text-xs text-[#606B76] tabular-nums';
    amt.textContent = `Valor para desbloqueio do módulo: ${formatKwanza(settings.interiorPriceKz)}`;
    titleWrap.append(title, amt);

    header.append(titleWrap);
    card.append(header);

    if (chosenMethod === 'multicaixa_express') {
      const box = document.createElement('div');
      box.className = 'rounded-xl border border-[#EAE5DA] bg-[#FAF8F3] p-4 space-y-2';
      const lbl = document.createElement('div');
      lbl.className = 'text-xs font-medium text-[#606B76]';
      lbl.textContent = 'Número Multicaixa Express';
      const val = document.createElement('div');
      val.className =
        'font-mono-tech text-2xl font-bold tracking-wide text-[#165B68] select-all tabular-nums';
      val.textContent = settings.multicaixaExpressNumber;
      const hint = document.createElement('p');
      hint.className = 'text-xs text-[#55606B]';
      hint.textContent = `Envie ${formatKwanza(settings.interiorPriceKz)} pelo Multicaixa Express para o número acima e guarde o comprovativo.`;
      box.append(lbl, val, hint);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className =
        'min-h-[40px] rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-4 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#ECE8DF] normal-case whitespace-nowrap';
      copyBtn.textContent = 'Copiar número Express';
      copyBtn.addEventListener('click', () => {
        void copyValue(settings.multicaixaExpressNumber, copyBtn);
      });

      card.append(box, copyBtn);
      return card;
    }

    if (chosenMethod === 'transferencia_iban') {
      const box = document.createElement('div');
      box.className = 'rounded-xl border border-[#EAE5DA] bg-[#FAF8F3] p-4 space-y-3';

      const ibanWrap = document.createElement('div');
      const ibanLbl = document.createElement('div');
      ibanLbl.className = 'text-xs font-medium text-[#606B76]';
      ibanLbl.textContent = 'IBAN (Kwanzas)';
      const ibanVal = document.createElement('div');
      ibanVal.className =
        'mt-0.5 font-mono-tech text-sm sm:text-base font-bold text-[#165B68] break-all select-all tabular-nums';
      ibanVal.textContent = settings.iban;
      ibanWrap.append(ibanLbl, ibanVal);

      const holderWrap = document.createElement('div');
      holderWrap.className = 'border-t border-[#EAE5DA] pt-3';
      const holderLbl = document.createElement('div');
      holderLbl.className = 'text-xs font-medium text-[#606B76]';
      holderLbl.textContent = 'Titular da conta';
      const holderVal = document.createElement('div');
      holderVal.className = 'mt-0.5 text-sm font-semibold text-[#1D232A]';
      holderVal.textContent = settings.ibanHolder;
      const bankSmall = document.createElement('div');
      bankSmall.className = 'mt-0.5 text-[11px] text-[#64707C]';
      bankSmall.textContent = settings.bankName;
      holderWrap.append(holderLbl, holderVal, bankSmall);

      box.append(ibanWrap, holderWrap);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className =
        'min-h-[40px] rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-4 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#ECE8DF] normal-case whitespace-nowrap';
      copyBtn.textContent = 'Copiar IBAN';
      copyBtn.addEventListener('click', () => {
        void copyValue(settings.iban, copyBtn);
      });

      card.append(box, copyBtn);
      return card;
    }

    const box = document.createElement('div');
    box.className = 'rounded-xl border border-[#EAE5DA] bg-[#FAF8F3] p-4 space-y-3';

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-4';

    const entWrap = document.createElement('div');
    const entLbl = document.createElement('div');
    entLbl.className = 'text-xs font-medium text-[#606B76]';
    entLbl.textContent = 'Entidade';
    const entVal = document.createElement('div');
    entVal.className = 'mt-0.5 font-mono-tech text-xl font-bold text-[#1D232A] select-all tabular-nums';
    entVal.textContent = settings.referenceEntityCode;
    entWrap.append(entLbl, entVal);

    const refWrap = document.createElement('div');
    const refLbl = document.createElement('div');
    refLbl.className = 'text-xs font-medium text-[#606B76]';
    refLbl.textContent = 'Referência';
    const refVal = document.createElement('div');
    refVal.className = 'mt-0.5 font-mono-tech text-xl font-bold text-[#165B68] select-all tabular-nums';
    refVal.textContent = settings.referenceNumber;
    refWrap.append(refLbl, refVal);

    grid.append(entWrap, refWrap);

    const confirmBox = document.createElement('div');
    confirmBox.className = 'rounded-lg border border-[#E6D5B8] bg-[#FBF6EC] px-3.5 py-2.5';
    const confirmLbl = document.createElement('div');
    confirmLbl.className = 'text-[11px] font-semibold text-[#9A5A16]';
    confirmLbl.textContent = 'Confirme o nome da entidade ao pagar';
    const confirmName = document.createElement('div');
    confirmName.className = 'mt-0.5 text-sm font-bold text-[#1D232A]';
    confirmName.textContent = settings.referenceEntityName;
    confirmBox.append(confirmLbl, confirmName);

    box.append(grid, confirmBox);

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className =
      'min-h-[40px] rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-4 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#ECE8DF] normal-case whitespace-nowrap';
    copyBtn.textContent = 'Copiar Entidade e Referência';
    copyBtn.addEventListener('click', () => {
      void copyValue(
        `Entidade: ${settings.referenceEntityCode} | Referência: ${settings.referenceNumber}`,
        copyBtn,
      );
    });

    card.append(box, copyBtn);
    return card;
  };

  const renderLockedPaywall = (s: InteriorDesignViewState): HTMLElement => {
    const container = document.createElement('div');
    container.className = 'mx-auto max-w-4xl px-4 py-6 sm:px-6 md:py-8 space-y-6';
    container.setAttribute('data-interior-paywall', 'true');

    // Hero Header
    const hero = document.createElement('div');
    hero.className =
      'rounded-2xl border border-[#DED9CF] bg-white p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5';

    const left = document.createElement('div');
    left.className = 'space-y-2 max-w-xl';

    const kicker = document.createElement('p');
    kicker.className = 'font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#9A5A16]';
    kicker.textContent = 'Módulo Adicional · Design de Interiores com IA';

    const h1 = document.createElement('h1');
    h1.className = 'font-display text-2xl sm:text-3xl font-bold text-[#1D232A] leading-tight';
    h1.textContent = 'Decore cada cómodo da sua planta em segundos';

    const lead = document.createElement('p');
    lead.className = 'text-sm text-[#4E5A65] leading-relaxed';
    lead.textContent =
      'Gere imagens fotorrealistas do interior da sua casa com base nas medidas reais da sua planta, escolha cores de paredes, estilo de mobiliário, pisos, iluminação e faça ajustes sob medida.';

    const planTag = document.createElement('div');
    planTag.className = 'pt-1 text-xs font-medium text-[#165B68]';
    planTag.textContent = `Planta ativa pronta: ${s.floorPlan.title} (${s.floorPlan.rooms.length} cómodo${s.floorPlan.rooms.length === 1 ? '' : 's'})`;

    left.append(kicker, h1, lead, planTag);

    const priceCard = document.createElement('div');
    priceCard.className =
      'shrink-0 rounded-xl border border-[#BFD9DF] bg-[#EEF6F8] px-5 py-4 text-left sm:text-right min-w-[200px]';
    const priceKicker = document.createElement('div');
    priceKicker.className = 'font-mono-tech text-[10px] uppercase tracking-wider text-[#165B68]';
    priceKicker.textContent = 'Desbloqueio Único';
    const priceVal = document.createElement('div');
    priceVal.className = 'mt-1 font-display text-3xl font-bold text-[#1D232A] tabular-nums';
    priceVal.dataset.testid = 'interior-unlock-price';
    priceVal.textContent = formatKwanza(s.settings.interiorPriceKz);
    const priceHint = document.createElement('div');
    priceHint.className = 'mt-1 text-[11px] text-[#4E5A65]';
    priceHint.textContent = 'Ativação após confirmação do admin';
    priceCard.append(priceKicker, priceVal, priceHint);

    hero.append(left, priceCard);
    container.append(hero);

    // Feature highlights
    const features = document.createElement('div');
    features.className = 'grid gap-3 sm:grid-cols-3';
    for (const f of [
      {
        title: 'Baseado na sua planta',
        desc: 'Seleciona automaticamente os cómodos, medidas em m², janelas e mobiliário do projeto atual.',
      },
      {
        title: 'Cores e acabamentos',
        desc: 'Escolha paletas prontas ou escreva as cores exatas das paredes, sofás, cortinas e pisos.',
      },
      {
        title: 'Ajustes interativos',
        desc: 'Gostou do resultado mas quer trocar a cor da parede ou a iluminação? Ajuste na hora e baixe em PNG.',
      },
    ]) {
      const card = document.createElement('div');
      card.className = 'rounded-xl border border-[#DED9CF] bg-[#FDFBF7] p-4 space-y-1';
      const ft = document.createElement('div');
      ft.className = 'font-display text-sm font-bold text-[#1D232A]';
      ft.textContent = f.title;
      const fd = document.createElement('p');
      fd.className = 'text-xs text-[#55606B] leading-relaxed';
      fd.textContent = f.desc;
      card.append(ft, fd);
      features.append(card);
    }
    container.append(features);

    // Status Banner if pending or archived
    if (s.interiorAccessStatus === 'pendente') {
      const pendingBanner = document.createElement('div');
      pendingBanner.className =
        'rounded-2xl border border-[#E6D5B8] bg-[#FBF6EC] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4';
      pendingBanner.setAttribute('data-interior-status-banner', 'pendente');

      const txt = document.createElement('div');
      txt.className = 'space-y-1';
      const t1 = document.createElement('div');
      t1.className = 'font-display text-sm font-bold text-[#9A5A16]';
      t1.textContent = 'Pedido de desbloqueio em análise';
      const t2 = document.createElement('p');
      t2.className = 'text-xs text-[#5A4A35]';
      t2.textContent = s.interiorPaymentConfirmedAt
        ? `Confirmou o pagamento em ${formatDateTime(s.interiorPaymentConfirmedAt)}. Assim que o administrador confirmar o comprovativo no WhatsApp, o estúdio abre aqui automaticamente.`
        : 'O seu pedido está pendente de confirmação pelo administrador.';
      txt.append(t1, t2);

      const act = document.createElement('div');
      act.className = 'flex flex-wrap items-center gap-2 shrink-0';

      const refreshBtn = document.createElement('button');
      refreshBtn.type = 'button';
      refreshBtn.className =
        'min-h-[40px] rounded-xl border border-[#C9B38C] bg-white px-4 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#F5EFE2] normal-case whitespace-nowrap';
      refreshBtn.textContent = 'Atualizar Status';
      refreshBtn.addEventListener('click', () => {
        void callbacks.onRefreshStatus();
      });

      const resendMsg = buildWhatsAppInteriorPaymentMessage({
        displayName: s.signedInName || s.signedInEmail,
        phone: s.signedInPhone,
        email: s.signedInEmail,
        method: chosenMethod,
        interiorPriceKz: s.settings.interiorPriceKz,
        referenceEntityName: s.settings.referenceEntityName,
      });
      const waAgain = document.createElement('a');
      waAgain.href = buildWhatsAppPaymentUrl(s.settings.whatsappSupportNumber, resendMsg);
      waAgain.target = '_blank';
      waAgain.rel = 'noopener noreferrer';
      waAgain.className =
        'inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#1D6B4F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15523C] whitespace-nowrap';
      waAgain.textContent = 'Enviar Comprovativo no WhatsApp';

      act.append(refreshBtn, waAgain);
      pendingBanner.append(txt, act);
      container.append(pendingBanner);
    } else if (s.interiorAccessStatus === 'arquivado') {
      const archBanner = document.createElement('div');
      archBanner.className =
        'rounded-2xl border border-[#E6C5C2] bg-[#FDF2F2] p-4 text-xs text-[#8E2A23] space-y-1';
      archBanner.setAttribute('data-interior-status-banner', 'arquivado');
      const t1 = document.createElement('div');
      t1.className = 'font-bold';
      t1.textContent = 'Pedido anterior não confirmado';
      const t2 = document.createElement('p');
      t2.textContent =
        'Não foi possível confirmar o comprovativo anterior. Efetue o pagamento abaixo e envie novamente no WhatsApp para liberar o acesso.';
      archBanner.append(t1, t2);
      container.append(archBanner);
    }

    // Step 1: Method selector
    const selectorSection = document.createElement('div');
    selectorSection.className = 'space-y-2.5';
    const selLabel = document.createElement('div');
    selLabel.className = 'text-xs font-semibold text-[#2E3740]';
    selLabel.textContent = '1. Escolha o método de pagamento';

    const radioGroup = document.createElement('div');
    radioGroup.className = 'grid gap-3 sm:grid-cols-3';
    radioGroup.setAttribute('role', 'radiogroup');
    radioGroup.setAttribute('aria-label', 'Método de pagamento do módulo Interiores');

    for (const opt of METHOD_OPTIONS) {
      const isSelected = chosenMethod === opt.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(isSelected));
      btn.dataset.interiorMethodOption = opt.id;
      btn.className = isSelected
        ? 'min-h-[70px] rounded-xl border-2 border-[#165B68] bg-[#EEF6F8] p-3.5 text-left transition-colors normal-case'
        : 'min-h-[70px] rounded-xl border border-[#DED9CF] bg-white p-3.5 text-left hover:border-[#B9B3A5] transition-colors normal-case';

      const codeEl = document.createElement('div');
      codeEl.className = isSelected
        ? 'font-mono-tech text-[11px] font-semibold text-[#165B68]'
        : 'font-mono-tech text-[11px] text-[#7A848E]';
      codeEl.textContent = opt.code;

      const labelEl = document.createElement('div');
      labelEl.className = 'mt-0.5 text-sm font-bold text-[#1D232A]';
      labelEl.textContent =
        opt.id === 'transferencia_iban'
          ? 'Transferência (IBAN)'
          : opt.id === 'referencia'
            ? 'Referência'
            : 'Multicaixa Express';

      const subEl = document.createElement('div');
      subEl.className = 'mt-0.5 text-[11px] text-[#55606B]';
      subEl.textContent = opt.subtitle;

      btn.append(codeEl, labelEl, subEl);
      btn.addEventListener('click', () => {
        chosenMethod = opt.id;
        confirmError = '';
        render();
      });
      radioGroup.append(btn);
    }

    selectorSection.append(selLabel, radioGroup);
    container.append(selectorSection);

    // Step 2: Details
    const detailSection = document.createElement('div');
    detailSection.className = 'space-y-2.5';
    const detailLabel = document.createElement('div');
    detailLabel.className = 'text-xs font-semibold text-[#2E3740]';
    detailLabel.textContent = '2. Dados para efetuar o pagamento';
    detailSection.append(detailLabel, renderMethodDetails(s.settings));
    container.append(detailSection);

    // Step 3: Confirm & WhatsApp
    const confirmSection = document.createElement('div');
    confirmSection.className = 'rounded-2xl border border-[#DED9CF] bg-white p-5 sm:p-6 space-y-4';

    const confText = document.createElement('p');
    confText.className = 'text-sm text-[#4E5A65]';
    confText.textContent = `Após efetuar o pagamento de ${formatKwanza(s.settings.interiorPriceKz)}, clique no botão abaixo para registar o pedido e abrir o WhatsApp com a mensagem pronta para enviar o comprovativo.`;
    confirmSection.append(confText);

    if (confirmError) {
      const errEl = document.createElement('p');
      errEl.className = 'text-xs font-medium text-[#B93B32]';
      errEl.textContent = confirmError;
      confirmSection.append(errEl);
    }

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.disabled = isConfirmingPayment;
    confirmBtn.dataset.testid = 'confirm-interior-payment-btn';
    confirmBtn.className =
      'min-h-[46px] rounded-xl bg-[#165B68] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0F434D] disabled:opacity-60 normal-case whitespace-nowrap';
    confirmBtn.textContent = isConfirmingPayment
      ? 'A registar pedido...'
      : `Confirmar Pagamento (${formatKwanza(s.settings.interiorPriceKz)})`;
    confirmBtn.addEventListener('click', async () => {
      confirmError = '';
      isConfirmingPayment = true;
      render();
      const result = await callbacks.onConfirmInteriorPayment(chosenMethod);
      isConfirmingPayment = false;
      if (!result.ok) {
        confirmError = result.error ?? 'Não foi possível registar a confirmação. Tente novamente.';
        render();
        return;
      }
      if (result.whatsappUrl) {
        lastWhatsAppUrl = result.whatsappUrl;
        lastWhatsAppMessage = result.whatsappMessage ?? '';
        triggerExternalLink(result.whatsappUrl);
      }
      render();
    });

    confirmSection.append(confirmBtn);

    if (lastWhatsAppUrl) {
      const waCard = document.createElement('div');
      waCard.className = 'rounded-xl border border-[#BFD9DF] bg-[#EEF6F8] p-4 space-y-3';
      const waTitle = document.createElement('div');
      waTitle.className = 'text-sm font-bold text-[#1D232A]';
      waTitle.textContent = 'Pedido registado — envie o comprovativo no WhatsApp';
      const waHint = document.createElement('p');
      waHint.className = 'text-xs text-[#4E5A65]';
      waHint.textContent =
        'Se o WhatsApp não abriu automaticamente, clique no botão abaixo para enviar a mensagem pronta ao administrador.';

      const waBtns = document.createElement('div');
      waBtns.className = 'flex flex-wrap items-center gap-2.5';

      const waLink = document.createElement('a');
      waLink.href = lastWhatsAppUrl;
      waLink.target = '_blank';
      waLink.rel = 'noopener noreferrer';
      waLink.className =
        'inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#1D6B4F] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#15523C] whitespace-nowrap';
      waLink.textContent = 'Enviar Comprovativo no WhatsApp';

      const copyMsgBtn = document.createElement('button');
      copyMsgBtn.type = 'button';
      copyMsgBtn.className =
        'min-h-[42px] rounded-xl border border-[#BFD9DF] bg-white px-4 py-2.5 text-xs font-semibold text-[#165B68] hover:bg-[#F7FAFB] normal-case whitespace-nowrap';
      copyMsgBtn.textContent = 'Copiar mensagem';
      copyMsgBtn.addEventListener('click', () => {
        void copyValue(lastWhatsAppMessage, copyMsgBtn);
      });

      waBtns.append(waLink, copyMsgBtn);
      waCard.append(waTitle, waHint, waBtns);
      confirmSection.append(waCard);
    }

    container.append(confirmSection);

    // Support footer
    const supUrl = buildWhatsAppDirectChatUrl(
      s.settings.whatsappSupportNumber,
      `Olá suporte Habita Studio, tenho uma dúvida sobre o módulo Design de Interiores (${s.signedInEmail}).`,
    );
    if (supUrl) {
      const foot = document.createElement('div');
      foot.className = 'pt-1 text-xs text-[#64707C]';
      const a = document.createElement('a');
      a.href = supUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'font-medium text-[#165B68] hover:underline';
      a.textContent = `Precisa de ajuda? Falar no WhatsApp (${s.settings.whatsappSupportNumber})`;
      foot.append(a);
      container.append(foot);
    }

    return container;
  };

  const renderUnlockedStudio = (s: InteriorDesignViewState): HTMLElement => {
    ensureValidSelectedRoom(s.floorPlan);

    const container = document.createElement('div');
    container.className = 'mx-auto max-w-7xl px-4 py-5 sm:px-6 md:px-8 space-y-5 overflow-x-hidden';
    container.setAttribute('data-interior-studio', 'true');

    // Header
    const header = document.createElement('div');
    header.className =
      'flex flex-wrap items-end justify-between gap-3 border-b border-[#DED9CF] pb-4';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'min-w-0';
    const kicker = document.createElement('p');
    kicker.className = 'font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#165B68]';
    kicker.textContent = 'Estúdio de Design de Interiores · Baseado na Planta';

    const h1 = document.createElement('h1');
    h1.className = 'mt-1 font-display text-xl sm:text-2xl font-bold text-[#1D232A]';
    h1.textContent = s.floorPlan.title;

    const sub = document.createElement('p');
    sub.className = 'mt-0.5 text-xs text-[#55606B]';
    sub.textContent = `Escolha um cómodo da planta, defina estilo, paleta de cores e acabamentos para gerar uma perspetiva fotorrealista.`;
    titleWrap.append(kicker, h1, sub);

    const badge = document.createElement('div');
    badge.className =
      'font-mono-tech text-[11px] font-semibold uppercase tracking-wide text-[#14533C] rounded-lg border border-[#C6DEC9] bg-[#EEF7F1] px-3 py-1.5 shrink-0';
    badge.textContent = s.role === 'admin' ? 'Acesso Administrador' : 'Módulo Desbloqueado';

    header.append(titleWrap, badge);
    container.append(header);

    // Live Quota & 30-day Auto-Expiry Strip
    const q = quota ?? getFallbackQuota(s);
    const quotaCard = document.createElement('div');
    quotaCard.className =
      'rounded-2xl border border-[#DED9CF] bg-white px-4 py-3.5 sm:px-5 grid grid-cols-1 gap-3 sm:grid-cols-3 items-center';
    quotaCard.setAttribute('data-interior-quota-bar', 'true');

    // Storage bar
    const storageCol = document.createElement('div');
    storageCol.className = 'min-w-0 space-y-1.5';
    const storageTop = document.createElement('div');
    storageTop.className = 'flex items-center justify-between gap-2 text-[11px]';
    const storageLbl = document.createElement('span');
    storageLbl.className = 'font-semibold text-[#2E3740] truncate';
    storageLbl.textContent = `Espaço da Galeria (${q.savedCount} ${q.savedCount === 1 ? 'imagem' : 'imagens'})`;
    const storageVal = document.createElement('span');
    storageVal.className = 'font-mono-tech font-bold text-[#165B68] tabular-nums shrink-0';
    storageVal.textContent = `${formatBytesPt(q.usedBytes)} / ${q.storageQuotaMb} MB`;
    storageTop.append(storageLbl, storageVal);

    const barTrack = document.createElement('div');
    barTrack.className = 'h-2 w-full rounded-full bg-[#ECE8DF] overflow-hidden';
    const barFill = document.createElement('div');
    const barColor =
      q.percentUsed >= 95 ? 'bg-[#B93B32]' : q.percentUsed >= 75 ? 'bg-[#C47A2B]' : 'bg-[#165B68]';
    barFill.className = `h-full rounded-full transition-all duration-300 ${barColor}`;
    barFill.style.width = `${Math.max(q.usedBytes > 0 ? 4 : 0, q.percentUsed)}%`;
    barTrack.append(barFill);
    storageCol.append(storageTop, barTrack);

    // Monthly generation counter
    const genCol = document.createElement('div');
    genCol.className = 'min-w-0 sm:border-l sm:border-[#EAE5DA] sm:pl-4 space-y-0.5';
    const genLbl = document.createElement('div');
    genLbl.className = 'text-[11px] font-semibold text-[#55606B]';
    genLbl.textContent = 'Gerações com IA este mês';
    const genVal = document.createElement('div');
    genVal.className = 'font-mono-tech text-xs font-bold text-[#1D232A] tabular-nums';
    genVal.textContent = q.isUnlimited
      ? `${q.usedThisMonth} usadas · Admin sem limite`
      : `${q.usedThisMonth} / ${q.monthlyLimit} (${q.remainingGenerations} restantes)`;
    genCol.append(genLbl, genVal);

    // Auto-expiry policy
    const expCol = document.createElement('div');
    expCol.className = 'min-w-0 sm:border-l sm:border-[#EAE5DA] sm:pl-4 space-y-0.5';
    const expLbl = document.createElement('div');
    expLbl.className = 'text-[11px] font-semibold text-[#9A5A16]';
    expLbl.textContent = `Limpeza automática · ${q.retentionDays} dias`;
    const expVal = document.createElement('div');
    expVal.className = 'text-[11px] text-[#55606B] leading-snug';
    expVal.textContent = `Imagens guardadas expiram em ${q.retentionDays} dias. Baixe em PNG para guardar.`;
    expCol.append(expLbl, expVal);

    quotaCard.append(storageCol, genCol, expCol);
    container.append(quotaCard);

    // Main 12-col Grid
    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 gap-6 lg:grid-cols-12 items-start';

    // LEFT COLUMN: Controls (5 cols)
    const controlsCard = document.createElement('div');
    controlsCard.className =
      'min-w-0 w-full lg:col-span-5 rounded-2xl border border-[#DED9CF] bg-white p-4 sm:p-5 space-y-5';

    // 1. Room Picker
    const roomSection = document.createElement('div');
    roomSection.className = 'min-w-0 space-y-2';
    const roomLbl = document.createElement('label');
    roomLbl.htmlFor = 'int-room-select';
    roomLbl.className = 'block text-xs font-bold uppercase tracking-wide text-[#2E3740]';
    roomLbl.textContent = '1. Cómodo da Planta';

    const roomSelect = document.createElement('select');
    roomSelect.id = 'int-room-select';
    roomSelect.className =
      'min-h-[44px] w-full max-w-full rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-sm text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none';

    for (const r of s.floorPlan.rooms) {
      const opt = document.createElement('option');
      opt.value = r.id;
      const area = (r.width * r.depth).toFixed(1);
      opt.textContent = `${r.name} (${r.width.toFixed(1)}×${r.depth.toFixed(1)}m · ${area} m²)`;
      if (r.id === selectedRoomId) opt.selected = true;
      roomSelect.append(opt);
    }
    const customOpt = document.createElement('option');
    customOpt.value = '__custom__';
    customOpt.textContent = '+ Outro ambiente personalizado';
    if (selectedRoomId === '__custom__') customOpt.selected = true;
    roomSelect.append(customOpt);

    roomSelect.addEventListener('change', () => {
      selectedRoomId = roomSelect.value;
      render();
    });
    roomSection.append(roomLbl, roomSelect);

    const activeRoomCtx =
      selectedRoomId !== '__custom__'
        ? extractRoomContextForInterior(s.floorPlan, selectedRoomId)
        : null;

    if (selectedRoomId === '__custom__') {
      const customInp = document.createElement('input');
      customInp.type = 'text';
      customInp.value = customRoomName;
      customInp.placeholder = 'Ex.: Sala de Jantar, Suíte Master, Varanda Gourmet';
      customInp.className =
        'min-h-[42px] w-full rounded-xl border border-[#D4CFC4] bg-white px-3 py-2 text-sm text-[#1D232A] focus:border-[#165B68] focus:outline-none';
      customInp.addEventListener('input', () => {
        customRoomName = customInp.value;
      });
      roomSection.append(customInp);
    } else if (activeRoomCtx) {
      const ctxHint = document.createElement('div');
      ctxHint.className =
        'rounded-lg bg-[#FAF8F3] border border-[#EAE5DA] px-3 py-2 text-[11px] text-[#55606B] flex flex-wrap gap-x-3 gap-y-1';
      const areaM2 = (activeRoomCtx.roomWidthM * activeRoomCtx.roomDepthM).toFixed(1);
      const parts = [
        `${activeRoomCtx.roomWidthM.toFixed(1)}m × ${activeRoomCtx.roomDepthM.toFixed(1)}m (${areaM2} m²)`,
        `${activeRoomCtx.windowCount} janela(s) · ${activeRoomCtx.doorCount} porta(s)`,
      ];
      if (activeRoomCtx.furnitureNames.length > 0) {
        parts.push(`Mobiliário da planta: ${activeRoomCtx.furnitureNames.slice(0, 4).join(', ')}`);
      }
      ctxHint.textContent = parts.join(' · ');
      roomSection.append(ctxHint);
    }
    controlsCard.append(roomSection);

    // 2. Interior Style
    const styleSection = document.createElement('div');
    styleSection.className = 'space-y-2';
    const styleLbl = document.createElement('div');
    styleLbl.className = 'text-xs font-bold uppercase tracking-wide text-[#2E3740]';
    styleLbl.textContent = '2. Estilo de Decoração';

    const styleGrid = document.createElement('div');
    styleGrid.className = 'grid grid-cols-2 gap-2';
    for (const st of INTERIOR_STYLES) {
      const isSelected = styleId === st.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = isSelected
        ? 'min-w-0 rounded-xl border-2 border-[#165B68] bg-[#EEF6F8] p-2.5 text-left transition-colors normal-case break-words'
        : 'min-w-0 rounded-xl border border-[#DED9CF] bg-[#FAF8F3] p-2.5 text-left hover:border-[#B9B3A5] transition-colors normal-case break-words';
      const t = document.createElement('div');
      t.className = 'text-xs font-bold text-[#1D232A]';
      t.textContent = st.label;
      const d = document.createElement('div');
      d.className = 'mt-0.5 text-[10px] leading-snug text-[#55606B]';
      d.textContent = st.subtitle;
      btn.append(t, d);
      btn.addEventListener('click', () => {
        styleId = st.id;
        render();
      });
      styleGrid.append(btn);
    }
    styleSection.append(styleLbl, styleGrid);
    controlsCard.append(styleSection);

    // 3. Color Palette
    const palSection = document.createElement('div');
    palSection.className = 'space-y-2';
    const palLbl = document.createElement('div');
    palLbl.className = 'text-xs font-bold uppercase tracking-wide text-[#2E3740]';
    palLbl.textContent = '3. Paleta de Cores';

    const palGrid = document.createElement('div');
    palGrid.className = 'grid grid-cols-2 gap-2';
    for (const pal of INTERIOR_PALETTES) {
      const isSelected = paletteId === pal.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = isSelected
        ? 'min-w-0 rounded-xl border-2 border-[#165B68] bg-[#EEF6F8] p-2.5 text-left transition-colors normal-case space-y-1.5 break-words'
        : 'min-w-0 rounded-xl border border-[#DED9CF] bg-[#FAF8F3] p-2.5 text-left hover:border-[#B9B3A5] transition-colors normal-case space-y-1.5 break-words';

      const swatchRow = document.createElement('div');
      swatchRow.className = 'flex items-center gap-1.5';
      for (const hex of pal.swatches) {
        const dot = document.createElement('span');
        dot.className = 'inline-block h-4 w-4 rounded-full border border-black/15 shrink-0';
        dot.style.backgroundColor = hex;
        swatchRow.append(dot);
      }

      const nameEl = document.createElement('div');
      nameEl.className = 'text-xs font-semibold text-[#1D232A]';
      nameEl.textContent = pal.label;

      btn.append(swatchRow, nameEl);
      btn.addEventListener('click', () => {
        paletteId = pal.id;
        render();
      });
      palGrid.append(btn);
    }

    const colorInpLbl = document.createElement('label');
    colorInpLbl.htmlFor = 'int-custom-colors';
    colorInpLbl.className = 'block pt-1 text-[11px] font-semibold text-[#4E5A65]';
    colorInpLbl.textContent = 'Cores específicas (opcional)';
    const colorInp = document.createElement('input');
    colorInp.id = 'int-custom-colors';
    colorInp.type = 'text';
    colorInp.value = customColors;
    colorInp.placeholder = 'Ex.: parede principal bege areia, sofá terracota, cortina linho';
    colorInp.className =
      'min-h-[42px] w-full rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-xs text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none';
    colorInp.addEventListener('input', () => {
      customColors = colorInp.value;
    });

    palSection.append(palLbl, palGrid, colorInpLbl, colorInp);
    controlsCard.append(palSection);

    // 4. Flooring, Lighting, Angle, Aspect Ratio
    const techGrid = document.createElement('div');
    techGrid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-3';

    const makeSelect = <T extends string>(
      id: string,
      label: string,
      options: { id: T; label: string }[],
      current: T,
      onChange: (val: T) => void,
    ) => {
      const box = document.createElement('div');
      const l = document.createElement('label');
      l.htmlFor = id;
      l.className = 'block text-[11px] font-semibold text-[#4E5A65]';
      l.textContent = label;
      const sel = document.createElement('select');
      sel.id = id;
      sel.className =
        'mt-1 min-h-[40px] w-full rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-2.5 py-1.5 text-xs text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none';
      for (const o of options) {
        const opt = document.createElement('option');
        opt.value = o.id;
        opt.textContent = o.label;
        if (o.id === current) opt.selected = true;
        sel.append(opt);
      }
      sel.addEventListener('change', () => onChange(sel.value as T));
      box.append(l, sel);
      return box;
    };

    techGrid.append(
      makeSelect('int-flooring', 'Piso / Revestimento', INTERIOR_FLOORINGS, flooringId, (v) => {
        flooringId = v;
      }),
      makeSelect('int-lighting', 'Iluminação', INTERIOR_LIGHTING, lightingId, (v) => {
        lightingId = v;
      }),
      makeSelect('int-angle', 'Ângulo da Câmara', INTERIOR_ANGLES, angleId, (v) => {
        angleId = v;
      }),
      makeSelect('int-ratio', 'Formato da Imagem', INTERIOR_ASPECT_RATIOS, aspectRatio, (v) => {
        aspectRatio = v;
      }),
    );
    controlsCard.append(techGrid);

    // 5. Extra Notes
    const notesBox = document.createElement('div');
    notesBox.className = 'space-y-1';
    const notesLbl = document.createElement('label');
    notesLbl.htmlFor = 'int-custom-notes';
    notesLbl.className = 'block text-[11px] font-semibold text-[#4E5A65]';
    notesLbl.textContent = 'Detalhes e preferências (opcional)';
    const notesArea = document.createElement('textarea');
    notesArea.id = 'int-custom-notes';
    notesArea.rows = 2;
    notesArea.value = customNotes;
    notesArea.placeholder =
      'Ex.: painel ripado para TV, tapete claro, plantas naturais, lustre moderno...';
    notesArea.className =
      'w-full rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-xs text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none resize-y';
    notesArea.addEventListener('input', () => {
      customNotes = notesArea.value;
    });
    notesBox.append(notesLbl, notesArea);
    controlsCard.append(notesBox);

    // 6. Optional Reference Photo Upload (max interiorMaxUploadKb, auto-compressed)
    const uploadBox = document.createElement('div');
    uploadBox.className =
      'min-w-0 overflow-hidden rounded-xl border border-dashed border-[#C9C2B4] bg-[#FAF8F3] p-3.5 space-y-2.5';
    uploadBox.setAttribute('data-interior-photo-upload', 'true');

    const maxKb = q.maxUploadKb;
    const maxLabel =
      maxKb >= 1024 ? `${(maxKb / 1024).toFixed(1).replace('.0', '')} MB` : `${maxKb} KB`;

    const uploadHead = document.createElement('div');
    uploadHead.className = 'flex items-center justify-between gap-2';
    const uploadLbl = document.createElement('label');
    uploadLbl.htmlFor = 'int-ref-photo-input';
    uploadLbl.className = 'text-[11px] font-bold uppercase tracking-wide text-[#2E3740]';
    uploadLbl.textContent = 'Foto do espaço / inspiração (opcional)';
    const uploadBadge = document.createElement('span');
    uploadBadge.className = 'font-mono-tech text-[10px] font-semibold text-[#165B68] shrink-0';
    uploadBadge.textContent = `Até ${maxLabel}`;
    uploadHead.append(uploadLbl, uploadBadge);

    const uploadHelp = document.createElement('p');
    uploadHelp.className = 'text-[11px] text-[#55606B] leading-snug';
    uploadHelp.textContent = `Envie uma foto JPG, PNG ou WebP (máx. ${maxLabel}). Otimizamos automaticamente para poupar o seu espaço.`;

    const fileInput = document.createElement('input');
    fileInput.id = 'int-ref-photo-input';
    fileInput.type = 'file';
    fileInput.accept = 'image/jpeg,image/png,image/webp';
    fileInput.className =
      'block w-full max-w-full overflow-hidden text-xs text-[#4E5A65] file:mr-2 file:rounded-lg file:border-0 file:bg-[#165B68] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-[#0F434D] cursor-pointer';
    fileInput.addEventListener('change', () => {
      const f = fileInput.files?.[0];
      if (f) {
        void handleReferenceFileSelected(f);
      }
      fileInput.value = '';
    });

    uploadBox.append(uploadHead, uploadHelp, fileInput);

    if (referenceError) {
      const refErr = document.createElement('div');
      refErr.className =
        'rounded-lg border border-[#E6C5C2] bg-[#FDF2F2] px-2.5 py-1.5 text-[11px] font-medium text-[#9A2D25]';
      refErr.setAttribute('role', 'alert');
      refErr.textContent = referenceError;
      uploadBox.append(refErr);
    }

    if (referencePhoto) {
      const prevRow = document.createElement('div');
      prevRow.className =
        'flex items-center gap-3 rounded-xl border border-[#DED9CF] bg-white p-2';
      prevRow.setAttribute('data-interior-ref-preview', 'true');

      const thumb = document.createElement('img');
      thumb.src = referencePhoto.dataUrl;
      thumb.alt = `Foto de referência: ${referencePhoto.fileName}`;
      thumb.setAttribute('referrerpolicy', 'no-referrer');
      thumb.className = 'h-12 w-16 rounded-lg object-cover shrink-0 border border-[#EAE5DA]';

      const info = document.createElement('div');
      info.className = 'min-w-0 flex-1';
      const fn = document.createElement('div');
      fn.className = 'text-xs font-semibold text-[#1D232A] truncate';
      fn.textContent = referencePhoto.fileName;
      const sz = document.createElement('div');
      sz.className = 'font-mono-tech text-[10px] text-[#14533C]';
      sz.textContent = `Otimizada: ${formatBytesPt(referencePhoto.originalBytes)} → ${formatBytesPt(referencePhoto.compressedBytes)}`;
      info.append(fn, sz);

      const rmBtn = document.createElement('button');
      rmBtn.type = 'button';
      rmBtn.className =
        'min-h-[32px] rounded-lg border border-[#E6C5C2] bg-[#FDF2F2] px-2.5 py-1 text-[11px] font-semibold text-[#9A2D25] hover:bg-[#F9E3E1] normal-case shrink-0';
      rmBtn.textContent = 'Remover';
      rmBtn.addEventListener('click', () => {
        referencePhoto = null;
        referenceError = '';
        render();
      });

      prevRow.append(thumb, info, rmBtn);
      uploadBox.append(prevRow);
    }
    controlsCard.append(uploadBox);

    // Generate CTA
    const genBtn = document.createElement('button');
    genBtn.type = 'button';
    const reachedMonthlyLimit = !q.isUnlimited && q.usedThisMonth >= q.monthlyLimit;
    genBtn.disabled = isGenerating || reachedMonthlyLimit;
    genBtn.dataset.testid = 'generate-interior-btn';
    genBtn.className =
      'min-h-[48px] w-full rounded-xl bg-[#165B68] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0F434D] disabled:opacity-60 normal-case';
    genBtn.textContent = isGenerating
      ? 'A gerar design de interiores...'
      : reachedMonthlyLimit
        ? `Limite mensal atingido (${q.monthlyLimit}/${q.monthlyLimit})`
        : referencePhoto
          ? 'Redecorar Foto de Referência'
          : 'Gerar Design de Interiores';
    genBtn.addEventListener('click', () => {
      void requestInteriorGeneration();
    });
    controlsCard.append(genBtn);

    // RIGHT COLUMN: Render Stage & Iterative Editor (7 cols)
    const stageCol = document.createElement('div');
    stageCol.className = 'min-w-0 w-full lg:col-span-7 space-y-4';

    if (generationError) {
      const errBox = document.createElement('div');
      errBox.className =
        'rounded-xl border border-[#E6C5C2] bg-[#FDF2F2] px-4 py-3 text-xs font-medium text-[#9A2D25]';
      errBox.setAttribute('role', 'alert');
      errBox.textContent = generationError;
      stageCol.append(errBox);
    }

    if (quotaNotice) {
      const noticeBox = document.createElement('div');
      noticeBox.className =
        'rounded-xl border border-[#E8D5B8] bg-[#FFF8EC] px-4 py-3 text-xs font-medium text-[#8C5214]';
      noticeBox.textContent = quotaNotice;
      stageCol.append(noticeBox);
    }

    const activeRender =
      history.find((item) => item.id === activeRenderId) ?? history[0] ?? null;

    if (!activeRender) {
      const previewCard = document.createElement('div');
      previewCard.className =
        'rounded-2xl border border-[#DED9CF] bg-white p-6 sm:p-10 flex flex-col items-center justify-center text-center min-h-[420px] space-y-5';

      const currentPalette =
        INTERIOR_PALETTES.find((p) => p.id === paletteId) ?? INTERIOR_PALETTES[0];
      const currentStyle = INTERIOR_STYLES.find((st) => st.id === styleId) ?? INTERIOR_STYLES[0];
      const targetName = activeRoomCtx?.roomName ?? (customRoomName.trim() || 'Ambiente');

      const swatchBanner = document.createElement('div');
      swatchBanner.className = 'flex items-center gap-2';
      for (const hex of currentPalette.swatches) {
        const sDot = document.createElement('span');
        sDot.className = 'h-9 w-9 rounded-full border-2 border-white shadow-sm';
        sDot.style.backgroundColor = hex;
        swatchBanner.append(sDot);
      }

      const emptyTitle = document.createElement('h2');
      emptyTitle.className = 'font-display text-xl font-bold text-[#1D232A]';
      emptyTitle.textContent = `Pronto para desenhar: ${targetName}`;

      const emptyDesc = document.createElement('p');
      emptyDesc.className = 'max-w-md text-xs sm:text-sm text-[#55606B] leading-relaxed';
      emptyDesc.textContent = activeRoomCtx
        ? `Estilo ${currentStyle.label} · Paleta ${currentPalette.label} · Dimensões da planta: ${activeRoomCtx.roomWidthM.toFixed(1)} × ${activeRoomCtx.roomDepthM.toFixed(1)} m. Clique em "Gerar Design de Interiores" para visualizar o resultado.`
        : `Estilo ${currentStyle.label} · Paleta ${currentPalette.label}. Clique em "Gerar Design de Interiores" para visualizar a proposta do ambiente.`;

      const quickBtn = document.createElement('button');
      quickBtn.type = 'button';
      quickBtn.disabled = isGenerating;
      quickBtn.className =
        'min-h-[44px] rounded-xl bg-[#9A5A16] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#7D4912] disabled:opacity-60 normal-case';
      quickBtn.textContent = 'Gerar Primeira Proposta';
      quickBtn.addEventListener('click', () => {
        void requestInteriorGeneration();
      });

      previewCard.append(swatchBanner, emptyTitle, emptyDesc, quickBtn);
      stageCol.append(previewCard);
    } else {
      const renderCard = document.createElement('div');
      renderCard.className = 'rounded-2xl border border-[#DED9CF] bg-white overflow-hidden';

      const imgWrap = document.createElement('div');
      imgWrap.className = 'relative bg-[#1D232A] flex items-center justify-center min-h-[280px]';
      const img = document.createElement('img');
      img.src = activeRender.imageDataUrl;
      img.alt = `Design de interiores — ${activeRender.roomName}`;
      img.setAttribute('referrerpolicy', 'no-referrer');
      img.className = 'w-full max-h-[540px] object-contain';
      imgWrap.append(img);

      const metaBar = document.createElement('div');
      metaBar.className =
        'p-4 sm:p-5 border-t border-[#EAE5DA] flex flex-wrap items-center justify-between gap-3';

      const metaInfo = document.createElement('div');
      metaInfo.className = 'space-y-0.5 min-w-0';
      const rTitle = document.createElement('div');
      rTitle.className = 'font-display text-base font-bold text-[#1D232A]';
      rTitle.textContent = activeRender.roomName;
      const rSub = document.createElement('div');
      rSub.className = 'text-xs text-[#55606B]';
      rSub.textContent = `${activeRender.styleLabel} · ${activeRender.paletteLabel} · ${activeRender.dimensionsLabel}`;
      metaInfo.append(rTitle, rSub);
      if (activeRender.editNote) {
        const ed = document.createElement('div');
        ed.className = 'text-[11px] font-medium text-[#165B68]';
        ed.textContent = `Ajuste aplicado: "${activeRender.editNote}"`;
        metaInfo.append(ed);
      }

      if (activeRender.expiresAt) {
        const expDays = daysUntilExpiry(activeRender.expiresAt);
        const expMeta = document.createElement('div');
        expMeta.className = 'font-mono-tech text-[10px] text-[#7A6340]';
        const sizePart = activeRender.sizeBytes ? `${formatBytesPt(activeRender.sizeBytes)} · ` : '';
        expMeta.textContent = `${sizePart}Guardada na galeria · Expira em ${expDays} ${expDays === 1 ? 'dia' : 'dias'}`;
        metaInfo.append(expMeta);
      }

      const metaActions = document.createElement('div');
      metaActions.className = 'flex flex-wrap items-center gap-2 shrink-0';

      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className =
        'min-h-[40px] rounded-xl bg-[#165B68] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case whitespace-nowrap';
      dlBtn.textContent = 'Baixar Imagem (PNG)';
      dlBtn.addEventListener('click', () => downloadRenderPng(activeRender));

      const regenBtn = document.createElement('button');
      regenBtn.type = 'button';
      regenBtn.disabled = isGenerating || reachedMonthlyLimit;
      regenBtn.className =
        'min-h-[40px] rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-3.5 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#ECE8DF] disabled:opacity-60 normal-case whitespace-nowrap';
      regenBtn.textContent = 'Nova Variação';
      regenBtn.addEventListener('click', () => {
        void requestInteriorGeneration();
      });

      metaActions.append(dlBtn, regenBtn);

      if (!activeRender.dbId) {
        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.disabled = savingRenderId === activeRender.id;
        saveBtn.className =
          'min-h-[40px] rounded-xl border border-[#C6DEC9] bg-[#EEF7F1] px-3.5 py-2 text-xs font-semibold text-[#14533C] hover:bg-[#E1F1E6] disabled:opacity-60 normal-case whitespace-nowrap';
        saveBtn.textContent =
          savingRenderId === activeRender.id ? 'A guardar...' : 'Guardar na Galeria';
        saveBtn.addEventListener('click', () => {
          void persistRenderToGallery(activeRender, false);
        });
        metaActions.append(saveBtn);
      } else {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.disabled = deletingRenderDbId === activeRender.dbId;
        delBtn.setAttribute('aria-label', `Eliminar ${activeRender.roomName} da galeria`);
        delBtn.className =
          'min-h-[40px] rounded-xl border border-[#E6C5C2] bg-[#FDF2F2] px-3 py-2 text-xs font-semibold text-[#9A2D25] hover:bg-[#F9E3E1] disabled:opacity-60 normal-case whitespace-nowrap';
        delBtn.textContent =
          deletingRenderDbId === activeRender.dbId ? 'A eliminar...' : 'Eliminar';
        delBtn.addEventListener('click', () => {
          void deleteSavedRender(activeRender);
        });
        metaActions.append(delBtn);
      }

      metaBar.append(metaInfo, metaActions);

      renderCard.append(imgWrap, metaBar);
      stageCol.append(renderCard);

      // Iterative Edit Box
      const editCard = document.createElement('div');
      editCard.className = 'rounded-2xl border border-[#DED9CF] bg-white p-4 sm:p-5 space-y-3';
      const editTitle = document.createElement('div');
      editTitle.className = 'font-display text-sm font-bold text-[#1D232A]';
      editTitle.textContent = 'Ajustar este interior (mantendo a perspetiva)';
      const editForm = document.createElement('form');
      editForm.className = 'flex flex-col sm:flex-row gap-2.5';
      const editInp = document.createElement('input');
      editInp.type = 'text';
      editInp.value = editDraft;
      editInp.placeholder =
        'Ex.: mudar parede do fundo para azul petróleo, colocar sofá creme e tapete maior...';
      editInp.className =
        'min-h-[44px] flex-1 rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-3.5 py-2 text-xs text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none';
      editInp.addEventListener('input', () => {
        editDraft = editInp.value;
      });
      const editBtn = document.createElement('button');
      editBtn.type = 'submit';
      editBtn.disabled = isGenerating || reachedMonthlyLimit;
      editBtn.className =
        'min-h-[44px] rounded-xl bg-[#9A5A16] px-5 py-2 text-xs font-semibold text-white hover:bg-[#7D4912] disabled:opacity-60 normal-case whitespace-nowrap shrink-0';
      editBtn.textContent = 'Aplicar Ajuste';
      editForm.append(editInp, editBtn);
      editForm.addEventListener('submit', (e) => {
        e.preventDefault();
        void requestInteriorGeneration({ editFrom: activeRender });
      });
      editCard.append(editTitle, editForm);
      stageCol.append(editCard);

      // Saved & Session Gallery Strip
      if (history.length > 0) {
        const galCard = document.createElement('div');
        galCard.className = 'rounded-2xl border border-[#DED9CF] bg-white p-4 space-y-2.5';
        galCard.setAttribute('data-interior-gallery', 'true');
        const galHead = document.createElement('div');
        galHead.className = 'flex flex-wrap items-center justify-between gap-2';
        const galTitle = document.createElement('div');
        galTitle.className = 'font-mono-tech text-[11px] uppercase text-[#606B76]';
        galTitle.textContent = `Galeria Guardada (${history.length}) · Expira em ${q.retentionDays} dias`;
        galHead.append(galTitle);
        const strip = document.createElement('div');
        strip.className = 'flex items-center gap-2.5 overflow-x-auto pb-1';
        for (const item of history) {
          const isCurr = item.id === activeRender.id;
          const thumbWrap = document.createElement('div');
          thumbWrap.className = isCurr
            ? 'shrink-0 w-32 rounded-xl border-2 border-[#165B68] overflow-hidden bg-[#FAF8F3]'
            : 'shrink-0 w-32 rounded-xl border border-[#DED9CF] overflow-hidden bg-[#FAF8F3] hover:border-[#9A5A16]';

          const thumbBtn = document.createElement('button');
          thumbBtn.type = 'button';
          thumbBtn.className = 'w-full text-left normal-case block';
          const tImg = document.createElement('img');
          tImg.src = item.imageDataUrl;
          tImg.alt = item.roomName;
          tImg.setAttribute('referrerpolicy', 'no-referrer');
          tImg.className = 'h-16 w-full object-cover';
          const tCap = document.createElement('div');
          tCap.className = 'px-2 pt-1 text-[10px] font-semibold text-[#1D232A] truncate';
          tCap.textContent = item.roomName;
          const tMeta = document.createElement('div');
          tMeta.className = 'px-2 pb-1.5 font-mono-tech text-[9px] text-[#606B76] truncate';
          if (item.expiresAt) {
            const dLeft = daysUntilExpiry(item.expiresAt);
            tMeta.textContent = `${item.sizeBytes ? formatBytesPt(item.sizeBytes) + ' · ' : ''}${dLeft}d`;
          } else {
            tMeta.textContent = 'Apenas nesta sessão';
          }
          thumbBtn.append(tImg, tCap, tMeta);
          thumbBtn.addEventListener('click', () => {
            activeRenderId = item.id;
            render();
          });
          thumbWrap.append(thumbBtn);
          strip.append(thumbWrap);
        }
        galCard.append(galHead, strip);
        stageCol.append(galCard);
      }
    }

    grid.append(controlsCard, stageCol);
    container.append(grid);
    return container;
  };

  const render = () => {
    if (!state) return;
    wrapper.innerHTML = '';
    const unlocked = canAccessInteriorStudio(state.role, state.interiorAccessStatus);
    if (unlocked) {
      wrapper.append(renderUnlockedStudio(state));
    } else {
      wrapper.append(renderLockedPaywall(state));
    }
  };

  return {
    element: wrapper,
    update(next) {
      const methodChanged =
        next.interiorPaymentMethod &&
        (!state || state.interiorPaymentMethod !== next.interiorPaymentMethod);
      const userChanged = !state || state.signedInEmail !== next.signedInEmail;
      state = next;
      if (userChanged) {
        history = [];
        activeRenderId = null;
        quota = null;
        galleryLoadedForEmail = '';
      }
      if (methodChanged && next.interiorPaymentMethod) {
        chosenMethod = next.interiorPaymentMethod;
      }
      render();
      if (canAccessInteriorStudio(next.role, next.interiorAccessStatus)) {
        void loadSavedGallery();
      }
    },
  };
}
