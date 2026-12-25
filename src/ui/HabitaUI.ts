import type { User } from 'firebase/auth';
import {
  ARCHETYPE_DESCRIPTIONS,
  ARCHETYPE_LABELS,
  ARCHETYPE_TO_BUILDING_TYPE,
  ARCHITECTURAL_STYLE_HINTS,
  ARCHITECTURAL_STYLE_LABELS,
  ARCHITECTURAL_STYLE_PALETTES,
  BUILDING_TYPE_LABELS,
  FLOORPLAN_PRESETS,
  MODULE_LABELS,
  buildEditableLayeredSvg,
  buildTechnicalA3Svg,
  computeAreaBreakdown,
  computePoolRect,
  estimateConstructionCost,
  formatKwanza,
  generateModularFloorPlan,
  getFloorName,
  getFloorRooms,
  getStoryLabel,
  normalizeFloorPlanSpec,
  type ArchitecturalStyle,
  type BuildingArchetype,
  type FloorPlanSpec,
  type PoolPosition,
  type ProjectModule,
  type WcDistributionMode,
} from '../logic/floorplan.ts';
import type { ElectricalPointKind, ElectricalViewMode } from '../logic/electrical.ts';
import DOMPurify from 'dompurify';
import {
  DEFAULT_PROJECT_TEMPLATES,
  TEMPLATE_CATEGORIES,
  TEMPLATE_FEATURE_FILTERS,
  filterProjectTemplates,
  instantiateProjectTemplate,
  type CatalogProjectTemplate,
  type TemplateCategoryId,
  type TemplateFeatureFilter,
} from '../logic/projectCatalog.ts';
import { createAutoHideScrollTopButton } from './scrollTopButton.ts';
import {
  renderBookmarkIconSvg,
  renderCube3DIconSvg,
  renderDownloadIconSvg,
} from './saveIcon.ts';
import {
  DEFAULT_PAYMENT_SETTINGS,
  type PaymentMethod,
  type PaymentMethodItem,
  type PaymentSettings,
} from '../logic/paymentSettings.ts';
import {
  deriveAccessGate,
  isValidPhoneNumber,
  type AccessGate,
} from '../logic/validation.ts';
import type { EmailAccountProfile } from '../lib/firebase.ts';
import type { DownloadEventRecord, DownloadFormat } from '../logic/downloadHistory.ts';
import {
  buildDownloadPlantKey,
  formatShortPlanDate,
  getDownloadQuotaStatus,
  getPlanPriceForTier,
  getPlanQuotaStatus,
  PLAN_DEFAULTS,
  type PlanTier,
} from '../logic/plans.ts';
import {
  buildPaymentSignatureReference,
  describeCapturedPaymentMethod,
  shouldPersistPaymentIntent,
} from '../logic/paymentIntent.ts';
import { trackMetaCompleteRegistration, trackMetaPurchase } from '../lib/metaPixel.ts';
import type { AuthSignInResult } from './authModal.ts';
import { withProcessing } from '../lib/loadingOverlay.ts';
import type {
  BackgroundPreset,
  HabitaXRScene,
  LightingPreset,
  MaquetteViewMode,
} from '../scene/HabitaXRScene.ts';
import type { LayeredSvgController } from './svgEditor.ts';
import {
  addFurnitureToFirstRoom,
  addOpeningToFirstRoom,
  renderElementBottomSheet,
  type SelectedElementRef,
} from './elementSheet.ts';
import type { createDriveGmailView } from './driveGmailView.ts';
import { createHomeView } from './homeView.ts';
import { renderExteriorShotDataUrl } from './isoPreviewCanvas.ts';
import type { createCompleteProfileView } from './completeProfileView.ts';
import type { ConfirmPaymentResult, createPaymentsView } from './paymentsView.ts';
import type {
  AdminBillingSummary,
  AdminPwaMetrics,
  AdminTab,
  AdminUserRow,
  createAdminView,
} from './adminView.ts';
import type { PlanLightboxOptions } from './planLightbox.ts';
import type { createWalkTourOverlay, InteriorViewSubMode } from './walkTourOverlay.ts';
import { pwaManager, type PwaSyncPayload } from '../lib/pwa.ts';
import { installGlobalDoubleClickGuard, runLockedAction } from '../lib/clickGuard.ts';
import {
  buildAdminNotificationReadKey,
  buildSmsReminderMessage,
  computePendingWaitInfo,
  countUnreadAdminNotifications,
  evaluateDueAdminAlerts,
  getStageLabel,
  isExpiredPendingWait,
  loadAdminAlertSettings,
  loadFiredAlertKeys,
  loadReadNotificationKeys,
  markAdminNotificationsRead,
  saveAdminAlertSettings,
  saveFiredAlertKeys,
  type AdminAlertSettings,
  type AdminAlertStage,
} from '../logic/adminAlerts.ts';

const AUTH_HINT_STORAGE_KEY = 'habita_auth_hint';
const LAST_ROUTE_STORAGE_KEY = 'habita_last_route_v1';
const PUBLIC_PLAN_PRICE_STORAGE_KEY = 'habita_public_plan_kz';
const PUBLIC_MONTHLY_PRICE_STORAGE_KEY = 'habita_public_monthly_kz';
const PUBLIC_MONTHLY_LIMIT_STORAGE_KEY = 'habita_public_monthly_limit';

type PortalArea = 'home' | 'complete_profile' | 'payments' | 'user' | 'admin';
type UserSubTab = 'maquette' | 'walk' | 'floorplan' | 'drive' | 'account';

interface PersistedRouteState {
  portal: PortalArea;
  userSubTab: UserSubTab;
  studioViewMode: 'vitrine' | 'editor';
  adminTab: AdminTab;
}

interface SavedProjectRow {
  id: number;
  title: string;
  projectType: string;
  summary: string;
  payloadJson: string;
  createdAt: string;
  updatedAt: string;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function readStoredBgPreset(): BackgroundPreset {
  try {
    const v = window.localStorage.getItem('habita_bg_preset');
    if (v === 'branco' || v === 'preto' || v === 'padrao') return v;
  } catch {
    // Ignore storage unavailability
  }
  return 'padrao';
}

export class HabitaUI {
  private root: HTMLElement;
  private scene: HabitaXRScene | null = null;
  private xrLoadPromise: Promise<HabitaXRScene | null> | null = null;
  private xrLoading = false;
  private xrLoadError = false;
  private currentCameraView: MaquetteViewMode = 'exterior';
  private maquetteFloorIndex = 0;
  private show3dDimensions = false;

  private activePortal: PortalArea = 'home';
  private userSubTab: UserSubTab = 'floorplan';
  private mobileMenuOpen = false;
  private dockCollapsed = false;

  private currentFloorPlan: FloorPlanSpec = FLOORPLAN_PRESETS.casa_terrea;
  private activeFloorIndex = 0;
  private showFurniture2D = false;
  private addToolbarOpen = false;
  private planViewMode: ElectricalViewMode = 'arch';
  private selectedElement: SelectedElementRef | null = null;
  private selectedArchetype: BuildingArchetype = 'vivenda_t2';
  private selectedStyle: ArchitecturalStyle = 'livre';
  private selectedBathrooms: number | null = null;
  private selectedCorridorMode: 'auto' | 'com' | 'sem' = 'auto';
  private selectedWcDistribution: WcDistributionMode = 'auto';
  private customExtrasText = '';
  private selectedPoolPosition: PoolPosition = 'rear_right';
  private selectedModules = new Set<ProjectModule>(['varanda', 'garagem']);
  private configPanelOpen = false;
  private isNewProjectMode = false;
  private newProjectTitleDraft = '';
  private newProjectTypePicked: BuildingArchetype | '' = '';
  private newProjectWidthDraft = '';
  private newProjectDepthDraft = '';
  private variationCounter = 0;
  private layoutVariationStep = 0;
  private layoutVariationBase: FloorPlanSpec | null = null;
  private ideaHistory: FloorPlanSpec[] = [];
  private ideaHistoryIndex = -1;
  private savedProjects: SavedProjectRow[] = [];
  private savedTemplateIdSet = new Set<string>();
  private projectsPanelOpen = false;
  private projectsLoading = false;
  private renamingProjectId: number | null = null;
  private templateCategory: TemplateCategoryId = 'all';
  private templateFeature: TemplateFeatureFilter = 'all';
  private templateSearch = '';
  private templateShowAll = false;
  private vitrineCatMenuOpen = false;
  private vitrineCatSearch = '';
  private vitrineFeatureMenuOpen = false;
  private vitrineFeatureSearch = '';
  private studioViewMode: 'vitrine' | 'editor' = 'vitrine';
  private templatePage = 1;
  private previewingTemplateId: string | null = null;
  private previewTemplateFloorIndex = 0;
  private templateThumbCache = new Map<string, string>();
  private savingTemplateIds = new Set<string>();
  private downloadingTemplateIds = new Set<string>();
  private currentLighting: LightingPreset = 'manha';
  private currentBackground: BackgroundPreset = 'padrao';
  private currentRoofCutaway = false;
  private currentAutoRotate = true;

  private googleUser: User | null = null;
  private emailUser: EmailAccountProfile | null = null;
  private workspaceToken: string | null = null;

  private serverRole = 'user';
  private serverDisplayName = '';
  private serverPhone = '';
  private serverAuthProvider: 'google' | 'apple' | 'email' = 'google';
  private serverProfileCompleted = false;
  private serverApprovalStatus: 'pendente' | 'aprovado' | 'arquivado' = 'pendente';
  private serverPlanTier: PlanTier = 'mensal_1000';
  private serverRequestedPlanTier: PlanTier | null = null;
  private serverPlanExpiresAt: string | null = null;
  private serverGenerationsUsed = 0;
  private preferredPaymentPlanTier: PlanTier | null = null;
  private serverSelectedPaymentMethod: PaymentMethod | null = null;
  private serverPaymentReference = '';
  private serverPaymentConfirmedAt: string | null = null;
  private paymentIntentTimer: number | null = null;
  private lastSavedPaymentIntentKey: string | null = null;
  private downloadedPlantKeys = new Set<string>();
  private downloadedPlantKeysLoaded = false;
  private myProfileUnsub: (() => void) | null = null;
  private installPopupShownThisSession = false;
  private installPopupEl: HTMLElement | null = null;
  private sessionRestoring = false;
  private sessionRestoreOverlayEl: HTMLElement | null = null;
  private sessionRestoreTimer: number | null = null;
  private savedAdminTabDraft: AdminTab | null = null;

  private managedUsers: AdminUserRow[] = [];
  private billingSummary: AdminBillingSummary | null = null;
  private pwaMetrics: AdminPwaMetrics | null = null;
  private downloadEvents: DownloadEventRecord[] = [];
  private adminPwaInstalledCount = 0;
  private adminBootstrapLoaded = false;
  private adminBootstrapLoading = false;
  private adminBillingLoaded = false;
  private adminBillingLoading = false;
  private adminPwaLoaded = false;
  private adminPwaLoading = false;
  private adminDownloadsLoaded = false;
  private adminDownloadsLoading = false;
  private paymentSettingsLoaded = false;
  private paymentSettingsLoading = false;
  private totalProjectsCount = 0;
  private paymentSettings: PaymentSettings = { ...DEFAULT_PAYMENT_SETTINGS };
  private paymentPollingTimer: number | null = null;

  private pwaGuideTab: 'android' | 'ios' = 'android';
  private pwaUpdateBannerDismissed = false;
  private pwaStandaloneSynced = false;
  private pwaBannerEl!: HTMLElement;
  private pwaOfflineBannerEl!: HTMLElement;

  private toastMessage = '';
  private renderPreviewUrl: string | null = null;

  private selectedTargetRoomId = '';
  private svgController: LayeredSvgController | null = null;
  private currentSvgMarkup = '';

  private firebaseModPromise: Promise<typeof import('../lib/firebase.ts')> | null = null;
  private firestoreModPromise: Promise<typeof import('../lib/firestoreDb.ts')> | null = null;
  private electricalMod: typeof import('../logic/electrical.ts') | null = null;
  private electricalPromise: Promise<typeof import('../logic/electrical.ts')> | null = null;
  private svgEditorMod: typeof import('./svgEditor.ts') | null = null;
  private svgEditorPromise: Promise<typeof import('./svgEditor.ts')> | null = null;
  private authInitPromise: Promise<void> | null = null;

  private homeView!: ReturnType<typeof createHomeView>;
  private completeProfileView: ReturnType<typeof createCompleteProfileView> | null = null;
  private completeProfilePromise: Promise<ReturnType<typeof createCompleteProfileView>> | null = null;
  private paymentsView: ReturnType<typeof createPaymentsView> | null = null;
  private paymentsPromise: Promise<ReturnType<typeof createPaymentsView>> | null = null;
  private adminView: ReturnType<typeof createAdminView> | null = null;
  private adminPromise: Promise<ReturnType<typeof createAdminView> | null> | null = null;
  private driveView: ReturnType<typeof createDriveGmailView> | null = null;
  private drivePromise: Promise<ReturnType<typeof createDriveGmailView>> | null = null;

  private adminAlertSettings: AdminAlertSettings = loadAdminAlertSettings();
  private adminFiredAlertKeys: Set<string> = loadFiredAlertKeys();
  private adminReadNotificationKeys: Set<string> = loadReadNotificationKeys();
  private adminPendingUsers: AdminUserRow[] = [];
  private adminPendingUnsub: (() => void) | null = null;
  private adminOverdueTimer: number | null = null;
  private adminPendingInitialSync = true;
  private adminBellMenuOpen = false;
  private adminSmsConfigured: boolean | null = null;
  private adminSmsHasDefaultPhone = false;
  private adminSmsStatusChecked = false;
  private pendingFocusAdminUserId: string | null = null;
  private pendingOpenPayments = false;
  private adminBellPopoverEl: HTMLElement | null = null;

  private headerEl!: HTMLElement;
  private mobileDrawerEl!: HTMLElement;
  private userSubNavEl!: HTMLElement;
  private maquetteLoadingBannerEl!: HTMLElement;
  private bottomDockEl!: HTMLElement;
  private walkHudEl!: HTMLElement;
  private walkTourOverlay: ReturnType<typeof createWalkTourOverlay> | null = null;
  private walkTourOverlayPromise: Promise<ReturnType<typeof createWalkTourOverlay>> | null = null;
  private interiorSubMode: InteriorViewSubMode = 'walk';
  private walkJoystickEl!: HTMLElement;
  private walkJoystickKnobEl!: HTMLElement;
  private walkJoystickPointerId: number | null = null;
  private floorplanModalEl!: HTMLElement;
  private elementSheetHostEl!: HTMLElement;
  private pdfModalHostEl!: HTMLElement;
  private accountViewEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private floorplanScrollTop?: ReturnType<typeof createAutoHideScrollTopButton>;

  constructor(root: HTMLElement) {
    this.root = root;
    installGlobalDoubleClickGuard();
    this.currentBackground = readStoredBgPreset();
    pwaManager.start((payload) => {
      void this.syncPwaStatusToServer(payload);
    });
    const detected = pwaManager.getSnapshot().platform;
    this.pwaGuideTab = detected === 'ios' ? 'ios' : 'android';
    this.mount();
    window.addEventListener('beforeunload', () => {
      this.persistCurrentRoute();
    });
    pwaManager.subscribe(() => {
      this.renderPwaBanners();
      if (this.mobileMenuOpen) this.renderMobileDrawer();
      if (this.activePortal === 'user' && this.userSubTab === 'account') {
        this.renderAccountView();
      }
    });
    this.applyCachedPublicPlanPrice();
    this.restoreActiveProjectDraft();
    this.bindAdminNotificationListeners();
    void this.bootAuthIfNeeded();
  }

  private static readonly ACTIVE_PROJECT_DRAFT_KEY = 'habita_active_project_draft_v1';

  private persistActiveProjectDraft() {
    try {
      const payload = {
        v: 1,
        floorPlan: this.currentFloorPlan,
        activeFloorIndex: this.activeFloorIndex,
        showFurniture2D: this.showFurniture2D,
        selectedStyle: this.selectedStyle,
        selectedArchetype: this.selectedArchetype,
        selectedBathrooms: this.selectedBathrooms,
        selectedCorridorMode: this.selectedCorridorMode,
        selectedWcDistribution: this.selectedWcDistribution,
        selectedModules: Array.from(this.selectedModules),
        selectedPoolPosition: this.selectedPoolPosition,
        customExtrasText: this.customExtrasText,
        layoutVariationStep: this.layoutVariationStep,
        ideaHistory: this.ideaHistory.slice(-6),
        ideaHistoryIndex: Math.min(this.ideaHistoryIndex, Math.max(0, Math.min(6, this.ideaHistory.length) - 1)),
        updatedAt: Date.now(),
      };
      window.localStorage.setItem(HabitaUI.ACTIVE_PROJECT_DRAFT_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota/privacy storage errors cleanly
    }
  }

  private restoreActiveProjectDraft() {
    try {
      const raw = window.localStorage.getItem(HabitaUI.ACTIVE_PROJECT_DRAFT_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        v?: number;
        floorPlan?: FloorPlanSpec;
        activeFloorIndex?: number;
        showFurniture2D?: boolean;
        selectedStyle?: ArchitecturalStyle;
        selectedArchetype?: BuildingArchetype;
        selectedBathrooms?: number | null;
        selectedCorridorMode?: 'auto' | 'com' | 'sem';
        selectedWcDistribution?: WcDistributionMode;
        selectedModules?: ProjectModule[];
        selectedPoolPosition?: PoolPosition;
        customExtrasText?: string;
        layoutVariationStep?: number;
        ideaHistory?: FloorPlanSpec[];
        ideaHistoryIndex?: number;
      };
      if (parsed.v !== 1 || !parsed.floorPlan || !Array.isArray(parsed.floorPlan.rooms) || parsed.floorPlan.rooms.length === 0) {
        return;
      }
      this.currentFloorPlan = parsed.floorPlan;
      this.activeFloorIndex = Math.max(0, Math.min(Math.max(0, parsed.floorPlan.stories - 1), parsed.activeFloorIndex ?? 0));
      this.showFurniture2D = Boolean(parsed.showFurniture2D);
      if (parsed.selectedStyle) this.selectedStyle = parsed.selectedStyle;
      if (parsed.selectedArchetype) this.selectedArchetype = parsed.selectedArchetype;
      if (parsed.selectedBathrooms === null || typeof parsed.selectedBathrooms === 'number') {
        this.selectedBathrooms = parsed.selectedBathrooms;
      }
      if (parsed.selectedCorridorMode) this.selectedCorridorMode = parsed.selectedCorridorMode;
      if (parsed.selectedWcDistribution) this.selectedWcDistribution = parsed.selectedWcDistribution;
      if (Array.isArray(parsed.selectedModules)) this.selectedModules = new Set(parsed.selectedModules);
      if (parsed.selectedPoolPosition) this.selectedPoolPosition = parsed.selectedPoolPosition;
      else if (parsed.floorPlan.poolPosition) this.selectedPoolPosition = parsed.floorPlan.poolPosition;
      if (typeof parsed.customExtrasText === 'string') this.customExtrasText = parsed.customExtrasText;
      if (typeof parsed.layoutVariationStep === 'number') this.layoutVariationStep = parsed.layoutVariationStep;
      if (Array.isArray(parsed.ideaHistory) && parsed.ideaHistory.length > 0) {
        this.ideaHistory = parsed.ideaHistory;
        this.ideaHistoryIndex = Math.max(
          0,
          Math.min(parsed.ideaHistory.length - 1, parsed.ideaHistoryIndex ?? parsed.ideaHistory.length - 1),
        );
      }
      this.currentSvgMarkup = this.buildActive2DSvg(null, true);
      this.scene?.updateFloorPlan(this.currentFloorPlan);
    } catch {
      // Ignore malformed stored draft
    }
  }

  private getFirebaseLib(): Promise<typeof import('../lib/firebase.ts')> {
    this.firebaseModPromise ??= import('../lib/firebase.ts').catch((err) => {
      this.firebaseModPromise = null;
      throw err;
    });
    return this.firebaseModPromise;
  }

  private getFirestoreLib(): Promise<typeof import('../lib/firestoreDb.ts')> {
    this.firestoreModPromise ??= import('../lib/firestoreDb.ts').catch((err) => {
      this.firestoreModPromise = null;
      throw err;
    });
    return this.firestoreModPromise;
  }

  private ensureElectricalLib(): Promise<typeof import('../logic/electrical.ts')> {
    if (this.electricalMod) return Promise.resolve(this.electricalMod);
    this.electricalPromise ??= import('../logic/electrical.ts')
      .then((mod) => {
        this.electricalMod = mod;
        return mod;
      })
      .catch((err) => {
        this.electricalPromise = null;
        throw err;
      });
    return this.electricalPromise;
  }

  private async ensureFloorplanEditorLibs(): Promise<void> {
    const loads: Promise<unknown>[] = [];
    if (!this.svgEditorMod) {
      this.svgEditorPromise ??= import('./svgEditor.ts')
        .then((mod) => {
          this.svgEditorMod = mod;
          return mod;
        })
        .catch((err) => {
          this.svgEditorPromise = null;
          throw err;
        });
      loads.push(this.svgEditorPromise);
    }
    if (this.planViewMode !== 'arch' && !this.electricalMod) {
      loads.push(this.ensureElectricalLib());
    }
    if (loads.length > 0) {
      await Promise.all(loads);
    }
  }

  private async ensureWalkTourOverlay(): Promise<ReturnType<typeof createWalkTourOverlay>> {
    if (this.walkTourOverlay) return this.walkTourOverlay;
    if (!this.walkTourOverlayPromise) {
      this.walkTourOverlayPromise = import('./walkTourOverlay.ts').then(({ createWalkTourOverlay }) => {
        const overlay = createWalkTourOverlay({
          onSelectRoom: (roomId) => {
            this.interiorSubMode = 'walk';
            this.currentCameraView = 'walk';
            this.currentRoofCutaway = true;
            this.scene?.focusRoom(roomId);
            this.renderWalkHud();
            this.updateViewVisibility();
          },
          onSelectFloor: (floorIndex) => {
            const clamped = Math.max(0, Math.min(Math.max(1, this.currentFloorPlan.stories || 1) - 1, floorIndex));
            this.maquetteFloorIndex = clamped;
            this.currentRoofCutaway = true;
            this.scene?.setActiveFloor(clamped);
            this.renderWalkHud();
          },
          onChangeSubMode: (mode) => {
            this.interiorSubMode = mode;
            this.currentCameraView = mode;
            this.currentRoofCutaway = true;
            this.currentAutoRotate = false;
            this.scene?.setCameraView(mode);
            if (mode === 'interior' || mode === 'top') {
              this.scene?.setActiveFloor(this.maquetteFloorIndex);
            }
            this.renderWalkHud();
            this.updateViewVisibility();
          },
          onChangeBackground: (preset) => {
            this.applyBackgroundPreset(preset);
          },
          onToggleDimensions: () => {
            this.show3dDimensions = !this.show3dDimensions;
            if (this.show3dDimensions && this.interiorSubMode === 'walk') {
              this.interiorSubMode = 'interior';
              this.currentCameraView = 'interior';
              this.scene?.setCameraView('interior');
            }
            this.scene?.setShowRoomDimensions(this.show3dDimensions);
            this.renderWalkHud();
            this.updateViewVisibility();
          },
          onZoomBy: (delta) => {
            this.scene?.zoomBy(delta);
          },
          onOpenMaquette: () => this.setPortal('user', 'maquette'),
          onOpenFloorplan: () => this.setPortal('user', 'floorplan'),
          onStepDirection: (right, forward) => {
            this.scene?.walkStep(right, forward);
            this.renderWalkHud();
          },
        });
        this.walkTourOverlay = overlay;
        this.root.append(overlay.topBarEl, overlay.minimapEl, overlay.bottomBarEl);
        return overlay;
      }).catch((err) => {
        this.walkTourOverlayPromise = null;
        throw err;
      });
    }
    return this.walkTourOverlayPromise;
  }

  private applyCachedPublicPlanPrice() {
    try {
      const rawLifetime = window.localStorage.getItem(PUBLIC_PLAN_PRICE_STORAGE_KEY);
      if (rawLifetime) {
        const price = Number(rawLifetime);
        if (Number.isFinite(price) && price >= 0) {
          this.paymentSettings.planPriceKz = Math.round(price);
        }
      }
      const rawMonthly = window.localStorage.getItem(PUBLIC_MONTHLY_PRICE_STORAGE_KEY);
      if (rawMonthly) {
        const price = Number(rawMonthly);
        if (Number.isFinite(price) && price >= 0) {
          this.paymentSettings.monthlyPlanPriceKz = Math.round(price);
        }
      }
      const rawLimit = window.localStorage.getItem(PUBLIC_MONTHLY_LIMIT_STORAGE_KEY);
      if (rawLimit) {
        const lim = Number(rawLimit);
        if (Number.isFinite(lim) && lim >= 1) {
          this.paymentSettings.monthlyPlanLimit = Math.round(lim);
        }
      }
      this.homeView.setPlanPricing(this.paymentSettings);
    } catch {
      // Keep default plan price display
    }
  }

  private persistPublicPlanCache(settings: PaymentSettings) {
    try {
      window.localStorage.setItem(PUBLIC_PLAN_PRICE_STORAGE_KEY, String(settings.planPriceKz));
      window.localStorage.setItem(
        PUBLIC_MONTHLY_PRICE_STORAGE_KEY,
        String(settings.monthlyPlanPriceKz ?? PLAN_DEFAULTS.monthlyPriceKz),
      );
      window.localStorage.setItem(
        PUBLIC_MONTHLY_LIMIT_STORAGE_KEY,
        String(settings.monthlyPlanLimit ?? PLAN_DEFAULTS.monthlyLimit),
      );
    } catch {
      // Ignore storage unavailability
    }
  }

  private async bootAuthIfNeeded(): Promise<void> {
    try {
      if (
        window.localStorage.getItem(AUTH_HINT_STORAGE_KEY) === '1' ||
        Boolean(window.localStorage.getItem(LAST_ROUTE_STORAGE_KEY))
      ) {
        await this.initAuthSubscription();
        return;
      }
    } catch {
      // Ignore storage unavailability
    }

    const hrefSignals = `${window.location.search}${window.location.hash}`;
    if (
      hrefSignals.includes('__firebase_request_key') ||
      hrefSignals.includes('apiKey=') ||
      hrefSignals.includes('mode=signIn') ||
      hrefSignals.includes('oobCode=') ||
      hrefSignals.includes('area=pagamentos') ||
      hrefSignals.includes('#pagamentos')
    ) {
      await this.initAuthSubscription();
      return;
    }

    try {
      const idb = window.indexedDB as IDBFactory & {
        databases?: () => Promise<Array<{ name?: string }>>;
      };
      if (typeof idb?.databases === 'function') {
        const dbs = await idb.databases();
        if (dbs.some((d) => d.name === 'firebaseLocalStorageDb')) {
          await this.initAuthSubscription();
        }
      }
    } catch {
      // Keep guest landing page free of Firebase/Firestore bundles
    }
  }

  private isSignedIn(): boolean {
    return Boolean(this.googleUser || this.emailUser);
  }

  private getSignedInEmail(): string | null {
    return this.emailUser?.email ?? this.googleUser?.email ?? null;
  }

  private getSignedInDisplayName(): string {
    return (
      this.serverDisplayName ||
      this.emailUser?.displayName ||
      this.googleUser?.displayName ||
      this.getSignedInEmail() ||
      ''
    );
  }

  private getMyQuotaStatus() {
    return getPlanQuotaStatus({
      role: this.serverRole,
      approvalStatus: this.serverApprovalStatus,
      planTier: this.serverPlanTier,
      planExpiresAt: this.serverPlanExpiresAt,
      generationsUsed: this.serverGenerationsUsed,
      monthlyLimit: this.paymentSettings.monthlyPlanLimit ?? PLAN_DEFAULTS.monthlyLimit,
    });
  }

  private isMonthlySubscriber(): boolean {
    return (
      this.serverRole !== 'admin' &&
      this.serverApprovalStatus === 'aprovado' &&
      this.serverPlanTier === 'mensal_1000'
    );
  }

  private openUpgradeToVitalicio() {
    this.preferredPaymentPlanTier = 'vitalicio_3500';
    this.setPortal('payments');
  }

  private isVerifiedBootstrappedAdmin(): boolean {
    const email = (this.googleUser?.email ?? '').trim().toLowerCase();
    return email === 'grupocassaminha@gmail.com' && this.googleUser?.emailVerified === true;
  }

  private getAccessGate(): AccessGate {
    const quota = this.getMyQuotaStatus();
    const effectiveRole = this.isVerifiedBootstrappedAdmin() ? 'admin' : this.serverRole;
    return deriveAccessGate({
      isSignedIn: this.isSignedIn(),
      role: effectiveRole,
      approvalStatus: this.serverApprovalStatus,
      displayName: this.serverDisplayName || this.emailUser?.displayName || this.googleUser?.displayName || '',
      phone: this.serverPhone || this.emailUser?.phone || '',
      profileCompleted: this.serverProfileCompleted,
      planExpired: quota.reasonIfBlocked === 'expired',
    });
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    this.toastEl.textContent = msg;
    this.toastEl.classList.remove('hidden');
    window.setTimeout(() => {
      if (this.toastMessage === msg) {
        this.toastEl.classList.add('hidden');
      }
    }, 4400);
  }

  private startPaymentApprovalPolling() {
    if (this.paymentPollingTimer !== null) return;
    this.paymentPollingTimer = window.setInterval(async () => {
      const hasPendingUpgrade =
        this.serverPlanTier === 'mensal_1000' && this.serverRequestedPlanTier === 'vitalicio_3500';
      const isPending =
        (this.serverApprovalStatus as string) === 'pendente' || hasPendingUpgrade;

      if (this.activePortal !== 'payments' || !isPending) {
        this.stopPaymentApprovalPolling();
        return;
      }
      const syncRes = await this.syncProfileFromServer();
      if (syncRes.ok) {
        if (this.serverPlanTier === 'vitalicio_3500') {
          this.stopPaymentApprovalPolling();
          const purchaseVal = hasPendingUpgrade
            ? Math.max(0, this.paymentSettings.planPriceKz - this.paymentSettings.monthlyPlanPriceKz)
            : getPlanPriceForTier('vitalicio_3500', this.paymentSettings);
          trackMetaPurchase({
            identifier: this.getSignedInEmail() || this.getSignedInDisplayName() || 'user',
            planTier: 'vitalicio_3500',
            valueKz: purchaseVal,
            paymentConfirmedAt: this.serverPaymentConfirmedAt,
            isUpgrade: hasPendingUpgrade,
            paymentMethod: this.serverSelectedPaymentMethod,
          });
          this.showToast('Plano Vitalício aprovado com sucesso! A redirecionar para o estúdio...');
          this.routeByGate('floorplan');
        } else if ((this.serverApprovalStatus as string) === 'aprovado' && !hasPendingUpgrade) {
          this.stopPaymentApprovalPolling();
          trackMetaPurchase({
            identifier: this.getSignedInEmail() || this.getSignedInDisplayName() || 'user',
            planTier: this.serverPlanTier,
            valueKz: getPlanPriceForTier(this.serverPlanTier, this.paymentSettings),
            paymentConfirmedAt: this.serverPaymentConfirmedAt,
            isUpgrade: false,
            paymentMethod: this.serverSelectedPaymentMethod,
          });
          this.showToast('Conta aprovada com sucesso! A redirecionar para o estúdio...');
          this.routeByGate('floorplan');
        } else {
          this.refreshPaymentsView();
        }
      }
    }, 5000);
  }

  private stopPaymentApprovalPolling() {
    if (this.paymentPollingTimer !== null) {
      window.clearInterval(this.paymentPollingTimer);
      this.paymentPollingTimer = null;
    }
  }

  private resetServerProfileState() {
    this.stopPaymentApprovalPolling();
    this.stopAdminPendingMonitor();
    if (this.myProfileUnsub) {
      this.myProfileUnsub();
      this.myProfileUnsub = null;
    }
    this.installPopupEl?.remove();
    this.installPopupEl = null;
    this.installPopupShownThisSession = false;
    this.serverRole = 'user';
    this.serverDisplayName = '';
    this.serverPhone = '';
    this.serverAuthProvider = 'google';
    this.serverProfileCompleted = false;
    this.serverApprovalStatus = 'pendente';
    this.serverPlanTier = 'mensal_1000';
    this.serverRequestedPlanTier = null;
    this.serverPlanExpiresAt = null;
    this.serverGenerationsUsed = 0;
    this.preferredPaymentPlanTier = null;
    this.serverSelectedPaymentMethod = null;
    this.serverPaymentReference = '';
    this.serverPaymentConfirmedAt = null;
    if (this.paymentIntentTimer !== null) {
      window.clearTimeout(this.paymentIntentTimer);
      this.paymentIntentTimer = null;
    }
    this.lastSavedPaymentIntentKey = null;
    this.downloadedPlantKeys.clear();
    this.downloadedPlantKeysLoaded = false;
    this.managedUsers = [];
    this.billingSummary = null;
    this.pwaMetrics = null;
    this.downloadEvents = [];
    this.adminPwaInstalledCount = 0;
    this.adminBootstrapLoaded = false;
    this.adminBootstrapLoading = false;
    this.adminBillingLoaded = false;
    this.adminBillingLoading = false;
    this.adminPwaLoaded = false;
    this.adminPwaLoading = false;
    this.adminDownloadsLoaded = false;
    this.adminDownloadsLoading = false;
    this.paymentSettingsLoaded = false;
    this.paymentSettingsLoading = false;
    this.pwaStandaloneSynced = false;
    this.totalProjectsCount = 0;
    this.savedProjects = [];
    this.savedTemplateIdSet.clear();
    this.savingTemplateIds.clear();
    this.downloadingTemplateIds.clear();
    this.projectsPanelOpen = false;
    this.renamingProjectId = null;
    this.homeView?.setSavedTemplateIds([]);
    pwaManager.hydrateFromServer({ pwaInstalled: false, pwaNotificationsEnabled: false });
  }

  private mount() {
    this.root.innerHTML = '';

    // 1. Clean single-row Header
    this.headerEl = document.createElement('header');
    this.headerEl.className =
      'pointer-auto fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-[#DED9CF] bg-[#F7F6F2] px-3.5 md:px-6';
    this.root.append(this.headerEl);

    // 1b. Mobile Navigation Drawer (only for signed-in users with portals)
    this.mobileDrawerEl = document.createElement('div');
    this.mobileDrawerEl.className =
      'pointer-auto fixed inset-x-0 top-14 z-40 border-b border-[#DED9CF] bg-[#F7F6F2] px-4 py-3 shadow-lg md:hidden hidden';
    this.mobileDrawerEl.setAttribute('aria-label', 'Menu móvel');
    this.root.append(this.mobileDrawerEl);

    // 2. Secondary Sub-Nav Bar retired (all sections now live inside the unified top Header & Mobile Menu)
    this.userSubNavEl = document.createElement('nav');
    this.userSubNavEl.setAttribute('aria-label', 'Ferramentas do Meu Estúdio');
    this.userSubNavEl.className = 'hidden';
    this.root.append(this.userSubNavEl);

    // 3. Public Home View with Demo Preview
    this.homeView = createHomeView({
      onOpenUserArea: (subTab = 'floorplan', presetKey, template) => {
        if (!this.assertPaidStudioAccess()) return;
        if (template) {
          this.applyNewFloorPlan(instantiateProjectTemplate(template));
        } else if (presetKey && FLOORPLAN_PRESETS[presetKey]) {
          this.applyNewFloorPlan(FLOORPLAN_PRESETS[presetKey]);
        }
        this.setPortal('user', subTab);
      },
      onOpenAuthModal: (mode, preferredPlanTier) => this.launchAuthModal(mode, preferredPlanTier),
      onOpenPaymentsPage: (preferredPlanTier) => {
        if (preferredPlanTier) this.preferredPaymentPlanTier = preferredPlanTier;
        this.setPortal('payments');
      },
      onOpenCompleteProfile: () => this.setPortal('complete_profile'),
      onSaveTemplate: (tpl) => this.saveTemplateToMyProjects(tpl),
    });
    this.root.append(this.homeView.element);

    // 4-6 & 9 (CompleteProfile, Payments, Admin, DriveGmail) are lazy-loaded strictly by user gate/tab.

    // 7. Collapsible Bottom Control Dock (Maquete 3D)
    this.maquetteLoadingBannerEl = document.createElement('div');
    this.maquetteLoadingBannerEl.className =
      'pointer-auto fixed inset-0 z-20 flex items-center justify-center bg-[#EDEAE2]/90 px-4 hidden';
    this.root.append(this.maquetteLoadingBannerEl);

    this.bottomDockEl = document.createElement('div');
    this.bottomDockEl.className =
      'pointer-auto fixed bottom-3 left-1/2 z-30 w-[min(940px,95vw)] -translate-x-1/2 hidden';
    this.root.append(this.bottomDockEl);

    // 7b. Visita Interior 3D Overlay (lazy-loaded only when entering Visita Interior)
    this.walkHudEl = document.createElement('div');
    this.walkHudEl.className = 'hidden';
    this.root.append(this.walkHudEl);

    // 7c. Translucent Virtual Thumb Joystick (left thumb moves, right finger looks around)
    this.walkJoystickEl = document.createElement('div');
    this.walkJoystickEl.setAttribute('role', 'application');
    this.walkJoystickEl.setAttribute('aria-label', 'Joystick para andar dentro da casa');
    this.walkJoystickEl.className =
      'pointer-auto fixed left-3 sm:left-4 bottom-[11.25rem] sm:bottom-36 z-30 h-[86px] w-[86px] sm:h-[100px] sm:w-[100px] rounded-full border border-[#165B68]/45 bg-[#1D232A]/45 flex items-center justify-center shadow-lg select-none touch-none hidden';
    this.walkJoystickEl.style.touchAction = 'none';
    this.walkJoystickEl.innerHTML = `
      <span class="pointer-events-none absolute top-1.5 text-[9px] sm:text-[10px] font-bold text-white/75">▲</span>
      <span class="pointer-events-none absolute bottom-1.5 text-[9px] sm:text-[10px] font-bold text-white/75">▼</span>
      <span class="pointer-events-none absolute left-1.5 text-[9px] sm:text-[10px] font-bold text-white/75">◀</span>
      <span class="pointer-events-none absolute right-1.5 text-[9px] sm:text-[10px] font-bold text-white/75">▶</span>
    `;
    this.walkJoystickKnobEl = document.createElement('div');
    this.walkJoystickKnobEl.className =
      'pointer-events-none h-10 w-10 sm:h-11 sm:w-11 rounded-full border-2 border-white bg-[#165B68]/90 shadow-md transition-transform duration-75';
    this.walkJoystickEl.append(this.walkJoystickKnobEl);
    this.bindVirtualJoystick();
    this.root.append(this.walkJoystickEl);

    // 8. 2D Editable Layered SVG & Terrain/Multi-Story Configurator View
    this.floorplanModalEl = document.createElement('section');
    this.floorplanModalEl.className =
      'pointer-auto fixed inset-x-0 top-14 bottom-0 z-30 overflow-y-auto overflow-x-hidden bg-[#F6F4EF] hidden';
    this.floorplanModalEl.setAttribute('aria-label', 'Editor de Planta Baixa 2D e Configurador de Terreno');
    this.floorplanModalEl.addEventListener('pointerdown', (e) => {
      if (!this.vitrineCatMenuOpen && !this.vitrineFeatureMenuOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest('[data-cat-menu-panel]') ||
        target?.closest('[data-feat-menu-panel]') ||
        target?.closest('[data-toggle-cat-menu]') ||
        target?.closest('[data-toggle-feat-menu]')
      ) {
        return;
      }
      this.vitrineCatMenuOpen = false;
      this.vitrineFeatureMenuOpen = false;
      this.renderFloorplanEditor();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && (this.vitrineCatMenuOpen || this.vitrineFeatureMenuOpen)) {
        this.vitrineCatMenuOpen = false;
        this.vitrineFeatureMenuOpen = false;
        this.renderFloorplanEditor();
      }
    });
    this.root.append(this.floorplanModalEl);

    this.floorplanScrollTop = createAutoHideScrollTopButton(this.floorplanModalEl);
    this.floorplanScrollTop.setEnabled(false);
    this.root.append(this.floorplanScrollTop.button);

    // 8b. Bottom Sheet host for tap-to-edit doors/windows/furniture
    this.elementSheetHostEl = document.createElement('div');
    this.elementSheetHostEl.className = 'pointer-auto';
    this.root.append(this.elementSheetHostEl);

    // 8c. Official A3 PDF preview/download modal host
    this.pdfModalHostEl = document.createElement('div');
    this.pdfModalHostEl.className = 'pointer-auto';
    this.root.append(this.pdfModalHostEl);

    // 10. User Account View
    this.accountViewEl = document.createElement('section');
    this.accountViewEl.className =
      'pointer-auto fixed inset-x-0 top-14 bottom-0 z-30 overflow-y-auto bg-[#F6F4EF] hidden';
    this.accountViewEl.setAttribute('aria-label', 'Minha Conta');
    this.root.append(this.accountViewEl);

    // 11. Static Toast
    this.toastEl = document.createElement('div');
    this.toastEl.setAttribute('role', 'status');
    this.toastEl.className =
      'pointer-auto fixed top-16 left-1/2 z-50 -translate-x-1/2 max-w-[92vw] rounded-lg border border-[#165B68] bg-[#1D232A] px-4 py-2 text-xs font-medium text-white shadow-lg hidden';
    this.root.append(this.toastEl);

    // 12. Discreet In-App PWA Update Banner
    this.pwaBannerEl = document.createElement('div');
    this.pwaBannerEl.setAttribute('role', 'status');
    this.pwaBannerEl.className =
      'pointer-auto fixed bottom-4 left-1/2 z-50 -translate-x-1/2 w-[min(440px,94vw)] rounded-xl border border-[#165B68] bg-[#1D232A] px-4 py-3 text-white shadow-xl hidden';
    this.root.append(this.pwaBannerEl);

    // 13. Subtle Offline Indicator
    this.pwaOfflineBannerEl = document.createElement('div');
    this.pwaOfflineBannerEl.setAttribute('role', 'status');
    this.pwaOfflineBannerEl.className =
      'pointer-auto fixed bottom-4 right-4 z-40 rounded-lg border border-[#C9A063] bg-[#FFF8EB] px-3 py-1.5 text-[11px] font-semibold text-[#7A4B11] shadow-md hidden';
    this.pwaOfflineBannerEl.textContent = 'Sem ligação — a usar versão guardada';
    this.root.append(this.pwaOfflineBannerEl);

    // 14. Brief session-restore screen so signed-in users never see a logged-out flash on refresh
    this.sessionRestoreOverlayEl = document.createElement('div');
    this.sessionRestoreOverlayEl.setAttribute('role', 'status');
    this.sessionRestoreOverlayEl.setAttribute('aria-live', 'polite');
    this.sessionRestoreOverlayEl.className =
      'pointer-auto fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-[#F6F4EF] px-6 text-center hidden';
    this.sessionRestoreOverlayEl.innerHTML = `
      <div class="font-display text-xl font-bold tracking-tight text-[#1D232A]">Habita Studio</div>
      <div class="h-6 w-6 animate-spin rounded-full border-2 border-[#DED9CF] border-t-[#165B68]"></div>
      <p class="text-xs font-medium text-[#606B76]">A retomar a sua sessão...</p>
    `;
    this.root.append(this.sessionRestoreOverlayEl);

    try {
      const hasHint = window.localStorage.getItem(AUTH_HINT_STORAGE_KEY) === '1';
      const hasRoute = Boolean(window.localStorage.getItem(LAST_ROUTE_STORAGE_KEY));
      if (hasHint || hasRoute) {
        this.sessionRestoring = true;
        this.sessionRestoreOverlayEl.classList.remove('hidden');
        this.sessionRestoreTimer = window.setTimeout(() => {
          this.finishSessionRestore();
        }, 12_000);
      }
    } catch {
      // Ignore storage errors
    }

    this.renderPwaBanners();
    this.renderInitialShell();
  }

  private finishSessionRestore() {
    if (this.sessionRestoreTimer !== null) {
      window.clearTimeout(this.sessionRestoreTimer);
      this.sessionRestoreTimer = null;
    }
    this.sessionRestoring = false;
    this.sessionRestoreOverlayEl?.classList.add('hidden');
  }

  private persistCurrentRoute(adminTabOverride?: AdminTab) {
    if (!this.isSignedIn() || this.sessionRestoring) return;
    if (this.activePortal === 'home') return;
    try {
      const adminTab: AdminTab =
        adminTabOverride ?? this.adminView?.getActiveTab() ?? this.savedAdminTabDraft ?? 'dashboard';
      this.savedAdminTabDraft = adminTab;
      const payload: PersistedRouteState = {
        portal: this.activePortal,
        userSubTab: this.userSubTab,
        studioViewMode: this.studioViewMode,
        adminTab,
      };
      window.localStorage.setItem(LAST_ROUTE_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage unavailability
    }
  }

  private readPersistedRoute(): PersistedRouteState | null {
    try {
      const raw = window.localStorage.getItem(LAST_ROUTE_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<PersistedRouteState>;
      const validPortals = new Set<PortalArea>(['home', 'complete_profile', 'payments', 'user', 'admin']);
      const validSubTabs = new Set<UserSubTab>(['maquette', 'walk', 'floorplan', 'drive', 'account']);
      const validAdminTabs = new Set<AdminTab>([
        'dashboard',
        'billing',
        'pending',
        'active',
        'downloads',
        'settings',
      ]);
      const portal: PortalArea =
        parsed.portal && validPortals.has(parsed.portal) ? parsed.portal : 'user';
      const userSubTab: UserSubTab =
        parsed.userSubTab && validSubTabs.has(parsed.userSubTab) ? parsed.userSubTab : 'floorplan';
      const studioViewMode: 'vitrine' | 'editor' =
        parsed.studioViewMode === 'editor' ? 'editor' : 'vitrine';
      const rawAdminTab = String(parsed.adminTab ?? '');
      const normalizedAdminTab =
        rawAdminTab === 'archived'
          ? 'pending'
          : rawAdminTab === 'pwa'
            ? 'settings'
            : rawAdminTab;
      const adminTab: AdminTab = validAdminTabs.has(normalizedAdminTab as AdminTab)
        ? (normalizedAdminTab as AdminTab)
        : 'dashboard';
      return { portal, userSubTab, studioViewMode, adminTab };
    } catch {
      return null;
    }
  }

  private clearPersistedRoute() {
    this.savedAdminTabDraft = null;
    try {
      window.localStorage.removeItem(LAST_ROUTE_STORAGE_KEY);
    } catch {
      // Ignore storage unavailability
    }
  }

  private renderPwaBanners() {
    if (!this.pwaBannerEl || !this.pwaOfflineBannerEl) return;
    const snap = pwaManager.getSnapshot();
    this.pwaOfflineBannerEl.classList.toggle('hidden', !snap.isOffline);

    const showUpdate = snap.updateReady && !this.pwaUpdateBannerDismissed;
    this.pwaBannerEl.classList.toggle('hidden', !showUpdate);
    if (!showUpdate) {
      this.pwaBannerEl.innerHTML = '';
      return;
    }

    this.pwaBannerEl.innerHTML = `
      <div class="flex items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="text-xs font-semibold text-white">Nova atualização disponível</div>
          <div class="text-[11px] text-[#C8D1D9]">Recarregue para aplicar as novidades do app.</div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-pwa-apply-update
            class="min-h-[34px] rounded-lg bg-[#165B68] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E7586] normal-case whitespace-nowrap"
          >
            Atualizar agora
          </button>
          <button
            type="button"
            data-pwa-dismiss-update
            aria-label="Fechar aviso"
            class="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#C8D1D9] hover:bg-white/10 hover:text-white"
          >
            ×
          </button>
        </div>
      </div>
    `;
    this.pwaBannerEl.querySelector('[data-pwa-apply-update]')?.addEventListener('click', () => {
      this.persistCurrentRoute();
      pwaManager.applyUpdate();
    });
    this.pwaBannerEl.querySelector('[data-pwa-dismiss-update]')?.addEventListener('click', () => {
      this.pwaUpdateBannerDismissed = true;
      this.renderPwaBanners();
    });
  }

  private async syncPwaStatusToServer(payload: PwaSyncPayload) {
    if (!this.isSignedIn()) return;
    try {
      const { updateMyPwaStatus } = await this.getFirestoreLib();
      const updated = await updateMyPwaStatus(payload);
      pwaManager.hydrateFromServer({
        pwaInstalled: updated.pwaInstalled,
        pwaNotificationsEnabled: updated.pwaNotificationsEnabled,
      });
      if (this.getAccessGate() === 'admin') {
        this.adminPwaLoaded = false;
        if (this.activePortal === 'admin' && this.adminView?.getActiveTab() === 'settings') {
          void this.loadAdminPwaMetrics(true);
        }
      }
    } catch {
      // Non-fatal offline sync error
    }
  }

  private async loadPaymentSettings(force = false) {
    if (!this.isSignedIn()) return;
    if (this.paymentSettingsLoaded && !force) return;
    await runLockedAction('load:payment-settings', async () => {
      this.paymentSettingsLoading = true;
      if (this.activePortal === 'admin') this.refreshAdminView();
      try {
        const { fetchPaymentSettings } = await this.getFirestoreLib();
        const settings = await fetchPaymentSettings();
        this.paymentSettings = settings;
        this.paymentSettingsLoaded = true;
        this.persistPublicPlanCache(settings);
        this.homeView.setPlanPricing(this.paymentSettings);
        if (this.activePortal === 'payments') this.refreshPaymentsView();
        if (this.activePortal === 'admin') this.refreshAdminView();
        if (this.activePortal === 'user' && this.userSubTab === 'floorplan') this.renderFloorplanEditor();
        if (this.activePortal === 'user' && this.userSubTab === 'account') this.renderAccountView();
      } catch {
        // Keep current settings
      } finally {
        this.paymentSettingsLoading = false;
        if (this.activePortal === 'admin') this.refreshAdminView();
      }
    });
  }

  private routeByGate(
    preferredStudioTab: UserSubTab = 'floorplan',
    options?: { restoreLastRoute?: boolean },
  ) {
    const gate = this.getAccessGate();
    this.homeView.setAccessGate(gate);
    const saved = options?.restoreLastRoute ? this.readPersistedRoute() : null;

    if (gate === 'guest') {
      this.activePortal = 'home';
      if (this.pendingOpenPayments) {
        this.pendingOpenPayments = false;
        this.showToast('Entre na sua conta para concluir o pagamento.');
      }
    } else if (gate === 'needs_profile') {
      this.activePortal = 'complete_profile';
      void this.ensureCompleteProfileView().then(() => this.refreshCompleteProfileView());
    } else if (gate === 'pending_payment') {
      this.pendingOpenPayments = false;
      this.activePortal = 'payments';
      void this.ensurePaymentsView().then(() => this.refreshPaymentsView());
      void this.loadPaymentSettings();
    } else if (gate === 'admin') {
      this.startAdminPendingMonitor();
      if (this.pendingFocusAdminUserId) {
        const uid = this.pendingFocusAdminUserId;
        this.pendingFocusAdminUserId = null;
        this.openAdminPendingUser(uid === '1' ? null : uid);
        return;
      }
      this.pendingOpenPayments = false;
      if (saved?.portal === 'admin') {
        this.savedAdminTabDraft = saved.adminTab;
        this.activePortal = 'admin';
        void this.ensureAdminView().then((view) => {
          if (!view) return;
          view.setActiveTab(saved.adminTab);
          void this.loadAdminBootstrap();
          void this.ensureAdminTabData(saved.adminTab);
          this.refreshAdminView();
        });
      } else {
        this.activePortal = 'user';
        this.userSubTab = saved?.portal === 'user' ? saved.userSubTab : preferredStudioTab;
        if (saved?.portal === 'user') {
          this.studioViewMode = saved.studioViewMode;
        }
        void this.loadSavedProjects();
        this.renderMaquetteDock();
        if (this.userSubTab === 'floorplan') this.renderFloorplanEditor();
        else if (this.userSubTab === 'account') this.renderAccountView();
        else if (this.userSubTab === 'maquette' || this.userSubTab === 'walk') {
          void this.ensureXRScene();
          if (this.userSubTab === 'walk') {
            void this.ensureWalkTourOverlay().then(() => {
              this.updateViewVisibility();
              this.renderWalkHud();
            });
          }
        } else if (this.userSubTab === 'drive') void this.ensureDriveView();
      }
    } else {
      if (this.pendingOpenPayments) {
        this.pendingOpenPayments = false;
        this.activePortal = 'payments';
        void this.ensurePaymentsView().then(() => this.refreshPaymentsView());
        void this.loadPaymentSettings();
      } else {
        this.activePortal = 'user';
        this.userSubTab = saved?.portal === 'user' ? saved.userSubTab : preferredStudioTab;
        if (saved?.portal === 'user') {
          this.studioViewMode = saved.studioViewMode;
        }
        void this.loadSavedProjects();
        this.renderMaquetteDock();
        if (this.userSubTab === 'floorplan') this.renderFloorplanEditor();
        else if (this.userSubTab === 'account') this.renderAccountView();
        else if (this.userSubTab === 'maquette' || this.userSubTab === 'walk') {
          void this.ensureXRScene();
          if (this.userSubTab === 'walk') {
            void this.ensureWalkTourOverlay().then(() => {
              this.updateViewVisibility();
              this.renderWalkHud();
            });
          }
        } else if (this.userSubTab === 'drive') void this.ensureDriveView();
      }
    }

    this.updateViewVisibility();
    this.renderHeader();
    this.renderMobileDrawer();
    this.renderUserSubNav();
  }

  private async ensureCompleteProfileView(): Promise<ReturnType<typeof createCompleteProfileView>> {
    if (this.completeProfileView) return this.completeProfileView;
    if (!this.completeProfilePromise) {
      this.completeProfilePromise = withProcessing('A carregar perfil...', () =>
        import('./completeProfileView.ts'),
      ).then(({ createCompleteProfileView }) => {
        const view = createCompleteProfileView({
          onSubmit: (displayName, phone) => this.submitCompleteProfile(displayName, phone),
          onSignOut: () => this.handleSignOut(),
        });
        view.element.classList.add('hidden');
        this.root.append(view.element);
        this.completeProfileView = view;
        this.refreshCompleteProfileView();
        this.updateViewVisibility();
        return view;
      });
    }
    return this.completeProfilePromise;
  }

  private async ensurePaymentsView(): Promise<ReturnType<typeof createPaymentsView>> {
    if (this.paymentsView) return this.paymentsView;
    if (!this.paymentsPromise) {
      this.paymentsPromise = withProcessing('A carregar pagamento...', () =>
        import('./paymentsView.ts'),
      ).then(({ createPaymentsView }) => {
        const view = createPaymentsView({
          onConfirmPayment: (method, planTier, isUpgrade, selectedMethodItem) =>
            this.submitPaymentConfirmation(method, planTier, isUpgrade, selectedMethodItem),
          onPaymentInteraction: (event) => this.schedulePaymentIntentPersist(event),
          onOpenStudio: () => {
            this.studioViewMode = 'vitrine';
            this.projectsPanelOpen = false;
            this.setPortal('user', 'floorplan');
          },
          onSignOut: () => {
            void this.handleSignOut();
          },
          onCheckApprovalStatus: async () => {
            const awaitingUpgrade =
              this.serverApprovalStatus === 'aprovado' &&
              this.serverPlanTier === 'mensal_1000' &&
              this.serverRequestedPlanTier === 'vitalicio_3500';
            const syncRes = await this.syncProfileFromServer();
            if (!syncRes.ok) return false;
            if (awaitingUpgrade) {
              if (this.serverPlanTier === 'vitalicio_3500') {
                const diffKz = Math.max(
                  0,
                  this.paymentSettings.planPriceKz - this.paymentSettings.monthlyPlanPriceKz,
                );
                trackMetaPurchase({
                  identifier: this.getSignedInEmail() || this.getSignedInDisplayName() || 'user',
                  planTier: 'vitalicio_3500',
                  valueKz: diffKz,
                  paymentConfirmedAt: this.serverPaymentConfirmedAt,
                  isUpgrade: true,
                  paymentMethod: this.serverSelectedPaymentMethod,
                });
                this.showToast('Upgrade para o Plano Vitalício aprovado! Bem-vindo ao acesso ilimitado.');
                this.studioViewMode = 'vitrine';
                this.routeByGate('floorplan');
                return true;
              }
              return false;
            }
            if (this.serverApprovalStatus === 'aprovado' || this.getAccessGate() === 'approved') {
              trackMetaPurchase({
                identifier: this.getSignedInEmail() || this.getSignedInDisplayName() || 'user',
                planTier: this.serverPlanTier,
                valueKz: getPlanPriceForTier(this.serverPlanTier, this.paymentSettings),
                paymentConfirmedAt: this.serverPaymentConfirmedAt,
                isUpgrade: false,
                paymentMethod: this.serverSelectedPaymentMethod,
              });
              this.showToast('Conta aprovada com sucesso! A redirecionar para o estúdio...');
              this.studioViewMode = 'vitrine';
              this.routeByGate('floorplan');
              return true;
            }
            return false;
          },
        });
        view.element.classList.add('hidden');
        this.root.append(view.element);
        this.paymentsView = view;
        this.refreshPaymentsView();
        this.updateViewVisibility();
        return view;
      });
    }
    return this.paymentsPromise;
  }

  private async ensureDriveView(): Promise<ReturnType<typeof createDriveGmailView>> {
    if (this.driveView) return this.driveView;
    if (!this.drivePromise) {
      this.drivePromise = withProcessing('A carregar Google Drive...', () =>
        import('./driveGmailView.ts'),
      ).then(({ createDriveGmailView }) => {
        const view = createDriveGmailView({
          onRequestGoogleSignIn: async () => {
            await this.handleConnectGoogleWorkspace();
          },
          getCurrentProjectPayload: () => ({
            title: this.currentFloorPlan.title,
            projectType: this.currentFloorPlan.buildingType,
            summary: this.currentFloorPlan.memorial,
            svgContent: this.svgController?.serializeSvg() || this.currentSvgMarkup,
            jsonContent: JSON.stringify({
              floorplan: this.currentFloorPlan,
            }),
          }),
        });
        view.element.classList.add('hidden');
        this.root.append(view.element);
        this.driveView = view;
        view.setAuthState(this.googleUser, this.workspaceToken);
        this.updateViewVisibility();
        return view;
      });
    }
    return this.drivePromise;
  }

  private async ensureAdminView(): Promise<ReturnType<typeof createAdminView> | null> {
    if (this.getAccessGate() !== 'admin') return null;
    if (this.adminView) return this.adminView;
    if (!this.adminPromise) {
      this.adminPromise = withProcessing('A carregar painel administrativo...', () =>
        import('./adminView.ts'),
      ).then(({ createAdminView }) => {
        if (this.getAccessGate() !== 'admin') return null;
        const view = createAdminView({
          onToggleUserApproval: async (user, nextStatus, billing) => {
            if (this.getAccessGate() !== 'admin') return;
            await runLockedAction(`admin:approval:${user.id}`, async () => {
              const label =
                nextStatus === 'aprovado'
                  ? 'A aprovar acesso...'
                  : nextStatus === 'arquivado'
                    ? 'A arquivar pedido...'
                    : 'A atualizar status...';
              await withProcessing(label, async () => {
                try {
                  const { toggleAdminUserApproval } = await this.getFirestoreLib();
                  await toggleAdminUserApproval(user.id, nextStatus, billing);
                  if (nextStatus === 'aprovado') {
                    const approvedTier: PlanTier =
                      billing?.planTier ?? user.requestedPlanTier ?? user.planTier ?? 'vitalicio_3500';
                    const approvedValueKz =
                      billing?.amountKz !== undefined && Number.isFinite(billing.amountKz)
                        ? billing.amountKz
                        : getPlanPriceForTier(approvedTier, this.paymentSettings);
                    trackMetaPurchase({
                      identifier: user.email || String(user.id),
                      planTier: approvedTier,
                      valueKz: approvedValueKz,
                      paymentConfirmedAt: user.paymentConfirmedAt,
                      isUpgrade: user.planTier === 'mensal_1000' && approvedTier === 'vitalicio_3500',
                      paymentMethod:
                        billing?.paymentMethod ??
                        (typeof user.selectedPaymentMethod === 'string'
                          ? user.selectedPaymentMethod
                          : null),
                    });
                  }
                  this.adminBillingLoaded = false;
                  this.adminPwaLoaded = false;
                  await this.loadAdminBootstrap(true);
                  await this.ensureAdminTabData(view.getActiveTab());
                  this.showToast(
                    nextStatus === 'aprovado'
                      ? `${user.displayName || user.email} aprovado e lançado no Faturamento!`
                      : nextStatus === 'arquivado'
                        ? `${user.displayName || user.email} recusado e movido para Arquivados (acesso bloqueado e lançamento estornado).`
                        : `${user.displayName || user.email} voltou para Pendente (acesso bloqueado e lançamento estornado).`,
                  );
                } catch {
                  this.showToast('Não foi possível atualizar o status no Firestore.');
                }
              });
            });
          },
          onDeduplicateBilling: async () => {
            if (this.getAccessGate() !== 'admin') return;
            await runLockedAction('admin:dedupe-billing', async () => {
              await withProcessing('A limpar lançamentos duplicados...', async () => {
                try {
                  const { deduplicateAdminBillingEntries } = await this.getFirestoreLib();
                  const { removed } = await deduplicateAdminBillingEntries();
                  this.adminBillingLoaded = false;
                  await this.loadAdminBilling(true);
                  this.showToast(
                    removed > 0
                      ? `${removed} lançamento(s) duplicado(s) removido(s) do Faturamento!`
                      : 'Nenhum lançamento duplicado encontrado.',
                  );
                } catch {
                  this.showToast('Não foi possível limpar lançamentos duplicados agora.');
                }
              });
            });
          },
          onDeleteBillingEntry: async (entry) => {
            if (this.getAccessGate() !== 'admin' || !entry.docId) return;
            await runLockedAction(`admin:del-billing:${entry.docId}`, async () => {
              await withProcessing('A remover lançamento do Faturamento...', async () => {
                try {
                  const { deleteAdminBillingEntry } = await this.getFirestoreLib();
                  await deleteAdminBillingEntry(entry.docId!);
                  this.adminBillingLoaded = false;
                  await this.loadAdminBilling(true);
                  this.showToast('Lançamento removido do Faturamento!');
                } catch {
                  this.showToast('Não foi possível remover este lançamento agora.');
                }
              });
            });
          },
          onUpdateUserPlan: async (user, params) => {
            if (this.getAccessGate() !== 'admin') return;
            await runLockedAction(`admin:plan:${user.id}`, async () => {
              await withProcessing('A atualizar plano...', async () => {
                try {
                  const { updateAdminUserPlan } = await this.getFirestoreLib();
                  await updateAdminUserPlan(user.id, params);
                  if (
                    params.amountKz !== undefined &&
                    Number.isFinite(params.amountKz) &&
                    params.amountKz > 0
                  ) {
                    trackMetaPurchase({
                      identifier: user.email || String(user.id),
                      planTier: params.planTier,
                      valueKz: params.amountKz,
                      paymentConfirmedAt: user.paymentConfirmedAt,
                      isUpgrade:
                        user.planTier === 'mensal_1000' && params.planTier === 'vitalicio_3500',
                      paymentMethod:
                        params.paymentMethod ??
                        (typeof user.selectedPaymentMethod === 'string'
                          ? user.selectedPaymentMethod
                          : null),
                    });
                  }
                  this.adminBillingLoaded = false;
                  await this.loadAdminBootstrap(true);
                  await this.ensureAdminTabData(view.getActiveTab());
                  this.showToast(
                    params.planTier === 'vitalicio_3500'
                      ? `${user.displayName || user.email} atualizado para o Plano Vitalício!`
                      : `Plano Mensal de ${user.displayName || user.email} atualizado!`,
                  );
                } catch {
                  this.showToast('Não foi possível atualizar o plano no Firestore.');
                }
              });
            });
          },
          onDeleteArchivedUser: async (user) => {
            if (this.getAccessGate() !== 'admin') return;
            await runLockedAction(`admin:delete:${user.id}`, async () => {
              await withProcessing('A eliminar registo...', async () => {
                try {
                  const { deleteAdminUser } = await this.getFirestoreLib();
                  await deleteAdminUser(user.id);
                  this.adminBillingLoaded = false;
                  this.adminPwaLoaded = false;
                  await this.loadAdminBootstrap(true);
                  await this.ensureAdminTabData(view.getActiveTab());
                  this.showToast(`Registo de ${user.displayName || user.email} eliminado.`);
                } catch {
                  this.showToast('Não foi possível eliminar o registo no Firestore.');
                }
              });
            });
          },
          onCreateManualUser: async () => {
            return {
              ok: false,
              error: 'Os utilizadores criam conta ao entrar com Google, Apple ou E-mail.',
            };
          },
          onResetUserPassword: async () => {
            return {
              ok: false,
              error: 'As contas com E-mail alteram a senha em "Minha Conta" na aplicação.',
            };
          },
          onSavePaymentSettings: async (nextSettings) => {
            if (this.getAccessGate() !== 'admin') return false;
            const resLocked = await runLockedAction('admin:save-settings', async () => {
              return withProcessing('A guardar configurações...', async () => {
                try {
                  const { savePaymentSettings } = await this.getFirestoreLib();
                  const saved = await savePaymentSettings(nextSettings);
                  this.paymentSettings = saved;
                  this.paymentSettingsLoaded = true;
                  this.persistPublicPlanCache(saved);
                  this.homeView.setPlanPricing(this.paymentSettings);
                  this.refreshPaymentsView();
                  this.refreshAdminView();
                  this.showToast('Configurações de planos, pagamento e WhatsApp salvas no Firestore!');
                  return true;
                } catch {
                  this.showToast('Erro ao salvar configurações no Firestore.');
                  return false;
                }
              });
            });
            return resLocked ?? false;
          },
          onUpdateAlertSettings: (next) => {
            this.adminAlertSettings = next;
            saveAdminAlertSettings(next);
            this.refreshAdminView();
            this.renderHeader();
            this.showToast('Preferências de alerta e SMS guardadas!');
          },
          onEnableDesktopNotifications: async () => {
            return this.enableAdminDesktopNotifications();
          },
          onTestAdminAlert: async () => {
            await this.triggerTestAdminAlert();
          },
          onSendSmsReminder: async (user) => {
            const wait = computePendingWaitInfo(user);
            await this.dispatchServerSmsReminder(user, wait.stage, wait.label, true);
          },
          onRecordRecoveryAttempt: async (user, channel) => {
            const nowIso = new Date().toISOString();
            const bump = (row: AdminUserRow): AdminUserRow =>
              row.id === user.id
                ? {
                    ...row,
                    recoveryAttemptsCount: Math.max(0, Number(row.recoveryAttemptsCount) || 0) + 1,
                    lastRecoveryAt: nowIso,
                    lastRecoveryChannel: channel,
                  }
                : row;
            this.managedUsers = this.managedUsers.map(bump);
            this.adminPendingUsers = this.adminPendingUsers.map(bump);
            this.refreshAdminView();
            try {
              const { recordAdminRecoveryAttempt } = await this.getFirestoreLib();
              await recordAdminRecoveryAttempt(user.id, channel);
            } catch (err) {
              console.warn('recordAdminRecoveryAttempt failed:', err);
            }
          },
          onSelectTab: (tab: AdminTab) => {
            this.savedAdminTabDraft = tab;
            this.persistCurrentRoute(tab);
            void this.ensureAdminTabData(tab);
          },
          onRefreshData: async (activeTab: AdminTab) => {
            await withProcessing('A atualizar dados...', async () => {
              await this.loadAdminBootstrap(true);
              await this.ensureAdminTabData(activeTab, true);
              this.showToast('Dados da aba atualizados.');
            });
          },
          onOpenUserArea: () => {
            this.setPortal('user', 'floorplan');
          },
        });
        view.element.classList.add('hidden');
        this.root.append(view.element);
        this.adminView = view;
        this.refreshAdminView();
        this.updateViewVisibility();
        return view;
      });
    }
    return this.adminPromise;
  }

  private renderMaquetteLoadingBanner() {
    if (!this.maquetteLoadingBannerEl) return;
    const isMaquetteActive =
      this.activePortal === 'user' && (this.userSubTab === 'maquette' || this.userSubTab === 'walk');
    const shouldShow = isMaquetteActive && !this.scene && (this.xrLoading || this.xrLoadError);
    this.maquetteLoadingBannerEl.classList.toggle('hidden', !shouldShow);
    if (!shouldShow) {
      this.maquetteLoadingBannerEl.innerHTML = '';
      return;
    }

    if (this.xrLoadError) {
      this.maquetteLoadingBannerEl.innerHTML = `
        <div class="max-w-sm rounded-2xl border border-[#D8D3C8] bg-white p-5 text-center shadow-lg space-y-3">
          <div class="font-display text-sm font-bold text-[#1D232A]">Não foi possível iniciar o motor 3D XR</div>
          <p class="text-xs text-[#55606B]">Verifique a ligação ou WebGL do navegador. A planta 2D e o PDF A3 continuam disponíveis normalmente.</p>
          <div class="flex items-center justify-center gap-2">
            <button type="button" data-retry-xr class="min-h-[38px] rounded-lg bg-[#165B68] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case">Tentar novamente</button>
            <button type="button" data-xr-back-2d class="min-h-[38px] rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-4 py-1.5 text-xs font-semibold text-[#1D232A] hover:bg-[#EFECE3] normal-case">Voltar à Planta 2D</button>
          </div>
        </div>
      `;
      this.maquetteLoadingBannerEl.querySelector('[data-retry-xr]')?.addEventListener('click', () => {
        this.xrLoadPromise = null;
        this.xrLoadError = false;
        void this.ensureXRScene();
      });
      this.maquetteLoadingBannerEl.querySelector('[data-xr-back-2d]')?.addEventListener('click', () => {
        this.setPortal('user', 'floorplan');
      });
      return;
    }

    this.maquetteLoadingBannerEl.innerHTML = `
      <div class="rounded-2xl border border-[#D8D3C8] bg-white px-6 py-5 text-center shadow-lg space-y-2.5">
        <div class="habita-spinner-ring mx-auto" aria-hidden="true"></div>
        <div class="font-display text-sm font-bold text-[#165B68]">A carregar Maquete 3D XR...</div>
        <div class="text-xs text-[#55606B]">A preparar texturas, iluminação e vista interativa do seu projeto.</div>
      </div>
    `;
  }

  private async ensureXRScene(): Promise<HabitaXRScene | null> {
    if (this.scene) return this.scene;
    if (!this.xrLoadPromise) {
      this.xrLoading = true;
      this.xrLoadError = false;
      this.renderMaquetteLoadingBanner();
      this.xrLoadPromise = import('../scene/xrRuntime.ts')
        .then(({ bootHabitaXRRuntime }) =>
          bootHabitaXRRuntime({
            floorPlan: this.currentFloorPlan,
            activeFloorIndex: this.maquetteFloorIndex,
            lighting: this.currentLighting,
            background: this.currentBackground,
            cameraView: this.userSubTab === 'walk' ? this.interiorSubMode : 'exterior',
            sceneVisible:
              this.activePortal === 'user' && (this.userSubTab === 'maquette' || this.userSubTab === 'walk'),
            overlayRoot: this.root,
            onWalkRoomChanged: () => {
              this.updateWalkPoseOverlay();
            },
          }),
        )
        .then((loadedScene) => {
          this.scene = loadedScene;
          this.xrLoading = false;
          this.xrLoadError = false;
          loadedScene.updateFloorPlan(this.currentFloorPlan);
          loadedScene.setLightingPreset(this.currentLighting);
          loadedScene.setBackgroundPreset(this.currentBackground);
          const nextMode = this.userSubTab === 'walk' ? this.interiorSubMode : 'exterior';
          loadedScene.setCameraView(nextMode);
          if (this.userSubTab === 'walk') {
            loadedScene.setActiveFloor(this.maquetteFloorIndex);
            loadedScene.setShowRoomDimensions(this.show3dDimensions);
          } else {
            loadedScene.setShowRoomDimensions(false);
          }
          loadedScene.setSceneVisible(
            this.activePortal === 'user' && (this.userSubTab === 'maquette' || this.userSubTab === 'walk'),
          );
          this.renderMaquetteLoadingBanner();
          this.renderMaquetteDock();
          this.renderWalkHud();
          this.updateViewVisibility();
          return loadedScene;
        })
        .catch((err) => {
          console.warn('Falha ao carregar motor 3D XR:', err);
          this.xrLoading = false;
          this.xrLoadError = true;
          this.xrLoadPromise = null;
          this.renderMaquetteLoadingBanner();
          return null;
        });
    }
    return this.xrLoadPromise;
  }

  private openPlanLightboxAsync(options: PlanLightboxOptions) {
    void withProcessing('A abrir planta em tela cheia...', () => import('./planLightbox.ts')).then(
      ({ openPlanPreviewLightbox }) => {
        openPlanPreviewLightbox(options);
      },
    );
  }

  private launchAuthModal(initialMode: 'login' | 'register', preferredPlanTier?: PlanTier) {
    if (preferredPlanTier) {
      this.preferredPaymentPlanTier = preferredPlanTier;
    }
    this.mobileMenuOpen = false;
    this.renderMobileDrawer();

    void runLockedAction('modal:auth', async () => {
      void this.initAuthSubscription();
      const { openAuthModal } = await withProcessing('A abrir acesso...', () =>
        import('./authModal.ts'),
      );
      openAuthModal(initialMode, {
        onGoogleSignIn: () => this.handleGoogleSignIn(),
        onAppleSignIn: () => this.handleAppleSignIn(),
        onEmailAuthenticated: (profile, isNewAccount) => {
          this.applyEmailProfileSession(profile);
          if (isNewAccount) {
            trackMetaCompleteRegistration({
              identifier: profile.email || String(profile.id),
              method: 'email',
              planTier: this.preferredPaymentPlanTier,
            });
          }
          void this.loadPaymentSettings();
          this.routeByGate('floorplan');
          this.showToast(
            isNewAccount
              ? `Conta criada! Agora escolha o seu plano (${formatKwanza(this.paymentSettings.monthlyPlanPriceKz)} Mensal ou ${formatKwanza(this.paymentSettings.planPriceKz)} Vitalício).`
              : `Bem-vindo de volta, ${profile.displayName || profile.email}!`,
          );
        },
      });
    });
  }

  private applyEmailProfileSession(profile: EmailAccountProfile) {
    this.emailUser = profile;
    this.googleUser = null;
    this.workspaceToken = null;
    this.serverRole = profile.role;
    this.serverDisplayName = profile.displayName || '';
    this.serverPhone = profile.phone || '';
    this.serverAuthProvider = profile.authProvider ?? 'email';
    this.serverProfileCompleted = profile.profileCompleted;
    this.serverApprovalStatus = profile.approvalStatus;
    this.serverPlanTier = profile.planTier ?? 'mensal_1000';
    this.serverRequestedPlanTier = profile.requestedPlanTier ?? null;
    this.serverPlanExpiresAt = profile.planExpiresAt ?? null;
    this.serverGenerationsUsed = profile.generationsUsed ?? 0;
    this.serverSelectedPaymentMethod = (profile.selectedPaymentMethod as PaymentMethod | null) ?? null;
    this.serverPaymentReference = profile.paymentReference ?? '';
    this.serverPaymentConfirmedAt = profile.paymentConfirmedAt ?? null;
    this.loadLocalDownloadedPlantKeys();
    void this.loadMyDownloadedPlantKeys();
    this.driveView?.setAuthState(null, null);
  }

  private initAuthSubscription(): Promise<void> {
    if (!this.authInitPromise) {
      this.authInitPromise = this.getFirebaseLib().then(
        ({
          consumeGoogleRedirectResult,
          detectFirebaseAuthProvider,
          formatGoogleAuthError,
          getWorkspaceAccessToken,
          restoreEmailSession,
          subscribeAuth,
        }) => {
          void consumeGoogleRedirectResult()
            .then((res) => {
              if (res?.accessToken) {
                this.workspaceToken = res.accessToken;
              }
            })
            .catch((err) => {
              this.showToast(formatGoogleAuthError(err));
            });

          subscribeAuth(
            async (user, token) => {
              const detectedProvider = detectFirebaseAuthProvider(user);
              this.googleUser = user;
              this.emailUser = null;
              this.serverAuthProvider = detectedProvider;
              this.workspaceToken = detectedProvider === 'google' ? (token ?? getWorkspaceAccessToken()) : null;
              this.driveView?.setAuthState(detectedProvider === 'google' ? user : null, this.workspaceToken);
              const syncRes = await this.syncProfileFromServer();
              if (!syncRes.ok && syncRes.error) {
                this.showToast(syncRes.error);
              }
              this.finishSessionRestore();
              this.routeByGate('floorplan', { restoreLastRoute: true });
            },
            async () => {
              if (!this.emailUser) {
                const restored = await restoreEmailSession();
                if (restored) {
                  this.applyEmailProfileSession(restored);
                  this.finishSessionRestore();
                  this.routeByGate('floorplan', { restoreLastRoute: true });
                  return;
                }
                this.googleUser = null;
                this.workspaceToken = null;
                this.resetServerProfileState();
                this.clearPersistedRoute();
                this.driveView?.setAuthState(null, null);
                this.finishSessionRestore();
                this.routeByGate();
              } else {
                this.finishSessionRestore();
              }
            },
          );
        },
      );
    }
    return this.authInitPromise;
  }

  private async syncProfileFromServer(): Promise<{ ok: boolean; error?: string }> {
    try {
      const { ensureMyUserProfile } = await this.getFirestoreLib();
      const profile = await ensureMyUserProfile();
      this.serverRole = profile.role;
      this.serverDisplayName = profile.displayName;
      this.serverPhone = profile.phone;
      this.serverAuthProvider = profile.authProvider;
      this.serverProfileCompleted = profile.profileCompleted;
      this.serverApprovalStatus = profile.approvalStatus;
      this.serverPlanTier = profile.planTier;
      this.serverRequestedPlanTier = profile.requestedPlanTier;
      this.serverPlanExpiresAt = profile.planExpiresAt;
      this.serverGenerationsUsed = profile.generationsUsed;
      this.serverSelectedPaymentMethod = profile.selectedPaymentMethod;
      this.serverPaymentReference = profile.paymentReference ?? '';
      this.serverPaymentConfirmedAt = profile.paymentConfirmedAt;
      pwaManager.hydrateFromServer({
        pwaInstalled: profile.pwaInstalled,
        pwaNotificationsEnabled: profile.pwaNotificationsEnabled,
      });

      this.loadLocalDownloadedPlantKeys();
      void this.loadMyDownloadedPlantKeys();
      void this.loadPaymentSettings();
      this.startMyProfileLiveListener();

      const snap = pwaManager.getSnapshot();
      if (!this.pwaStandaloneSynced && snap.isStandalone) {
        this.pwaStandaloneSynced = true;
        void this.syncPwaStatusToServer({
          installed: true,
          platform: snap.platform,
          eventType: 'standalone_open',
        });
      }
      return { ok: true };
    } catch (err) {
      if (this.isVerifiedBootstrappedAdmin()) {
        this.serverRole = 'admin';
        this.serverApprovalStatus = 'aprovado';
        this.serverProfileCompleted = true;
        this.serverPlanTier = 'vitalicio_3500';
        void this.loadPaymentSettings();
        return { ok: true };
      }
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Erro ao sincronizar conta com o Firestore.',
      };
    }
  }

  private startMyProfileLiveListener() {
    if (this.myProfileUnsub || !this.isSignedIn() || this.isVerifiedBootstrappedAdmin()) return;
    void this.getFirestoreLib().then(({ subscribeMyUserProfile }) => {
      if (this.myProfileUnsub || !this.isSignedIn()) return;
      let isFirstSnapshot = true;
      this.myProfileUnsub = subscribeMyUserProfile((profile) => {
        const prevStatus = this.serverApprovalStatus;
        this.serverRole = profile.role;
        this.serverDisplayName = profile.displayName;
        this.serverPhone = profile.phone;
        this.serverProfileCompleted = profile.profileCompleted;
        this.serverApprovalStatus = profile.approvalStatus;
        this.serverPlanTier = profile.planTier;
        this.serverRequestedPlanTier = profile.requestedPlanTier;
        this.serverPlanExpiresAt = profile.planExpiresAt;
        this.serverGenerationsUsed = profile.generationsUsed;
        this.serverSelectedPaymentMethod = profile.selectedPaymentMethod;
        this.serverPaymentReference = profile.paymentReference ?? '';
        this.serverPaymentConfirmedAt = profile.paymentConfirmedAt;

        if (isFirstSnapshot) {
          isFirstSnapshot = false;
          return;
        }

        if (
          this.serverRole !== 'admin' &&
          prevStatus === 'aprovado' &&
          profile.approvalStatus !== 'aprovado'
        ) {
          this.pdfModalHostEl.innerHTML = '';
          this.installPopupEl?.remove();
          this.installPopupEl = null;
          this.savedProjects = [];
          this.projectsPanelOpen = false;
          this.routeByGate();
          this.showToast(
            profile.approvalStatus === 'arquivado'
              ? 'O seu acesso foi suspenso pelo administrador.'
              : 'O seu acesso voltou para Pendente e aguarda nova aprovação do administrador.',
          );
        } else if (prevStatus !== 'aprovado' && profile.approvalStatus === 'aprovado') {
          this.routeByGate('floorplan');
          this.showToast('A sua conta foi aprovada! Bem-vindo ao Habita Studio.');
        }
      });
    });
  }

  private maybeShowDailyInstallPopup() {
    if (this.installPopupShownThisSession || this.installPopupEl) return;
    if (this.getAccessGate() !== 'approved') return;
    const snap = pwaManager.getSnapshot();
    if (snap.isInstalled || snap.isStandalone) return;
    const today = new Date().toISOString().slice(0, 10);
    const key = 'habita_install_prompt_day_v1';
    try {
      if (window.localStorage.getItem(key) === today) return;
    } catch {
      // Ignore storage errors
    }
    this.installPopupShownThisSession = true;

    const backdrop = document.createElement('div');
    backdrop.className =
      'fixed inset-0 z-[2147483640] flex items-center justify-center bg-[#1D232A]/55 p-4 pointer-auto';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Instalar o aplicativo Habita Studio');

    const card = document.createElement('div');
    card.className =
      'w-full max-w-sm rounded-2xl border border-[#DED9CF] bg-white p-6 shadow-2xl space-y-4 text-center';
    card.innerHTML = `
      <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#165B68] text-white font-display text-lg font-bold shadow-sm">H</div>
      <div class="space-y-1.5">
        <h2 class="font-display text-lg font-bold text-[#1D232A]">Instalar o aplicativo Habita Studio?</h2>
        <p class="text-xs leading-relaxed text-[#55606B]">
          Adicione o Habita Studio ao seu ecrã inicial para abrir as suas plantas 2D, maquetes 3D e circuitos elétricos muito mais rápido.
        </p>
      </div>
    `;

    const actions = document.createElement('div');
    actions.className = 'flex flex-col gap-2 pt-1';

    const installBtn = document.createElement('button');
    installBtn.type = 'button';
    installBtn.className =
      'min-h-[44px] w-full rounded-xl bg-[#165B68] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F434D] normal-case';
    installBtn.textContent = 'Instalar agora';
    installBtn.addEventListener('click', () => {
      backdrop.remove();
      this.installPopupEl = null;
      this.setPortal('user', 'account');
      window.setTimeout(() => {
        const target = this.accountViewEl.querySelector('[data-pwa-install-card]');
        target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    });

    const laterBtn = document.createElement('button');
    laterBtn.type = 'button';
    laterBtn.className =
      'min-h-[40px] w-full rounded-xl border border-[#D4CFC4] bg-white px-4 py-2 text-xs font-semibold text-[#55606B] hover:bg-[#F2EFE8] normal-case';
    laterBtn.textContent = 'Agora não';
    laterBtn.addEventListener('click', () => {
      try {
        window.localStorage.setItem(key, today);
      } catch {
        // Ignore storage errors
      }
      backdrop.remove();
      this.installPopupEl = null;
    });

    actions.append(installBtn, laterBtn);
    card.append(actions);
    backdrop.append(card);
    this.installPopupEl = backdrop;
    document.body.append(backdrop);
  }

  private async loadAdminBootstrap(force = false) {
    if (this.getAccessGate() !== 'admin') return;
    if (this.adminBootstrapLoaded && !force) return;
    await runLockedAction('admin:bootstrap', async () => {
      this.adminBootstrapLoading = true;
      this.refreshAdminView();
      try {
        const { listAdminBootstrap } = await this.getFirestoreLib();
        const data = await listAdminBootstrap();
        this.managedUsers = data.users;
        this.totalProjectsCount = data.totalProjects;
        this.adminPwaInstalledCount = data.pwaInstalledCount;
        this.adminBootstrapLoaded = true;
      } catch {
        // Non-fatal
      } finally {
        this.adminBootstrapLoading = false;
        this.refreshAdminView();
      }
    });
  }

  private async loadAdminBilling(force = false) {
    if (this.getAccessGate() !== 'admin') return;
    if (this.adminBillingLoaded && !force) return;
    await runLockedAction('admin:billing', async () => {
      this.adminBillingLoading = true;
      this.refreshAdminView();
      try {
        const { computeAdminBillingSummary } = await this.getFirestoreLib();
        const data = await computeAdminBillingSummary({
          planPriceKz: this.paymentSettings.planPriceKz,
          monthlyPlanPriceKz: this.paymentSettings.monthlyPlanPriceKz,
        });
        this.billingSummary = data.billingSummary;
        this.paymentSettings.planPriceKz = data.planPriceKz;
        this.adminBillingLoaded = true;
      } catch {
        // Non-fatal
      } finally {
        this.adminBillingLoading = false;
        this.refreshAdminView();
      }
    });
  }

  private async loadAdminPwaMetrics(force = false) {
    if (this.getAccessGate() !== 'admin') return;
    if (this.adminPwaLoaded && !force) return;
    await runLockedAction('admin:pwa-metrics', async () => {
      this.adminPwaLoading = true;
      this.refreshAdminView();
      try {
        const { computeAdminPwaMetrics } = await this.getFirestoreLib();
        const pwaMetrics = await computeAdminPwaMetrics();
        this.pwaMetrics = pwaMetrics;
        this.adminPwaInstalledCount = pwaMetrics.installedCount;
        this.adminPwaLoaded = true;
      } catch {
        // Non-fatal
      } finally {
        this.adminPwaLoading = false;
        this.refreshAdminView();
      }
    });
  }

  private async loadAdminDownloads(force = false) {
    if (this.getAccessGate() !== 'admin') return;
    if (this.adminDownloadsLoaded && !force) return;
    await runLockedAction('admin:downloads', async () => {
      this.adminDownloadsLoading = true;
      this.refreshAdminView();
      try {
        const { listAdminDownloadEvents } = await this.getFirestoreLib();
        this.downloadEvents = await listAdminDownloadEvents();
        this.adminDownloadsLoaded = true;
      } catch {
        // Non-fatal
      } finally {
        this.adminDownloadsLoading = false;
        this.refreshAdminView();
      }
    });
  }

  private getDownloadCacheStorageKey(): string | null {
    const uid = this.googleUser?.uid || this.emailUser?.uid || this.getSignedInEmail() || '';
    if (!uid) return null;
    return `habita_dl_keys_v1_${uid}`;
  }

  private loadLocalDownloadedPlantKeys() {
    const storageKey = this.getDownloadCacheStorageKey();
    if (!storageKey) return;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const k of parsed) {
          if (typeof k === 'string' && k.trim()) this.downloadedPlantKeys.add(k.trim());
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  private persistLocalDownloadedPlantKeys() {
    const storageKey = this.getDownloadCacheStorageKey();
    if (!storageKey) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify([...this.downloadedPlantKeys].slice(-100)));
    } catch {
      // Ignore storage errors
    }
  }

  private async loadMyDownloadedPlantKeys(force = false) {
    if (!this.isSignedIn() || this.serverRole === 'admin') return;
    if (this.downloadedPlantKeysLoaded && !force) return;
    try {
      const { listMyDownloadedPlantKeys } = await this.getFirestoreLib();
      const keys = await listMyDownloadedPlantKeys();
      for (const k of keys) {
        if (k && k.trim()) this.downloadedPlantKeys.add(k.trim());
      }
      this.downloadedPlantKeysLoaded = true;
      this.persistLocalDownloadedPlantKeys();
    } catch {
      // Non-fatal; local cache remains active
    }
  }

  private buildPlantPlotSummary(plotWidth: number, plotDepth: number, stories?: number): string {
    return `${plotWidth}×${plotDepth}m · ${Math.max(1, stories || 1)}p`;
  }

  private ensureCanDownloadPlant(title: string, plotWidth: number, plotDepth: number, stories?: number): boolean {
    const targetPlantKey = buildDownloadPlantKey(title, this.buildPlantPlotSummary(plotWidth, plotDepth, stories));
    const status = getDownloadQuotaStatus({
      role: this.serverRole,
      approvalStatus: this.serverApprovalStatus,
      planTier: this.serverPlanTier,
      planExpiresAt: this.serverPlanExpiresAt,
      downloadedPlantKeys: this.downloadedPlantKeys,
      targetPlantKey,
      monthlyDownloadLimit: PLAN_DEFAULTS.mensalDownloadLimit,
    });
    if (status.canDownload) return true;

    if (status.reasonIfBlocked === 'download_limit_reached') {
      const monthlyPriceKz = getPlanPriceForTier('mensal_1000', this.paymentSettings);
      const vitalicioPriceKz = getPlanPriceForTier('vitalicio_3500', this.paymentSettings);
      void import('./upgradeModal.ts').then(({ showLifetimeUpgradeModal }) => {
        showLifetimeUpgradeModal({
          monthlyPriceKz,
          vitalicioPriceKz,
          settings: this.paymentSettings,
          reason: 'download_limit',
          downloadsUsed: status.used,
          downloadLimit: PLAN_DEFAULTS.mensalDownloadLimit,
          onConfirmUpgrade: () => this.openUpgradeToVitalicio(),
          onDismiss: () => {},
        });
      });
      return false;
    }

    if (status.reasonIfBlocked === 'expired') {
      this.showToast('O seu Plano Mensal expirou. Renove ou atualize para o Plano Vitalício.');
      return false;
    }
    this.showToast('Ative o seu plano para baixar plantas.');
    return false;
  }

  private schedulePaymentIntentPersist(event: {
    action: 'select' | 'copy';
    method: PaymentMethod;
    planTier: PlanTier;
    selectedMethodItem?: PaymentMethodItem;
  }) {
    if (!this.isSignedIn() || this.serverRole === 'admin') return;
    if (this.serverApprovalStatus === 'aprovado' && this.serverPlanTier === 'vitalicio_3500') return;
    if (this.paymentIntentTimer !== null) {
      window.clearTimeout(this.paymentIntentTimer);
      this.paymentIntentTimer = null;
    }
    const nextReference = buildPaymentSignatureReference(
      event.action,
      event.method,
      event.selectedMethodItem,
    );
    if (
      !shouldPersistPaymentIntent({
        action: event.action,
        nextMethod: event.method,
        nextReference,
        currentMethod: this.serverSelectedPaymentMethod,
        currentReference: this.serverPaymentReference,
        paymentConfirmedAt: this.serverPaymentConfirmedAt,
        lastSavedKey: this.lastSavedPaymentIntentKey,
      })
    ) {
      return;
    }
    const delayMs = event.action === 'copy' ? 250 : 1100;
    this.paymentIntentTimer = window.setTimeout(() => {
      this.paymentIntentTimer = null;
      void this.getFirestoreLib()
        .then(({ recordMyPaymentIntent }) => recordMyPaymentIntent(event))
        .then((profile) => {
          if (!profile) return;
          if (profile.selectedPaymentMethod) {
            this.serverSelectedPaymentMethod = profile.selectedPaymentMethod;
          }
          this.serverPaymentReference = profile.paymentReference ?? nextReference;
          this.lastSavedPaymentIntentKey = `${this.serverSelectedPaymentMethod ?? event.method}::${this.serverPaymentReference}`;
        })
        .catch(() => {
          // Non-fatal signature capture
        });
    }, delayMs);
  }

  private trackProjectDownload(spec: FloorPlanSpec, format: DownloadFormat) {
    this.adminDownloadsLoaded = false;
    const plotSummary = this.buildPlantPlotSummary(spec.plotWidth, spec.plotDepth, spec.stories);
    const plantKey = buildDownloadPlantKey(spec.title, plotSummary);
    this.downloadedPlantKeys.add(plantKey);
    this.persistLocalDownloadedPlantKeys();
    void this.getFirestoreLib().then(({ recordDownloadEvent }) =>
      recordDownloadEvent({
        projectTitle: spec.title,
        projectType: spec.buildingType,
        format,
        plotSummary,
        userName: this.getSignedInDisplayName() || undefined,
        userEmail: this.getSignedInEmail() || undefined,
      }),
    );
  }

  private async ensureAdminTabData(tab: AdminTab, force = false) {
    if (this.getAccessGate() !== 'admin') return;
    if (tab === 'dashboard') {
      await Promise.all([
        !this.adminBootstrapLoaded || force ? this.loadAdminBootstrap(force) : Promise.resolve(),
        this.loadAdminBilling(force),
        !this.paymentSettingsLoaded || force ? this.loadPaymentSettings(force) : Promise.resolve(),
      ]);
    } else if (tab === 'billing') {
      await this.loadAdminBilling(force);
    } else if (tab === 'downloads') {
      await this.loadAdminDownloads(force);
    } else if (tab === 'settings') {
      await Promise.all([this.loadPaymentSettings(force), this.loadAdminPwaMetrics(force)]);
    } else {
      if (!this.adminBootstrapLoaded || force) {
        await this.loadAdminBootstrap(force);
      }
      if (tab === 'active' && (!this.paymentSettingsLoaded || force)) {
        await this.loadPaymentSettings(force);
      }
    }
  }

  public async handleGoogleSignIn(): Promise<AuthSignInResult> {
    const locked = await runLockedAction<AuthSignInResult>('auth:google', async () => {
      const { signInWithGoogleAccount, formatGoogleAuthError } = await this.getFirebaseLib();
      await this.initAuthSubscription();
      try {
        const result = await signInWithGoogleAccount();
        if (result.redirected || !result.user) {
          return { ok: false, redirected: true };
        }
        this.googleUser = result.user;
        this.emailUser = null;
        this.serverAuthProvider = 'google';
        this.workspaceToken = result.accessToken;
        this.driveView?.setAuthState(result.user, result.accessToken);
        const syncRes = await this.syncProfileFromServer();
        if (!syncRes.ok) {
          const msg = syncRes.error ?? 'Não foi possível validar sua conta no servidor.';
          this.showToast(msg);
          return { ok: false, error: msg };
        }
        this.routeByGate('floorplan');
        const gate = this.getAccessGate();
        if (gate === 'admin') {
          this.showToast(`Super Admin conectado (${result.user.email ?? 'grupocassaminha@gmail.com'}).`);
        } else if (gate === 'needs_profile') {
          this.showToast('Complete seu nome completo e telefone para continuar.');
        } else if (gate === 'pending_payment') {
          this.showToast('Conta conectada! Escolha o seu plano para liberar o estúdio.');
        } else {
          this.showToast(`Conectado com Google como ${result.user.email ?? 'Usuário Google'}.`);
        }
        return { ok: true };
      } catch (err) {
        const message = formatGoogleAuthError(err);
        this.showToast(message);
        return { ok: false, error: message };
      }
    });
    return locked ?? { ok: false, error: 'Aguarde o login em andamento.' };
  }

  public async handleAppleSignIn(): Promise<AuthSignInResult> {
    const locked = await runLockedAction<AuthSignInResult>('auth:apple', async () => {
      const { signInWithAppleAccount, formatAuthError } = await this.getFirebaseLib();
      await this.initAuthSubscription();
      try {
        const result = await signInWithAppleAccount();
        if (result.redirected || !result.user) {
          return { ok: false, redirected: true };
        }
        this.googleUser = result.user;
        this.emailUser = null;
        this.serverAuthProvider = 'apple';
        this.workspaceToken = null;
        this.driveView?.setAuthState(null, null);
        const syncRes = await this.syncProfileFromServer();
        if (!syncRes.ok) {
          const msg = syncRes.error ?? 'Não foi possível validar sua conta Apple no servidor.';
          this.showToast(msg);
          return { ok: false, error: msg };
        }
        this.routeByGate('floorplan');
        const gate = this.getAccessGate();
        if (gate === 'needs_profile') {
          this.showToast('Defina seu nome e telefone para continuar.');
        } else if (gate === 'pending_payment') {
          this.showToast('Conta Apple conectada! Escolha o seu plano para liberar o estúdio.');
        } else {
          this.showToast(`Conectado com Apple como ${result.user.email ?? 'Usuário Apple'}.`);
        }
        return { ok: true };
      } catch (err) {
        const message = formatAuthError(err, 'Apple');
        this.showToast(message);
        return { ok: false, error: message };
      }
    });
    return locked ?? { ok: false, error: 'Aguarde o login em andamento.' };
  }

  private async handleConnectGoogleWorkspace(): Promise<void> {
    await runLockedAction('auth:google-workspace', async () => {
      await withProcessing('A conectar Google Drive e Gmail...', async () => {
        const { signInWithGoogleWorkspace, formatGoogleAuthError } = await this.getFirebaseLib();
        try {
          const result = await signInWithGoogleWorkspace();
          this.googleUser = result.user;
          this.emailUser = null;
          this.serverAuthProvider = 'google';
          this.workspaceToken = result.accessToken;
          this.driveView?.setAuthState(result.user, result.accessToken);
          await this.syncProfileFromServer();
          this.showToast(`Google Drive e Gmail conectados para ${result.user.email ?? 'sua conta'}.`);
        } catch (err) {
          this.showToast(formatGoogleAuthError(err));
        }
      });
    });
  }

  private async submitCompleteProfile(
    displayName: string,
    phone: string,
  ): Promise<{ ok: boolean; error?: string }> {
    return withProcessing('A guardar seus dados...', async () => {
      try {
        const { completeMyProfile } = await this.getFirestoreLib();
        const profile = await completeMyProfile(displayName, phone);
        this.serverDisplayName = profile.displayName;
        this.serverPhone = profile.phone;
        this.serverProfileCompleted = profile.profileCompleted;
        this.serverApprovalStatus = profile.approvalStatus;
        this.serverRole = profile.role;
        this.serverPlanTier = profile.planTier;
        this.serverRequestedPlanTier = profile.requestedPlanTier;
        if (this.emailUser) {
          this.emailUser.displayName = profile.displayName;
          this.emailUser.phone = profile.phone;
          this.emailUser.profileCompleted = profile.profileCompleted;
        }

        trackMetaCompleteRegistration({
          identifier: profile.email || this.getSignedInEmail() || String(profile.id),
          method: this.serverAuthProvider,
          planTier: this.preferredPaymentPlanTier,
        });

        this.routeByGate('floorplan');
        this.showToast('Dados guardados! Escolha agora o seu plano e método de pagamento.');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Não foi possível salvar os dados no Firestore.' };
      }
    });
  }

  private async submitPaymentConfirmation(
    method: PaymentMethod,
    planTier: PlanTier = 'mensal_1000',
    isUpgrade = false,
    selectedMethodItem?: PaymentMethodItem,
  ): Promise<ConfirmPaymentResult> {
    return withProcessing('A confirmar pagamento...', async () => {
      try {
        const { confirmMyPayment } = await this.getFirestoreLib();
        const result = await confirmMyPayment(
          method,
          this.paymentSettings,
          planTier,
          isUpgrade,
          selectedMethodItem,
        );
        this.serverSelectedPaymentMethod = result.profile.selectedPaymentMethod ?? method;
        this.serverPaymentReference = result.profile.paymentReference ?? '';
        this.serverPaymentConfirmedAt = result.profile.paymentConfirmedAt ?? new Date().toISOString();
        this.lastSavedPaymentIntentKey = `${this.serverSelectedPaymentMethod}::${this.serverPaymentReference}`;
        this.serverPlanTier = result.profile.planTier;
        this.serverRequestedPlanTier = result.profile.requestedPlanTier ?? planTier;
        this.preferredPaymentPlanTier = null;
        this.showToast('Pagamento confirmado! Envie o talão no WhatsApp do suporte.');
        return {
          ok: true,
          whatsappUrl: result.whatsappUrl,
          whatsappMessage: result.whatsappMessage,
        };
      } catch {
        return { ok: false, error: 'Erro ao confirmar o pagamento no Firestore.' };
      }
    });
  }

  private assertPaidStudioAccess(): boolean {
    const gate = this.getAccessGate();
    if (gate === 'approved' || gate === 'admin') return true;
    if (gate === 'guest') {
      this.setPortal('home');
      this.launchAuthModal('register');
    } else if (gate === 'needs_profile') {
      this.setPortal('complete_profile');
      this.showToast('Complete os seus dados obrigatórios antes de continuar.');
    } else {
      this.setPortal('payments');
      this.showToast('A sua conta aguarda aprovação do pagamento pelo administrador.');
    }
    return false;
  }

  public setPortal(portal: PortalArea, subTab?: UserSubTab) {
    const gate = this.getAccessGate();

    // Enforce strict access gating
    let targetPortal: PortalArea = portal;
    let resolvedSubTab = subTab;
    if (gate === 'guest') {
      targetPortal = 'home';
    } else if (gate === 'needs_profile') {
      targetPortal = 'complete_profile';
    } else if (gate === 'pending_payment') {
      targetPortal = 'payments';
    } else if (gate === 'approved' || gate === 'admin') {
      if (targetPortal === 'home') {
        // Logged-in users skip the guest marketing page and go straight to the Studio Vitrine
        targetPortal = 'user';
        resolvedSubTab = 'floorplan';
        this.studioViewMode = 'vitrine';
        this.projectsPanelOpen = false;
      } else if (gate === 'approved' && (targetPortal === 'admin' || targetPortal === 'complete_profile')) {
        targetPortal = 'user';
      }
    }

    this.activePortal = targetPortal;
    this.mobileMenuOpen = false;
    this.renderMobileDrawer();

    if (targetPortal === 'user') {
      if (resolvedSubTab) {
        this.userSubTab = resolvedSubTab;
      }
      if (this.userSubTab === 'account') {
        this.renderAccountView();
      } else if (this.userSubTab === 'floorplan') {
        this.renderFloorplanEditor();
      } else if (this.userSubTab === 'maquette') {
        // Maquete 3D is dedicated strictly to exterior showcase
        this.currentCameraView = 'exterior';
        this.currentRoofCutaway = false;
        this.scene?.setShowRoomDimensions(false);
        this.scene?.setCameraView('exterior');
        void this.ensureXRScene();
        this.renderMaquetteDock();
      } else if (this.userSubTab === 'walk') {
        // Visita Interior holds walking 360°, cutaway, top-down, floor selector & dimensions
        this.currentCameraView = this.interiorSubMode;
        this.currentRoofCutaway = true;
        this.currentAutoRotate = false;
        this.scene?.setCameraView(this.interiorSubMode);
        if (this.interiorSubMode !== 'walk') {
          this.scene?.setActiveFloor(this.maquetteFloorIndex);
        }
        void this.ensureXRScene();
        void this.ensureWalkTourOverlay().then(() => {
          this.updateViewVisibility();
          this.renderWalkHud();
        });
      } else if (this.userSubTab === 'drive') {
        void this.ensureDriveView();
      }
    } else if (targetPortal === 'complete_profile') {
      void this.ensureCompleteProfileView().then(() => this.refreshCompleteProfileView());
    } else if (targetPortal === 'payments') {
      void this.ensurePaymentsView().then(() => this.refreshPaymentsView());
      void this.loadPaymentSettings();
    } else if (targetPortal === 'admin') {
      // Strictly Admin-only: never download or render Admin bundle for non-admin accounts
      void this.ensureAdminView().then((view) => {
        if (!view) return;
        void this.loadAdminBootstrap();
        void this.ensureAdminTabData(view.getActiveTab());
        this.refreshAdminView();
      });
    }

    this.homeView.setAccessGate(gate);
    this.updateViewVisibility();
    this.renderHeader();
    this.renderUserSubNav();
    this.persistCurrentRoute();
  }

  public setActiveTab(tab: UserSubTab) {
    this.setPortal('user', tab);
  }

  private updateViewVisibility() {
    const gate = this.getAccessGate();
    document.body.dataset.habitaPortal = this.activePortal;
    document.body.dataset.habitaGate = gate;
    document.body.dataset.habitaTab = this.userSubTab;
    document.body.dataset.habitaBuildingType = this.currentFloorPlan.buildingType;
    document.body.dataset.habitaStories = String(this.currentFloorPlan.stories);

    const isHome = this.activePortal === 'home';
    const isCompleteProfile = this.activePortal === 'complete_profile';
    const isPayments = this.activePortal === 'payments';
    const hasPendingUpgrade =
      this.serverPlanTier === 'mensal_1000' && this.serverRequestedPlanTier === 'vitalicio_3500';
    if (isPayments && (this.serverApprovalStatus === 'pendente' || hasPendingUpgrade)) {
      this.startPaymentApprovalPolling();
    } else {
      this.stopPaymentApprovalPolling();
    }
    const isAdmin = this.activePortal === 'admin' && gate === 'admin';
    const isUser = this.activePortal === 'user' && (gate === 'approved' || gate === 'admin');

    this.homeView.element.classList.toggle('hidden', !isHome);
    this.completeProfileView?.element.classList.toggle('hidden', !isCompleteProfile);
    this.paymentsView?.element.classList.toggle('hidden', !isPayments);
    this.adminView?.element.classList.toggle('hidden', !isAdmin);
    this.userSubNavEl.classList.add('hidden');

    const showMaquette = isUser && this.userSubTab === 'maquette';
    const showWalkTab = isUser && this.userSubTab === 'walk';
    const show3D = showMaquette || showWalkTab;
    this.scene?.setSceneVisible(show3D);
    this.renderMaquetteLoadingBanner();

    const showWalkOverlay = showWalkTab;
    const showJoystick = showWalkTab && this.interiorSubMode === 'walk';
    this.walkHudEl.classList.add('hidden');
    this.walkTourOverlay?.setVisible(showWalkOverlay);
    this.walkJoystickEl.classList.toggle('hidden', !showJoystick);
    if (showWalkOverlay) {
      this.renderWalkHud();
    } else {
      this.scene?.setWalkInput(0, 0);
      this.walkJoystickPointerId = null;
      this.walkJoystickKnobEl.style.transform = 'translate(0px, 0px)';
    }

    const showFloorplan = isUser && this.userSubTab === 'floorplan';
    this.bottomDockEl.classList.toggle('hidden', !showMaquette);
    this.floorplanModalEl.classList.toggle('hidden', !showFloorplan);
    this.floorplanScrollTop?.setEnabled(showFloorplan);
    this.driveView?.element.classList.toggle('hidden', !(isUser && this.userSubTab === 'drive'));
    this.accountViewEl.classList.toggle('hidden', !(isUser && this.userSubTab === 'account'));
    if (isUser && gate === 'approved') {
      window.setTimeout(() => this.maybeShowDailyInstallPopup(), 650);
    }
  }

  private bindVirtualJoystick() {
    const maxRadius = 32;
    const updateFromEvent = (e: PointerEvent) => {
      const rect = this.walkJoystickEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxRadius);
      const angle = Math.atan2(dy, dx);
      const ox = dist > 0 ? Math.cos(angle) * clamped : 0;
      const oy = dist > 0 ? Math.sin(angle) * clamped : 0;
      this.walkJoystickKnobEl.style.transform = `translate(${ox.toFixed(1)}px, ${oy.toFixed(1)}px)`;
      this.scene?.setWalkInput(ox / maxRadius, -oy / maxRadius);
    };

    const reset = () => {
      this.walkJoystickPointerId = null;
      this.walkJoystickKnobEl.style.transform = 'translate(0px, 0px)';
      this.scene?.setWalkInput(0, 0);
    };

    this.walkJoystickEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (this.walkJoystickPointerId !== null) return;
      this.walkJoystickPointerId = e.pointerId;
      try {
        this.walkJoystickEl.setPointerCapture(e.pointerId);
      } catch {
        // Fallback when capture is unavailable
      }
      updateFromEvent(e);
    });

    this.walkJoystickEl.addEventListener('pointermove', (e) => {
      if (this.walkJoystickPointerId !== e.pointerId) return;
      e.stopPropagation();
      updateFromEvent(e);
    });

    this.walkJoystickEl.addEventListener('pointerup', (e) => {
      if (this.walkJoystickPointerId !== e.pointerId) return;
      e.stopPropagation();
      reset();
    });

    this.walkJoystickEl.addEventListener('pointercancel', (e) => {
      if (this.walkJoystickPointerId !== e.pointerId) return;
      reset();
    });
  }

  private getWalkTourState() {
    const floorCount = this.scene?.getFloorCount() ?? Math.max(1, this.currentFloorPlan.stories || 1);
    const fallbackFloor = Math.min(this.maquetteFloorIndex, Math.max(0, floorCount - 1));
    const fallbackFloorRooms = getFloorRooms(this.currentFloorPlan, fallbackFloor);
    const fallbackRoom =
      fallbackFloorRooms.find((r) => r.kind === 'living') ??
      fallbackFloorRooms[0] ??
      this.currentFloorPlan.rooms[0];
    const pose = this.scene?.getWalkPose() ?? {
      xMeters: fallbackRoom ? fallbackRoom.x + fallbackRoom.width / 2 : this.currentFloorPlan.plotWidth / 2,
      zMeters: fallbackRoom ? fallbackRoom.z + fallbackRoom.depth / 2 : this.currentFloorPlan.plotDepth / 2,
      yaw: 0,
      floorIndex: fallbackFloor,
      roomId: fallbackRoom?.id ?? null,
    };
    return {
      spec: this.currentFloorPlan,
      pose,
      floorCount,
      subMode: this.interiorSubMode,
      background: this.currentBackground,
      showDimensions: this.show3dDimensions,
    };
  }

  private applyBackgroundPreset(nextBg: BackgroundPreset) {
    this.currentBackground = nextBg;
    if (this.scene) {
      this.scene.setBackgroundPreset(nextBg);
    } else {
      try {
        window.localStorage.setItem('habita_bg_preset', nextBg);
      } catch {
        // Ignore storage unavailability
      }
    }
    this.renderMaquetteDock();
    this.renderWalkHud();
  }

  private renderWalkHud() {
    if (!this.walkTourOverlay) return;
    this.walkTourOverlay.update(this.getWalkTourState());
  }

  private updateWalkPoseOverlay() {
    if (!this.walkTourOverlay) return;
    this.walkTourOverlay.updatePoseOnly(this.getWalkTourState());
  }

  private refreshCompleteProfileView() {
    this.completeProfileView?.update({
      displayName: this.serverDisplayName || this.emailUser?.displayName || this.googleUser?.displayName || '',
      phone: isValidPhoneNumber(this.serverPhone) ? this.serverPhone : '',
      email: this.getSignedInEmail() ?? '',
      authProvider: this.serverAuthProvider,
    });
  }

  private refreshPaymentsView() {
    const gate = this.getAccessGate();
    const quota = this.getMyQuotaStatus();
    this.paymentsView?.update({
      settings: this.paymentSettings,
      signedInName: this.getSignedInDisplayName() || 'Usuário',
      signedInPhone: this.serverPhone || this.emailUser?.phone || '',
      signedInEmail: this.getSignedInEmail() ?? '',
      approvalStatus: this.serverApprovalStatus === 'aprovado' || gate === 'admin' ? 'aprovado' : 'pendente',
      planTier: this.serverPlanTier,
      requestedPlanTier: this.serverRequestedPlanTier,
      planExpiresAt: this.serverPlanExpiresAt,
      generationsUsed: quota.used,
      quotaReason: quota.reasonIfBlocked ?? 'ok',
      preferredPlanTier: this.preferredPaymentPlanTier,
      selectedPaymentMethod: this.serverSelectedPaymentMethod,
      paymentConfirmedAt: this.serverPaymentConfirmedAt,
      canAccessStudio: gate === 'approved' || gate === 'admin',
    });
  }

  private bindAdminNotificationListeners() {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      const deepUser = url.searchParams.get('openAdminPending');
      if (deepUser) {
        this.pendingFocusAdminUserId = deepUser;
        url.searchParams.delete('openAdminPending');
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      }
      const areaParam = (url.searchParams.get('area') || '').toLowerCase();
      if (areaParam === 'pagamentos' || url.hash.toLowerCase() === '#pagamentos') {
        this.pendingOpenPayments = true;
        url.searchParams.delete('area');
        if (url.hash.toLowerCase() === '#pagamentos') url.hash = '';
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      // Ignore URL parsing errors
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', (event) => {
        const data = event.data as { type?: string; userId?: string } | null;
        if (data?.type === 'OPEN_ADMIN_PENDING' && this.getAccessGate() === 'admin') {
          this.openAdminPendingUser(data.userId || null);
        }
      });
    }
    document.addEventListener('click', (e) => {
      if (!this.adminBellMenuOpen) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-admin-bell-wrap]')) return;
      this.adminBellMenuOpen = false;
      this.renderAdminBellPopover();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.adminBellMenuOpen) {
        this.adminBellMenuOpen = false;
        this.renderAdminBellPopover();
      }
    });
    window.addEventListener('online', () => {
      if (!this.isSignedIn()) return;
      void this.syncProfileFromServer().then(() => {
        void this.loadPaymentSettings(true);
        if (this.getAccessGate() === 'admin' && this.activePortal === 'admin') {
          void this.loadAdminBootstrap(true);
          void this.loadAdminBilling(true);
        }
      });
    });
  }

  private playAdminAlertChime() {
    if (!this.adminAlertSettings.soundEnabled) return;
    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const playTone = (freq: number, start: number, dur: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(0.001, now + start);
        gain.gain.exponentialRampToValueAtTime(0.11, now + start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.02);
      };
      playTone(660, 0, 0.16);
      playTone(880, 0.15, 0.24);
      window.setTimeout(() => void ctx.close().catch(() => undefined), 600);
    } catch {
      // Audio playback may be blocked until user interaction
    }
  }

  private async checkAdminSmsStatus() {
    if (this.adminSmsStatusChecked || this.getAccessGate() !== 'admin') return;
    this.adminSmsStatusChecked = true;
    try {
      const { auth, resolveApiUrl } = await this.getFirebaseLib();
      const token = await auth.currentUser?.getIdToken().catch(() => '');
      if (!token) return;
      const res = await fetch(resolveApiUrl('/api/admin/sms-status'), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { configured?: boolean; hasDefaultPhone?: boolean };
      this.adminSmsConfigured = Boolean(data.configured);
      this.adminSmsHasDefaultPhone = Boolean(data.hasDefaultPhone);
      this.refreshAdminView();
    } catch {
      // Non-fatal
    }
  }

  private async dispatchServerSmsReminder(
    user: AdminUserRow,
    stage: AdminAlertStage,
    elapsedLabel: string,
    manual = false,
  ): Promise<boolean> {
    if (!manual && (!this.adminAlertSettings.smsEnabled || this.adminSmsConfigured !== true)) {
      return false;
    }
    try {
      const { auth, resolveApiUrl } = await this.getFirebaseLib();
      const token = await auth.currentUser?.getIdToken().catch(() => '');
      if (!token) return false;
      const message = buildSmsReminderMessage(user, stage, elapsedLabel);
      const res = await fetch(resolveApiUrl('/api/admin/send-sms-reminder'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          toPhone: this.adminAlertSettings.smsPhone,
          message,
          stage,
          userId: user.id,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; configured?: boolean };
      if (!res.ok || !data.ok) {
        if (manual) {
          this.showToast(data.error || 'Não foi possível enviar o SMS de lembrete.');
        }
        return false;
      }
      if (manual) {
        this.showToast('SMS de lembrete enviado com sucesso!');
      }
      return true;
    } catch {
      if (manual) {
        this.showToast('Erro de rede ao tentar enviar o SMS de lembrete.');
      }
      return false;
    }
  }

  private async enableAdminDesktopNotifications(): Promise<NotificationPermission | 'unsupported'> {
    const res = await pwaManager.enableUpdateNotifications();
    if (res === 'granted') {
      this.adminAlertSettings = {
        ...this.adminAlertSettings,
        enabled: true,
        desktopEnabled: true,
      };
      saveAdminAlertSettings(this.adminAlertSettings);
      this.playAdminAlertChime();
      this.showToast('Alertas de inscrição ativados! Você será avisado sempre que houver novo registo.');
      this.refreshAdminView();
      this.renderHeader();
    } else if (res === 'denied') {
      this.showToast('Notificações bloqueadas no navegador. Ative-as nas definições do site.');
      this.refreshAdminView();
    } else {
      this.showToast('Este navegador não suporta notificações do sistema; os alertas internos continuam ativos.');
      this.refreshAdminView();
    }
    return res;
  }

  private async triggerTestAdminAlert() {
    this.playAdminAlertChime();
    const target = this.adminPendingUsers[0];
    const title = 'Teste de alerta — Habita Studio';
    const body = target
      ? `Clique para abrir e destacar ${target.displayName || target.email}.`
      : 'Notificações configuradas! Você será avisado quando surgir uma inscrição.';
    if (pwaManager.getSnapshot().notificationPermission === 'granted') {
      await pwaManager.showAdminAlertNotification({
        title,
        body,
        tag: 'habita-admin-test',
        userId: target?.id ?? '',
        onClick: () => this.openAdminPendingUser(target?.id ?? null),
      });
    }
    this.showToast('Alerta de teste disparado!');
  }

  private startAdminPendingMonitor() {
    if (this.getAccessGate() !== 'admin' || this.adminPendingUnsub) return;
    this.adminPendingInitialSync = true;
    void this.checkAdminSmsStatus();
    void this.getFirestoreLib().then(({ subscribePendingUsers }) => {
      if (this.getAccessGate() !== 'admin' || this.adminPendingUnsub) return;
      this.adminPendingUnsub = subscribePendingUsers((pendingRows) => {
        this.adminPendingUsers = pendingRows;
        // Merge pending rows into managedUsers if bootstrap is loaded so Admin rows stay live
        if (this.adminBootstrapLoaded) {
          const nonPending = this.managedUsers.filter((u) => u.approvalStatus !== 'pendente');
          const pendingIds = new Set(pendingRows.map((p) => p.id));
          this.managedUsers = [
            ...pendingRows,
            ...nonPending.filter((u) => !pendingIds.has(u.id)),
          ];
          this.refreshAdminView();
        }
        this.evaluateAdminPendingAlerts(this.adminPendingInitialSync);
        this.adminPendingInitialSync = false;
        this.renderHeader();
        if (this.adminBellMenuOpen) this.renderAdminBellPopover();
      });
    });
    if (this.adminOverdueTimer === null) {
      this.adminOverdueTimer = window.setInterval(() => {
        if (this.getAccessGate() !== 'admin') return;
        this.evaluateAdminPendingAlerts(false);
        this.renderHeader();
        const activeAdminTab = this.adminView?.getActiveTab();
        if (this.activePortal === 'admin' && (activeAdminTab === 'pending' || activeAdminTab === 'dashboard')) {
          this.refreshAdminView();
        }
        if (this.adminBellMenuOpen) this.renderAdminBellPopover();
      }, 60_000);
    }
  }

  private stopAdminPendingMonitor() {
    this.adminPendingUnsub?.();
    this.adminPendingUnsub = null;
    if (this.adminOverdueTimer !== null) {
      window.clearInterval(this.adminOverdueTimer);
      this.adminOverdueTimer = null;
    }
    this.adminPendingUsers = [];
    this.adminBellMenuOpen = false;
    this.adminBellPopoverEl?.remove();
    this.adminBellPopoverEl = null;
    this.adminSmsStatusChecked = false;
    this.adminSmsConfigured = null;
    this.adminPendingInitialSync = true;
  }

  private evaluateAdminPendingAlerts(isInitialSync: boolean) {
    if (!this.adminAlertSettings.enabled) return;
    const { newAlerts, overdueAlerts, seedKeys } = evaluateDueAdminAlerts(
      this.adminPendingUsers,
      Date.now(),
      this.adminFiredAlertKeys,
      { isInitialSync },
    );

    let changed = false;
    for (const k of seedKeys) {
      if (!this.adminFiredAlertKeys.has(k)) {
        this.adminFiredAlertKeys.add(k);
        changed = true;
      }
    }

    const toFire = [...newAlerts, ...overdueAlerts];
    if (toFire.length > 0) {
      this.playAdminAlertChime();
      for (const alert of toFire) {
        this.adminFiredAlertKeys.add(alert.key);
        changed = true;
        if (this.adminAlertSettings.desktopEnabled && pwaManager.getSnapshot().notificationPermission === 'granted') {
          void pwaManager.showAdminAlertNotification({
            title: alert.title,
            body: alert.body,
            tag: `habita-admin-${alert.user.id}-${alert.stage}`,
            userId: alert.user.id,
            onClick: () => this.openAdminPendingUser(alert.user.id),
          });
        }
        if (alert.stage !== 'new') {
          void this.dispatchServerSmsReminder(
            alert.user as AdminUserRow,
            alert.stage,
            alert.elapsedLabel,
            false,
          );
        }
      }
      const first = toFire[0];
      this.showToast(`${first.title}: ${first.user.displayName || first.user.email}`);
    }

    if (changed) {
      saveFiredAlertKeys(this.adminFiredAlertKeys);
    }
  }

  private openAdminPendingUser(userId?: number | string | null) {
    this.adminBellMenuOpen = false;
    this.adminBellPopoverEl?.remove();
    this.adminBellPopoverEl = null;
    if (this.adminPendingUsers.length > 0) {
      this.adminReadNotificationKeys = markAdminNotificationsRead(
        this.adminPendingUsers,
        this.adminReadNotificationKeys,
      );
      this.renderHeader();
    }
    this.setPortal('admin');
    void this.ensureAdminView().then(async (view) => {
      if (!view) return;
      await this.loadAdminBootstrap(true);
      this.refreshAdminView();
      if (userId !== null && userId !== undefined && String(userId).trim() !== '') {
        view.focusUser(userId);
      } else if (this.adminPendingUsers[0]) {
        view.focusUser(this.adminPendingUsers[0].id);
      }
    });
  }

  private renderAdminBellPopover() {
    this.adminBellPopoverEl?.remove();
    this.adminBellPopoverEl = null;
    if (!this.adminBellMenuOpen || this.getAccessGate() !== 'admin') return;

    const pop = document.createElement('div');
    pop.setAttribute('data-admin-bell-wrap', 'true');
    pop.className =
      'fixed right-3 top-14 z-50 w-[min(92vw,360px)] rounded-2xl border border-[#D4CFC4] bg-white shadow-2xl overflow-hidden';

    const head = document.createElement('div');
    head.className = 'flex items-center justify-between gap-2 border-b border-[#EAE5DA] bg-[#FAF8F3] px-4 py-3';
    const title = document.createElement('div');
    title.className = 'font-display text-sm font-bold text-[#1D232A]';
    title.textContent = `Aprovações Pendentes (${this.adminPendingUsers.length})`;
    const readTag = document.createElement('span');
    readTag.className = 'font-mono-tech text-[10px] font-semibold text-[#14533C]';
    readTag.textContent = this.adminPendingUsers.length > 0 ? 'Lidas' : 'Em dia';
    head.append(title, readTag);
    pop.append(head);

    const notifBar = document.createElement('div');
    notifBar.className =
      'flex items-center justify-between gap-2 border-b border-[#EAE5DA] bg-white px-4 py-2.5';
    const permSnap = pwaManager.getSnapshot().notificationPermission;
    const isOn =
      permSnap === 'granted' &&
      this.adminAlertSettings.desktopEnabled &&
      this.adminAlertSettings.enabled;

    const notifStatus = document.createElement('div');
    notifStatus.className = 'flex items-center gap-1.5 min-w-0';
    const dot = document.createElement('span');
    dot.className = isOn
      ? 'h-2 w-2 rounded-full bg-[#14533C] shrink-0'
      : permSnap === 'denied'
        ? 'h-2 w-2 rounded-full bg-[#B93B32] shrink-0'
        : 'h-2 w-2 rounded-full bg-[#C7923E] shrink-0';
    const statusTxt = document.createElement('span');
    statusTxt.className = 'text-[11px] font-semibold text-[#2E3740] truncate';
    statusTxt.textContent = isOn
      ? 'Notificações ativas'
      : permSnap === 'denied'
        ? 'Bloqueadas no navegador'
        : permSnap === 'unsupported'
          ? 'Sem suporte no navegador'
          : 'Notificações desativadas';
    notifStatus.append(dot, statusTxt);

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = isOn
      ? 'rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-2.5 py-1 text-[11px] font-semibold text-[#4E5A65] hover:bg-[#EFECE3] hover:text-[#1D232A] normal-case whitespace-nowrap shrink-0'
      : 'rounded-lg bg-[#165B68] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0F434D] normal-case whitespace-nowrap shrink-0';
    toggleBtn.textContent = isOn ? 'Desativar' : 'Ativar notificações';
    toggleBtn.addEventListener('click', () => {
      if (isOn) {
        this.adminAlertSettings = {
          ...this.adminAlertSettings,
          enabled: false,
          desktopEnabled: false,
        };
        saveAdminAlertSettings(this.adminAlertSettings);
        this.showToast('Notificações desativadas.');
        this.refreshAdminView();
        this.renderHeader();
        this.renderAdminBellPopover();
      } else {
        void this.enableAdminDesktopNotifications().then(() => this.renderAdminBellPopover());
      }
    });
    notifBar.append(notifStatus, toggleBtn);
    pop.append(notifBar);

    const list = document.createElement('div');
    list.className = 'max-h-80 overflow-y-auto divide-y divide-[#EAE5DA]';
    if (this.adminPendingUsers.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'px-4 py-6 text-center text-xs text-[#606B76]';
      empty.textContent = 'Nenhuma inscrição aguardando aprovação neste momento.';
      list.append(empty);
    } else {
      for (const u of this.adminPendingUsers.slice(0, 12)) {
        const wait = computePendingWaitInfo(u);
        const row = document.createElement('button');
        row.type = 'button';
        row.className =
          'w-full px-4 py-3 text-left hover:bg-[#FFF8EB] transition-colors flex items-start justify-between gap-2 normal-case';
        const info = document.createElement('div');
        info.className = 'min-w-0 space-y-0.5';
        const nm = document.createElement('div');
        nm.className = 'truncate text-xs font-bold text-[#1D232A]';
        nm.textContent = u.displayName || u.email;
        const contact = document.createElement('div');
        contact.className = 'truncate text-[11px] text-[#55606B]';
        contact.textContent = u.phone ? `${u.email} · ${u.phone}` : u.email;
        const cap = describeCapturedPaymentMethod({
          selectedPaymentMethod: u.selectedPaymentMethod,
          paymentReference: u.paymentReference,
          paymentConfirmedAt: u.paymentConfirmedAt,
        });
        const planShort =
          (u.requestedPlanTier ?? u.planTier) === 'vitalicio_3500' ? 'Vitalício' : 'Mensal';
        const sigLine = document.createElement('div');
        sigLine.className = `truncate text-[10px] font-semibold ${
          cap.source === 'confirmed'
            ? 'text-[#14533C]'
            : cap.source === 'copied'
              ? 'text-[#165B68]'
              : cap.source === 'selected'
                ? 'text-[#9A5A16]'
                : 'text-[#8C6D3F]'
        }`;
        sigLine.title = cap.tooltip;
        sigLine.textContent = `${planShort} · ${cap.hasMethod ? cap.shortSummary : 'Aguardando toque no pagamento'}`;
        info.append(nm, contact, sigLine);

        const isExpiredBell = isExpiredPendingWait(wait);
        const badge = document.createElement('span');
        badge.className = `shrink-0 rounded-md border px-2 py-0.5 font-mono-tech text-[10px] font-semibold whitespace-nowrap ${
          isExpiredBell
            ? 'bg-[#FDF2F2] border-[#E6B8B5] text-[#B93B32]'
            : wait.isOverdue
              ? 'bg-[#FFF5E8] border-[#E7CFAF] text-[#9A5A16]'
              : 'bg-[#EEF6F8] border-[#BFD9DF] text-[#165B68]'
        }`;
        badge.textContent = isExpiredBell
          ? 'Expirado'
          : wait.isOverdue
            ? getStageLabel(wait.stage)
            : wait.label;
        badge.title = `Pendente ${wait.label}`;

        row.append(info, badge);
        row.addEventListener('click', () => this.openAdminPendingUser(u.id));
        list.append(row);
      }
    }
    pop.append(list);

    const foot = document.createElement('div');
    foot.className = 'border-t border-[#EAE5DA] bg-[#FAF8F3] px-4 py-2.5 flex items-center justify-between gap-2';
    const openAll = document.createElement('button');
    openAll.type = 'button';
    openAll.className = 'text-xs font-semibold text-[#165B68] hover:underline normal-case';
    openAll.textContent = 'Abrir fila de ativações →';
    openAll.addEventListener('click', () => this.openAdminPendingUser(null));
    foot.append(openAll);
    if (this.adminSmsConfigured) {
      const smsHint = document.createElement('span');
      smsHint.className = 'font-mono-tech text-[10px] text-[#606B76]';
      smsHint.textContent = 'SMS 1h/3h/12h ativo';
      foot.append(smsHint);
    }
    pop.append(foot);

    this.root.append(pop);
    this.adminBellPopoverEl = pop;
  }

  private refreshAdminView() {
    this.adminView?.update({
      users: this.managedUsers,
      totalProjects: this.totalProjectsCount,
      pwaInstalledCount: this.adminPwaInstalledCount,
      paymentSettings: this.paymentSettings,
      billingSummary: this.billingSummary,
      pwaMetrics: this.pwaMetrics,
      downloadEvents: this.downloadEvents,
      signedInEmail: this.getSignedInEmail(),
      alertSettings: this.adminAlertSettings,
      notificationPermission: pwaManager.getSnapshot().notificationPermission,
      smsConfigured: this.adminSmsConfigured,
      smsHasDefaultPhone: this.adminSmsHasDefaultPhone,
      loading: {
        bootstrap: this.adminBootstrapLoading,
        billing: this.adminBillingLoading,
        pwa: this.adminPwaLoading,
        downloads: this.adminDownloadsLoading,
        settings: this.paymentSettingsLoading,
      },
      loaded: {
        bootstrap: this.adminBootstrapLoaded,
        billing: this.adminBillingLoaded,
        pwa: this.adminPwaLoaded,
        downloads: this.adminDownloadsLoaded,
        settings: this.paymentSettingsLoaded,
      },
    });
  }

  private renderInitialShell() {
    this.homeView.setAccessGate(this.getAccessGate());
    this.renderHeader();
    this.renderMobileDrawer();
    this.renderUserSubNav();
    this.updateViewVisibility();
  }

  private getPortalsList(): { id: PortalArea; label: string }[] {
    const gate = this.getAccessGate();
    if (gate === 'guest' || gate === 'needs_profile') {
      return [];
    }
    if (gate === 'pending_payment') {
      return [{ id: 'payments', label: 'Pagamento' }];
    }
    if (gate === 'admin') {
      return [
        { id: 'admin', label: 'Administração' },
        { id: 'user', label: 'Meu Estúdio' },
      ];
    }
    // approved
    return [{ id: 'user', label: 'Meu Estúdio' }];
  }

  private getHeaderMenuItems(): {
    id: string;
    label: string;
    mobileHint?: string;
    portal: PortalArea;
    subTab?: UserSubTab;
    studioMode?: 'vitrine' | 'editor';
    active: boolean;
  }[] {
    const gate = this.getAccessGate();
    if (gate === 'guest' || gate === 'needs_profile') {
      return [];
    }
    if (gate === 'pending_payment') {
      return [
        {
          id: 'payments',
          label: 'Pagamento',
          portal: 'payments',
          active: this.activePortal === 'payments',
        },
      ];
    }

    const items: {
      id: string;
      label: string;
      mobileHint?: string;
      portal: PortalArea;
      subTab?: UserSubTab;
      studioMode?: 'vitrine' | 'editor';
      active: boolean;
    }[] = [
      {
        id: 'vitrine',
        label: 'Início',
        mobileHint: 'Vitrine & projetos',
        portal: 'user',
        subTab: 'floorplan',
        studioMode: 'vitrine',
        active:
          this.activePortal === 'user' &&
          this.userSubTab === 'floorplan' &&
          this.studioViewMode === 'vitrine',
      },
      {
        id: 'floorplan',
        label: 'Editor 2D',
        mobileHint: 'Planta baixa & terreno',
        portal: 'user',
        subTab: 'floorplan',
        studioMode: 'editor',
        active:
          this.activePortal === 'user' &&
          this.userSubTab === 'floorplan' &&
          this.studioViewMode === 'editor',
      },
      {
        id: 'maquette',
        label: 'Maquete 3D',
        mobileHint: 'Exterior & lote',
        portal: 'user',
        subTab: 'maquette',
        active: this.activePortal === 'user' && this.userSubTab === 'maquette',
      },
      {
        id: 'walk',
        label: 'Visita Interior',
        mobileHint: 'Andares, corte & 360°',
        portal: 'user',
        subTab: 'walk',
        active: this.activePortal === 'user' && this.userSubTab === 'walk',
      },
      {
        id: 'drive',
        label: 'Drive & Gmail',
        portal: 'user',
        subTab: 'drive',
        active: this.activePortal === 'user' && this.userSubTab === 'drive',
      },
      {
        id: 'account',
        label: 'Conta',
        portal: 'user',
        subTab: 'account',
        active: this.activePortal === 'user' && this.userSubTab === 'account',
      },
    ];

    if (gate === 'admin') {
      items.push({
        id: 'admin',
        label: 'Admin',
        mobileHint: 'Painel administrativo',
        portal: 'admin',
        active: this.activePortal === 'admin',
      });
    }
    return items;
  }

  private renderMobileDrawer() {
    const items = this.getHeaderMenuItems();
    this.mobileDrawerEl.classList.toggle('hidden', !this.mobileMenuOpen || !this.isSignedIn());
    if (!this.mobileMenuOpen || !this.isSignedIn()) {
      this.mobileDrawerEl.innerHTML = '';
      return;
    }

    this.mobileDrawerEl.innerHTML = '';
    const stack = document.createElement('div');
    stack.className = 'flex flex-col gap-1';

    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = item.active
        ? 'min-h-[46px] w-full flex items-center justify-between rounded-lg bg-[#EEF6F8] border border-[#BFD9DF] px-3.5 py-2.5 text-left text-sm font-semibold text-[#165B68] normal-case'
        : 'min-h-[46px] w-full flex items-center justify-between rounded-lg px-3.5 py-2.5 text-left text-sm font-medium text-[#1D232A] hover:bg-[#ECE8DF] normal-case';
      const labelSpan = document.createElement('span');
      labelSpan.textContent = item.label;
      btn.append(labelSpan);
      if (item.mobileHint) {
        const hintSpan = document.createElement('span');
        hintSpan.className = item.active ? 'text-[11px] font-medium text-[#165B68]/80' : 'text-[11px] text-[#64707C]';
        hintSpan.textContent = item.mobileHint;
        btn.append(hintSpan);
      }
      btn.addEventListener('click', () => {
        if (item.studioMode) {
          this.studioViewMode = item.studioMode;
          if (item.studioMode === 'vitrine') this.projectsPanelOpen = false;
        }
        this.setPortal(item.portal, item.subTab);
      });
      stack.append(btn);
    }

    if (items.length > 0) {
      const divider = document.createElement('div');
      divider.className = 'my-2 border-t border-[#DED9CF]';
      stack.append(divider);
    }

    // In-app Upgrade CTA for Monthly Plan Subscribers inside Mobile Drawer
    const gate = this.getAccessGate();
    if (gate === 'approved' && this.isMonthlySubscriber()) {
      const upgradeDiffKz = Math.max(
        0,
        this.paymentSettings.planPriceKz - (this.paymentSettings.monthlyPlanPriceKz ?? PLAN_DEFAULTS.monthlyPriceKz),
      );
      const upgBtn = document.createElement('button');
      upgBtn.type = 'button';
      upgBtn.className =
        'min-h-[44px] w-full flex items-center justify-between rounded-lg border border-[#E7CFAF] bg-[#FFF8EB] px-3.5 py-2 text-left text-xs font-bold text-[#9A5A16] hover:bg-[#FCEFD8] normal-case';
      upgBtn.innerHTML = `
        <span>Atualizar para o Plano Vitalício</span>
        <span class="font-mono-tech text-[11px] font-bold">+${formatKwanza(upgradeDiffKz)}</span>
      `;
      upgBtn.addEventListener('click', () => this.openUpgradeToVitalicio());
      stack.append(upgBtn);
    }

    // Subtle mobile menu item for App Install / Status
    if (gate === 'approved' || gate === 'admin') {
      const snap = pwaManager.getSnapshot();
      const installRow = document.createElement('button');
      installRow.type = 'button';
      installRow.className =
        'min-h-[42px] w-full flex items-center justify-between rounded-lg px-3.5 py-2 text-left text-xs font-medium text-[#2E3740] hover:bg-[#ECE8DF] normal-case';
      const labelWrap = document.createElement('span');
      labelWrap.className = 'flex items-center gap-2';
      const dot = document.createElement('span');
      dot.className = 'inline-block h-2 w-2 rounded-full shrink-0';
      dot.style.backgroundColor = snap.isInstalled ? '#15803D' : '#DC2626';
      const txt = document.createElement('span');
      txt.textContent = snap.isInstalled ? 'App instalado' : 'Instalar App';
      labelWrap.append(dot, txt);
      const actionHint = document.createElement('span');
      actionHint.className = 'text-[11px] font-semibold text-[#165B68]';
      actionHint.textContent = snap.isInstalled ? 'Ver' : 'Como instalar';
      installRow.append(labelWrap, actionHint);
      installRow.addEventListener('click', () => {
        this.mobileMenuOpen = false;
        this.setPortal('user', 'account');
        window.setTimeout(() => {
          const card = this.accountViewEl.querySelector('[data-pwa-install-card]');
          card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 80);
      });
      stack.append(installRow);
    }

    const signedRow = document.createElement('div');
    signedRow.className = 'flex items-center justify-between px-3.5 py-1.5 text-xs';
    const nm = document.createElement('span');
    nm.className = 'font-medium text-[#1D232A] truncate';
    nm.textContent = this.getSignedInDisplayName() || 'Minha Conta';
    const outBtn = document.createElement('button');
    outBtn.type = 'button';
    outBtn.className = 'font-semibold text-[#B93B32] normal-case';
    outBtn.textContent = 'Sair';
    outBtn.addEventListener('click', () => void this.handleSignOut());
    signedRow.append(nm, outBtn);
    stack.append(signedRow);

    this.mobileDrawerEl.append(stack);
  }

  private async handleSignOut() {
    await withProcessing('A encerrar sessão...', async () => {
      const { signOutGoogle } = await this.getFirebaseLib();
      await signOutGoogle();
    });
    this.googleUser = null;
    this.emailUser = null;
    this.workspaceToken = null;
    this.resetServerProfileState();
    this.clearPersistedRoute();
    this.mobileMenuOpen = false;
    this.driveView?.setAuthState(null, null);
    this.routeByGate();
    this.showToast('Sessão encerrada com segurança.');
  }

  private renderHeader() {
    this.headerEl.innerHTML = '';
    const gate = this.getAccessGate();
    const menuItems = this.getHeaderMenuItems();

    // Zone 1: Brand wordmark
    const brand = document.createElement('button');
    brand.type = 'button';
    brand.className = 'flex items-center gap-2 shrink-0 text-left normal-case whitespace-nowrap';
    brand.innerHTML = `
      <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#165B68] text-white font-display font-bold text-xs">H</span>
      <span class="font-display text-sm font-bold tracking-tight text-[#1D232A]">Habita Studio</span>
    `;
    brand.addEventListener('click', () => {
      if (gate === 'approved' || gate === 'admin') {
        this.studioViewMode = 'vitrine';
        this.projectsPanelOpen = false;
        this.setPortal('user', 'floorplan');
      } else if (gate === 'guest') {
        this.setPortal('home');
      } else if (gate === 'needs_profile') {
        this.setPortal('complete_profile');
      } else {
        this.setPortal('payments');
      }
    });

    // Zone 2: Unified Desktop Navigation (includes Início/Vitrine, Editor 2D, Maquete 3D, Visita Interior, Drive, Conta, Admin)
    const nav = document.createElement('nav');
    nav.className = 'hidden lg:flex items-center gap-5';
    nav.setAttribute('aria-label', 'Navegação principal');
    for (const item of menuItems) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = item.active
        ? 'text-xs font-semibold text-[#165B68] underline underline-offset-8 decoration-2 decoration-[#165B68] whitespace-nowrap shrink-0 normal-case'
        : 'text-xs font-medium text-[#55606B] hover:text-[#1D232A] whitespace-nowrap shrink-0 normal-case';
      btn.textContent = item.label;
      btn.setAttribute('aria-current', item.active ? 'page' : 'false');
      btn.addEventListener('click', () => {
        if (item.studioMode) {
          this.studioViewMode = item.studioMode;
          if (item.studioMode === 'vitrine') this.projectsPanelOpen = false;
        }
        this.setPortal(item.portal, item.subTab);
      });
      nav.append(btn);
    }

    // Zone 3: Right actions
    const right = document.createElement('div');
    right.className = 'flex items-center gap-2.5 shrink-0';

    if (this.isSignedIn()) {
      if (gate === 'approved' && this.isMonthlySubscriber()) {
        const upgHeaderBtn = document.createElement('button');
        upgHeaderBtn.type = 'button';
        upgHeaderBtn.setAttribute('data-header-upgrade-vitalicio', 'true');
        upgHeaderBtn.className =
          'inline-flex min-h-[34px] items-center rounded-lg border border-[#E7CFAF] bg-[#FFF8EB] px-2.5 sm:px-3 py-1 text-[11px] font-bold text-[#9A5A16] hover:bg-[#FCEFD8] normal-case whitespace-nowrap shrink-0';
        upgHeaderBtn.textContent = 'Atualizar Vitalício';
        upgHeaderBtn.addEventListener('click', () => this.openUpgradeToVitalicio());
        right.append(upgHeaderBtn);
      }

      if (gate === 'admin') {
        const unreadCount = countUnreadAdminNotifications(
          this.adminPendingUsers,
          this.adminReadNotificationKeys,
        );
        const hasUnreadOverdue = this.adminPendingUsers.some(
          (u) =>
            !this.adminReadNotificationKeys.has(buildAdminNotificationReadKey(u)) &&
            computePendingWaitInfo(u).isOverdue,
        );
        const bellBtn = document.createElement('button');
        bellBtn.type = 'button';
        bellBtn.setAttribute('data-admin-bell-wrap', 'true');
        bellBtn.setAttribute(
          'aria-label',
          unreadCount > 0
            ? `Notificações de aprovação (${unreadCount} não lidas)`
            : 'Notificações de aprovação (todas lidas)',
        );
        bellBtn.setAttribute('aria-expanded', String(this.adminBellMenuOpen));
        bellBtn.className = `relative inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border px-2 text-xs font-semibold transition-colors normal-case shrink-0 ${
          hasUnreadOverdue
            ? 'border-[#D97706] bg-[#FFF8EB] text-[#9A5A16] hover:bg-[#FCEFD8]'
            : unreadCount > 0
              ? 'border-[#BFD9DF] bg-[#EEF6F8] text-[#165B68] hover:bg-[#DCEEEF]'
              : 'border-[#D4CFC4] bg-white text-[#4E5A65] hover:bg-[#EFECE3]'
        }`;
        bellBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>${
          unreadCount > 0
            ? `<span class="ml-1 font-mono-tech text-[11px] font-bold tabular-nums">${unreadCount}</span>`
            : ''
        }`;
        bellBtn.addEventListener('click', () => {
          const willOpen = !this.adminBellMenuOpen;
          this.adminBellMenuOpen = willOpen;
          if (willOpen && this.adminPendingUsers.length > 0) {
            this.adminReadNotificationKeys = markAdminNotificationsRead(
              this.adminPendingUsers,
              this.adminReadNotificationKeys,
            );
          }
          this.renderHeader();
          this.renderAdminBellPopover();
        });
        right.append(bellBtn);
      }

      const nameSpan = document.createElement('span');
      nameSpan.className = 'hidden xl:inline max-w-[150px] truncate text-xs font-medium text-[#1D232A]';
      nameSpan.textContent = this.getSignedInDisplayName() || 'Minha Conta';

      const outBtn = document.createElement('button');
      outBtn.type = 'button';
      outBtn.className =
        'hidden lg:inline text-xs font-semibold text-[#B93B32] hover:underline normal-case whitespace-nowrap';
      outBtn.textContent = 'Sair';
      outBtn.addEventListener('click', () => void this.handleSignOut());

      right.append(nameSpan, outBtn);

      const menuBtn = document.createElement('button');
      menuBtn.type = 'button';
      menuBtn.className =
        'lg:hidden inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#D4CFC4] bg-white px-3 py-1.5 text-xs font-semibold text-[#1D232A] hover:bg-[#EFECE3] normal-case whitespace-nowrap';
      menuBtn.setAttribute('aria-expanded', String(this.mobileMenuOpen));
      menuBtn.setAttribute('aria-label', this.mobileMenuOpen ? 'Fechar menu' : 'Abrir menu de navegação');
      menuBtn.textContent = this.mobileMenuOpen ? 'Fechar ✕' : 'Menu ☰';
      menuBtn.addEventListener('click', () => {
        this.mobileMenuOpen = !this.mobileMenuOpen;
        this.renderHeader();
        this.renderMobileDrawer();
      });
      right.append(menuBtn);
    } else {
      const loginBtn = document.createElement('button');
      loginBtn.type = 'button';
      loginBtn.className =
        'min-h-[36px] px-2 text-xs font-semibold text-[#4E5A65] hover:text-[#1D232A] normal-case whitespace-nowrap shrink-0';
      loginBtn.textContent = 'Entrar';
      loginBtn.addEventListener('click', () => this.launchAuthModal('login'));

      const regBtn = document.createElement('button');
      regBtn.type = 'button';
      regBtn.className =
        'min-h-[36px] rounded-lg bg-[#165B68] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case whitespace-nowrap shrink-0';
      regBtn.textContent = 'Criar Conta';
      regBtn.addEventListener('click', () => this.launchAuthModal('register'));

      right.append(loginBtn, regBtn);
    }

    if (menuItems.length > 0) {
      this.headerEl.append(brand, nav, right);
    } else {
      this.headerEl.append(brand, right);
    }
  }

  private renderUserSubNav() {
    this.userSubNavEl.innerHTML = '';
    this.userSubNavEl.classList.add('hidden');
  }

  private renderMaquetteDock() {
    const cost = estimateConstructionCost(this.currentFloorPlan);
    const camView = this.scene?.getCameraView() ?? this.currentCameraView;
    const floorCount = this.scene?.getFloorCount() ?? Math.max(1, this.currentFloorPlan.stories || 1);
    const activeFloor = this.scene?.getActiveFloor() ?? this.maquetteFloorIndex;
    const showFloorSelector = floorCount > 1;
    const activeFloorRooms = getFloorRooms(this.currentFloorPlan, activeFloor);

    const wrapScrollStrip = (innerHtml: string, ariaLabel: string) => `
      <div class="relative flex items-center gap-1 min-w-0 flex-1" data-dock-scroll-wrap>
        <button
          type="button"
          data-dock-scroll-prev
          aria-label="Rolar ${ariaLabel} para a esquerda"
          class="hidden sm:hidden h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#D4CFC4] bg-white text-xs font-bold text-[#1D232A] shadow-sm hover:bg-[#EEF6F8] active:scale-95"
        >‹</button>
        <div data-dock-scroll-track class="dock-scroll-x flex items-center gap-1.5 pb-1 flex-1 min-w-0" aria-label="${ariaLabel}">
          ${innerHtml}
        </div>
        <button
          type="button"
          data-dock-scroll-next
          aria-label="Rolar ${ariaLabel} para a direita"
          class="hidden sm:hidden h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#D4CFC4] bg-white text-xs font-bold text-[#1D232A] shadow-sm hover:bg-[#EEF6F8] active:scale-95"
        >›</button>
      </div>
    `;

    const floorButtonsHtml = showFloorSelector
      ? `<div class="mt-2 flex items-center gap-1.5 border-t border-[#ECE7DC] pt-2">
          <span class="shrink-0 text-[11px] font-semibold text-[#5B6671]">Piso:</span>
          ${wrapScrollStrip(
            Array.from({ length: floorCount }, (_, idx) => {
              const active = camView !== 'exterior' && activeFloor === idx;
              return `<button type="button" data-select-floor="${idx}" class="min-h-[30px] shrink-0 rounded-md px-2.5 py-0.5 text-[11px] font-semibold normal-case whitespace-nowrap ${active ? 'bg-[#165B68] text-white' : 'border border-[#D4CFC4] bg-[#FAF8F3] text-[#2A323B] hover:bg-[#EFECE3]'}">${escapeHtml(getFloorName(idx))}</button>`;
            }).join(''),
            'Selecionar piso visível',
          )}
        </div>`
      : '';

    const cameraButtonsInner = `
      <button type="button" data-zoom-out aria-label="Afastar maquete" class="min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] shrink-0 rounded-lg border border-[#D4CFC4] bg-white px-2 text-sm font-bold text-[#2A323B] hover:bg-[#EFECE3]">−</button>
      <button type="button" data-zoom-in aria-label="Aproximar maquete" class="min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] shrink-0 rounded-lg border border-[#D4CFC4] bg-white px-2 text-sm font-bold text-[#2A323B] hover:bg-[#EFECE3]">+</button>
      <button type="button" data-rotate class="min-h-[34px] sm:min-h-[38px] shrink-0 whitespace-nowrap rounded-lg border border-[#D4CFC4] bg-white px-2.5 py-1 text-xs font-medium text-[#4A5560] hover:bg-[#F5F2EB] normal-case">
        ${this.currentAutoRotate ? 'Parar giro' : 'Girar'}
      </button>
      <button type="button" data-reset-view class="min-h-[34px] sm:min-h-[38px] shrink-0 whitespace-nowrap rounded-lg border border-[#D4CFC4] bg-white px-2.5 py-1 text-xs font-medium text-[#4A5560] hover:bg-[#F5F2EB] normal-case">Centralizar</button>
      <button type="button" data-open-interior class="min-h-[34px] sm:min-h-[38px] shrink-0 whitespace-nowrap rounded-lg border border-[#165B68] bg-[#EEF6F8] px-3 py-1 text-xs font-semibold text-[#165B68] hover:bg-[#DCEEEF] normal-case">Ver Interior & Andares →</button>
    `;

    const envButtonsInner = `
      <button type="button" data-light="manha" class="min-h-[32px] sm:min-h-[38px] shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium normal-case ${this.currentLighting === 'manha' ? 'border-[#165B68] bg-[#EEF6F8] text-[#165B68]' : 'border-[#D4CFC4] bg-white text-[#4A5560]'}">Manhã</button>
      <button type="button" data-light="por_do_sol" class="min-h-[32px] sm:min-h-[38px] shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium normal-case ${this.currentLighting === 'por_do_sol' ? 'border-[#C87D2B] bg-[#FBF2E6] text-[#9A5A16]' : 'border-[#D4CFC4] bg-white text-[#4A5560]'}">Tarde</button>
      <button type="button" data-light="noite" class="min-h-[32px] sm:min-h-[38px] shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium normal-case ${this.currentLighting === 'noite' ? 'border-[#1D232A] bg-[#1D232A] text-white' : 'border-[#D4CFC4] bg-white text-[#4A5560]'}">Noite</button>
      <div class="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-1.5 py-1" role="group" aria-label="Cor de fundo 3D">
        <span class="px-1 text-[10px] font-semibold text-[#5B6671] whitespace-nowrap">Fundo:</span>
        <button type="button" data-bg-preset="padrao" title="Fundo padrão do estúdio" class="inline-flex min-h-[24px] items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold normal-case whitespace-nowrap ${this.currentBackground === 'padrao' ? 'bg-[#165B68] text-white' : 'bg-white text-[#2A323B] hover:bg-[#EFECE3]'}">
          <span class="inline-block h-2.5 w-2.5 rounded-full border border-[#C6BEB0] bg-[#EDEAE2]"></span>
          Padrão
        </button>
        <button type="button" data-bg-preset="branco" title="Fundo branco" class="inline-flex min-h-[24px] items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold normal-case whitespace-nowrap ${this.currentBackground === 'branco' ? 'bg-[#165B68] text-white' : 'bg-white text-[#2A323B] hover:bg-[#EFECE3]'}">
          <span class="inline-block h-2.5 w-2.5 rounded-full border border-[#9AA4AE] bg-white"></span>
          Branco
        </button>
        <button type="button" data-bg-preset="preto" title="Fundo preto" class="inline-flex min-h-[24px] items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold normal-case whitespace-nowrap ${this.currentBackground === 'preto' ? 'bg-[#1D232A] text-white' : 'bg-white text-[#2A323B] hover:bg-[#EFECE3]'}">
          <span class="inline-block h-2.5 w-2.5 rounded-full border border-[#4B5563] bg-[#090B0E]"></span>
          Preto
        </button>
      </div>
    `;

    void camView;
    void showFloorSelector;
    void activeFloorRooms;
    void floorButtonsHtml;

    this.bottomDockEl.innerHTML = `
      <div class="flex flex-col items-center">
        <button
          type="button"
          data-toggle-dock
          class="mb-1 rounded-t-lg border border-b-0 border-[#D8D3C8] bg-[#FFFFFF] px-4 py-1 text-[11px] font-semibold text-[#47535E] shadow-sm hover:text-[#1D232A] normal-case"
        >
          ${this.dockCollapsed ? '▴ Mostrar Controles da Maquete' : '▾ Ocultar Controles'}
        </button>

        <div class="${this.dockCollapsed ? 'hidden' : 'block'} w-full rounded-2xl border border-[#D8D3C8] bg-white px-3 py-2.5 sm:px-4 sm:py-3 shadow-xl">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0 flex-1">
              <span class="font-display text-xs sm:text-sm font-bold text-[#165B68] truncate">${escapeHtml(this.currentFloorPlan.title)}</span>
              <span class="font-mono-tech text-[10px] sm:text-[11px] text-[#5B6671] tabular-nums shrink-0">Exterior · ${this.currentFloorPlan.plotWidth}×${this.currentFloorPlan.plotDepth}m · ${cost.areaM2} m²</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${
                this.currentFloorPlan.buildingType !== 'igreja'
                  ? `<label for="dock-style-select" class="sr-only">Estilo da casa 3D</label>
                    <select id="dock-style-select" data-dock-style-select class="min-h-[30px] shrink-0 rounded-md border border-[#D4CFC4] bg-[#FAF8F3] px-2 py-0.5 text-xs font-semibold text-[#1D232A]">
                      ${(Object.keys(ARCHITECTURAL_STYLE_PALETTES) as ArchitecturalStyle[])
                        .map(
                          (st) =>
                            `<option value="${st}" ${(this.currentFloorPlan.architecturalStyle ?? 'livre') === st ? 'selected' : ''}>Estilo: ${ARCHITECTURAL_STYLE_PALETTES[st].shortLabel}</option>`,
                        )
                        .join('')}
                    </select>`
                  : ''
              }
              <button type="button" data-switch-project-vitrine class="min-h-[30px] shrink-0 rounded-md border border-[#D4CFC4] bg-[#FAF8F3] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D232A] hover:bg-[#EFECE3] normal-case whitespace-nowrap">
                Projetos
              </button>
            </div>
          </div>

          <div class="mt-2 space-y-1.5 border-t border-[#ECE7DC] pt-2">
            <div class="flex items-center gap-1.5">
              ${wrapScrollStrip(cameraButtonsInner, 'Controles exteriores da maquete 3D')}
            </div>
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
              ${wrapScrollStrip(envButtonsInner, 'Luz e fundo 3D')}
              <div class="flex items-center gap-1.5 shrink-0 pt-0.5 sm:pt-0">
                <button type="button" data-open-2d class="min-h-[34px] sm:min-h-[38px] flex-1 sm:flex-none whitespace-nowrap rounded-lg bg-[#165B68] px-3 py-1 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case">Editar Planta</button>
                <button type="button" data-capture-render class="min-h-[34px] sm:min-h-[38px] shrink-0 whitespace-nowrap rounded-lg border border-[#1D232A] bg-white px-3 py-1 text-xs font-semibold text-[#1D232A] hover:bg-[#F2EFE8] normal-case">Salvar Foto</button>
                <button type="button" data-open-drive class="min-h-[34px] sm:min-h-[38px] shrink-0 whitespace-nowrap rounded-lg bg-[#1D232A] px-3 py-1 text-xs font-semibold text-white hover:bg-[#2F3944] normal-case">Drive</button>
              </div>
            </div>
          </div>
          <p class="mt-1.5 text-[10px] sm:text-[11px] text-[#64707C]">1 dedo gira · 2 dedos zoom e mover · 2x toque centraliza · clique em <strong>Ver Interior & Andares</strong> para entrar.</p>
        </div>
      </div>
    `;

    this.bottomDockEl.querySelectorAll<HTMLElement>('[data-dock-scroll-wrap]').forEach((wrap) => {
      const track = wrap.querySelector('[data-dock-scroll-track]') as HTMLElement | null;
      const prevBtn = wrap.querySelector('[data-dock-scroll-prev]') as HTMLButtonElement | null;
      const nextBtn = wrap.querySelector('[data-dock-scroll-next]') as HTMLButtonElement | null;
      if (!track || !prevBtn || !nextBtn) return;

      const syncArrows = () => {
        const canLeft = track.scrollLeft > 4;
        const canRight = track.scrollLeft + track.clientWidth < track.scrollWidth - 4;
        prevBtn.classList.toggle('hidden', !canLeft);
        prevBtn.classList.toggle('inline-flex', canLeft);
        nextBtn.classList.toggle('hidden', !canRight);
        nextBtn.classList.toggle('inline-flex', canRight);
      };

      prevBtn.addEventListener('click', () => {
        track.scrollBy({ left: -Math.max(120, track.clientWidth * 0.6), behavior: 'smooth' });
      });
      nextBtn.addEventListener('click', () => {
        track.scrollBy({ left: Math.max(120, track.clientWidth * 0.6), behavior: 'smooth' });
      });
      track.addEventListener('scroll', syncArrows, { passive: true });
      window.requestAnimationFrame(syncArrows);
    });

    this.bottomDockEl.querySelector('[data-toggle-dock]')?.addEventListener('click', () => {
      this.dockCollapsed = !this.dockCollapsed;
      this.renderMaquetteDock();
    });

    this.bottomDockEl.querySelector('[data-switch-project-vitrine]')?.addEventListener('click', () => {
      this.studioViewMode = 'vitrine';
      this.projectsPanelOpen = false;
      this.setPortal('user', 'floorplan');
    });

    const dockStyleSelect = this.bottomDockEl.querySelector('[data-dock-style-select]') as HTMLSelectElement | null;
    dockStyleSelect?.addEventListener('change', () => {
      const nextStyle = dockStyleSelect.value as ArchitecturalStyle;
      const palette = ARCHITECTURAL_STYLE_PALETTES[nextStyle];
      if (!palette) return;
      this.selectedStyle = nextStyle;
      this.currentFloorPlan = {
        ...this.currentFloorPlan,
        architecturalStyle: nextStyle,
        wallColor: palette.wallColor,
        roofColor: palette.roofColor,
        accentColor: palette.accentColor,
      };
      this.scene?.updateFloorPlan(this.currentFloorPlan);
      this.renderMaquetteDock();
    });

    this.bottomDockEl.querySelector('[data-open-interior]')?.addEventListener('click', () => {
      this.setPortal('user', 'walk');
    });

    this.bottomDockEl.querySelectorAll<HTMLButtonElement>('[data-select-floor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number.parseInt(btn.dataset.selectFloor ?? '0', 10);
        if (!Number.isNaN(idx)) {
          this.maquetteFloorIndex = Math.max(0, Math.min(Math.max(1, this.currentFloorPlan.stories || 1) - 1, idx));
          if (this.currentCameraView === 'exterior') this.currentCameraView = 'interior';
          this.scene?.setActiveFloor(idx);
          this.currentRoofCutaway = true;
          this.renderMaquetteDock();
          this.updateViewVisibility();
        }
      });
    });

    this.bottomDockEl.querySelector('[data-toggle-3d-dims]')?.addEventListener('click', () => {
      this.show3dDimensions = !this.show3dDimensions;
      if (this.show3dDimensions && this.currentCameraView === 'exterior') {
        this.currentCameraView = 'interior';
        this.currentRoofCutaway = true;
      }
      this.scene?.setShowRoomDimensions(this.show3dDimensions);
      this.renderMaquetteDock();
      this.updateViewVisibility();
    });

    this.bottomDockEl.querySelectorAll<HTMLButtonElement>('[data-focus-room]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const roomId = btn.dataset.focusRoom;
        if (roomId) {
          this.currentCameraView = 'walk';
          this.scene?.focusRoom(roomId);
          this.renderMaquetteDock();
          this.updateViewVisibility();
        }
      });
    });

    this.bottomDockEl.querySelectorAll<HTMLButtonElement>('[data-walk-dir]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dir = btn.dataset.walkDir;
        if (dir === 'left') this.scene?.walkStep(-1, 0);
        else if (dir === 'right') this.scene?.walkStep(1, 0);
        else if (dir === 'forward') this.scene?.walkStep(0, 1);
        else if (dir === 'back') this.scene?.walkStep(0, -1);
      });
    });

    this.bottomDockEl.querySelector('[data-zoom-in]')?.addEventListener('click', () => {
      this.scene?.zoomBy(0.36);
    });

    this.bottomDockEl.querySelector('[data-zoom-out]')?.addEventListener('click', () => {
      this.scene?.zoomBy(-0.3);
    });

    this.bottomDockEl.querySelectorAll<HTMLButtonElement>('[data-light]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.currentLighting = btn.dataset.light as LightingPreset;
        this.scene?.setLightingPreset(this.currentLighting);
        this.renderMaquetteDock();
      });
    });

    this.bottomDockEl.querySelectorAll<HTMLButtonElement>('[data-bg-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextBg = btn.dataset.bgPreset as BackgroundPreset;
        if (nextBg !== 'padrao' && nextBg !== 'branco' && nextBg !== 'preto') return;
        this.applyBackgroundPreset(nextBg);
      });
    });

    this.bottomDockEl.querySelector('[data-rotate]')?.addEventListener('click', () => {
      this.currentAutoRotate = this.scene ? this.scene.toggleAutoRotate() : !this.currentAutoRotate;
      this.renderMaquetteDock();
    });

    this.bottomDockEl.querySelector('[data-reset-view]')?.addEventListener('click', () => {
      this.scene?.resetFraming();
      this.currentAutoRotate = false;
      this.renderMaquetteDock();
    });

    this.bottomDockEl.querySelector('[data-open-2d]')?.addEventListener('click', () => {
      this.setPortal('user', 'floorplan');
    });

    this.bottomDockEl.querySelector('[data-open-drive]')?.addEventListener('click', () => {
      this.setPortal('user', 'drive');
    });

    this.bottomDockEl.querySelector('[data-capture-render]')?.addEventListener('click', () => {
      if (
        !this.ensureCanDownloadPlant(
          this.currentFloorPlan.title,
          this.currentFloorPlan.plotWidth,
          this.currentFloorPlan.plotDepth,
          this.currentFloorPlan.stories,
        )
      ) {
        return;
      }
      const url = this.scene?.captureSnapshotDataUrl() ?? null;
      if (!url) {
        this.showToast('Não foi possível capturar o quadro 3D.');
        return;
      }
      this.renderPreviewUrl = url;
      const a = document.createElement('a');
      a.href = url;
      a.download = `${this.currentFloorPlan.id}-render-3d.png`;
      a.click();
      this.trackProjectDownload(this.currentFloorPlan, 'png_3d');
      this.showToast('Render 3D PNG baixado com sucesso!');
    });
  }

  private buildActive2DSvg(selectedId: string | null = this.selectedElement?.id ?? null, interactive = true): string {
    if (this.planViewMode === 'electrical_locacao' || this.planViewMode === 'electrical_circuitos') {
      if (this.electricalMod) {
        return this.electricalMod.buildElectricalLayeredSvg(this.currentFloorPlan, this.activeFloorIndex, {
          mode: this.planViewMode === 'electrical_locacao' ? 'locacao' : 'circuitos',
          selectedId,
          interactive,
        });
      }
      void this.ensureElectricalLib().then(() => {
        if (this.activePortal === 'user' && this.userSubTab === 'floorplan') {
          this.currentSvgMarkup = this.buildActive2DSvg(this.selectedElement?.id ?? null, true);
          this.renderFloorplanEditor();
        }
      });
    }
    return buildEditableLayeredSvg(this.currentFloorPlan, this.activeFloorIndex, {
      showFurniture: this.showFurniture2D,
      selectedId,
      interactive,
    });
  }

  private applyNewFloorPlan(
    spec: FloorPlanSpec,
    options?: { pushHistory?: boolean; fromVariation?: boolean },
  ) {
    this.currentFloorPlan = spec;
    if (!options?.fromVariation) {
      this.layoutVariationBase = null;
      this.layoutVariationStep = 0;
    }
    if (spec.archetype) {
      this.selectedArchetype = spec.archetype;
    }
    if (spec.architecturalStyle) {
      this.selectedStyle = spec.architecturalStyle;
    }
    if (typeof spec.customExtras === 'string') {
      this.customExtrasText = spec.customExtras;
    } else {
      this.customExtrasText = '';
    }
    this.selectedBathrooms =
      typeof spec.bathrooms === 'number' && Number.isFinite(spec.bathrooms)
        ? Math.max(1, Math.min(4, Math.round(spec.bathrooms)))
        : null;
    this.selectedCorridorMode =
      spec.includeCorridor === true ? 'com' : spec.includeCorridor === false ? 'sem' : 'auto';
    this.selectedWcDistribution = spec.wcDistribution ?? 'auto';
    if (options?.pushHistory) {
      const cloned = JSON.parse(JSON.stringify(spec)) as FloorPlanSpec;
      const truncated = this.ideaHistory.slice(0, this.ideaHistoryIndex + 1);
      truncated.push(cloned);
      this.ideaHistory = truncated.slice(-12);
      this.ideaHistoryIndex = this.ideaHistory.length - 1;
    }
    this.selectedModules = new Set<ProjectModule>(spec.modules ?? []);
    if (spec.poolPosition) {
      this.selectedPoolPosition = spec.poolPosition;
    }
    this.activeFloorIndex = 0;
    this.maquetteFloorIndex = 0;
    this.selectedElement = null;
    this.selectedTargetRoomId = '';
    this.currentSvgMarkup = this.buildActive2DSvg(null, true);
    this.scene?.updateFloorPlan(spec);
    this.scene?.setShowRoomDimensions(this.userSubTab === 'walk' ? this.show3dDimensions : false);
    if (this.userSubTab === 'maquette') {
      this.scene?.setCameraView('exterior');
    }
    this.updateViewVisibility();
    this.renderMaquetteDock();
    this.renderFloorplanEditor();
    this.renderElementSheet();
    this.persistActiveProjectDraft();
  }

  private async loadSavedProjects() {
    if (!this.isSignedIn()) return;
    const gate = this.getAccessGate();
    if (gate !== 'approved' && gate !== 'admin') return;
    await runLockedAction('projects:load', async () => {
      this.projectsLoading = true;
      try {
        const { listMyProjects } = await this.getFirestoreLib();
        const projects = await listMyProjects();
        this.savedProjects = projects.map((p) => ({
          id: p.id,
          title: p.title,
          projectType: p.projectType,
          summary: p.summary,
          payloadJson: p.payloadJson,
          createdAt: p.createdAt,
          updatedAt: p.updatedAt,
        }));
        this.rebuildSavedTemplateIdCache();
        this.syncHomeSavedTemplateIds();
      } catch {
        // Non-fatal
      } finally {
        this.projectsLoading = false;
        if (this.activePortal === 'user' && this.userSubTab === 'floorplan') {
          this.renderFloorplanEditor();
        }
      }
    });
  }

  private rebuildSavedTemplateIdCache(): void {
    const ids = new Set<string>();
    const titleTypeSet = new Set<string>();
    for (const proj of this.savedProjects) {
      titleTypeSet.add(`${proj.title.trim().toLowerCase()}|${proj.projectType}`);
      try {
        const parsed = JSON.parse(proj.payloadJson || '{}') as {
          floorplan?: { sourceTemplateId?: string };
        };
        if (parsed.floorplan?.sourceTemplateId) {
          ids.add(parsed.floorplan.sourceTemplateId);
        }
      } catch {
        // ignore malformed json
      }
    }
    for (const tpl of DEFAULT_PROJECT_TEMPLATES) {
      const buildingType = ARCHETYPE_TO_BUILDING_TYPE[tpl.archetype];
      if (titleTypeSet.has(`${tpl.title.trim().toLowerCase()}|${buildingType}`)) {
        ids.add(tpl.id);
      }
    }
    this.savedTemplateIdSet = ids;
  }

  private getSavedTemplateIds(): string[] {
    return Array.from(this.savedTemplateIdSet);
  }

  private isTemplateSaved(tpl: CatalogProjectTemplate): boolean {
    return this.savedTemplateIdSet.has(tpl.id);
  }

  private syncHomeSavedTemplateIds() {
    this.homeView?.setSavedTemplateIds(this.getSavedTemplateIds());
  }

  private async saveTemplateToMyProjects(tpl: CatalogProjectTemplate): Promise<boolean> {
    const gate = this.getAccessGate();
    if (gate === 'needs_profile') {
      this.setPortal('complete_profile');
      return false;
    }
    if (gate === 'pending_payment') {
      this.setPortal('payments');
      return false;
    }
    if (gate !== 'approved' && gate !== 'admin') {
      this.launchAuthModal('register');
      return false;
    }
    if (this.isTemplateSaved(tpl)) {
      this.showToast(`"${tpl.title}" já está salvo em Meus Projetos.`);
      return true;
    }
    if (this.savingTemplateIds.has(tpl.id)) return false;

    this.savingTemplateIds.add(tpl.id);
    if (this.activePortal === 'user' && this.userSubTab === 'floorplan') {
      this.renderFloorplanEditor();
    }

    try {
      return await withProcessing('A salvar em Meus Projetos...', async () => {
        const { createMyProject } = await this.getFirestoreLib();
        const spec = instantiateProjectTemplate(tpl);
        const specWithSource = { ...spec, sourceTemplateId: tpl.id };
        const saved = await createMyProject({
          title: spec.title,
          projectType: spec.buildingType,
          summary: spec.memorial,
          payloadJson: JSON.stringify({ floorplan: specWithSource }),
        });
        const row: SavedProjectRow = {
          id: saved.id,
          title: saved.title,
          projectType: saved.projectType,
          summary: saved.summary,
          payloadJson: saved.payloadJson,
          createdAt: saved.createdAt,
          updatedAt: saved.updatedAt,
        };
        this.savedProjects = [row, ...this.savedProjects.filter((p) => p.id !== row.id)];
        this.savedTemplateIdSet.add(tpl.id);
        this.syncHomeSavedTemplateIds();
        this.showToast(`"${tpl.title}" salvo em Meus Projetos!`);
        return true;
      });
    } catch {
      this.showToast('Erro ao salvar o projeto no Firestore.');
      return false;
    } finally {
      this.savingTemplateIds.delete(tpl.id);
      if (this.activePortal === 'user' && this.userSubTab === 'floorplan') {
        this.renderFloorplanEditor();
      }
    }
  }

  private async saveCurrentProject(): Promise<void> {
    if (!this.assertPaidStudioAccess()) return;
    await runLockedAction('projects:save-current', async () => {
      const cleanTitle = this.currentFloorPlan.title.trim();
      if (!cleanTitle) {
        this.showToast('Escreva um nome para o seu projeto antes de guardar.');
        return;
      }
      const payload = {
        title: cleanTitle,
        projectType: this.currentFloorPlan.buildingType,
        summary: this.currentFloorPlan.memorial,
        payloadJson: JSON.stringify({ floorplan: this.currentFloorPlan }),
      };
      await withProcessing('A guardar projeto...', async () => {
        try {
          const { createMyProject, updateMyProject } = await this.getFirestoreLib();
          const existingId = this.currentFloorPlan.savedProjectId;
          const saved = existingId
            ? await updateMyProject(existingId, payload)
            : await createMyProject(payload);
          this.currentFloorPlan.savedProjectId = saved.id;
          await this.loadSavedProjects();
          this.showToast(`Projeto "${cleanTitle}" guardado em Meus Projetos!`);
          this.renderFloorplanEditor();
        } catch {
          this.showToast('Erro ao guardar o projeto no Firestore.');
        }
      });
    });
  }

  private openSavedProject(row: SavedProjectRow) {
    if (!this.assertPaidStudioAccess()) return;
    try {
      const parsed = JSON.parse(row.payloadJson || '{}') as { floorplan?: Partial<FloorPlanSpec> };
      const spec = parsed.floorplan
        ? normalizeFloorPlanSpec(
            { ...parsed.floorplan, title: row.title, savedProjectId: row.id },
            { title: row.title },
          )
        : null;
      if (!spec) {
        this.showToast('Este projeto não contém um desenho válido.');
        return;
      }
      spec.savedProjectId = row.id;
      spec.title = row.title;
      this.projectsPanelOpen = false;
      this.studioViewMode = 'editor';
      this.applyNewFloorPlan(spec, { pushHistory: true });
      this.showToast(`Projeto "${row.title}" aberto em 2D e 3D.`);
    } catch {
      this.showToast('Não foi possível ler os dados deste projeto.');
    }
  }

  private bindSavedProjectsCrudHandlers() {
    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-start-rename]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number.parseInt(btn.dataset.startRename ?? '', 10);
        this.renamingProjectId = this.renamingProjectId === id ? null : id;
        this.renderFloorplanEditor();
      });
    });

    this.floorplanModalEl.querySelectorAll<HTMLFormElement>('[data-rename-form]').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = Number.parseInt(form.dataset.renameForm ?? '', 10);
        const inp = form.querySelector(`[data-rename-input="${id}"]`) as HTMLInputElement | null;
        const nextTitle = inp?.value.trim() ?? '';
        if (!nextTitle) return;
        await runLockedAction(`projects:rename:${id}`, async () => {
          await withProcessing('A atualizar nome do projeto...', async () => {
            try {
              const { updateMyProject } = await this.getFirestoreLib();
              await updateMyProject(id, { title: nextTitle });
              if (this.currentFloorPlan.savedProjectId === id) {
                this.currentFloorPlan.title = nextTitle;
              }
              this.renamingProjectId = null;
              await this.loadSavedProjects();
              this.renderMaquetteDock();
              this.renderFloorplanEditor();
              this.showToast('Nome do projeto atualizado!');
            } catch {
              this.showToast('Erro ao renomear projeto no Firestore.');
            }
          });
        });
      });
    });

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-delete-proj]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number.parseInt(btn.dataset.deleteProj ?? '', 10);
        await runLockedAction(
          `projects:delete:${id}`,
          async () => {
            await withProcessing('A apagar projeto...', async () => {
              try {
                const { deleteMyProject } = await this.getFirestoreLib();
                await deleteMyProject(id);
                if (this.currentFloorPlan.savedProjectId === id) {
                  this.currentFloorPlan.savedProjectId = undefined;
                }
                await this.loadSavedProjects();
                this.renderFloorplanEditor();
                this.showToast('Projeto removido da sua lista.');
              } catch {
                this.showToast('Erro ao apagar projeto no Firestore.');
              }
            });
          },
          btn,
        );
      });
    });
  }

  private buildRoomSummary(spec: FloorPlanSpec): string {
    return spec.rooms
      .slice(0, 10)
      .map((r) => `${r.name}(${r.x.toFixed(1)},${r.z.toFixed(1)} ${r.width.toFixed(1)}x${r.depth.toFixed(1)})`)
      .join('; ');
  }

  private renderPlanUpgradeStripHtml(): string {
    if (!this.isMonthlySubscriber()) return '';
    const quota = this.getMyQuotaStatus();
    const limit = quota.limit ?? (this.paymentSettings.monthlyPlanLimit ?? PLAN_DEFAULTS.mensalLimit);
    const expiryText = this.serverPlanExpiresAt
      ? ` · válido até ${formatShortPlanDate(this.serverPlanExpiresAt)}`
      : '';
    const monthlyPrice = this.paymentSettings.monthlyPlanPriceKz ?? PLAN_DEFAULTS.mensalPriceKz;
    const upgradeDiffKz = Math.max(0, this.paymentSettings.planPriceKz - monthlyPrice);
    const diffFormatted = formatKwanza(upgradeDiffKz);

    return `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#E7CFAF] bg-[#FFF8EB] px-4 py-3">
        <div class="space-y-0.5 text-xs">
          <div class="font-semibold text-[#7A4B11]">
            Plano Mensal ativo: ${quota.used} de ${limit} plantas usadas${expiryText}
          </div>
          <p class="text-[11px] text-[#8E5B1A]">
            ${
              quota.remaining === 0
                ? `Atingiu o limite deste mês. Passe para o Plano Vitalício pagando apenas a diferença de ${diffFormatted} para gerar plantas ilimitadas.`
                : `Restam ${quota.remaining ?? 0} gerações neste período. Passe para o Plano Vitalício pagando apenas a diferença de ${diffFormatted} e gere sem limites.`
            }
          </p>
        </div>
        <button
          type="button"
          data-upgrade-vitalicio
          class="min-h-[40px] shrink-0 rounded-lg bg-[#9A5A16] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7D4912] normal-case whitespace-nowrap"
        >
          Atualizar para Vitalício (+${diffFormatted})
        </button>
      </div>
    `;
  }

  private async ensureCanConsumeGeneration(actionLabel: string): Promise<boolean> {
    const quota = this.getMyQuotaStatus();
    if (quota.canGenerate) return true;

    if (quota.reasonIfBlocked === 'expired') {
      this.showToast('O seu Plano Mensal de 30 dias expirou. Renove ou atualize para o Plano Vitalício.');
      this.routeByGate();
      return false;
    }

    if (quota.reasonIfBlocked === 'limit_reached') {
      const lim = quota.limit ?? PLAN_DEFAULTS.mensalLimit;
      this.showToast(
        `Limite de ${lim} plantas do Plano Mensal atingido! Atualize para o Plano Vitalício para continuar a ${actionLabel}.`,
      );
      this.openUpgradeToVitalicio();
      return false;
    }

    this.showToast(`Conclua a liberação da sua conta para ${actionLabel}.`);
    this.routeByGate();
    return false;
  }

  private async recordConsumedGeneration(): Promise<void> {
    if (!this.isSignedIn()) return;
    if (this.serverRole === 'admin' || this.serverPlanTier === 'vitalicio_3500') return;
    this.serverGenerationsUsed += 1;
    try {
      const { incrementMyGenerationCount } = await this.getFirestoreLib();
      const updated = await incrementMyGenerationCount();
      this.serverGenerationsUsed = updated;
      if (this.emailUser) {
        this.emailUser.generationsUsed = updated;
      }
      if (this.activePortal === 'user' && this.userSubTab === 'account') {
        this.renderAccountView();
      }
    } catch {
      // Non-fatal counter sync failure; keep local count in sync for UI feedback
    }
  }

  private async generateAiVariation(options: {
    promptText: string;
    isAnotherIdea: boolean;
    plotWidth: number;
    plotDepth: number;
    stories: number;
    buttonEl?: HTMLButtonElement | null;
    otherBtnEl?: HTMLButtonElement | null;
  }) {
    if (!(await this.ensureCanConsumeGeneration('gerar planta'))) return;
    const { promptText, isAnotherIdea, plotWidth, plotDepth, stories, buttonEl, otherBtnEl } = options;
    const prevSummary = isAnotherIdea ? this.buildRoomSummary(this.currentFloorPlan) : '';
    const nextIndex = isAnotherIdea ? this.variationCounter + 1 : 0;
    const seed = Math.floor(Math.random() * 1_900_000_000) + 1;

    if (buttonEl) {
      buttonEl.disabled = true;
      buttonEl.textContent = isAnotherIdea ? 'Criando nova ideia...' : 'Desenhando...';
    }
    if (otherBtnEl) otherBtnEl.disabled = true;

    try {
      const data = await withProcessing(
        isAnotherIdea ? 'A criar nova ideia de planta...' : 'A desenhar projeto sob medida...',
        async () => {
          const { authFetch } = await this.getFirebaseLib();
          const res = await authFetch('/api/ai/floorplan', {
            method: 'POST',
            body: JSON.stringify({
              prompt: promptText,
              projectName: this.currentFloorPlan.title.trim() || undefined,
              archetype: this.selectedArchetype,
              architecturalStyle: this.selectedStyle,
              buildingType: ARCHETYPE_TO_BUILDING_TYPE[this.selectedArchetype],
              modules: Array.from(this.selectedModules),
              customExtras: [
                this.customExtrasText.trim(),
                this.selectedBathrooms ? `${this.selectedBathrooms} ${this.selectedBathrooms === 1 ? 'casa de banho' : 'casas de banho'}` : '',
                this.selectedCorridorMode === 'com' ? 'com corredor de circulação' : this.selectedCorridorMode === 'sem' ? 'sem corredor (conceito aberto)' : '',
              ]
                .filter(Boolean)
                .join(', ') || undefined,
              plotWidth,
              plotDepth,
              stories,
              variationIndex: nextIndex,
              previousSummary: prevSummary || undefined,
              seed,
            }),
          });
          const parsed = (await res.json()) as {
            floorplan?: FloorPlanSpec;
            strategy?: string;
            error?: string;
          };
          if (!res.ok || !parsed.floorplan) {
            throw new Error(parsed.error ?? 'Erro ao gerar planta.');
          }
          return parsed;
        },
        'A calcular divisões e medidas',
      );
      this.variationCounter = nextIndex;
      await this.recordConsumedGeneration();
      // Preserve savedProjectId only if user explicitly updates; new variations start fresh until saved
      this.applyNewFloorPlan(data.floorplan!, { pushHistory: true });
      const stratNote = data.strategy ? ` (${data.strategy})` : '';
      this.showToast(
        isAnotherIdea
          ? `Nova ideia criada${stratNote}! Compare usando Anterior / Próxima.`
          : `Pronto! Sua planta${stratNote} e maquete 3D foram criadas.`,
      );
    } catch (err) {
      this.showToast(
        err instanceof Error ? err.message : 'Não foi possível criar agora. Tente novamente.',
      );
    } finally {
      if (buttonEl) {
        buttonEl.disabled = false;
        buttonEl.textContent = isAnotherIdea ? 'Outra Ideia' : 'Gerar Projeto';
      }
      if (otherBtnEl) otherBtnEl.disabled = false;
    }
  }

  private renderElementSheet() {
    this.elementSheetHostEl.innerHTML = '';
    if (
      !this.selectedElement ||
      this.activePortal !== 'user' ||
      this.userSubTab !== 'floorplan'
    ) {
      return;
    }
    const sheetEl = renderElementBottomSheet(this.currentFloorPlan, this.selectedElement, {
      onUpdateSpec: (mutator) => {
        mutator(this.currentFloorPlan);
        this.currentSvgMarkup = this.buildActive2DSvg(this.selectedElement?.id ?? null, true);
        if (this.selectedElement?.kind !== 'electrical') {
          this.scene?.updateFloorPlan(this.currentFloorPlan);
        }
        this.renderFloorplanEditor();
        this.renderElementSheet();
        this.persistActiveProjectDraft();
      },
      onClose: () => {
        this.selectedElement = null;
        this.currentSvgMarkup = this.buildActive2DSvg(null, true);
        this.renderFloorplanEditor();
        this.renderElementSheet();
      },
    });
    if (sheetEl) {
      this.elementSheetHostEl.append(sheetEl);
    }
  }

  private async openOfficialA3PdfModal() {
    if (!this.assertPaidStudioAccess()) return;
    this.pdfModalHostEl.innerHTML = '';
    await withProcessing('A preparar pranchas A3...', async () => {
      await Promise.all([this.ensureFloorplanEditorLibs(), this.ensureElectricalLib()]);
    });
    const svgEditorMod = this.svgEditorMod!;
    const electricalMod = this.electricalMod!;
    const spec = this.currentFloorPlan;
    let clientName = this.getSignedInDisplayName() || '';
    let clientPhone = this.serverPhone || this.emailUser?.phone || '';
    let includeExterior = true;
    let includeArch = true;
    let includeElecLoc = this.planViewMode !== 'arch';
    let includeElecCirc = this.planViewMode !== 'arch';
    type PdfPreviewTab = 'exterior' | 'arch' | 'locacao' | 'circuitos';
    let previewTab: PdfPreviewTab =
      this.planViewMode === 'electrical_locacao'
        ? 'locacao'
        : this.planViewMode === 'electrical_circuitos'
          ? 'circuitos'
          : 'exterior';

    // Generate preview renders once per modal open so typing client name/phone stays instant
    const previewViews = {
      hero: renderExteriorShotDataUrl(spec, {
        logicalWidth: 720,
        logicalHeight: 416,
        pixelRatio: 1.5,
        yaw: 0.56,
        pitch: 0.34,
        zoomLevel: 1.05,
        atmosphere: 'presentation',
        hideCaption: true,
        mimeType: 'image/jpeg',
        quality: 0.86,
      }),
      rear: renderExteriorShotDataUrl(spec, {
        logicalWidth: 420,
        logicalHeight: 248,
        pixelRatio: 1.3,
        yaw: -2.42,
        pitch: 0.42,
        zoomLevel: 0.95,
        atmosphere: 'presentation',
        hideCaption: true,
        mimeType: 'image/jpeg',
        quality: 0.82,
      }),
      aerial: renderExteriorShotDataUrl(spec, {
        logicalWidth: 420,
        logicalHeight: 248,
        pixelRatio: 1.3,
        yaw: 0.88,
        pitch: 0.72,
        zoomLevel: 0.88,
        atmosphere: 'presentation',
        hideCaption: true,
        mimeType: 'image/jpeg',
        quality: 0.82,
      }),
    };

    const backdrop = document.createElement('div');
    backdrop.className =
      'fixed inset-0 z-50 flex items-center justify-center bg-[#1D232A]/65 p-4 backdrop-blur-xs';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this.pdfModalHostEl.innerHTML = '';
    });

    const card = document.createElement('div');
    card.className =
      'w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#DED9CF] bg-white p-5 md:p-6 shadow-2xl space-y-4';

    const head = document.createElement('div');
    head.className = 'flex items-start justify-between gap-3 border-b border-[#EAE5DA] pb-3';
    head.innerHTML = `
      <div>
        <p class="font-mono-tech text-[11px] uppercase text-[#9A5A16]">Folha A3 Paisagem · Perspetiva Externa 3D + Arquitetura + Elétrico</p>
        <h3 class="font-display text-lg font-bold text-[#1D232A]">Baixar PDF A3 Oficial — ${escapeHtml(spec.title)}</h3>
      </div>
    `;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className =
      'min-h-[40px] rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 text-xs font-semibold text-[#1D232A] normal-case';
    closeBtn.textContent = 'Fechar';
    closeBtn.addEventListener('click', () => {
      this.pdfModalHostEl.innerHTML = '';
    });
    head.append(closeBtn);

    const previewTabsRow = document.createElement('div');
    previewTabsRow.className = 'flex flex-wrap items-center justify-between gap-2';
    const tabsGroup = document.createElement('div');
    tabsGroup.className = 'flex flex-wrap items-center gap-1 rounded-lg bg-[#F4F1EA] p-1';
    const tabBtns: Record<PdfPreviewTab, HTMLButtonElement> = {
      exterior: document.createElement('button'),
      arch: document.createElement('button'),
      locacao: document.createElement('button'),
      circuitos: document.createElement('button'),
    };
    const tabLabels: Record<PdfPreviewTab, string> = {
      exterior: 'Prévia: Perspetiva 3D',
      arch: 'Prévia: Planta 2D',
      locacao: 'Prévia: Elétrico Locação',
      circuitos: 'Prévia: Circuitos & Cargas',
    };
    const updateTabStyles = () => {
      (Object.keys(tabBtns) as PdfPreviewTab[]).forEach((k) => {
        const active = previewTab === k;
        tabBtns[k].className = `min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold normal-case whitespace-nowrap transition-colors ${
          active ? 'bg-white text-[#165B68] shadow-xs' : 'text-[#55606B] hover:text-[#1D232A]'
        }`;
      });
    };
    (Object.keys(tabBtns) as PdfPreviewTab[]).forEach((k) => {
      tabBtns[k].type = 'button';
      tabBtns[k].textContent = tabLabels[k];
      tabBtns[k].addEventListener('click', () => {
        previewTab = k;
        updateTabStyles();
        refreshPreview();
      });
      tabsGroup.append(tabBtns[k]);
    });
    previewTabsRow.append(tabsGroup);

    const previewBox = document.createElement('div');
    previewBox.className = 'w-full overflow-hidden rounded-xl border border-[#D8D3C8] bg-white p-2';
    const svgPreviewHost = document.createElement('div');
    svgPreviewHost.className = 'w-full';
    const previewController = new svgEditorMod.LayeredSvgController(svgPreviewHost);

    const extPreviewHost = document.createElement('div');
    extPreviewHost.className = 'w-full rounded-lg border-2 border-[#1E252B] bg-white p-2 sm:p-2.5 text-[#111820]';

    previewBox.append(extPreviewHost, svgPreviewHost);

    const archStyle: ArchitecturalStyle =
      spec.architecturalStyle && spec.architecturalStyle in ARCHITECTURAL_STYLE_PALETTES
        ? spec.architecturalStyle
        : 'livre';
    const palette = ARCHITECTURAL_STYLE_PALETTES[archStyle];
    const styleName = ARCHITECTURAL_STYLE_LABELS[archStyle];
    const breakdown = computeAreaBreakdown(spec, 0);
    const totalStories = Math.max(1, Math.min(10, Math.round(spec.stories || 1)));

    const refreshPreview = () => {
      const cName = clientName.trim() || 'Cliente Habita Studio';
      const cPhone = clientPhone.trim() || '—';
      if (previewTab === 'exterior') {
        svgPreviewHost.classList.add('hidden');
        extPreviewHost.classList.remove('hidden');
        extPreviewHost.innerHTML = `
          <div class="border-b border-[#1E252B] pb-1.5 mb-2 flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-[11px] sm:text-xs font-bold tracking-tight truncate">PERSPETIVA EXTERNA 3D &amp; FACHADA — ${escapeHtml(spec.title.toUpperCase())}</div>
              <div class="text-[9px] text-[#475569] truncate">Lote ${spec.plotWidth.toFixed(1)}×${spec.plotDepth.toFixed(1)}m (${breakdown.terrainArea.toFixed(0)} m²) · Construído ${breakdown.totalBuiltArea.toFixed(1)} m² · ${totalStories} ${totalStories === 1 ? 'Piso' : 'Pisos'} · ${escapeHtml(styleName)}</div>
            </div>
            <span class="shrink-0 rounded bg-[#FAF8F3] border border-[#1E252B]/25 px-1.5 py-0.5 text-[8.5px] font-bold text-[#9A5A16]">PRANCHA 01</span>
          </div>
          <div class="grid gap-2 md:grid-cols-[1fr_195px]">
            <div class="space-y-1.5 bg-[#F6F3EC] p-1.5 rounded">
              <div class="relative overflow-hidden border border-[#1E252B]/80">
                <img src="${previewViews.hero}" alt="Perspetiva principal exterior 3D de ${escapeHtml(spec.title)}" class="block w-full aspect-[16/9] object-cover" />
                <div class="absolute bottom-0 left-0 bg-[#141D24]/90 text-white text-[8px] font-bold px-2 py-0.5 border-l-2 border-[#9A5A16]">PERSPETIVA PRINCIPAL · FACHADA FRONTAL 3/4</div>
              </div>
              <div class="grid grid-cols-2 gap-1.5">
                <div class="relative overflow-hidden border border-[#1E252B]/70">
                  <img src="${previewViews.rear}" alt="Vista posterior e lateral de ${escapeHtml(spec.title)}" class="block w-full aspect-[16/9] object-cover" />
                  <div class="absolute bottom-0 left-0 bg-[#141D24]/90 text-white text-[7.5px] font-bold px-1.5 py-0.5 border-l-2 border-[#165B68]">VISTA POSTERIOR / LATERAL</div>
                </div>
                <div class="relative overflow-hidden border border-[#1E252B]/70">
                  <img src="${previewViews.aerial}" alt="Vista aérea de ${escapeHtml(spec.title)}" class="block w-full aspect-[16/9] object-cover" />
                  <div class="absolute bottom-0 left-0 bg-[#141D24]/90 text-white text-[7.5px] font-bold px-1.5 py-0.5 border-l-2 border-[#165B68]">VISTA AÉREA DO CONJUNTO</div>
                </div>
              </div>
            </div>
            <div class="flex flex-col justify-between gap-2 md:border-l md:border-[#1E252B]/70 md:pl-2 text-[9px]">
              <div class="space-y-1.5">
                <div class="font-bold border-b border-[#1E252B]/40 pb-0.5 text-[9.5px]">RESUMO &amp; ACABAMENTOS</div>
                <div class="space-y-0.5 text-[#334155]">
                  <div class="flex justify-between"><span>Terreno</span><strong class="text-[#111820]">${breakdown.terrainArea.toFixed(0)} m²</strong></div>
                  <div class="flex justify-between"><span>Área Construída</span><strong class="text-[#165B68]">${breakdown.totalBuiltArea.toFixed(1)} m²</strong></div>
                  <div class="flex justify-between"><span>Pavimentos</span><strong class="text-[#111820]">${totalStories} ${totalStories === 1 ? 'piso' : 'pisos'}</strong></div>
                  <div class="flex justify-between"><span>Estilo</span><strong class="text-[#111820]">${escapeHtml(styleName)}</strong></div>
                </div>
                <div class="grid grid-cols-2 gap-1 pt-1">
                  ${[
                    ['Fachada', palette.wallColor],
                    ['Cobertura', palette.roofColor],
                    ['Madeira', palette.woodColor],
                    ['Esquadrias', palette.trimColor],
                  ]
                    .map(
                      ([lbl, hex]) => `
                    <div class="flex items-center gap-1 rounded border border-[#E2DCD0] bg-[#FAF8F3] px-1 py-0.5">
                      <span class="h-3 w-3 shrink-0 border border-black/25" style="background:${escapeHtml(hex)}"></span>
                      <span class="text-[8px] font-semibold truncate">${escapeHtml(lbl)}</span>
                    </div>`,
                    )
                    .join('')}
                </div>
              </div>
              <div class="border border-[#1E252B] bg-[#FAF8F3] overflow-hidden text-[8px]">
                <div class="bg-[#9A5A16] text-white font-bold px-1.5 py-0.5 flex justify-between">
                  <span>HABITA STUDIO</span><span>CAPA A3</span>
                </div>
                <div class="p-1.5 space-y-0.5">
                  <div class="truncate"><span class="text-[#64748B] font-bold">CLIENTE:</span> <strong>${escapeHtml(cName)}</strong></div>
                  <div class="truncate text-[#165B68]">Tel: ${escapeHtml(cPhone)}</div>
                  <div class="font-bold text-[#14533C] pt-0.5 border-t border-[#E2DCD0]">APRESENTAÇÃO EXTERNA 3D</div>
                </div>
              </div>
            </div>
          </div>
        `;
        return;
      }

      extPreviewHost.classList.add('hidden');
      svgPreviewHost.classList.remove('hidden');
      const a3Svg =
        previewTab === 'arch'
          ? buildTechnicalA3Svg(spec, {
              floorIndex: this.activeFloorIndex,
              clientName: cName,
              clientPhone: cPhone,
            })
          : electricalMod.buildElectricalA3Svg(spec, {
              floorIndex: this.activeFloorIndex,
              mode: previewTab,
              clientName: cName,
              clientPhone: cPhone,
              sheetNumber: previewTab === 'locacao' ? 3 : 4,
              totalSheets: 4,
            });
      previewController.mountSvg(a3Svg);
    };
    updateTabStyles();
    refreshPreview();

    const sheetsBox = document.createElement('div');
    sheetsBox.className = 'rounded-xl border border-[#EAE5DA] bg-[#FAF8F3] p-3 space-y-2';
    sheetsBox.innerHTML = `
      <div class="text-xs font-semibold text-[#1D232A]">Pranchas A3 incluídas no ficheiro PDF</div>
      <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs">
        <label class="flex items-center gap-2 cursor-pointer text-[#165B68] font-semibold">
          <input type="checkbox" id="pdf-inc-ext" ${includeExterior ? 'checked' : ''} class="h-4 w-4 accent-[#9A5A16]" />
          <span>Perspetiva Externa 3D</span>
        </label>
        <label class="flex items-center gap-2 cursor-pointer text-[#2E3740]">
          <input type="checkbox" id="pdf-inc-arch" ${includeArch ? 'checked' : ''} class="h-4 w-4 accent-[#165B68]" />
          <span>Planta Arquitetônica Limpa</span>
        </label>
        <label class="flex items-center gap-2 cursor-pointer text-[#2E3740]">
          <input type="checkbox" id="pdf-inc-loc" ${includeElecLoc ? 'checked' : ''} class="h-4 w-4 accent-[#165B68]" />
          <span>Elétrico: Locação de Pontos</span>
        </label>
        <label class="flex items-center gap-2 cursor-pointer text-[#2E3740]">
          <input type="checkbox" id="pdf-inc-circ" ${includeElecCirc ? 'checked' : ''} class="h-4 w-4 accent-[#165B68]" />
          <span>Elétrico: Circuitos e Cargas</span>
        </label>
      </div>
    `;
    const cbExt = sheetsBox.querySelector('#pdf-inc-ext') as HTMLInputElement;
    const cbArch = sheetsBox.querySelector('#pdf-inc-arch') as HTMLInputElement;
    const cbLoc = sheetsBox.querySelector('#pdf-inc-loc') as HTMLInputElement;
    const cbCirc = sheetsBox.querySelector('#pdf-inc-circ') as HTMLInputElement;
    cbExt.addEventListener('change', () => {
      includeExterior = cbExt.checked;
    });
    cbArch.addEventListener('change', () => {
      includeArch = cbArch.checked;
    });
    cbLoc.addEventListener('change', () => {
      includeElecLoc = cbLoc.checked;
    });
    cbCirc.addEventListener('change', () => {
      includeElecCirc = cbCirc.checked;
    });

    const fieldsGrid = document.createElement('div');
    fieldsGrid.className = 'grid gap-3 sm:grid-cols-2';
    fieldsGrid.innerHTML = `
      <div>
        <label for="pdf-client-name" class="block text-xs font-semibold text-[#2E3740]">Nome do Cliente (no carimbo)</label>
        <input id="pdf-client-name" type="text" value="${escapeHtml(clientName)}" placeholder="Nome completo" class="mt-1 min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 text-sm text-[#1D232A]" />
      </div>
      <div>
        <label for="pdf-client-phone" class="block text-xs font-semibold text-[#2E3740]">Telefone / WhatsApp (no carimbo)</label>
        <input id="pdf-client-phone" type="tel" value="${escapeHtml(clientPhone)}" placeholder="+244 923 000 000" class="mt-1 min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 text-sm text-[#1D232A]" />
      </div>
    `;

    const nameInp = fieldsGrid.querySelector('#pdf-client-name') as HTMLInputElement;
    const phoneInp = fieldsGrid.querySelector('#pdf-client-phone') as HTMLInputElement;
    nameInp.addEventListener('input', () => {
      clientName = nameInp.value;
      refreshPreview();
    });
    phoneInp.addEventListener('input', () => {
      clientPhone = phoneInp.value;
      refreshPreview();
    });

    const footer = document.createElement('div');
    footer.className = 'flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EAE5DA]';
    const note = document.createElement('span');
    note.className = 'text-[11px] text-[#606B76]';
    note.textContent = 'Exporta folhas A3 paisagem com capa externa 3D realista, plantas cotadas e carimbo oficial.';

    const dlBtn = document.createElement('button');
    dlBtn.type = 'button';
    dlBtn.className =
      'min-h-[44px] rounded-xl bg-[#9A5A16] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#7D4912] normal-case whitespace-nowrap';
    dlBtn.textContent = 'Baixar PDF A3 Oficial';
    dlBtn.addEventListener('click', async () => {
      if (!includeExterior && !includeArch && !includeElecLoc && !includeElecCirc) {
        this.showToast('Selecione pelo menos uma prancha A3 para baixar.');
        return;
      }
      if (!this.ensureCanDownloadPlant(spec.title, spec.plotWidth, spec.plotDepth, spec.stories)) {
        return;
      }
      dlBtn.disabled = true;
      dlBtn.textContent = 'Gerando PDF A3...';
      try {
        const result = await withProcessing(
          'A gerar PDF A3 oficial...',
          async () => {
            const { exportTechnicalA3Pdf } = await import('../logic/pdfExporter.ts');
            return exportTechnicalA3Pdf(spec, {
              floorIndex: this.activeFloorIndex,
              includeExterior,
              includeArchitectural: includeArch,
              includeElectricalLocacao: includeElecLoc,
              includeElectricalCircuitos: includeElecCirc,
              clientName: nameInp.value.trim() || 'Cliente Habita Studio',
              clientPhone: phoneInp.value.trim() || '—',
            });
          },
          'A renderizar fachada 3D e pranchas',
        );
        const pagesNote = result.pageCount > 1 ? ` (${result.pageCount} pranchas A3)` : '';
        this.trackProjectDownload(spec, 'pdf_a3');
        this.showToast(`PDF A3 baixado${pagesNote}: ${result.filename}`);
        this.pdfModalHostEl.innerHTML = '';
      } catch {
        this.showToast('Não foi possível gerar o PDF A3 agora. Tente novamente.');
      } finally {
        dlBtn.disabled = false;
        dlBtn.textContent = 'Baixar PDF A3 Oficial';
      }
    });

    footer.append(note, dlBtn);
    card.append(head, previewTabsRow, previewBox, sheetsBox, fieldsGrid, footer);
    backdrop.append(card);
    this.pdfModalHostEl.append(backdrop);
  }

  private async quickDownloadTemplatePdf(tpl: CatalogProjectTemplate) {
    if (!this.assertPaidStudioAccess()) return;
    if (this.downloadingTemplateIds.has(tpl.id)) return;
    if (!this.ensureCanDownloadPlant(tpl.title, tpl.plotWidth, tpl.plotDepth, tpl.stories)) {
      return;
    }
    this.downloadingTemplateIds.add(tpl.id);
    if (this.studioViewMode === 'vitrine') this.renderFloorplanEditor();
    try {
      let exportedSpec: FloorPlanSpec | null = null;
      const result = await withProcessing(
        'A gerar PDF A3 oficial...',
        async () => {
          const spec = instantiateProjectTemplate(tpl);
          exportedSpec = spec;
          const { exportTechnicalA3Pdf } = await import('../logic/pdfExporter.ts');
          return exportTechnicalA3Pdf(spec, {
            floorIndex: 0,
            clientName: this.getSignedInDisplayName() || 'Cliente Habita Studio',
            clientPhone: this.serverPhone || this.emailUser?.phone || '—',
          });
        },
        'A montar pranchas e carimbo',
      );
      if (exportedSpec) {
        this.trackProjectDownload(exportedSpec, 'pdf_a3');
      }
      const pagesNote = result.pageCount > 1 ? ` (${result.pageCount} pisos completos)` : '';
      this.showToast(`PDF A3 baixado${pagesNote}: ${result.filename}`);
    } catch {
      this.showToast('Não foi possível gerar o PDF A3 agora. Tente novamente.');
    } finally {
      this.downloadingTemplateIds.delete(tpl.id);
      if (this.studioViewMode === 'vitrine') this.renderFloorplanEditor();
    }
  }

  private openTemplateIn3D(tpl: CatalogProjectTemplate) {
    if (!this.assertPaidStudioAccess()) return;
    const nextSpec = instantiateProjectTemplate(tpl);
    this.ideaHistory = [];
    this.ideaHistoryIndex = -1;
    this.variationCounter = 0;
    this.showFurniture2D = false;
    this.customExtrasText = '';
    this.selectedBathrooms = null;
    this.selectedCorridorMode = 'auto';
    this.selectedWcDistribution = 'auto';
    this.planViewMode = 'arch';
    this.projectsPanelOpen = false;
    this.configPanelOpen = false;
    this.isNewProjectMode = false;
    this.newProjectTypePicked = '';
    this.previewingTemplateId = null;
    this.applyNewFloorPlan(nextSpec, { pushHistory: true });
    this.setPortal('user', 'maquette');
    this.showToast(`Maquete 3D de "${nextSpec.title}" aberta!`);
  }

  private renderFloorplanEditor() {
    if (this.activePortal === 'user' && this.userSubTab === 'floorplan') {
      this.renderHeader();
    }
    const spec = this.currentFloorPlan;
    const cost = estimateConstructionCost(spec);
    const breakdown = computeAreaBreakdown(spec, this.activeFloorIndex);
    const floorRooms = breakdown.groundRooms;
    if (floorRooms.length > 0 && !floorRooms.some((r) => r.id === this.selectedTargetRoomId)) {
      this.selectedTargetRoomId = floorRooms[0].id;
    }
    const targetRoomSelectHtml =
      floorRooms.length > 0
        ? `<label class="flex w-full sm:w-auto items-center gap-2 text-xs font-semibold text-[#2E3740] min-w-0">
            <span class="whitespace-nowrap shrink-0">Colocar em:</span>
            <select
              data-target-room-select
              aria-label="Escolher cómodo onde colocar o novo elemento"
              class="min-h-[42px] min-w-0 flex-1 sm:w-[200px] sm:flex-none rounded-lg border border-[#165B68]/45 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#165B68] focus:border-[#165B68] focus:outline-none"
            >
              ${floorRooms
                .map(
                  (r) =>
                    `<option value="${escapeHtml(r.id)}" ${r.id === this.selectedTargetRoomId ? 'selected' : ''}>${escapeHtml(r.name)}</option>`,
                )
                .join('')}
            </select>
          </label>`
        : '';

    const poolPositionOptions: Array<{ id: PoolPosition; label: string }> = [
      { id: 'rear_left', label: 'Fundo · Esquerda' },
      { id: 'rear_center', label: 'Fundo · Centro' },
      { id: 'rear_right', label: 'Fundo · Direita' },
      { id: 'side_left', label: 'Lateral · Esquerda' },
      { id: 'side_right', label: 'Lateral · Direita' },
    ];
    const renderPoolPositionSelectHtml = (dataAttr: string, currentPos: PoolPosition) => `
      <label class="flex w-full sm:w-auto items-center gap-2 text-xs font-semibold text-[#2E3740] min-w-0">
        <span class="whitespace-nowrap shrink-0">Posição da piscina:</span>
        <select
          ${dataAttr}
          aria-label="Escolher posição da piscina no terreno"
          class="min-h-[40px] min-w-0 flex-1 sm:w-[175px] sm:flex-none rounded-lg border border-[#165B68]/45 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#165B68] focus:border-[#165B68] focus:outline-none"
        >
          ${poolPositionOptions
            .map(
              (opt) =>
                `<option value="${opt.id}" ${opt.id === currentPos ? 'selected' : ''}>${opt.label}</option>`,
            )
            .join('')}
        </select>
      </label>
    `;
    const activePoolPlacement =
      spec.hasPool
        ? computePoolRect(spec, getFloorRooms(spec, 0))?.placement ?? spec.poolPosition ?? this.selectedPoolPosition
        : this.selectedPoolPosition;

    const floorTabsHtml = Array.from({ length: spec.stories }, (_, idx) => {
      const active = idx === this.activeFloorIndex;
      return `<button
        type="button"
        data-floor-tab="${idx}"
        class="${
          active
            ? 'min-h-[36px] rounded-md bg-[#165B68] px-3 py-1 text-xs font-semibold text-white normal-case whitespace-nowrap'
            : 'min-h-[36px] rounded-md bg-[#F1EEE7] px-3 py-1 text-xs font-medium text-[#4E5A65] hover:bg-[#E7E2D8] normal-case whitespace-nowrap'
        }"
      >${escapeHtml(getFloorName(idx))}</button>`;
    }).join('');

    const archetypeOptionsHtml = (Object.keys(ARCHETYPE_LABELS) as BuildingArchetype[])
      .map(
        (key) =>
          `<option value="${key}" ${this.selectedArchetype === key ? 'selected' : ''}>${escapeHtml(ARCHETYPE_LABELS[key])}</option>`,
      )
      .join('');

    const moduleTogglesHtml = (Object.keys(MODULE_LABELS) as ProjectModule[])
      .map((mod) => {
        const active = this.selectedModules.has(mod);
        return `<button
          type="button"
          data-module-toggle="${mod}"
          class="${
            active
              ? 'min-h-[40px] rounded-lg border border-[#165B68] bg-[#EEF6F8] px-3 py-1.5 text-xs font-semibold text-[#165B68] normal-case whitespace-nowrap'
              : 'min-h-[40px] rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-1.5 text-xs font-medium text-[#4E5A65] normal-case whitespace-nowrap'
          }"
        >${active ? '✓ ' : '+ '}${escapeHtml(MODULE_LABELS[mod])}</button>`;
      })
      .join('');

    const styleButtonsHtml = (Object.keys(ARCHITECTURAL_STYLE_LABELS) as ArchitecturalStyle[])
      .map((st) => {
        const active = this.selectedStyle === st;
        return `<button
          type="button"
          data-style-pick="${st}"
          class="${
            active
              ? 'min-h-[40px] rounded-lg border border-[#165B68] bg-[#165B68] px-3.5 py-1.5 text-xs font-semibold text-white normal-case whitespace-nowrap shrink-0'
              : 'min-h-[40px] rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3.5 py-1.5 text-xs font-medium text-[#2E3740] hover:bg-[#EFECE3] normal-case whitespace-nowrap shrink-0'
          }"
        >${escapeHtml(ARCHITECTURAL_STYLE_LABELS[st])}</button>`;
      })
      .join('');

    const getTemplateThumbSvg = (tpl: CatalogProjectTemplate, floorIdx = 0): string => {
      const safeFloor = Math.max(0, Math.min(tpl.stories - 1, floorIdx));
      const cacheKey = `${tpl.id}::${safeFloor}`;
      const cached = this.templateThumbCache.get(cacheKey);
      if (cached) return cached;
      const thumbSpec = instantiateProjectTemplate(tpl);
      const raw = buildEditableLayeredSvg(thumbSpec, safeFloor, {
        showFurniture: false,
        selectedId: null,
        interactive: false,
      });
      const clean = DOMPurify.sanitize(raw, {
        USE_PROFILES: { svg: true, svgFilters: true },
        ADD_ATTR: ['data-habita-svg', 'data-layer-name'],
      });
      this.templateThumbCache.set(tpl.id, clean);
      return clean;
    };

    const filteredTemplates = filterProjectTemplates(DEFAULT_PROJECT_TEMPLATES, {
      category: this.templateCategory,
      feature: this.templateFeature,
      query: this.templateSearch,
    });
    const hasActiveTemplateFilter =
      this.templateCategory !== 'all' ||
      this.templateFeature !== 'all' ||
      this.templateSearch.trim().length > 0;

    const normFilterText = (s: string) =>
      s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    const activeCatLabel =
      TEMPLATE_CATEGORIES.find((c) => c.id === this.templateCategory)?.label ?? 'Todos';
    const activeFeatureLabel =
      TEMPLATE_FEATURE_FILTERS.find((f) => f.id === this.templateFeature)?.label ?? 'Todos os extras';
    const catQuery = normFilterText(this.vitrineCatSearch);
    const featQuery = normFilterText(this.vitrineFeatureSearch);
    const matchingCats = TEMPLATE_CATEGORIES.filter(
      (c) => !catQuery || normFilterText(c.label).includes(catQuery),
    );
    const matchingFeatures = TEMPLATE_FEATURE_FILTERS.filter(
      (f) => !featQuery || normFilterText(f.label).includes(featQuery),
    );

    const filterMenusHtml = `
      <div class="flex flex-wrap items-center gap-2">
        <div class="relative flex-1 sm:flex-none min-w-[155px]">
          <button
            type="button"
            data-toggle-cat-menu
            aria-expanded="${this.vitrineCatMenuOpen ? 'true' : 'false'}"
            class="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold normal-case whitespace-nowrap transition-colors ${
              this.templateCategory !== 'all'
                ? 'border-[#165B68] bg-[#EEF6F8] text-[#165B68]'
                : 'border-[#D4CFC4] bg-white text-[#2E3740] hover:bg-[#F4F1EA]'
            }"
          >
            <span class="truncate">Tipo: ${escapeHtml(activeCatLabel)}</span>
            <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 shrink-0 opacity-75 transition-transform ${this.vitrineCatMenuOpen ? 'rotate-180' : ''}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
          </button>
          ${
            this.vitrineCatMenuOpen
              ? `<div data-cat-menu-panel class="absolute left-0 top-[calc(100%+6px)] z-40 w-[min(260px,calc(100vw-2rem))] rounded-xl border border-[#D4CFC4] bg-white p-2 shadow-xl space-y-1.5">
                  <input
                    type="search"
                    data-cat-menu-search
                    value="${escapeHtml(this.vitrineCatSearch)}"
                    placeholder="Escrever tipo (ex.: T3, loja...)"
                    class="min-h-[38px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-2.5 text-xs text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none"
                  />
                  <div class="max-h-56 overflow-y-auto space-y-0.5">
                    ${
                      matchingCats.length === 0
                        ? `<p class="px-2.5 py-2 text-[11px] text-[#606B76]">Nenhuma opção encontrada.</p>`
                        : matchingCats
                            .map(
                              (cat) => `<button
                                type="button"
                                data-tpl-cat="${cat.id}"
                                class="flex min-h-[38px] w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs normal-case transition-colors ${
                                  this.templateCategory === cat.id
                                    ? 'bg-[#165B68] font-semibold text-white'
                                    : 'text-[#2E3740] hover:bg-[#EEF6F8]'
                                }"
                              ><span>${escapeHtml(cat.label)}</span>${this.templateCategory === cat.id ? '<span>✓</span>' : ''}</button>`,
                            )
                            .join('')
                    }
                  </div>
                </div>`
              : ''
          }
        </div>

        <div class="relative flex-1 sm:flex-none min-w-[175px]">
          <button
            type="button"
            data-toggle-feat-menu
            aria-expanded="${this.vitrineFeatureMenuOpen ? 'true' : 'false'}"
            class="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold normal-case whitespace-nowrap transition-colors ${
              this.templateFeature !== 'all'
                ? 'border-[#165B68] bg-[#EEF6F8] text-[#165B68]'
                : 'border-[#D4CFC4] bg-white text-[#2E3740] hover:bg-[#F4F1EA]'
            }"
          >
            <span class="truncate">Estilo / Extras: ${escapeHtml(this.templateFeature === 'all' ? 'Todos' : activeFeatureLabel)}</span>
            <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 shrink-0 opacity-75 transition-transform ${this.vitrineFeatureMenuOpen ? 'rotate-180' : ''}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
          </button>
          ${
            this.vitrineFeatureMenuOpen
              ? `<div data-feat-menu-panel class="absolute left-0 sm:right-0 sm:left-auto top-[calc(100%+6px)] z-40 w-[min(280px,calc(100vw-2rem))] rounded-xl border border-[#D4CFC4] bg-white p-2 shadow-xl space-y-1.5">
                  <input
                    type="search"
                    data-feat-menu-search
                    value="${escapeHtml(this.vitrineFeatureSearch)}"
                    placeholder="Escrever estilo ou extra (ex.: dubai, piscina...)"
                    class="min-h-[38px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-2.5 text-xs text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none"
                  />
                  <div class="max-h-60 overflow-y-auto space-y-0.5">
                    ${
                      matchingFeatures.length === 0
                        ? `<p class="px-2.5 py-2 text-[11px] text-[#606B76]">Nenhuma opção encontrada.</p>`
                        : matchingFeatures
                            .map(
                              (f) => `<button
                                type="button"
                                data-tpl-feature="${f.id}"
                                class="flex min-h-[38px] w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs normal-case transition-colors ${
                                  this.templateFeature === f.id
                                    ? 'bg-[#165B68] font-semibold text-white'
                                    : 'text-[#2E3740] hover:bg-[#EEF6F8]'
                                }"
                              ><span>${escapeHtml(f.label)}</span>${this.templateFeature === f.id ? '<span>✓</span>' : ''}</button>`,
                            )
                            .join('')
                    }
                  </div>
                </div>`
              : ''
          }
        </div>

        ${
          hasActiveTemplateFilter
            ? `<button type="button" data-tpl-clear class="min-h-[42px] rounded-lg border border-[#C87D2B]/50 bg-[#FBF2E6] px-3 py-2 text-xs font-semibold text-[#9A5A16] hover:bg-[#F6E4CE] whitespace-nowrap normal-case shrink-0">Limpar</button>`
            : ''
        }
      </div>
    `;

    const pageSize = 9;
    const totalPages = Math.max(1, Math.ceil(filteredTemplates.length / pageSize));
    if (this.templatePage > totalPages) this.templatePage = totalPages;
    if (this.templatePage < 1) this.templatePage = 1;
    const pageStart = (this.templatePage - 1) * pageSize;
    const pageTemplates = filteredTemplates.slice(pageStart, pageStart + pageSize);

    const visibleTemplates = this.templateShowAll
      ? filteredTemplates
      : filteredTemplates.slice(0, 12);

    const templateBrowserHtml = `<div class="space-y-3">
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
        <div class="flex flex-col sm:flex-row sm:items-center gap-2 flex-1">
          <input
            type="search"
            data-tpl-search
            value="${escapeHtml(this.templateSearch)}"
            placeholder="Pesquisar modelo, medida, estilo (ex.: T3, 15x20, piscina)..."
            aria-label="Buscar projetos padrão"
            class="min-h-[42px] w-full sm:max-w-sm rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-1.5 text-xs text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none"
          />
          ${filterMenusHtml}
        </div>
        <span class="text-[11px] text-[#606B76] tabular-nums shrink-0">
          Exibindo <strong class="text-[#1D232A]">${visibleTemplates.length}</strong> de ${filteredTemplates.length} modelos
        </span>
      </div>
      ${
        visibleTemplates.length === 0
          ? `<p class="rounded-xl border border-dashed border-[#D4CFC4] bg-[#FAF8F3] p-4 text-xs text-[#55606B]">Nenhum modelo encontrado para esta busca.</p>`
          : `<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              ${visibleTemplates
                .map((tpl) => {
                  const styleShort = ARCHITECTURAL_STYLE_PALETTES[tpl.architecturalStyle].shortLabel;
                  const isSaved = this.isTemplateSaved(tpl);
                  const isSaving = this.savingTemplateIds.has(tpl.id);
                  return `<div class="flex flex-col justify-between gap-2.5 rounded-xl border border-[#E5DFD2] bg-[#FAF8F3] p-3">
                    <div class="space-y-1">
                      <div class="text-[10px] font-semibold text-[#165B68]">${escapeHtml(tpl.typologyTag)} · ${escapeHtml(styleShort)}</div>
                      <div class="text-xs font-bold text-[#1D232A]">${escapeHtml(tpl.title)}</div>
                      <div class="font-mono-tech text-[10px] text-[#606B76] tabular-nums">
                        ${tpl.plotWidth}×${tpl.plotDepth}m · ${escapeHtml(getStoryLabel(tpl.stories))}
                      </div>
                      <p class="text-[11px] leading-snug text-[#55606B]">${escapeHtml(tpl.shortDesc)}</p>
                    </div>
                    <div class="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-open-template="${tpl.id}"
                        class="min-h-[38px] flex-1 rounded-lg border border-[#165B68] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#165B68] hover:bg-[#165B68] hover:text-white transition-colors normal-case whitespace-nowrap"
                      >
                        Usar este modelo
                      </button>
                      <button
                        type="button"
                        data-save-template="${tpl.id}"
                        aria-label="${isSaved ? 'Salvo nos meus projetos' : 'Salvar nos meus projetos'}"
                        title="${isSaved ? 'Salvo nos meus projetos' : 'Salvar nos meus projetos'}"
                        aria-pressed="${isSaved ? 'true' : 'false'}"
                        ${isSaving ? 'disabled' : ''}
                        class="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg border transition-colors active:scale-95 disabled:opacity-50 ${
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
                .join('')}
            </div>`
      }
      ${
        filteredTemplates.length > 12
          ? `<div class="flex justify-center pt-1">
              <button type="button" data-tpl-more class="min-h-[38px] rounded-lg border border-[#D4CFC4] bg-white px-4 py-1.5 text-xs font-semibold text-[#1D232A] hover:bg-[#ECE8DF] normal-case whitespace-nowrap">
                ${this.templateShowAll ? 'Mostrar menos' : `Ver todos os ${filteredTemplates.length} modelos`}
              </button>
            </div>`
          : ''
      }
    </div>`;

    const projectsListHtml = this.projectsPanelOpen
      ? `<div class="rounded-2xl border border-[#DED9CF] bg-white p-4 md:p-5 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h2 class="font-display text-sm font-bold text-[#1D232A]">Meus Projetos Guardados${this.savedProjects.length > 0 ? ` (${this.savedProjects.length})` : ''}</h2>
              <p class="text-[11px] text-[#606B76]">Apenas os projetos salvos na sua conta. Os modelos prontos continuam na Vitrine.</p>
            </div>
            <button type="button" data-close-projects class="min-h-[36px] rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 text-xs font-semibold text-[#2E3740] normal-case whitespace-nowrap">Fechar</button>
          </div>
          ${
            this.projectsLoading
              ? `<p class="text-xs text-[#606B76]">Carregando seus projetos...</p>`
              : this.savedProjects.length === 0
                ? `<p class="rounded-xl border border-dashed border-[#D4CFC4] bg-[#FAF8F3] p-4 text-xs text-[#55606B]">Você ainda não guardou nenhum projeto próprio. Dê um nome no Editor 2D e toque em <strong>Guardar</strong>, ou salve um modelo a partir da <strong>Vitrine</strong>.</p>`
                : `<div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    ${this.savedProjects
                      .map((proj) => {
                        const isRenaming = this.renamingProjectId === proj.id;
                        const dateStr = new Date(proj.updatedAt).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        });
                        return `<div class="rounded-xl border ${this.currentFloorPlan.savedProjectId === proj.id ? 'border-[#165B68] bg-[#EEF6F8]/60' : 'border-[#E5DFD2] bg-[#FAF8F3]'} p-3 space-y-2">
                          ${
                            isRenaming
                              ? `<form data-rename-form="${proj.id}" class="flex gap-1.5">
                                  <input type="text" data-rename-input="${proj.id}" value="${escapeHtml(proj.title)}" class="min-h-[38px] flex-1 rounded-lg border border-[#165B68] bg-white px-2.5 text-xs text-[#1D232A]" required />
                                  <button type="submit" class="min-h-[38px] rounded-lg bg-[#165B68] px-3 text-xs font-semibold text-white normal-case">OK</button>
                                </form>`
                              : `<div>
                                  <div class="truncate text-xs font-bold text-[#1D232A]">${escapeHtml(proj.title)}</div>
                                  <div class="font-mono-tech text-[10px] text-[#606B76]">${escapeHtml(proj.projectType.toUpperCase())} · ${dateStr}</div>
                                </div>`
                          }
                          <div class="flex flex-wrap items-center gap-1.5">
                            <button type="button" data-open-proj="${proj.id}" class="min-h-[36px] flex-1 rounded-lg bg-[#165B68] px-2.5 text-[11px] font-semibold text-white normal-case">Abrir</button>
                            <button type="button" data-start-rename="${proj.id}" class="min-h-[36px] rounded-lg border border-[#D4CFC4] bg-white px-2.5 text-[11px] font-semibold text-[#2E3740] normal-case">Renomear</button>
                            <button type="button" data-delete-proj="${proj.id}" class="min-h-[36px] rounded-lg border border-[#E6C5C2] bg-white px-2.5 text-[11px] font-semibold text-[#B93B32] normal-case">Apagar</button>
                          </div>
                        </div>`;
                      })
                      .join('')}
                  </div>`
          }
        </div>`
      : '';

    const historyBarHtml =
      this.ideaHistory.length > 0
        ? `<div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#BFD9DF] bg-[#EEF6F8] px-3.5 py-2">
            <div class="text-xs font-semibold text-[#165B68]">
              Ideia ${this.ideaHistoryIndex + 1} de ${this.ideaHistory.length}${spec.layoutStrategy ? ` · ${escapeHtml(spec.layoutStrategy)}` : ''}
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" data-hist-prev ${this.ideaHistoryIndex <= 0 ? 'disabled' : ''} class="min-h-[34px] rounded-lg border border-[#BFD9DF] bg-white px-3 text-xs font-semibold text-[#165B68] disabled:opacity-40 normal-case">← Anterior</button>
              <button type="button" data-hist-next ${this.ideaHistoryIndex >= this.ideaHistory.length - 1 ? 'disabled' : ''} class="min-h-[34px] rounded-lg border border-[#BFD9DF] bg-white px-3 text-xs font-semibold text-[#165B68] disabled:opacity-40 normal-case">Próxima →</button>
            </div>
          </div>`
        : '';

    if (this.studioViewMode === 'vitrine' && !this.isNewProjectMode) {
      const previewTpl = this.previewingTemplateId
        ? DEFAULT_PROJECT_TEMPLATES.find((t) => t.id === this.previewingTemplateId) ?? null
        : null;
      const previewIsSaved = previewTpl ? this.isTemplateSaved(previewTpl) : false;
      const previewIsSaving = previewTpl ? this.savingTemplateIds.has(previewTpl.id) : false;
      const previewIsDownloading = previewTpl ? this.downloadingTemplateIds.has(previewTpl.id) : false;
      const previewModalHtml = previewTpl
        ? `<div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4" data-tpl-preview-backdrop>
            <div class="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#DED9CF] bg-white p-4 sm:p-5 space-y-3.5 sm:space-y-4 shadow-2xl">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <div class="text-[11px] font-semibold text-[#165B68]">${escapeHtml(previewTpl.typologyTag)} · ${escapeHtml(ARCHITECTURAL_STYLE_PALETTES[previewTpl.architecturalStyle].shortLabel)}</div>
                  <h2 class="font-display text-base sm:text-lg font-bold text-[#1D232A] leading-snug">${escapeHtml(previewTpl.title)}</h2>
                  <div class="font-mono-tech text-[11px] text-[#606B76] tabular-nums">
                    Terreno ${previewTpl.plotWidth}×${previewTpl.plotDepth}m · ${escapeHtml(getStoryLabel(previewTpl.stories))}
                  </div>
                </div>
                <button type="button" data-close-tpl-preview class="min-h-[38px] shrink-0 rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 text-xs font-semibold text-[#2E3740] normal-case">Fechar</button>
              </div>
              ${
                previewTpl.stories > 1
                  ? `<div class="flex items-center gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label="Escolher andar do modelo">
                      ${Array.from({ length: previewTpl.stories }, (_, fi) => {
                        const safeActive = Math.max(0, Math.min(previewTpl.stories - 1, this.previewTemplateFloorIndex));
                        const isSel = fi === safeActive;
                        return `<button type="button" data-preview-tpl-floor="${fi}" class="min-h-[34px] shrink-0 rounded-lg px-3 py-1 text-xs font-semibold normal-case whitespace-nowrap ${
                          isSel
                            ? 'bg-[#165B68] text-white'
                            : 'border border-[#D4CFC4] bg-[#FAF8F3] text-[#4E5A65] hover:bg-[#ECE8DF]'
                        }">${escapeHtml(getFloorName(fi))}</button>`;
                      }).join('')}
                    </div>`
                  : ''
              }
              <button
                type="button"
                data-expand-tpl-preview="${previewTpl.id}"
                aria-label="Pré-visualizar planta em tela cheia com zoom"
                class="group relative block w-full overflow-hidden rounded-xl border border-[#E5DFD2] bg-[#FAF8F3] p-2 sm:p-2.5 text-left cursor-zoom-in hover:border-[#165B68] transition-colors"
              >
                <div class="[&>svg]:max-h-[44vh] sm:[&>svg]:max-h-[50vh] [&>svg]:w-full [&>svg]:h-auto [&>svg]:block">
                  ${getTemplateThumbSvg(previewTpl, this.previewTemplateFloorIndex)}
                </div>
                <span class="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#D4CFC4] bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-[#1D232A] shadow-sm group-hover:border-[#165B68] group-hover:text-[#165B68]">
                  <svg width="14" height="14" viewBox="0 0 24 24" class="h-3.5 w-3.5 shrink-0 text-[#165B68]" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/><path d="M11 8v6M8 11h6"/></svg>
                  <span>Ampliar com Zoom</span>
                </span>
              </button>
              <p class="text-xs leading-relaxed text-[#55606B]">${escapeHtml(previewTpl.shortDesc)}</p>
              <div class="flex flex-wrap items-center gap-2 pb-[env(safe-area-inset-bottom,0px)]">
                <button
                  type="button"
                  data-save-template="${previewTpl.id}"
                  aria-label="${previewIsSaved ? 'Salvo nos meus projetos' : 'Salvar nos meus projetos'}"
                  title="${previewIsSaved ? 'Salvo nos meus projetos' : 'Salvar nos meus projetos'}"
                  aria-pressed="${previewIsSaved ? 'true' : 'false'}"
                  ${previewIsSaving ? 'disabled' : ''}
                  class="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-lg border transition-colors active:scale-95 disabled:opacity-50 ${
                    previewIsSaved
                      ? 'border-[#165B68] bg-[#165B68] text-white'
                      : 'border-[#D4CFC4] bg-white text-[#165B68] hover:bg-[#EEF6F8] hover:border-[#165B68]'
                  }"
                >
                  ${renderBookmarkIconSvg(previewIsSaved)}
                </button>
                <button
                  type="button"
                  data-download-template="${previewTpl.id}"
                  ${previewIsDownloading ? 'disabled' : ''}
                  class="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#9A5A16] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7D4912] disabled:opacity-60 normal-case whitespace-nowrap"
                >
                  ${renderDownloadIconSvg(previewIsDownloading)}
                  <span>${previewIsDownloading ? 'Baixando...' : 'Baixar PDF'}</span>
                </button>
                <button
                  type="button"
                  data-view3d-template="${previewTpl.id}"
                  class="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#1D232A] bg-white px-4 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#EFECE3] normal-case whitespace-nowrap"
                >
                  ${renderCube3DIconSvg()}
                  <span>Ver 3D</span>
                </button>
                <button type="button" data-open-template="${previewTpl.id}" class="min-h-[44px] flex-1 sm:flex-none rounded-lg bg-[#165B68] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case whitespace-nowrap">Abrir no Estúdio</button>
              </div>
            </div>
          </div>`
        : '';

      const signedDisplayFirst = (this.getSignedInDisplayName() || '').trim().split(/\s+/)[0] || '';
      const hubGreeting = signedDisplayFirst ? `Olá, ${signedDisplayFirst} · Vitrine do Estúdio` : 'Vitrine do Estúdio';

      this.floorplanModalEl.innerHTML = `
        <div class="mx-auto max-w-7xl px-3 py-4 sm:px-4 sm:py-5 md:px-8 space-y-4 sm:space-y-5 pb-24 sm:pb-28">
          <div class="flex flex-col gap-3 border-b border-[#DED9CF] pb-3.5 sm:pb-4 lg:flex-row lg:items-end lg:justify-between">
            <div class="space-y-1">
              <p class="font-mono-tech text-[10px] sm:text-[11px] uppercase tracking-[0.12em] text-[#165B68]">
                ${escapeHtml(hubGreeting)} · ${DEFAULT_PROJECT_TEMPLATES.length} Modelos
              </p>
              <h1 class="font-display text-lg sm:text-xl md:text-2xl font-bold text-[#1D232A] leading-tight">Escolha um projeto pronto ou abra uma área do estúdio</h1>
              <p class="text-xs text-[#55606B]">Veja plantas baixas, baixe o PDF A3, explore a maquete 3D, faça visita interior 360° ou crie o seu projeto.</p>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-nowrap items-center gap-2 shrink-0">
              <button type="button" data-new-project-btn class="min-h-[42px] rounded-lg bg-[#165B68] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case whitespace-nowrap text-center">+ Novo Projeto</button>
              <button type="button" data-toggle-projects-btn class="min-h-[42px] rounded-lg border border-[#D4CFC4] bg-white px-3 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#EFECE3] normal-case whitespace-nowrap text-center">Meus Projetos${this.savedProjects.length > 0 ? ` (${this.savedProjects.length})` : ''}</button>
              <button type="button" data-switch-editor-btn class="min-h-[42px] rounded-lg border border-[#165B68] bg-[#EEF6F8] px-3 py-2 text-xs font-semibold text-[#165B68] hover:bg-[#DCEEEF] normal-case whitespace-nowrap text-center">Editor 2D</button>
              <button type="button" data-back-3d class="min-h-[42px] rounded-lg border border-[#1D232A] bg-white px-3 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#EFECE3] normal-case whitespace-nowrap text-center">Maquete 3D</button>
              <button type="button" data-vitrine-walk class="min-h-[42px] rounded-lg border border-[#D4CFC4] bg-white px-3 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#EFECE3] normal-case whitespace-nowrap text-center">Visita 360°</button>
              <button type="button" data-vitrine-drive class="min-h-[42px] rounded-lg border border-[#D4CFC4] bg-white px-3 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#EFECE3] normal-case whitespace-nowrap text-center">Drive & Gmail</button>
            </div>
          </div>

          ${this.renderPlanUpgradeStripHtml()}

        ${projectsListHtml}

          <div class="rounded-2xl border border-[#DED9CF] bg-white/80 p-3 sm:p-3.5">
            <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div class="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 min-w-0">
                <input
                  type="search"
                  data-tpl-search
                  value="${escapeHtml(this.templateSearch)}"
                  placeholder="Pesquisar modelo, medida ou estilo (ex.: T3, piscina, dubai)..."
                  aria-label="Buscar projetos na vitrine"
                  class="min-h-[42px] w-full sm:max-w-sm rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3.5 py-2 text-xs text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none"
                />
                ${filterMenusHtml}
              </div>
              <span class="text-[11px] sm:text-xs text-[#606B76] tabular-nums shrink-0">
                Página <strong class="text-[#1D232A]">${this.templatePage}</strong> de ${totalPages} · ${filteredTemplates.length} modelos
              </span>
            </div>
          </div>

          ${
            pageTemplates.length === 0
              ? `<p class="rounded-2xl border border-dashed border-[#D4CFC4] bg-white p-8 text-center text-xs text-[#55606B]">Nenhum projeto encontrado para esta busca.</p>`
              : `<div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
                  ${pageTemplates
                    .map((tpl) => {
                      const styleShort = ARCHITECTURAL_STYLE_PALETTES[tpl.architecturalStyle].shortLabel;
                      const isSaved = this.isTemplateSaved(tpl);
                      const isSaving = this.savingTemplateIds.has(tpl.id);
                      const isDownloading = this.downloadingTemplateIds.has(tpl.id);
                      return `<div class="flex flex-col justify-between rounded-2xl border border-[#DED9CF] bg-white overflow-hidden">
                        <button
                          type="button"
                          data-preview-template="${tpl.id}"
                          aria-label="Ver planta de ${escapeHtml(tpl.title)}"
                          class="block w-full border-b border-[#EFEAE0] bg-[#FAF8F3] p-2 sm:p-2.5 text-left hover:bg-[#F1EEE7] transition-colors [&_svg]:h-36 sm:[&_svg]:h-44 [&_svg]:w-full"
                        >
                          ${getTemplateThumbSvg(tpl)}
                        </button>
                        <div class="flex flex-1 flex-col justify-between gap-3 p-3.5 sm:p-4">
                          <div class="space-y-1">
                            <div class="text-[11px] font-semibold text-[#165B68]">${escapeHtml(tpl.typologyTag)} · ${escapeHtml(styleShort)}</div>
                            <h2 class="font-display text-sm font-bold text-[#1D232A] leading-snug">${escapeHtml(tpl.title)}</h2>
                            <div class="font-mono-tech text-[11px] text-[#606B76] tabular-nums">
                              ${tpl.plotWidth}×${tpl.plotDepth}m · ${escapeHtml(getStoryLabel(tpl.stories))}
                            </div>
                            <p class="text-xs leading-relaxed text-[#55606B]">${escapeHtml(tpl.shortDesc)}</p>
                          </div>
                          <div class="flex items-center gap-1.5">
                            <button
                              type="button"
                              data-open-template="${tpl.id}"
                              class="min-h-[40px] flex-1 rounded-lg bg-[#165B68] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case whitespace-nowrap"
                            >
                              Abrir
                            </button>
                            <button
                              type="button"
                              data-view3d-template="${tpl.id}"
                              aria-label="Ver maquete 3D de ${escapeHtml(tpl.title)}"
                              title="Ver maquete 3D rápido"
                              class="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1 rounded-lg border border-[#1D232A] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1D232A] hover:bg-[#EFECE3] normal-case whitespace-nowrap"
                            >
                              ${renderCube3DIconSvg()}
                              <span>3D</span>
                            </button>
                            <button
                              type="button"
                              data-download-template="${tpl.id}"
                              aria-label="Baixar PDF A3 de ${escapeHtml(tpl.title)}"
                              title="Baixar PDF A3 rápido"
                              ${isDownloading ? 'disabled' : ''}
                              class="inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-lg border border-[#9A5A16]/40 bg-[#FFF8EE] text-[#9A5A16] hover:bg-[#F9EBD7] hover:border-[#9A5A16] transition-colors active:scale-95 disabled:opacity-50"
                            >
                              ${renderDownloadIconSvg(isDownloading)}
                            </button>
                            <button
                              type="button"
                              data-save-template="${tpl.id}"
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
                        </div>
                      </div>`;
                    })
                    .join('')}
                </div>`
          }

          ${
            totalPages > 1
              ? `<div class="flex items-center justify-center gap-2.5 sm:gap-3 pt-2">
                  <button
                    type="button"
                    data-tpl-page-prev
                    ${this.templatePage <= 1 ? 'disabled' : ''}
                    class="min-h-[42px] rounded-lg border border-[#D4CFC4] bg-white px-3.5 sm:px-4 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#EFECE3] disabled:opacity-40 normal-case whitespace-nowrap"
                  >
                    ← Anterior
                  </button>
                  <span class="font-mono-tech text-xs font-semibold text-[#4E5A65] tabular-nums">
                    ${this.templatePage} / ${totalPages}
                  </span>
                  <button
                    type="button"
                    data-tpl-page-next
                    ${this.templatePage >= totalPages ? 'disabled' : ''}
                    class="min-h-[42px] rounded-lg border border-[#D4CFC4] bg-white px-3.5 sm:px-4 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#EFECE3] disabled:opacity-40 normal-case whitespace-nowrap"
                  >
                    Seguinte →
                  </button>
                </div>`
              : ''
          }
        </div>
        ${previewModalHtml}
      `;

      this.floorplanModalEl.querySelector('[data-new-project-btn]')?.addEventListener('click', () => {
        this.studioViewMode = 'editor';
        this.configPanelOpen = true;
        this.isNewProjectMode = true;
        this.selectedElement = null;
        this.newProjectTitleDraft = '';
        this.newProjectTypePicked = '';
        this.newProjectWidthDraft = '';
        this.newProjectDepthDraft = '';
        this.customExtrasText = '';
        this.selectedBathrooms = null;
        this.selectedCorridorMode = 'auto';
        this.selectedWcDistribution = 'auto';
        this.planViewMode = 'arch';
        this.projectsPanelOpen = false;
        this.previewingTemplateId = null;
        this.floorplanModalEl.scrollTo({ top: 0 });
        this.renderFloorplanEditor();
        this.renderElementSheet();
      });

      this.floorplanModalEl.querySelector('[data-switch-editor-btn]')?.addEventListener('click', () => {
        this.studioViewMode = 'editor';
        this.previewingTemplateId = null;
        this.floorplanModalEl.scrollTo({ top: 0 });
        this.renderFloorplanEditor();
      });

      this.floorplanModalEl.querySelector('[data-toggle-projects-btn]')?.addEventListener('click', () => {
        this.projectsPanelOpen = !this.projectsPanelOpen;
        if (this.projectsPanelOpen) void this.loadSavedProjects();
        this.renderFloorplanEditor();
      });

      this.floorplanModalEl.querySelector('[data-close-projects]')?.addEventListener('click', () => {
        this.projectsPanelOpen = false;
        this.renamingProjectId = null;
        this.renderFloorplanEditor();
      });

      this.floorplanModalEl.querySelector('[data-back-3d]')?.addEventListener('click', () => {
        this.setPortal('user', 'maquette');
      });

      this.floorplanModalEl.querySelector('[data-vitrine-walk]')?.addEventListener('click', () => {
        this.setPortal('user', 'walk');
      });

      this.floorplanModalEl.querySelector('[data-vitrine-drive]')?.addEventListener('click', () => {
        this.setPortal('user', 'drive');
      });

      this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-open-proj]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = Number.parseInt(btn.dataset.openProj ?? '', 10);
          const found = this.savedProjects.find((p) => p.id === id);
          if (found) {
            this.studioViewMode = 'editor';
            this.openSavedProject(found);
          }
        });
      });

      this.bindSavedProjectsCrudHandlers();

      this.floorplanModalEl.querySelector('[data-toggle-cat-menu]')?.addEventListener('click', () => {
        this.vitrineCatMenuOpen = !this.vitrineCatMenuOpen;
        this.vitrineFeatureMenuOpen = false;
        this.renderFloorplanEditor();
        if (this.vitrineCatMenuOpen) {
          const si = this.floorplanModalEl.querySelector('[data-cat-menu-search]') as HTMLInputElement | null;
          si?.focus();
        }
      });

      this.floorplanModalEl.querySelector('[data-toggle-feat-menu]')?.addEventListener('click', () => {
        this.vitrineFeatureMenuOpen = !this.vitrineFeatureMenuOpen;
        this.vitrineCatMenuOpen = false;
        this.renderFloorplanEditor();
        if (this.vitrineFeatureMenuOpen) {
          const si = this.floorplanModalEl.querySelector('[data-feat-menu-search]') as HTMLInputElement | null;
          si?.focus();
        }
      });

      this.floorplanModalEl.querySelector('[data-cat-menu-search]')?.addEventListener('input', (e) => {
        const inp = e.currentTarget as HTMLInputElement;
        this.vitrineCatSearch = inp.value;
        const pos = inp.selectionStart ?? inp.value.length;
        this.renderFloorplanEditor();
        const nextInp = this.floorplanModalEl.querySelector('[data-cat-menu-search]') as HTMLInputElement | null;
        if (nextInp) {
          nextInp.focus();
          nextInp.setSelectionRange(pos, pos);
        }
      });

      this.floorplanModalEl.querySelector('[data-feat-menu-search]')?.addEventListener('input', (e) => {
        const inp = e.currentTarget as HTMLInputElement;
        this.vitrineFeatureSearch = inp.value;
        const pos = inp.selectionStart ?? inp.value.length;
        this.renderFloorplanEditor();
        const nextInp = this.floorplanModalEl.querySelector('[data-feat-menu-search]') as HTMLInputElement | null;
        if (nextInp) {
          nextInp.focus();
          nextInp.setSelectionRange(pos, pos);
        }
      });

      this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-tpl-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.templateCategory = btn.dataset.tplCat as TemplateCategoryId;
          this.templatePage = 1;
          this.vitrineCatMenuOpen = false;
          this.vitrineCatSearch = '';
          this.renderFloorplanEditor();
        });
      });

      this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-tpl-feature]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.templateFeature = (btn.dataset.tplFeature as TemplateFeatureFilter) || 'all';
          this.templatePage = 1;
          this.vitrineFeatureMenuOpen = false;
          this.vitrineFeatureSearch = '';
          this.renderFloorplanEditor();
        });
      });

      this.floorplanModalEl.querySelector('[data-tpl-clear]')?.addEventListener('click', () => {
        this.templateCategory = 'all';
        this.templateFeature = 'all';
        this.templateSearch = '';
        this.vitrineCatMenuOpen = false;
        this.vitrineFeatureMenuOpen = false;
        this.vitrineCatSearch = '';
        this.vitrineFeatureSearch = '';
        this.templatePage = 1;
        this.renderFloorplanEditor();
      });

      this.floorplanModalEl.querySelectorAll<HTMLInputElement>('[data-tpl-search]').forEach((inp) => {
        inp.addEventListener('input', () => {
          this.templateSearch = inp.value;
          this.templatePage = 1;
          this.vitrineCatMenuOpen = false;
          this.vitrineFeatureMenuOpen = false;
          const pos = inp.selectionStart ?? inp.value.length;
          this.renderFloorplanEditor();
          const nextInp = this.floorplanModalEl.querySelector('[data-tpl-search]') as HTMLInputElement | null;
          if (nextInp) {
            nextInp.focus();
            nextInp.setSelectionRange(pos, pos);
          }
        });
      });

      this.floorplanModalEl.querySelector('[data-tpl-page-prev]')?.addEventListener('click', () => {
        if (this.templatePage > 1) {
          this.templatePage -= 1;
          this.floorplanModalEl.scrollTo({ top: 0, behavior: 'smooth' });
          this.renderFloorplanEditor();
        }
      });

      this.floorplanModalEl.querySelector('[data-tpl-page-next]')?.addEventListener('click', () => {
        if (this.templatePage < totalPages) {
          this.templatePage += 1;
          this.floorplanModalEl.scrollTo({ top: 0, behavior: 'smooth' });
          this.renderFloorplanEditor();
        }
      });

      this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-preview-template]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.previewingTemplateId = btn.dataset.previewTemplate ?? null;
          this.previewTemplateFloorIndex = 0;
          this.renderFloorplanEditor();
        });
      });

      this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-preview-tpl-floor]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.previewTemplateFloorIndex = Number.parseInt(btn.dataset.previewTplFloor ?? '0', 10) || 0;
          this.renderFloorplanEditor();
        });
      });

      this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-close-tpl-preview]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.previewingTemplateId = null;
          this.previewTemplateFloorIndex = 0;
          this.renderFloorplanEditor();
        });
      });

      this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-expand-tpl-preview]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tplId = btn.dataset.expandTplPreview ?? '';
          const tpl = DEFAULT_PROJECT_TEMPLATES.find((t) => t.id === tplId);
          if (!tpl) return;
          const previewSpec = instantiateProjectTemplate(tpl);
          const initialFloor = Math.max(0, Math.min(previewSpec.stories - 1, this.previewTemplateFloorIndex));
          this.openPlanLightboxAsync({
            title: tpl.title,
            subtitle: `Terreno ${tpl.plotWidth}×${tpl.plotDepth}m · ${getFloorName(initialFloor)} (${getStoryLabel(tpl.stories)})`,
            svgMarkup: buildEditableLayeredSvg(previewSpec, initialFloor, {
              showFurniture: false,
              interactive: false,
            }),
            showFurniture: false,
            stories: previewSpec.stories,
            activeFloorIndex: initialFloor,
            onToggleFurniture: (nextShow) =>
              buildEditableLayeredSvg(previewSpec, initialFloor, {
                showFurniture: nextShow,
                interactive: false,
              }),
            onSelectFloor: (fi, nextShow) => ({
              subtitle: `Terreno ${tpl.plotWidth}×${tpl.plotDepth}m · ${getFloorName(fi)} (${getStoryLabel(tpl.stories)})`,
              svgMarkup: buildEditableLayeredSvg(previewSpec, fi, {
                showFurniture: nextShow,
                interactive: false,
              }),
            }),
          });
        });
      });

      this.floorplanModalEl.querySelector('[data-tpl-preview-backdrop]')?.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) {
          this.previewingTemplateId = null;
          this.renderFloorplanEditor();
        }
      });

      this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-open-template]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tplId = btn.dataset.openTemplate ?? '';
          const tpl = DEFAULT_PROJECT_TEMPLATES.find((t) => t.id === tplId);
          if (!tpl) return;
          const nextSpec = instantiateProjectTemplate(tpl);
          this.ideaHistory = [];
          this.ideaHistoryIndex = -1;
          this.variationCounter = 0;
          this.showFurniture2D = false;
          this.customExtrasText = '';
          this.selectedBathrooms = null;
          this.selectedCorridorMode = 'auto';
          this.selectedWcDistribution = 'auto';
          this.planViewMode = 'arch';
          this.projectsPanelOpen = false;
          this.configPanelOpen = false;
          this.isNewProjectMode = false;
          this.newProjectTypePicked = '';
          this.previewingTemplateId = null;
          this.studioViewMode = 'editor';
          this.floorplanModalEl.scrollTo({ top: 0 });
          this.applyNewFloorPlan(nextSpec, { pushHistory: true });
          this.showToast(`Modelo "${nextSpec.title}" aberto no editor 2D e 3D!`);
        });
      });

      this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-save-template]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tplId = btn.dataset.saveTemplate ?? '';
          const tpl = DEFAULT_PROJECT_TEMPLATES.find((t) => t.id === tplId);
          if (!tpl) return;
          void this.saveTemplateToMyProjects(tpl);
        });
      });

      this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-download-template]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tplId = btn.dataset.downloadTemplate ?? '';
          const tpl = DEFAULT_PROJECT_TEMPLATES.find((t) => t.id === tplId);
          if (!tpl) return;
          void this.quickDownloadTemplatePdf(tpl);
        });
      });

      this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-view3d-template]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tplId = btn.dataset.view3dTemplate ?? '';
          const tpl = DEFAULT_PROJECT_TEMPLATES.find((t) => t.id === tplId);
          if (!tpl) return;
          this.openTemplateIn3D(tpl);
        });
      });

      this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-upgrade-vitalicio]').forEach((btn) => {
        btn.addEventListener('click', () => this.openUpgradeToVitalicio());
      });

      return;
    }

    this.floorplanModalEl.innerHTML = `
      <div class="mx-auto max-w-7xl px-3.5 py-5 md:px-8 space-y-5 pb-28">
        <!-- Header with Always-Editable Project Name (hidden during New Project setup to avoid duplicate inputs) -->
        <div class="flex flex-col gap-3 border-b border-[#DED9CF] pb-4 md:flex-row md:items-end md:justify-between">
          <div class="flex-1 min-w-0 space-y-1">
            ${
              this.isNewProjectMode
                ? `<p class="font-mono-tech text-[11px] uppercase tracking-[0.12em] text-[#165B68]">
                    Começar do zero
                  </p>
                  <h1 class="font-display text-xl md:text-2xl font-bold text-[#1D232A]">Novo Projeto</h1>`
                : `<p class="font-mono-tech text-[11px] uppercase tracking-[0.12em] text-[#165B68]">
                    ${escapeHtml(BUILDING_TYPE_LABELS[spec.buildingType])} · ${spec.plotWidth.toFixed(1)}×${spec.plotDepth.toFixed(1)}m · ${escapeHtml(getStoryLabel(spec.stories))}${spec.architecturalStyle && spec.architecturalStyle !== 'livre' ? ` · ${escapeHtml(ARCHITECTURAL_STYLE_LABELS[spec.architecturalStyle])}` : ''}
                  </p>
                  <div class="flex items-center gap-2">
                    <label for="cfg-project-title" class="sr-only">Nome do projeto</label>
                    <input
                      id="cfg-project-title"
                      data-project-title-input
                      type="text"
                      maxlength="90"
                      value="${escapeHtml(spec.title)}"
                      placeholder="Dê um nome ao seu projeto..."
                      class="min-h-[44px] w-full max-w-xl rounded-xl border border-[#D4CFC4] bg-white px-3.5 font-display text-lg md:text-xl font-bold text-[#1D232A] focus:border-[#165B68] focus:outline-none"
                    />
                  </div>`
            }
          </div>
          <div class="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button type="button" data-open-vitrine-btn class="min-h-[42px] sm:min-h-[44px] rounded-lg border border-[#D4CFC4] bg-white px-3 sm:px-3.5 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#EFECE3] normal-case whitespace-nowrap text-center">Vitrine</button>
            ${
              !this.isNewProjectMode
                ? `<button type="button" data-new-project-btn class="min-h-[42px] sm:min-h-[44px] rounded-lg bg-[#165B68] px-3 sm:px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case whitespace-nowrap text-center">+ Novo Projeto</button>
                   <button type="button" data-save-project-btn class="min-h-[42px] sm:min-h-[44px] rounded-lg border border-[#165B68] bg-[#EEF6F8] px-3 sm:px-3.5 py-2 text-xs font-semibold text-[#165B68] hover:bg-[#DCEEEF] normal-case whitespace-nowrap text-center">Guardar</button>`
                : ''
            }
            <button type="button" data-toggle-projects-btn class="min-h-[42px] sm:min-h-[44px] rounded-lg border border-[#D4CFC4] bg-white px-3 sm:px-3.5 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#EFECE3] normal-case whitespace-nowrap text-center">Meus Projetos${this.savedProjects.length > 0 ? ` (${this.savedProjects.length})` : ''}</button>
            ${
              !this.isNewProjectMode
                ? `<button type="button" data-open-pdf-a3 class="min-h-[42px] sm:min-h-[44px] rounded-lg bg-[#9A5A16] px-3 sm:px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#7D4912] normal-case whitespace-nowrap text-center">Baixar PDF</button>
                   <button type="button" data-back-3d class="min-h-[42px] sm:min-h-[44px] rounded-lg border border-[#1D232A] bg-white px-3 sm:px-3.5 py-2 text-xs font-semibold text-[#1D232A] hover:bg-[#EFECE3] normal-case whitespace-nowrap text-center">Maquete 3D</button>`
                : ''
            }
          </div>
        </div>

        ${projectsListHtml}

        <!-- Calm Collapsible Summary / New Project Setup -->
        ${
          !this.configPanelOpen
            ? `<div class="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#DED9CF] bg-white px-4 py-3">
                <div class="text-xs text-[#4E5A65]">
                  <strong class="font-semibold text-[#1D232A]">${escapeHtml(ARCHETYPE_LABELS[this.selectedArchetype])}</strong>
                  · ${spec.plotWidth.toFixed(1)}×${spec.plotDepth.toFixed(1)}m
                  · ${escapeHtml(getStoryLabel(spec.stories))}
                  · Estilo <strong class="font-semibold text-[#1D232A]">${escapeHtml(ARCHITECTURAL_STYLE_PALETTES[this.selectedStyle].shortLabel)}</strong>
                </div>
                <button type="button" data-toggle-config-btn class="min-h-[38px] rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3.5 py-1.5 text-xs font-semibold text-[#1D232A] hover:bg-[#ECE8DF] normal-case whitespace-nowrap">
                  Ajustar medidas e estilo
                </button>
              </div>`
            : `<div class="rounded-2xl border ${this.isNewProjectMode ? 'border-[#165B68]' : 'border-[#DED9CF]'} bg-white p-4 md:p-5 space-y-4">
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 class="font-display text-base font-bold text-[#1D232A]">
                      ${this.isNewProjectMode ? 'Comece escolhendo o tipo de imóvel' : 'Ajustar tipo, terreno, andares e estilo'}
                    </h2>
                    <p class="mt-0.5 text-xs text-[#55606B]" data-archetype-desc>
                      ${
                        this.isNewProjectMode && !this.newProjectTypePicked
                          ? 'Assim que você escolher o tipo abaixo, aparecem as medidas do terreno e os extras.'
                          : escapeHtml(ARCHETYPE_DESCRIPTIONS[this.isNewProjectMode && this.newProjectTypePicked ? this.newProjectTypePicked : this.selectedArchetype])
                      }
                    </p>
                  </div>
                  <button type="button" data-close-config-btn class="min-h-[34px] rounded-lg border border-[#D4CFC4] bg-white px-3 text-xs font-medium text-[#55606B] hover:text-[#1D232A] normal-case">Fechar</button>
                </div>`
        }

          <form data-terrain-config-form class="${this.configPanelOpen ? 'grid' : 'hidden'} gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end">
            ${
              this.isNewProjectMode
                ? `<div class="sm:col-span-2 lg:col-span-3">
                    <label for="cfg-new-title" class="block text-xs font-semibold text-[#2E3740]">Nome do projeto (opcional)</label>
                    <input
                      id="cfg-new-title"
                      type="text"
                      maxlength="90"
                      value="${escapeHtml(this.newProjectTitleDraft)}"
                      placeholder="Ex.: Casa da Família Silva, Vivenda Sol..."
                      class="mt-1 min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3.5 py-2 text-xs font-medium text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none"
                    />
                  </div>`
                : ''
            }
            <div class="${this.isNewProjectMode ? 'sm:col-span-2 lg:col-span-3' : 'lg:col-span-2'}">
              <label for="cfg-archetype" class="block text-xs font-semibold text-[#2E3740]">Que tipo de imóvel quer fazer?</label>
              <select
                id="cfg-archetype"
                ${this.isNewProjectMode ? 'required' : ''}
                class="mt-1 min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-xs font-medium text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none"
              >
                ${
                  this.isNewProjectMode
                    ? `<option value="" ${!this.newProjectTypePicked ? 'selected' : ''}>Selecione o tipo de imóvel...</option>` +
                      (Object.keys(ARCHETYPE_LABELS) as BuildingArchetype[])
                        .map(
                          (key) =>
                            `<option value="${key}" ${this.newProjectTypePicked === key ? 'selected' : ''}>${escapeHtml(ARCHETYPE_LABELS[key])}</option>`,
                        )
                        .join('')
                    : archetypeOptionsHtml
                }
              </select>
            </div>

            ${
              !this.isNewProjectMode || this.newProjectTypePicked
                ? `<div>
                    <label for="cfg-plot-width" class="block text-xs font-semibold text-[#2E3740]">Frente / Largura (m)</label>
                    <input
                      id="cfg-plot-width"
                      type="number"
                      min="6"
                      max="60"
                      step="0.5"
                      value="${this.isNewProjectMode ? escapeHtml(this.newProjectWidthDraft) : spec.plotWidth}"
                      placeholder="Ex.: 10, 12, 15"
                      required
                      class="mt-1 min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-xs text-[#1D232A] tabular-nums"
                    />
                  </div>

                  <div>
                    <label for="cfg-plot-depth" class="block text-xs font-semibold text-[#2E3740]">Comprimento / Fundo (m)</label>
                    <input
                      id="cfg-plot-depth"
                      type="number"
                      min="8"
                      max="80"
                      step="0.5"
                      value="${this.isNewProjectMode ? escapeHtml(this.newProjectDepthDraft) : spec.plotDepth}"
                      placeholder="Ex.: 15, 20, 25"
                      required
                      class="mt-1 min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-xs text-[#1D232A] tabular-nums"
                    />
                  </div>

                  <div>
                    <label for="cfg-stories" class="block text-xs font-semibold text-[#2E3740]">Andares / Pisos</label>
                    <select
                      id="cfg-stories"
                      class="mt-1 min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-xs font-medium text-[#1D232A]"
                    >
                      ${Array.from({ length: 10 }, (_, idx) => {
                        const n = idx + 1;
                        const lbl = n === 1 ? 'Térreo (1 piso)' : `${n - 1}º Andar (${n} pisos)`;
                        return `<option value="${n}" ${spec.stories === n ? 'selected' : ''}>${lbl}</option>`;
                      }).join('')}
                    </select>
                  </div>

                  <div class="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span class="text-[11px] text-[#606B76] mr-1">Medidas comuns (opcional):</span>
                    ${[
                      ['8', '15'],
                      ['10', '20'],
                      ['12', '25'],
                      ['15', '20'],
                      ['20', '20'],
                      ['20', '30'],
                    ]
                      .map(
                        ([w, d]) =>
                          `<button type="button" data-quick-lot="${w}x${d}" class="min-h-[30px] rounded-md border border-[#D4CFC4] bg-[#FAF8F3] px-2.5 py-0.5 text-[11px] font-medium text-[#2E3740] hover:bg-[#EEF6F8] hover:border-[#165B68] normal-case">${w}×${d}m</button>`,
                      )
                      .join('')}
                  </div>

                  <div class="lg:col-span-3 flex justify-end">
                    <button
                      type="submit"
                      data-generate-custom-btn
                      class="min-h-[44px] w-full sm:w-auto rounded-lg bg-[#165B68] px-6 py-2 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case whitespace-nowrap"
                    >
                      ${this.isNewProjectMode ? 'Criar Projeto' : 'Aplicar'}
                    </button>
                  </div>`
                : ''
            }
          </form>

          ${
            this.configPanelOpen && (!this.isNewProjectMode || this.newProjectTypePicked)
              ? `<p class="text-[11px] text-[#606B76]">Digite as medidas reais do seu terreno (qualquer tamanho de <strong>6m a 60m</strong> de frente por <strong>8m a 80m</strong> de fundo). Se o lote for compacto, o estúdio adapta os pisos automaticamente para manter medidas reais.</p>
                <div class="space-y-2 border-t border-[#EFEAE0] pt-3">
                  <details class="group rounded-xl border border-[#E5DFD2] bg-[#FAF8F3] px-3.5 py-2.5">
                    <summary class="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-[#1D232A]">
                      <span>Estilo da casa</span>
                      <span class="text-[11px] font-medium text-[#165B68]">${escapeHtml(ARCHITECTURAL_STYLE_PALETTES[this.selectedStyle].shortLabel)} ▾</span>
                    </summary>
                    <div class="mt-3 space-y-2 border-t border-[#E5DFD2] pt-2.5">
                      <span class="block text-[11px] text-[#606B76]" data-style-hint>${escapeHtml(ARCHITECTURAL_STYLE_HINTS[this.selectedStyle])}</span>
                      <div class="flex flex-wrap items-center gap-1.5">
                        ${styleButtonsHtml}
                      </div>
                    </div>
                  </details>

                  <details class="group rounded-xl border border-[#E5DFD2] bg-[#FAF8F3] px-3.5 py-2.5">
                    <summary class="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-[#1D232A]">
                      <span>Casas de banho, suítes e corredor</span>
                      <span class="text-[11px] font-medium text-[#165B68]">${this.selectedBathrooms ? `${this.selectedBathrooms} WC` : 'Auto'} ▾</span>
                    </summary>
                    <div class="mt-3 grid gap-3 border-t border-[#E5DFD2] pt-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      <div class="space-y-1.5">
                        <span class="block text-[11px] font-medium text-[#606B76]">Quantidade de Casas de Banho (WC)</span>
                        <div class="flex flex-wrap items-center gap-1.5">
                          ${([null, 1, 2, 3, 4] as Array<number | null>)
                            .map((cnt) => {
                              const active = this.selectedBathrooms === cnt;
                              const lbl = cnt === null ? 'Auto' : cnt === 1 ? '1 WC' : `${cnt} WCs`;
                              return `<button type="button" data-select-bathrooms="${cnt === null ? 'auto' : String(cnt)}" class="min-h-[36px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold normal-case whitespace-nowrap transition-colors ${
                                active
                                  ? 'border-[#165B68] bg-[#165B68] text-white'
                                  : 'border-[#D4CFC4] bg-white text-[#2E3740] hover:bg-[#EEF6F8]'
                              }">${lbl}</button>`;
                            })
                            .join('')}
                        </div>
                      </div>
                      <div class="space-y-1.5">
                        <span class="block text-[11px] font-medium text-[#606B76]">Distribuição (WC Social vs. Suítes)</span>
                        <div class="flex flex-wrap items-center gap-1.5">
                          ${([
                            ['auto', 'Auto'],
                            ['social_only', 'Só WC Social'],
                            ['master_suite', 'Social + Suíte Master'],
                            ['all_suites', 'Social + Suítes'],
                          ] as Array<[WcDistributionMode, string]>)
                            .map(([mode, lbl]) => {
                              const active = this.selectedWcDistribution === mode;
                              return `<button type="button" data-select-wc-dist="${mode}" class="min-h-[36px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold normal-case whitespace-nowrap transition-colors ${
                                active
                                  ? 'border-[#165B68] bg-[#165B68] text-white'
                                  : 'border-[#D4CFC4] bg-white text-[#2E3740] hover:bg-[#EEF6F8]'
                              }">${lbl}</button>`;
                            })
                            .join('')}
                        </div>
                      </div>
                      <div class="space-y-1.5">
                        <span class="block text-[11px] font-medium text-[#606B76]">Corredor de circulação</span>
                        <div class="flex flex-wrap items-center gap-1.5">
                          ${([
                            ['auto', 'Auto'],
                            ['com', 'Com corredor'],
                            ['sem', 'Sem corredor'],
                          ] as Array<['auto' | 'com' | 'sem', string]>)
                            .map(([mode, lbl]) => {
                              const active = this.selectedCorridorMode === mode;
                              return `<button type="button" data-select-corridor="${mode}" class="min-h-[36px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold normal-case whitespace-nowrap transition-colors ${
                                active
                                  ? 'border-[#165B68] bg-[#165B68] text-white'
                                  : 'border-[#D4CFC4] bg-white text-[#2E3740] hover:bg-[#EEF6F8]'
                              }">${lbl}</button>`;
                            })
                            .join('')}
                        </div>
                      </div>
                    </div>
                  </details>

                  <details class="group rounded-xl border border-[#E5DFD2] bg-[#FAF8F3] px-3.5 py-2.5">
                    <summary class="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-[#1D232A]">
                      <span>Extras opcionais (piscina, garagem, gourmet...)</span>
                      <span class="text-[11px] font-medium text-[#165B68]">${this.selectedModules.size} ativos ▾</span>
                    </summary>
                    <div class="mt-3 space-y-2.5 border-t border-[#E5DFD2] pt-2.5">
                      <div class="flex flex-wrap items-center gap-2">
                        ${moduleTogglesHtml}
                      </div>
                      ${
                        this.selectedModules.has('piscina')
                          ? `<div class="pt-0.5">${renderPoolPositionSelectHtml('data-pool-position', this.selectedPoolPosition)}</div>`
                          : ''
                      }
                      <div>
                        <label for="cfg-custom-extras" class="sr-only">Outros cômodos ou ideias extras</label>
                        <input
                          id="cfg-custom-extras"
                          type="text"
                          maxlength="280"
                          value="${escapeHtml(this.customExtrasText)}"
                          placeholder="Escreva extras realistas (ex.: 2 casas de banho, corredor, closet, despensa...)"
                          class="min-h-[42px] w-full rounded-lg border border-[#D4CFC4] bg-white px-3.5 py-2 text-xs text-[#1D232A] focus:border-[#165B68] focus:outline-none"
                        />
                      </div>
                    </div>
                  </details>
                </div>`
              : ''
          }
          ${
            this.configPanelOpen && this.isNewProjectMode && !this.newProjectTypePicked
              ? `<div class="space-y-3 border-t border-[#EFEAE0] pt-4">
                  <div>
                    <h3 class="font-display text-sm font-bold text-[#1D232A]">Ou escolha entre ${DEFAULT_PROJECT_TEMPLATES.length} modelos prontos</h3>
                    <p class="text-[11px] text-[#606B76]">Do T0 ao T4, lojas, igrejas, escritórios e restaurantes — toque para abrir em 2D e 3D e adaptar ao seu terreno.</p>
                  </div>
                  ${templateBrowserHtml}
                </div>`
              : ''
          }
          ${this.configPanelOpen ? '</div>' : ''}

        ${this.isNewProjectMode ? '' : historyBarHtml}

        <!-- Step 2: Interactive 2D Plan Canvas (kept completely blank during Novo Projeto creation!) -->
        ${
          this.isNewProjectMode
            ? `<div class="rounded-2xl border-2 border-dashed border-[#D9D3C7] bg-white/80 min-h-[260px] flex flex-col items-center justify-center p-8 text-center">
                <p class="font-display text-sm font-semibold text-[#4E5A65]">Pré-visualização em branco</p>
                <p class="mt-1 max-w-md text-xs text-[#737E88]">
                  Escolha o tipo de imóvel, defina as medidas reais do terreno acima e toque em <strong>Criar Projeto</strong> para gerar a nova planta aqui.
                </p>
              </div>`
            : `<div class="grid gap-5 lg:grid-cols-12 min-w-0">
          <div class="lg:col-span-8 min-w-0 space-y-4">
            <div class="rounded-2xl border border-[#DED9CF] bg-white p-3.5 md:p-4 space-y-3">
              <!-- Mode switcher bar (Arquitetura | Elétrico Locação | Elétrico Circuitos) -->
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                  <div class="flex items-center gap-1 rounded-lg bg-[#F4F1EA] p-1" role="tablist" aria-label="Camada técnica da planta">
                    <button type="button" data-plan-layer="arch" class="min-h-[38px] rounded-md px-2.5 sm:px-3 py-1 text-xs font-semibold normal-case whitespace-nowrap ${this.planViewMode === 'arch' ? 'bg-white text-[#1D232A] shadow-xs' : 'text-[#55606B] hover:text-[#1D232A]'}">Arquitetura</button>
                    <button type="button" data-plan-layer="electrical_locacao" class="min-h-[38px] rounded-md px-2.5 sm:px-3 py-1 text-xs font-semibold normal-case whitespace-nowrap ${this.planViewMode === 'electrical_locacao' ? 'bg-white text-[#D92D20] shadow-xs' : 'text-[#55606B] hover:text-[#1D232A]'}">Elétrico: Locação</button>
                    <button type="button" data-plan-layer="electrical_circuitos" class="min-h-[38px] rounded-md px-2.5 sm:px-3 py-1 text-xs font-semibold normal-case whitespace-nowrap ${this.planViewMode === 'electrical_circuitos' ? 'bg-white text-[#165B68] shadow-xs' : 'text-[#55606B] hover:text-[#1D232A]'}">Elétrico: Circuitos</button>
                  </div>
                  ${
                    this.planViewMode === 'arch'
                      ? `<div class="flex items-center gap-1 rounded-lg bg-[#F4F1EA] p-1">
                          <button type="button" data-mode-furn="on" class="min-h-[38px] rounded-md px-2.5 py-1 text-xs font-semibold normal-case whitespace-nowrap ${this.showFurniture2D ? 'bg-white text-[#1D232A]' : 'text-[#55606B]'}">Com Móveis</button>
                          <button type="button" data-mode-furn="off" class="min-h-[38px] rounded-md px-2.5 py-1 text-xs font-semibold normal-case whitespace-nowrap ${!this.showFurniture2D ? 'bg-white text-[#1D232A]' : 'text-[#55606B]'}">Sem Móveis</button>
                        </div>`
                      : ''
                  }
                  <button
                    type="button"
                    data-preview-2d-lightbox
                    class="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#165B68] bg-[#EEF6F8] px-3 py-1 text-xs font-semibold text-[#165B68] hover:bg-[#DCEEEF] normal-case whitespace-nowrap"
                  >
                    <svg viewBox="0 0 24 24" class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/><path d="M11 8v6M8 11h6"/></svg>
                    Pré-visualizar
                  </button>
                </div>

                <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar" role="tablist" aria-label="Escolher andar">
                  ${floorTabsHtml}
                </div>
              </div>

              <!-- Clean collapsible quick-add toolbar (prevents clipping on mobile) -->
              ${
                this.planViewMode === 'arch'
                  ? `<div class="border-t border-[#EFEAE0] pt-2.5 space-y-2.5">
                      <div class="grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-2">
                        <button
                          type="button"
                          data-rearrange-layout
                          aria-label="Trocar planta mantendo exatamente as mesmas medidas do terreno"
                          title="Trocar planta com as mesmas medidas (${spec.plotWidth}×${spec.plotDepth}m)"
                          class="inline-flex min-h-[42px] min-w-0 items-center justify-center gap-1.5 rounded-lg bg-[#165B68] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case whitespace-nowrap"
                        >
                          <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="m15 15 6 6"/><path d="M4 4l5 5"/></svg>
                          <span class="truncate">Trocar Planta</span>
                        </button>
                        <button
                          type="button"
                          data-toggle-add-toolbar
                          aria-expanded="${this.addToolbarOpen ? 'true' : 'false'}"
                          class="inline-flex min-h-[42px] min-w-0 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold normal-case whitespace-nowrap transition-colors ${
                            this.addToolbarOpen
                              ? 'border-[#165B68] bg-[#EEF6F8] text-[#165B68]'
                              : 'border-[#D4CFC4] bg-[#FAF8F3] text-[#1D232A] hover:bg-[#ECE8DF]'
                          }"
                        >
                          <span class="truncate">${this.addToolbarOpen ? 'Fechar opções' : '+ Adicionar'}</span>
                          <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 shrink-0 transition-transform ${this.addToolbarOpen ? 'rotate-180' : ''}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
                        </button>
                      </div>
                      ${
                        this.addToolbarOpen
                          ? `<div class="rounded-xl border border-[#E5DFD2] bg-[#FAF8F3] p-3 space-y-2.5">
                              <p class="text-[11px] leading-snug text-[#55606B]">Escolha o cómodo e adicione — ou toque num elemento da planta para editar.</p>
                              <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                ${targetRoomSelectHtml}
                                <div class="grid grid-cols-3 sm:flex sm:items-center gap-1.5">
                                  <button type="button" data-add-door class="min-h-[42px] rounded-lg border border-[#D4CFC4] bg-white px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#1D232A] hover:bg-[#EEF6F8] hover:border-[#165B68] normal-case whitespace-nowrap text-center">+ Porta</button>
                                  <button type="button" data-add-window class="min-h-[42px] rounded-lg border border-[#D4CFC4] bg-white px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#1D232A] hover:bg-[#EEF6F8] hover:border-[#165B68] normal-case whitespace-nowrap text-center">+ Janela</button>
                                  <button type="button" data-add-furniture class="min-h-[42px] rounded-lg border border-[#D4CFC4] bg-white px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#1D232A] hover:bg-[#EEF6F8] hover:border-[#165B68] normal-case whitespace-nowrap text-center">+ Móvel</button>
                                </div>
                              </div>
                              ${
                                spec.hasPool
                                  ? `<div class="border-t border-[#E5DFD2] pt-2.5">
                                      ${renderPoolPositionSelectHtml('data-pool-position', activePoolPlacement)}
                                    </div>`
                                  : ''
                              }
                            </div>`
                          : ''
                      }
                    </div>`
                  : `<div class="border-t border-[#EFEAE0] pt-2.5 space-y-2.5">
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-[11px] text-[#55606B] truncate">Toque num ponto na planta para editar.</span>
                        <button
                          type="button"
                          data-toggle-add-toolbar
                          aria-expanded="${this.addToolbarOpen ? 'true' : 'false'}"
                          class="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold normal-case whitespace-nowrap transition-colors ${
                            this.addToolbarOpen
                              ? 'border-[#165B68] bg-[#EEF6F8] text-[#165B68]'
                              : 'border-[#D4CFC4] bg-[#FAF8F3] text-[#1D232A] hover:bg-[#ECE8DF]'
                          }"
                        >
                          <span>${this.addToolbarOpen ? 'Fechar opções' : '+ Ponto elétrico'}</span>
                          <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 shrink-0 transition-transform ${this.addToolbarOpen ? 'rotate-180' : ''}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
                        </button>
                      </div>
                      ${
                        this.addToolbarOpen
                          ? `<div class="rounded-xl border border-[#E5DFD2] bg-[#FAF8F3] p-3 space-y-2.5">
                              ${targetRoomSelectHtml}
                              <div class="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5">
                                <button type="button" data-add-elec="luz_teto" class="min-h-[42px] rounded-lg border border-[#D4CFC4] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1D232A] hover:bg-[#EEF6F8] normal-case whitespace-nowrap">+ Luz</button>
                                <button type="button" data-add-elec="tomada_baixa" class="min-h-[42px] rounded-lg border border-[#D4CFC4] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1D232A] hover:bg-[#EEF6F8] normal-case whitespace-nowrap">+ Tomada</button>
                                <button type="button" data-add-elec="interruptor_simples" class="min-h-[42px] rounded-lg border border-[#D4CFC4] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1D232A] hover:bg-[#EEF6F8] normal-case whitespace-nowrap">+ Interruptor</button>
                                <button type="button" data-add-elec="tomada_20a" class="min-h-[42px] rounded-lg border border-[#D97706]/40 bg-[#FFF8EE] px-2.5 py-1.5 text-xs font-semibold text-[#9A5A16] hover:bg-[#F9EBD7] normal-case whitespace-nowrap">+ Ponto 20A</button>
                                <button type="button" data-reset-elec-auto class="col-span-2 sm:col-span-1 min-h-[42px] rounded-lg border border-[#165B68]/40 bg-[#EEF6F8] px-2.5 py-1.5 text-xs font-semibold text-[#165B68] hover:bg-[#DCEEEF] normal-case whitespace-nowrap">Recalcular Auto</button>
                              </div>
                            </div>`
                          : ''
                      }
                    </div>`
              }

              <div class="relative rounded-xl border border-[#EAE5DA] bg-[#FAF8F3]">
                <div data-svg-stage class="w-full overflow-x-auto p-1.5 sm:p-2"></div>
                <button
                  type="button"
                  data-preview-2d-lightbox
                  aria-label="Abrir planta em tela cheia com zoom"
                  class="absolute bottom-2.5 right-2.5 z-10 cursor-pointer inline-flex items-center gap-1 rounded-lg bg-[#1D232A]/90 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow hover:bg-[#165B68] transition-colors normal-case"
                >
                  <svg viewBox="0 0 24 24" class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/><path d="M11 8v6M8 11h6"/></svg>
                  Ampliar
                </button>
              </div>
              ${
                spec.fitNotes && spec.fitNotes.length > 0
                  ? `<div class="rounded-xl border border-[#E3CF9E] bg-[#FFF8E8] px-3.5 py-2.5 text-[11px] leading-snug text-[#6D5324] space-y-1">
                      <div class="font-semibold text-[#5B4214]">Adaptação realista do terreno (${spec.plotWidth}×${spec.plotDepth}m)</div>
                      ${spec.fitNotes.map((n) => `<p>• ${escapeHtml(n)}</p>`).join('')}
                    </div>`
                  : ''
              }
            </div>
          </div>

          <div class="lg:col-span-4 min-w-0 space-y-4">
            <div class="rounded-2xl border border-[#DED9CF] bg-[#FDFBF7] p-5 space-y-2.5">
              <div class="font-mono-tech text-[11px] uppercase text-[#165B68]">Resumo das Medidas</div>
              <div class="flex items-baseline justify-between text-xs">
                <span class="text-[#5A6570]">Tamanho do terreno</span>
                <span class="font-mono-tech font-semibold text-[#1D232A] tabular-nums">${breakdown.terrainArea.toFixed(1)} m²</span>
              </div>
              <div class="flex items-baseline justify-between text-xs">
                <span class="text-[#5A6570]">Tamanho da construção</span>
                <span class="font-mono-tech font-semibold text-[#1D232A] tabular-nums">${breakdown.footprintWidth.toFixed(1)}×${breakdown.footprintDepth.toFixed(1)}m</span>
              </div>
              <div class="flex items-baseline justify-between text-xs">
                <span class="text-[#5A6570]">Espaço ocupado</span>
                <span class="font-mono-tech font-semibold text-[#165B68] tabular-nums">${breakdown.occupancyPercent.toFixed(0)}%</span>
              </div>
              <div class="flex items-baseline justify-between gap-2 text-xs">
                <span class="text-[#5A6570]">Quintal / Fundo</span>
                <span class="font-mono-tech font-semibold text-right tabular-nums ${breakdown.hasQuintal ? 'text-[#2E6B4E]' : 'text-[#606B76]'}">
                  ${
                    breakdown.hasQuintal
                      ? `${spec.plotWidth.toFixed(1)}×${breakdown.rearYardDepth.toFixed(1)}m (${breakdown.rearYardArea.toFixed(1)} m²)`
                      : breakdown.rearYardDepth >= 0.45
                        ? `Sem quintal (recuo ${breakdown.rearYardDepth.toFixed(2)}m)`
                        : 'Sem quintal (lote compacto)'
                  }
                </span>
              </div>
              <div class="flex items-baseline justify-between border-t border-[#E6E0D3] pt-2">
                <span class="text-xs text-[#5A6570]">Área total (todos os pisos)</span>
                <span class="font-display text-lg font-bold text-[#1D232A] tabular-nums">${cost.areaM2} m²</span>
              </div>
              <div class="flex items-baseline justify-between gap-2 text-xs">
                <span class="text-[#5A6570]">Estimativa de obra</span>
                <span class="font-mono-tech font-semibold text-[#165B68] text-right tabular-nums">${formatKwanza(cost.minKz)} – ${formatKwanza(cost.maxKz)}</span>
              </div>
              ${
                spec.fitNotes && spec.fitNotes.length > 0
                  ? `<div class="mt-1.5 rounded-lg border border-[#E6DEC9] bg-[#FAF5E8] px-3 py-2 text-[11px] leading-snug text-[#6D5324] space-y-1">
                      ${spec.fitNotes.map((n) => `<p>• ${escapeHtml(n)}</p>`).join('')}
                    </div>`
                  : ''
              }
              ${
                this.renderPreviewUrl
                  ? `<img src="${this.renderPreviewUrl}" alt="Última foto da maquete 3D" class="mt-2 h-28 w-full rounded-lg border border-[#E2DCCE] object-cover" />`
                  : ''
              }
            </div>

            ${
              this.planViewMode !== 'arch'
                ? (() => {
                    if (!this.electricalMod) {
                      void this.ensureElectricalLib().then(() => {
                        if (this.activePortal === 'user' && this.userSubTab === 'floorplan') {
                          this.currentSvgMarkup = this.buildActive2DSvg(this.selectedElement?.id ?? null, true);
                          this.renderFloorplanEditor();
                        }
                      });
                      return `<div class="rounded-2xl border border-[#DED9CF] bg-white p-4 text-xs text-[#606B76]">A carregar Quadro de Cargas (220V)...</div>`;
                    }
                    const elecPts = this.electricalMod.getEffectiveElectricalPoints(spec, this.activeFloorIndex, false);
                    const sched = this.electricalMod.computeElectricalLoadSchedule(elecPts);
                    return `<div class="rounded-2xl border border-[#DED9CF] bg-white p-4 space-y-3">
                      <div class="flex items-baseline justify-between gap-2 border-b border-[#EFEAE0] pb-2">
                        <div>
                          <div class="font-display text-sm font-bold text-[#1D232A]">Quadro de Cargas (220V)</div>
                          <div class="font-mono-tech text-[11px] text-[#606B76] tabular-nums">
                            ${(sched.totalVa / 1000).toFixed(2)} kVA inst. · Geral ${sched.mainBreakerA}A · Ramal ${escapeHtml(sched.supplyCable)}
                          </div>
                        </div>
                        <button type="button" data-open-pdf-a3 class="min-h-[34px] shrink-0 rounded-lg border border-[#9A5A16]/40 bg-[#FFF8EE] px-2.5 py-1 text-[11px] font-semibold text-[#9A5A16] hover:bg-[#F9EBD7] normal-case whitespace-nowrap">PDF Elétrico</button>
                      </div>
                      <div class="overflow-x-auto">
                        <table class="w-full text-left text-[11px] border-collapse">
                          <thead>
                            <tr class="border-b border-[#EAE5DA] font-mono-tech text-[10px] text-[#606B76]">
                              <th class="py-1 pr-1.5">Cir</th>
                              <th class="py-1 pr-1.5">Circuito</th>
                              <th class="py-1 pr-1.5 text-right">VA</th>
                              <th class="py-1 pr-1.5 text-right">Cabo</th>
                              <th class="py-1 text-right">Disj</th>
                            </tr>
                          </thead>
                          <tbody class="divide-y divide-[#F3EFE6]">
                            ${sched.circuits
                              .map(
                                (c) => `<tr>
                                  <td class="py-1.5 pr-1.5 font-mono-tech font-bold tabular-nums" style="color:${c.color}">${String(c.circuit).padStart(2, '0')}</td>
                                  <td class="py-1.5 pr-1.5 text-[#1D232A] max-w-[130px] truncate">${escapeHtml(c.label)}</td>
                                  <td class="py-1.5 pr-1.5 text-right font-mono-tech tabular-nums text-[#4E5A65]">${c.totalVa}</td>
                                  <td class="py-1.5 pr-1.5 text-right font-mono-tech tabular-nums text-[#4E5A65]">${escapeHtml(c.cableMm2.replace(' mm²', ''))}</td>
                                  <td class="py-1.5 text-right font-mono-tech font-semibold tabular-nums text-[#165B68]">${c.breakerA}A${c.hasDR ? ' DR' : ''}</td>
                                </tr>`,
                              )
                              .join('')}
                          </tbody>
                        </table>
                      </div>
                      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#EFEAE0] pt-2 text-[10px] font-mono-tech text-[#5A6570]">
                        <span>Luz: ${sched.countsByCategory.lights}</span>
                        <span>·</span>
                        <span>Tom. 10A: ${sched.countsByCategory.socketsGeneral}</span>
                        <span>·</span>
                        <span>20A: ${sched.countsByCategory.sockets20A}</span>
                        <span>·</span>
                        <span>Int.: ${sched.countsByCategory.switches}</span>
                      </div>
                    </div>`;
                  })()
                : ''
            }

            <details class="rounded-2xl border border-[#DED9CF] bg-white p-4">
              <summary class="cursor-pointer font-display text-xs font-semibold text-[#4E5A65] select-none">
                Opções avançadas (camadas, cores e nomes)
              </summary>
              <div class="mt-4 space-y-4">
                <div>
                  <div class="text-xs font-semibold text-[#1D232A]">Camadas do desenho</div>
                  <div data-layer-list class="mt-2 space-y-2"></div>
                </div>

                <div>
                  <div class="text-xs font-semibold text-[#1D232A]">Nomes e cores</div>
                  <div class="mt-2 flex items-center gap-3 text-xs">
                    <label class="flex items-center gap-1.5">
                      <span>Paredes</span>
                      <input type="color" data-color-wall value="#222A31" class="h-7 w-9 cursor-pointer rounded border border-[#D4CFC4]" />
                    </label>
                    <label class="flex items-center gap-1.5">
                      <span>Portas/Janelas</span>
                      <input type="color" data-color-accent value="${escapeHtml(spec.accentColor)}" class="h-7 w-9 cursor-pointer rounded border border-[#D4CFC4]" />
                    </label>
                  </div>
                  <div data-text-list class="mt-2 space-y-2 max-h-44 overflow-y-auto pr-1"></div>
                </div>

                <button type="button" data-export-svg class="min-h-[38px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-1.5 text-xs font-semibold text-[#2A323B] hover:bg-[#EFECE3] normal-case">
                  Baixar ficheiro de desenho (.SVG)
                </button>
              </div>
            </details>
          </div>
        </div>`
        }
      </div>
    `;

    const titleInput = this.floorplanModalEl.querySelector('[data-project-title-input]') as HTMLInputElement;
    titleInput?.addEventListener('input', () => {
      const nextTitle = titleInput.value.slice(0, 90);
      this.currentFloorPlan.title = nextTitle || 'Meu Projeto';
      this.renderMaquetteDock();
    });

    const customExtrasInput = this.floorplanModalEl.querySelector('#cfg-custom-extras') as HTMLInputElement;
    customExtrasInput?.addEventListener('input', () => {
      this.customExtrasText = customExtrasInput.value;
      this.currentFloorPlan.customExtras = this.customExtrasText.trim() || undefined;
      this.persistActiveProjectDraft();
    });

    this.floorplanModalEl.querySelector('[data-open-vitrine-btn]')?.addEventListener('click', () => {
      this.studioViewMode = 'vitrine';
      this.isNewProjectMode = false;
      this.configPanelOpen = false;
      this.projectsPanelOpen = false;
      this.previewingTemplateId = null;
      this.floorplanModalEl.scrollTo({ top: 0 });
      this.renderFloorplanEditor();
    });

    this.floorplanModalEl.querySelector('[data-new-project-btn]')?.addEventListener('click', () => {
      this.studioViewMode = 'editor';
      this.configPanelOpen = true;
      this.isNewProjectMode = true;
      this.selectedElement = null;
      this.newProjectTitleDraft = '';
      this.newProjectTypePicked = '';
      this.newProjectWidthDraft = '';
      this.newProjectDepthDraft = '';
      this.customExtrasText = '';
      this.selectedBathrooms = null;
      this.selectedCorridorMode = 'auto';
      this.selectedWcDistribution = 'auto';
      this.planViewMode = 'arch';
      this.projectsPanelOpen = false;
      this.renderFloorplanEditor();
      this.renderElementSheet();
      const nameInp = this.floorplanModalEl.querySelector('#cfg-new-title') as HTMLInputElement | null;
      nameInp?.focus();
    });

    this.floorplanModalEl.querySelector('[data-toggle-config-btn]')?.addEventListener('click', () => {
      this.configPanelOpen = true;
      this.isNewProjectMode = false;
      this.renderFloorplanEditor();
    });

    this.floorplanModalEl.querySelector('[data-close-config-btn]')?.addEventListener('click', () => {
      this.configPanelOpen = false;
      this.isNewProjectMode = false;
      this.renderFloorplanEditor();
    });

    this.floorplanModalEl.querySelector('[data-save-project-btn]')?.addEventListener('click', () => {
      void this.saveCurrentProject();
    });

    this.floorplanModalEl.querySelector('[data-toggle-projects-btn]')?.addEventListener('click', () => {
      this.projectsPanelOpen = !this.projectsPanelOpen;
      if (this.projectsPanelOpen) {
        void this.loadSavedProjects();
      }
      this.renderFloorplanEditor();
    });

    this.floorplanModalEl.querySelector('[data-close-projects]')?.addEventListener('click', () => {
      this.projectsPanelOpen = false;
      this.renamingProjectId = null;
      this.renderFloorplanEditor();
    });

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-open-proj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number.parseInt(btn.dataset.openProj ?? '', 10);
        const found = this.savedProjects.find((p) => p.id === id);
        if (found) this.openSavedProject(found);
      });
    });

    this.floorplanModalEl.querySelector('[data-toggle-cat-menu]')?.addEventListener('click', () => {
      this.vitrineCatMenuOpen = !this.vitrineCatMenuOpen;
      this.vitrineFeatureMenuOpen = false;
      this.renderFloorplanEditor();
      if (this.vitrineCatMenuOpen) {
        const si = this.floorplanModalEl.querySelector('[data-cat-menu-search]') as HTMLInputElement | null;
        si?.focus();
      }
    });

    this.floorplanModalEl.querySelector('[data-toggle-feat-menu]')?.addEventListener('click', () => {
      this.vitrineFeatureMenuOpen = !this.vitrineFeatureMenuOpen;
      this.vitrineCatMenuOpen = false;
      this.renderFloorplanEditor();
      if (this.vitrineFeatureMenuOpen) {
        const si = this.floorplanModalEl.querySelector('[data-feat-menu-search]') as HTMLInputElement | null;
        si?.focus();
      }
    });

    this.floorplanModalEl.querySelector('[data-cat-menu-search]')?.addEventListener('input', (e) => {
      const inp = e.currentTarget as HTMLInputElement;
      this.vitrineCatSearch = inp.value;
      const pos = inp.selectionStart ?? inp.value.length;
      this.renderFloorplanEditor();
      const nextInp = this.floorplanModalEl.querySelector('[data-cat-menu-search]') as HTMLInputElement | null;
      if (nextInp) {
        nextInp.focus();
        nextInp.setSelectionRange(pos, pos);
      }
    });

    this.floorplanModalEl.querySelector('[data-feat-menu-search]')?.addEventListener('input', (e) => {
      const inp = e.currentTarget as HTMLInputElement;
      this.vitrineFeatureSearch = inp.value;
      const pos = inp.selectionStart ?? inp.value.length;
      this.renderFloorplanEditor();
      const nextInp = this.floorplanModalEl.querySelector('[data-feat-menu-search]') as HTMLInputElement | null;
      if (nextInp) {
        nextInp.focus();
        nextInp.setSelectionRange(pos, pos);
      }
    });

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-tpl-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.templateCategory = btn.dataset.tplCat as TemplateCategoryId;
        this.templateShowAll = false;
        this.vitrineCatMenuOpen = false;
        this.vitrineCatSearch = '';
        this.renderFloorplanEditor();
      });
    });

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-tpl-feature]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.templateFeature = (btn.dataset.tplFeature as TemplateFeatureFilter) || 'all';
        this.templateShowAll = false;
        this.vitrineFeatureMenuOpen = false;
        this.vitrineFeatureSearch = '';
        this.renderFloorplanEditor();
      });
    });

    this.floorplanModalEl.querySelector('[data-tpl-clear]')?.addEventListener('click', () => {
      this.templateCategory = 'all';
      this.templateFeature = 'all';
      this.templateSearch = '';
      this.vitrineCatMenuOpen = false;
      this.vitrineFeatureMenuOpen = false;
      this.vitrineCatSearch = '';
      this.vitrineFeatureSearch = '';
      this.templateShowAll = false;
      this.renderFloorplanEditor();
    });

    this.floorplanModalEl.querySelector('[data-tpl-more]')?.addEventListener('click', () => {
      this.templateShowAll = !this.templateShowAll;
      this.renderFloorplanEditor();
    });

    this.floorplanModalEl.querySelectorAll<HTMLInputElement>('[data-tpl-search]').forEach((inp) => {
      inp.addEventListener('input', () => {
        this.templateSearch = inp.value;
        this.templateShowAll = false;
        this.vitrineCatMenuOpen = false;
        this.vitrineFeatureMenuOpen = false;
        const pos = inp.selectionStart ?? inp.value.length;
        this.renderFloorplanEditor();
        const nextInp = this.floorplanModalEl.querySelector('[data-tpl-search]') as HTMLInputElement | null;
        if (nextInp) {
          nextInp.focus();
          nextInp.setSelectionRange(pos, pos);
        }
      });
    });

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-open-template]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tplId = btn.dataset.openTemplate ?? '';
        const tpl = DEFAULT_PROJECT_TEMPLATES.find((t) => t.id === tplId);
        if (!tpl) return;
        const spec = instantiateProjectTemplate(tpl);
        this.ideaHistory = [];
        this.ideaHistoryIndex = -1;
        this.variationCounter = 0;
        this.showFurniture2D = false;
        this.customExtrasText = '';
        this.projectsPanelOpen = false;
        this.configPanelOpen = false;
        this.isNewProjectMode = false;
        this.newProjectTypePicked = '';
        this.previewingTemplateId = null;
        this.studioViewMode = 'editor';
        this.floorplanModalEl.scrollTo({ top: 0 });
        this.applyNewFloorPlan(spec, { pushHistory: true });
        this.showToast(`Modelo "${spec.title}" aberto em 2D (sem móveis) e 3D!`);
      });
    });

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-save-template]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tplId = btn.dataset.saveTemplate ?? '';
        const tpl = DEFAULT_PROJECT_TEMPLATES.find((t) => t.id === tplId);
        if (!tpl) return;
        void this.saveTemplateToMyProjects(tpl);
      });
    });

    this.bindSavedProjectsCrudHandlers();

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-style-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextStyle = btn.dataset.stylePick as ArchitecturalStyle;
        const palette = ARCHITECTURAL_STYLE_PALETTES[nextStyle];
        this.selectedStyle = nextStyle;
        this.currentFloorPlan = {
          ...this.currentFloorPlan,
          architecturalStyle: nextStyle,
          wallColor: palette.wallColor,
          roofColor: palette.roofColor,
          accentColor: palette.accentColor,
        };
        this.scene?.updateFloorPlan(this.currentFloorPlan);
        this.renderMaquetteDock();
        this.renderFloorplanEditor();
        this.persistActiveProjectDraft();
      });
    });

    this.floorplanModalEl.querySelector('[data-hist-prev]')?.addEventListener('click', () => {
      if (this.ideaHistoryIndex <= 0) return;
      this.ideaHistoryIndex -= 1;
      const item = JSON.parse(JSON.stringify(this.ideaHistory[this.ideaHistoryIndex])) as FloorPlanSpec;
      this.applyNewFloorPlan(item);
    });

    this.floorplanModalEl.querySelector('[data-hist-next]')?.addEventListener('click', () => {
      if (this.ideaHistoryIndex >= this.ideaHistory.length - 1) return;
      this.ideaHistoryIndex += 1;
      const item = JSON.parse(JSON.stringify(this.ideaHistory[this.ideaHistoryIndex])) as FloorPlanSpec;
      this.applyNewFloorPlan(item);
    });

    const terrainForm = this.floorplanModalEl.querySelector(
      '[data-terrain-config-form]',
    ) as HTMLFormElement;
    const newTitleField = this.floorplanModalEl.querySelector('#cfg-new-title') as HTMLInputElement | null;
    const archSelect = this.floorplanModalEl.querySelector('#cfg-archetype') as HTMLSelectElement;
    const archDescEl = this.floorplanModalEl.querySelector('[data-archetype-desc]') as HTMLElement | null;
    const widthInput = this.floorplanModalEl.querySelector('#cfg-plot-width') as HTMLInputElement | null;
    const depthInput = this.floorplanModalEl.querySelector('#cfg-plot-depth') as HTMLInputElement | null;
    const storiesSelect = this.floorplanModalEl.querySelector('#cfg-stories') as HTMLSelectElement | null;

    newTitleField?.addEventListener('input', () => {
      this.newProjectTitleDraft = newTitleField.value;
    });

    widthInput?.addEventListener('input', () => {
      if (this.isNewProjectMode) this.newProjectWidthDraft = widthInput.value;
    });

    depthInput?.addEventListener('input', () => {
      if (this.isNewProjectMode) this.newProjectDepthDraft = depthInput.value;
    });

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-quick-lot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [w, d] = (btn.dataset.quickLot ?? '').split('x');
        if (!w || !d) return;
        if (widthInput) widthInput.value = w;
        if (depthInput) depthInput.value = d;
        if (this.isNewProjectMode) {
          this.newProjectWidthDraft = w;
          this.newProjectDepthDraft = d;
        }
      });
    });

    archSelect.addEventListener('change', () => {
      const picked = archSelect.value as BuildingArchetype | '';
      if (this.isNewProjectMode) {
        this.newProjectTypePicked = picked;
        if (picked) {
          this.selectedArchetype = picked;
          if (picked === 'casa_loja') this.selectedModules.add('loja_anexa');
          else if (picked === 'casa_anexo') this.selectedModules.add('anexo_alugar');
        }
        this.renderFloorplanEditor();
        return;
      }
      if (!picked) return;
      this.selectedArchetype = picked;
      if (archDescEl) archDescEl.textContent = ARCHETYPE_DESCRIPTIONS[this.selectedArchetype];
      if (this.selectedArchetype === 'casa_loja') {
        this.selectedModules.add('loja_anexa');
      } else if (this.selectedArchetype === 'casa_anexo') {
        this.selectedModules.add('anexo_alugar');
      }
    });

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-module-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mod = btn.dataset.moduleToggle as ProjectModule;
        if (this.selectedModules.has(mod)) {
          this.selectedModules.delete(mod);
        } else {
          this.selectedModules.add(mod);
        }
        if (this.isNewProjectMode) {
          this.renderFloorplanEditor();
          return;
        }
        const regenerated = generateModularFloorPlan({
          archetype: this.selectedArchetype,
          architecturalStyle: this.selectedStyle,
          customExtras: this.customExtrasText.trim() || undefined,
          bathrooms: this.selectedBathrooms ?? undefined,
          includeCorridor:
            this.selectedCorridorMode === 'com' ? true : this.selectedCorridorMode === 'sem' ? false : undefined,
          wcDistribution: this.selectedWcDistribution,
          modules: Array.from(this.selectedModules),
          plotWidth: Number.parseFloat(widthInput?.value ?? '') || spec.plotWidth,
          plotDepth: Number.parseFloat(depthInput?.value ?? '') || spec.plotDepth,
          stories: Number.parseInt(storiesSelect?.value ?? '', 10) || spec.stories,
          poolPosition: this.selectedPoolPosition,
          title: this.currentFloorPlan.title.trim() || undefined,
        });
        regenerated.savedProjectId = this.currentFloorPlan.savedProjectId;
        this.applyNewFloorPlan(regenerated);
      });
    });

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-select-bathrooms]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const raw = btn.dataset.selectBathrooms ?? 'auto';
        this.selectedBathrooms = raw === 'auto' ? null : Number.parseInt(raw, 10) || null;
        if (this.isNewProjectMode) {
          this.renderFloorplanEditor();
          return;
        }
        const regenerated = generateModularFloorPlan({
          archetype: this.selectedArchetype,
          architecturalStyle: this.selectedStyle,
          customExtras: this.customExtrasText.trim() || undefined,
          bathrooms: this.selectedBathrooms ?? undefined,
          includeCorridor:
            this.selectedCorridorMode === 'com' ? true : this.selectedCorridorMode === 'sem' ? false : undefined,
          wcDistribution: this.selectedWcDistribution,
          modules: Array.from(this.selectedModules),
          plotWidth: Number.parseFloat(widthInput?.value ?? '') || spec.plotWidth,
          plotDepth: Number.parseFloat(depthInput?.value ?? '') || spec.plotDepth,
          stories: Number.parseInt(storiesSelect?.value ?? '', 10) || spec.stories,
          poolPosition: this.selectedPoolPosition,
          title: this.currentFloorPlan.title.trim() || undefined,
        });
        regenerated.savedProjectId = this.currentFloorPlan.savedProjectId;
        this.applyNewFloorPlan(regenerated);
      });
    });

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-select-wc-dist]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedWcDistribution = (btn.dataset.selectWcDist ?? 'auto') as WcDistributionMode;
        if (this.isNewProjectMode) {
          this.renderFloorplanEditor();
          return;
        }
        const regenerated = generateModularFloorPlan({
          archetype: this.selectedArchetype,
          architecturalStyle: this.selectedStyle,
          customExtras: this.customExtrasText.trim() || undefined,
          bathrooms: this.selectedBathrooms ?? undefined,
          includeCorridor:
            this.selectedCorridorMode === 'com' ? true : this.selectedCorridorMode === 'sem' ? false : undefined,
          wcDistribution: this.selectedWcDistribution,
          modules: Array.from(this.selectedModules),
          plotWidth: Number.parseFloat(widthInput?.value ?? '') || spec.plotWidth,
          plotDepth: Number.parseFloat(depthInput?.value ?? '') || spec.plotDepth,
          stories: Number.parseInt(storiesSelect?.value ?? '', 10) || spec.stories,
          poolPosition: this.selectedPoolPosition,
          title: this.currentFloorPlan.title.trim() || undefined,
        });
        regenerated.savedProjectId = this.currentFloorPlan.savedProjectId;
        this.applyNewFloorPlan(regenerated);
      });
    });

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-select-corridor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = (btn.dataset.selectCorridor ?? 'auto') as 'auto' | 'com' | 'sem';
        this.selectedCorridorMode = mode;
        if (this.isNewProjectMode) {
          this.renderFloorplanEditor();
          return;
        }
        const regenerated = generateModularFloorPlan({
          archetype: this.selectedArchetype,
          architecturalStyle: this.selectedStyle,
          customExtras: this.customExtrasText.trim() || undefined,
          bathrooms: this.selectedBathrooms ?? undefined,
          includeCorridor:
            this.selectedCorridorMode === 'com' ? true : this.selectedCorridorMode === 'sem' ? false : undefined,
          wcDistribution: this.selectedWcDistribution,
          modules: Array.from(this.selectedModules),
          plotWidth: Number.parseFloat(widthInput?.value ?? '') || spec.plotWidth,
          plotDepth: Number.parseFloat(depthInput?.value ?? '') || spec.plotDepth,
          stories: Number.parseInt(storiesSelect?.value ?? '', 10) || spec.stories,
          poolPosition: this.selectedPoolPosition,
          title: this.currentFloorPlan.title.trim() || undefined,
        });
        regenerated.savedProjectId = this.currentFloorPlan.savedProjectId;
        this.applyNewFloorPlan(regenerated);
      });
    });

    terrainForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const rawArchetype = archSelect.value as BuildingArchetype | '';
      if (!rawArchetype) {
        this.showToast('Escolha primeiro o tipo de imóvel que quer fazer.');
        return;
      }
      const archetype = rawArchetype;
      const plotWidth = Number.parseFloat(widthInput?.value ?? '');
      const plotDepth = Number.parseFloat(depthInput?.value ?? '');
      const stories = Number.parseInt(storiesSelect?.value ?? '', 10) || 1;

      if (!Number.isFinite(plotWidth) || plotWidth < 6 || plotWidth > 60) {
        this.showToast('Informe a frente/largura real do terreno (entre 6m e 60m).');
        return;
      }
      if (!Number.isFinite(plotDepth) || plotDepth < 8 || plotDepth > 80) {
        this.showToast('Informe o comprimento/fundo real do terreno (entre 8m e 80m).');
        return;
      }

      if (!(await this.ensureCanConsumeGeneration('gerar projeto'))) return;

      const desiredTitle = this.isNewProjectMode
        ? this.newProjectTitleDraft.trim() || undefined
        : this.currentFloorPlan.title.trim() || undefined;

      const generated = generateModularFloorPlan({
        archetype,
        architecturalStyle: this.selectedStyle,
        customExtras: this.customExtrasText.trim() || undefined,
        bathrooms: this.selectedBathrooms ?? undefined,
        includeCorridor:
          this.selectedCorridorMode === 'com' ? true : this.selectedCorridorMode === 'sem' ? false : undefined,
        wcDistribution: this.selectedWcDistribution,
        modules: Array.from(this.selectedModules),
        plotWidth,
        plotDepth,
        stories,
        poolPosition: this.selectedPoolPosition,
        title: desiredTitle,
      });

      if (this.isNewProjectMode) {
        generated.savedProjectId = undefined;
        this.ideaHistory = [];
        this.ideaHistoryIndex = -1;
        this.variationCounter = 0;
        this.showFurniture2D = false;
      } else {
        generated.savedProjectId = this.currentFloorPlan.savedProjectId;
      }

      const wasNew = this.isNewProjectMode;
      this.configPanelOpen = false;
      this.isNewProjectMode = false;
      await this.recordConsumedGeneration();
      this.applyNewFloorPlan(generated, { pushHistory: wasNew });
      this.showToast(
        wasNew
          ? `Novo projeto "${generated.title}" pronto em 2D (sem móveis) e 3D!`
          : `${generated.title} (${plotWidth}×${plotDepth}m · ${getStoryLabel(stories)}) atualizado em 2D e 3D!`,
      );
    });

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-plan-layer]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const nextMode = (btn.dataset.planLayer ?? 'arch') as ElectricalViewMode;
        this.planViewMode = nextMode;
        this.selectedElement = null;
        if (nextMode !== 'arch') {
          const elec = await this.ensureElectricalLib();
          elec.getEffectiveElectricalPoints(this.currentFloorPlan, this.activeFloorIndex, true);
        }
        this.currentSvgMarkup = this.buildActive2DSvg(null, true);
        this.renderFloorplanEditor();
        this.renderElementSheet();
      });
    });

    this.floorplanModalEl.querySelector('[data-toggle-add-toolbar]')?.addEventListener('click', () => {
      this.addToolbarOpen = !this.addToolbarOpen;
      this.renderFloorplanEditor();
    });

    this.floorplanModalEl.querySelectorAll<HTMLSelectElement>('[data-pool-position]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const nextPos = sel.value as PoolPosition;
        this.selectedPoolPosition = nextPos;
        if (this.isNewProjectMode || !this.currentFloorPlan.hasPool) {
          this.persistActiveProjectDraft();
          this.renderFloorplanEditor();
          return;
        }
        const updatedSpec: FloorPlanSpec = {
          ...this.currentFloorPlan,
          poolPosition: nextPos,
        };
        const resolved = computePoolRect(updatedSpec, getFloorRooms(updatedSpec, 0));
        this.currentFloorPlan = updatedSpec;
        this.currentSvgMarkup = this.buildActive2DSvg(this.selectedElement?.id ?? null, true);
        this.scene?.updateFloorPlan(updatedSpec);
        this.persistActiveProjectDraft();
        this.renderFloorplanEditor();

        const labels: Record<PoolPosition, string> = {
          rear_left: 'Fundo · Esquerda',
          rear_center: 'Fundo · Centro',
          rear_right: 'Fundo · Direita',
          side_left: 'Lateral · Esquerda',
          side_right: 'Lateral · Direita',
        };
        if (resolved && resolved.placement !== nextPos) {
          this.showToast(
            `Sem espaço livre em "${labels[nextPos]}" (${updatedSpec.plotWidth}×${updatedSpec.plotDepth}m) — piscina ajustada para "${labels[resolved.placement]}".`,
          );
        } else {
          this.showToast(`Piscina movida para ${labels[nextPos]} (atualizada em 2D, PDF e 3D)!`);
        }
      });
    });

    const targetRoomSelect = this.floorplanModalEl.querySelector(
      '[data-target-room-select]',
    ) as HTMLSelectElement | null;
    targetRoomSelect?.addEventListener('change', () => {
      this.selectedTargetRoomId = targetRoomSelect.value;
    });

    const getChosenTargetRoomLabel = () => {
      const targetId = this.selectedTargetRoomId || floorRooms[0]?.id;
      return floorRooms.find((r) => r.id === targetId)?.name ?? 'planta';
    };

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-add-elec]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const elec = await this.ensureElectricalLib();
        const kind = (btn.dataset.addElec ?? 'tomada_baixa') as ElectricalPointKind;
        const targetId = this.selectedTargetRoomId || undefined;
        const added = elec.addElectricalPointToFloor(this.currentFloorPlan, kind, this.activeFloorIndex, targetId);
        if (!added) return;
        this.selectedElement = { kind: 'electrical', id: added.id };
        this.currentSvgMarkup = this.buildActive2DSvg(added.id, true);
        this.renderFloorplanEditor();
        this.renderElementSheet();
        this.showToast(`Novo ponto elétrico adicionado em "${getChosenTargetRoomLabel()}"!`);
      });
    });

    this.floorplanModalEl.querySelector('[data-reset-elec-auto]')?.addEventListener('click', async () => {
      const elec = await this.ensureElectricalLib();
      elec.resetElectricalFloorToAuto(this.currentFloorPlan, this.activeFloorIndex);
      this.selectedElement = null;
      this.currentSvgMarkup = this.buildActive2DSvg(null, true);
      this.renderFloorplanEditor();
      this.renderElementSheet();
      this.showToast('Projeto elétrico recalculado automaticamente para este piso!');
    });

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-mode-furn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.showFurniture2D = btn.dataset.modeFurn === 'on';
        if (!this.showFurniture2D && this.selectedElement?.kind === 'furniture') {
          this.selectedElement = null;
        }
        this.currentSvgMarkup = this.buildActive2DSvg(this.selectedElement?.id ?? null, true);
        this.renderFloorplanEditor();
        this.renderElementSheet();
        this.persistActiveProjectDraft();
      });
    });

    this.floorplanModalEl.querySelector('[data-rearrange-layout]')?.addEventListener('click', async () => {
      if (!this.layoutVariationBase) {
        this.layoutVariationBase = JSON.parse(JSON.stringify(this.currentFloorPlan)) as FloorPlanSpec;
      }
      const nextStep = (this.layoutVariationStep + 1) % 4;
      if (nextStep !== 0 && !(await this.ensureCanConsumeGeneration('gerar nova disposição'))) {
        return;
      }
      this.layoutVariationStep = nextStep;
      let nextSpec: FloorPlanSpec;
      let label: string;
      if (nextStep === 0) {
        nextSpec = JSON.parse(JSON.stringify(this.layoutVariationBase)) as FloorPlanSpec;
        label = 'Disposição Original';
      } else {
        const { rearrangeFloorPlanRooms } = await import('../logic/layoutVariation.ts');
        const variation = rearrangeFloorPlanRooms(this.layoutVariationBase, nextStep);
        nextSpec = variation.spec;
        label = variation.label;
        await this.recordConsumedGeneration();
      }
      this.applyNewFloorPlan(nextSpec, { pushHistory: true, fromVariation: true });
      this.showToast(`Nova disposição: ${label} (mesmas medidas)`);
    });

    this.floorplanModalEl.querySelector('[data-add-door]')?.addEventListener('click', () => {
      const targetId = this.selectedTargetRoomId || undefined;
      const added = addOpeningToFirstRoom(this.currentFloorPlan, 'door', this.activeFloorIndex, targetId);
      if (!added) return;
      this.selectedElement = { kind: 'door', id: added.id };
      this.currentSvgMarkup = this.buildActive2DSvg(added.id, true);
      this.scene?.updateFloorPlan(this.currentFloorPlan);
      this.renderFloorplanEditor();
      this.renderElementSheet();
      this.showToast(`Nova porta adicionada em "${getChosenTargetRoomLabel()}"! Use o painel abaixo para ajustar.`);
    });

    this.floorplanModalEl.querySelector('[data-add-window]')?.addEventListener('click', () => {
      const targetId = this.selectedTargetRoomId || undefined;
      const added = addOpeningToFirstRoom(this.currentFloorPlan, 'window', this.activeFloorIndex, targetId);
      if (!added) return;
      this.selectedElement = { kind: 'window', id: added.id };
      this.currentSvgMarkup = this.buildActive2DSvg(added.id, true);
      this.scene?.updateFloorPlan(this.currentFloorPlan);
      this.renderFloorplanEditor();
      this.renderElementSheet();
      this.showToast(`Nova janela adicionada em "${getChosenTargetRoomLabel()}"! Use o painel abaixo para ajustar.`);
    });

    this.floorplanModalEl.querySelector('[data-add-furniture]')?.addEventListener('click', () => {
      this.showFurniture2D = true;
      const targetId = this.selectedTargetRoomId || undefined;
      const added = addFurnitureToFirstRoom(this.currentFloorPlan, 'sofa', this.activeFloorIndex, targetId);
      if (!added) return;
      this.selectedElement = { kind: 'furniture', id: added.id };
      this.currentSvgMarkup = this.buildActive2DSvg(added.id, true);
      this.scene?.updateFloorPlan(this.currentFloorPlan);
      this.renderFloorplanEditor();
      this.renderElementSheet();
      this.showToast(`Novo móvel adicionado em "${getChosenTargetRoomLabel()}"! Use o painel abaixo para ajustar.`);
    });

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-open-pdf-a3]').forEach((btn) => {
      btn.addEventListener('click', () => {
        void this.openOfficialA3PdfModal();
      });
    });

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-floor-tab]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const idx = Number.parseInt(btn.dataset.floorTab ?? '0', 10);
        this.activeFloorIndex = Math.max(0, Math.min(this.currentFloorPlan.stories - 1, idx));
        this.selectedElement = null;
        if (this.planViewMode !== 'arch') {
          const elec = await this.ensureElectricalLib();
          elec.getEffectiveElectricalPoints(this.currentFloorPlan, this.activeFloorIndex, true);
        }
        this.currentSvgMarkup = this.buildActive2DSvg(null, true);
        this.renderFloorplanEditor();
        this.renderElementSheet();
      });
    });

    const openCurrentPlanLightbox = () => {
      const activeSpec = this.currentFloorPlan;
      const floorIdx = this.activeFloorIndex;
      const layerLabel =
        this.planViewMode === 'electrical_locacao'
          ? ' · Elétrico: Locação'
          : this.planViewMode === 'electrical_circuitos'
            ? ' · Elétrico: Circuitos'
            : '';
      this.openPlanLightboxAsync({
        title: activeSpec.title,
        subtitle: `${activeSpec.plotWidth.toFixed(1)}×${activeSpec.plotDepth.toFixed(1)}m · ${getFloorName(floorIdx)} (${getStoryLabel(activeSpec.stories)})${layerLabel}`,
        svgMarkup: this.buildActive2DSvg(null, false),
        showFurniture: this.showFurniture2D,
        stories: activeSpec.stories,
        activeFloorIndex: floorIdx,
        onToggleFurniture:
          this.planViewMode === 'arch'
            ? (nextShow) =>
                buildEditableLayeredSvg(activeSpec, floorIdx, {
                  showFurniture: nextShow,
                  selectedId: null,
                  interactive: false,
                })
            : undefined,
        onSelectFloor:
          this.planViewMode === 'arch'
            ? (fi, nextShow) => ({
                subtitle: `${activeSpec.plotWidth.toFixed(1)}×${activeSpec.plotDepth.toFixed(1)}m · ${getFloorName(fi)} (${getStoryLabel(activeSpec.stories)})${layerLabel}`,
                svgMarkup: buildEditableLayeredSvg(activeSpec, fi, {
                  showFurniture: nextShow,
                  selectedId: null,
                  interactive: false,
                }),
              })
            : undefined,
      });
    };

    this.floorplanModalEl
      .querySelectorAll<HTMLButtonElement>('[data-preview-2d-lightbox]')
      .forEach((btn) => {
        btn.addEventListener('click', openCurrentPlanLightbox);
      });

    const svgStage = this.floorplanModalEl.querySelector('[data-svg-stage]') as HTMLElement | null;
    if (svgStage && !this.isNewProjectMode) {
      if (!this.currentSvgMarkup) {
        this.currentSvgMarkup = this.buildActive2DSvg(this.selectedElement?.id ?? null, true);
      }
      if (!this.svgEditorMod) {
        svgStage.innerHTML = '<div class="py-16 text-center text-xs text-[#606B76]">A carregar editor de planta 2D...</div>';
        void this.ensureFloorplanEditorLibs()
          .then(() => {
            if (this.activePortal === 'user' && this.userSubTab === 'floorplan') {
              this.renderFloorplanEditor();
            }
          })
          .catch(() => {
            svgStage.innerHTML =
              '<div class="py-12 text-center text-xs text-[#8A4E4E]">Não foi possível carregar o editor 2D. Toque novamente ou recarregue a página.</div>';
          });
      } else {
        this.svgController = new this.svgEditorMod.LayeredSvgController(svgStage);
        this.svgController.setOnElementTap(async (kind, id) => {
          if (kind === 'electrical') {
            const elec = await this.ensureElectricalLib();
            elec.getEffectiveElectricalPoints(this.currentFloorPlan, this.activeFloorIndex, true);
          }
          this.selectedElement = { kind, id };
          this.currentSvgMarkup = this.buildActive2DSvg(id, true);
          this.renderFloorplanEditor();
          this.renderElementSheet();
        });
        this.svgController.setOnCanvasTap(openCurrentPlanLightbox);
        this.svgController.mountSvg(this.currentSvgMarkup);

      const refreshSvgControls = () => {
        if (!this.svgController) return;

        const layerList = this.floorplanModalEl.querySelector('[data-layer-list]') as HTMLElement | null;
        if (layerList) {
          layerList.innerHTML = '';
          const layers = this.svgController.getLayers();
          layers.forEach((layer, idx) => {
            const row = document.createElement('div');
            row.className =
              'flex items-center justify-between gap-2 rounded-lg border border-[#EAE5DA] bg-[#FAF8F3] px-3 py-2';

            const label = document.createElement('label');
            label.className = 'flex items-center gap-2 text-xs font-medium text-[#1D232A] cursor-pointer';
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.checked = layer.visible;
            cb.addEventListener('change', () => {
              this.svgController?.toggleLayer(layer.id, cb.checked);
              this.currentSvgMarkup = this.svgController?.serializeSvg() || this.currentSvgMarkup;
            });
            const span = document.createElement('span');
            span.textContent = layer.label;
            label.append(cb, span);

            const moveBtns = document.createElement('div');
            moveBtns.className = 'flex items-center gap-1';

            const upBtn = document.createElement('button');
            upBtn.type = 'button';
            upBtn.textContent = '↑';
            upBtn.setAttribute('aria-label', `Subir camada ${layer.label}`);
            upBtn.disabled = idx === layers.length - 1;
            upBtn.className =
              'rounded border border-[#D4CFC4] bg-white px-1.5 py-0.5 text-[11px] text-[#2A323B] disabled:opacity-40';
            upBtn.addEventListener('click', () => {
              this.svgController?.moveLayer(layer.id, 'up');
              this.currentSvgMarkup = this.svgController?.serializeSvg() || this.currentSvgMarkup;
              refreshSvgControls();
            });

            const downBtn = document.createElement('button');
            downBtn.type = 'button';
            downBtn.textContent = '↓';
            downBtn.setAttribute('aria-label', `Descer camada ${layer.label}`);
            downBtn.disabled = idx === 0;
            downBtn.className =
              'rounded border border-[#D4CFC4] bg-white px-1.5 py-0.5 text-[11px] text-[#2A323B] disabled:opacity-40';
            downBtn.addEventListener('click', () => {
              this.svgController?.moveLayer(layer.id, 'down');
              this.currentSvgMarkup = this.svgController?.serializeSvg() || this.currentSvgMarkup;
              refreshSvgControls();
            });

            moveBtns.append(downBtn, upBtn);
            row.append(label, moveBtns);
            layerList.append(row);
          });
        }

        const textList = this.floorplanModalEl.querySelector('[data-text-list]') as HTMLElement | null;
        if (textList) {
          textList.innerHTML = '';
          const texts = this.svgController.getEditableTexts();
          for (const item of texts) {
            const input = document.createElement('input');
            input.type = 'text';
            input.value = item.text;
            input.setAttribute('aria-label', `Editar rótulo ${item.text}`);
            input.className =
              'w-full rounded-lg border border-[#D8D3C8] bg-[#FAF8F3] px-2.5 py-1.5 text-xs text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none';
            input.addEventListener('input', () => {
              this.svgController?.updateEditableText(item.index, input.value);
              this.currentSvgMarkup = this.svgController?.serializeSvg() || this.currentSvgMarkup;
            });
            textList.append(input);
          }
        }
      };

      refreshSvgControls();
      }
    } else {
      this.svgController = null;
    }

    const wallColorInput = this.floorplanModalEl.querySelector('[data-color-wall]') as HTMLInputElement | null;
    const accentColorInput = this.floorplanModalEl.querySelector('[data-color-accent]') as HTMLInputElement | null;
    const applyColors = () => {
      if (!wallColorInput || !accentColorInput) return;
      this.svgController?.restyleColors(wallColorInput.value, accentColorInput.value);
      this.currentSvgMarkup = this.svgController?.serializeSvg() || this.currentSvgMarkup;
    };
    wallColorInput?.addEventListener('input', applyColors);
    accentColorInput?.addEventListener('input', applyColors);

    this.floorplanModalEl.querySelector('[data-back-3d]')?.addEventListener('click', () => {
      this.setPortal('user', 'maquette');
    });

    this.floorplanModalEl.querySelector('[data-go-drive]')?.addEventListener('click', () => {
      this.setPortal('user', 'drive');
    });

    this.floorplanModalEl.querySelector('[data-export-svg]')?.addEventListener('click', () => {
      if (
        !this.ensureCanDownloadPlant(
          this.currentFloorPlan.title,
          this.currentFloorPlan.plotWidth,
          this.currentFloorPlan.plotDepth,
          this.currentFloorPlan.stories,
        )
      ) {
        return;
      }
      const svgText = this.svgController?.serializeSvg() || this.currentSvgMarkup;
      const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${this.currentFloorPlan.id}-piso-${this.activeFloorIndex + 1}.svg`;
      a.click();
      URL.revokeObjectURL(url);
      this.trackProjectDownload(this.currentFloorPlan, 'svg_2d');
      this.showToast('Arquivo .SVG com camadas editáveis exportado!');
    });

    this.floorplanModalEl.querySelectorAll<HTMLButtonElement>('[data-upgrade-vitalicio]').forEach((btn) => {
      btn.addEventListener('click', () => this.openUpgradeToVitalicio());
    });
  }

  private renderAccountView() {
    const signedName = this.getSignedInDisplayName();
    const signedEmail = this.getSignedInEmail() ?? '';
    const phone = this.serverPhone || this.emailUser?.phone || '—';
    const quota = this.getMyQuotaStatus();
    const monthlyLimit = quota.limit ?? (this.paymentSettings.monthlyPlanLimit ?? PLAN_DEFAULTS.mensalLimit);
    const providerLabel =
      this.serverAuthProvider === 'apple'
        ? 'Apple Sign-In'
        : this.serverAuthProvider === 'email'
          ? 'E-mail e Senha'
          : 'Google OAuth (+ Drive)';
    const pwa = pwaManager.getSnapshot();
    const statusDotColor = pwa.isInstalled ? '#15803D' : '#DC2626';
    const statusLabel = pwa.isInstalled
      ? 'App instalado neste dispositivo'
      : 'App ainda não instalado';
    const notifStatusText = !pwa.notificationsSupported
      ? 'Não suportadas neste navegador'
      : pwa.notificationPermission === 'denied'
        ? 'Bloqueadas nas definições do navegador'
        : pwa.notificationsEnabled
          ? 'Ativadas'
          : 'Desativadas';

    const planCardHtml =
      this.serverRole === 'admin'
        ? `<div class="rounded-2xl border border-[#BFD9DF] bg-[#EEF6F8] p-5 sm:p-6">
            <div class="text-xs font-semibold text-[#165B68]">Plano Atual</div>
            <div class="mt-1 font-display text-lg font-bold text-[#1D232A]">Administrador · Acesso Total Ilimitado</div>
          </div>`
        : quota.isLifetime
          ? `<div class="rounded-2xl border border-[#C6DFCF] bg-[#F1F8F3] p-5 sm:p-6 space-y-1">
              <div class="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.12em] text-[#14533C]">Plano Atual</div>
              <div class="font-display text-lg font-bold text-[#1D232A]">Plano Vitalício · Plantas Ilimitadas</div>
              <p class="text-xs text-[#2B593F]">Acesso permanente sem mensalidades e sem limite de geração de plantas.</p>
            </div>`
          : `<div class="rounded-2xl border border-[#E7CFAF] bg-[#FFF8EB] p-5 sm:p-6 space-y-3">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="space-y-1">
                  <div class="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9A5A16]">
                    Plano Mensal (${formatKwanza(this.paymentSettings.monthlyPlanPriceKz ?? PLAN_DEFAULTS.mensalPriceKz)})
                  </div>
                  <div class="font-display text-lg font-bold text-[#1D232A]">
                    ${quota.used} de ${monthlyLimit} plantas geradas
                  </div>
                  <p class="text-xs text-[#6B4A1E]">
                    ${this.serverPlanExpiresAt ? `Válido até <strong>${formatShortPlanDate(this.serverPlanExpiresAt)}</strong>${quota.daysRemaining !== null ? ` (${quota.daysRemaining} ${quota.daysRemaining === 1 ? 'dia restante' : 'dias restantes'})` : ''}. ` : ''}
                    ${
                      quota.remaining === 0
                        ? 'Limite deste mês atingido.'
                        : `Ainda pode gerar <strong>${quota.remaining ?? 0}</strong> plantas neste ciclo.`
                    }
                  </p>
                </div>
                <button
                  type="button"
                  data-acc-upgrade-vitalicio
                  class="min-h-[44px] shrink-0 rounded-lg bg-[#9A5A16] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#7D4912] normal-case whitespace-nowrap"
                >
                  Atualizar para Vitalício (+${formatKwanza(Math.max(0, this.paymentSettings.planPriceKz - (this.paymentSettings.monthlyPlanPriceKz ?? PLAN_DEFAULTS.mensalPriceKz)))})
                </button>
              </div>
              <div class="h-2 w-full overflow-hidden rounded-full bg-[#F2DEC0]">
                <div class="h-full bg-[#9A5A16] transition-all" style="width: ${Math.min(100, Math.round((quota.used / Math.max(1, monthlyLimit)) * 100))}%"></div>
              </div>
            </div>`;

    this.accountViewEl.innerHTML = `
      <div class="mx-auto max-w-3xl px-4 py-6 sm:px-5 md:px-10 space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-4 border-b border-[#DED9CF] pb-4">
          <div>
            <p class="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#165B68]">
              Meu Estúdio · Conta
            </p>
            <h1 class="mt-1 font-display text-2xl font-bold text-[#1D232A]">Minha Conta</h1>
          </div>
          <span class="font-mono-tech text-xs font-semibold text-[#14533C]">
            ${this.serverRole === 'admin' ? 'ADMINISTRADOR' : 'CONTA APROVADA'}
          </span>
        </div>

        ${planCardHtml}

        <div class="rounded-2xl border border-[#DED9CF] bg-white p-5 sm:p-6 space-y-4">
          <h2 class="font-display text-base font-bold text-[#1D232A]">Seus Dados</h2>
          <div class="grid gap-3 sm:grid-cols-2 text-xs">
            <div class="rounded-xl border border-[#E5DFD2] bg-[#FAF8F3] p-3.5 space-y-1">
              <div class="text-[#606B76]">Nome completo</div>
              <div class="text-sm font-semibold text-[#1D232A]">${escapeHtml(signedName || '—')}</div>
            </div>
            <div class="rounded-xl border border-[#E5DFD2] bg-[#FAF8F3] p-3.5 space-y-1">
              <div class="text-[#606B76]">Telefone / WhatsApp</div>
              <div class="text-sm font-semibold text-[#1D232A] tabular-nums">${escapeHtml(phone)}</div>
            </div>
            <div class="rounded-xl border border-[#E5DFD2] bg-[#FAF8F3] p-3.5 space-y-1">
              <div class="text-[#606B76]">E-mail</div>
              <div class="text-sm font-medium text-[#1D232A] break-all">${escapeHtml(signedEmail || '—')}</div>
            </div>
            <div class="rounded-xl border border-[#E5DFD2] bg-[#FAF8F3] p-3.5 space-y-1">
              <div class="text-[#606B76]">Autenticação</div>
              <div class="font-mono-tech text-xs font-semibold text-[#165B68]">
                ${providerLabel}
              </div>
            </div>
          </div>
          <div class="pt-2">
            <button
              type="button"
              data-acc-signout
              class="min-h-[40px] rounded-lg border border-[#D4CFC4] bg-white px-4 py-2 text-xs font-semibold text-[#B93B32] hover:bg-[#FDF2F2] normal-case"
            >
              Sair desta conta
            </button>
          </div>
        </div>

        <div data-pwa-install-card class="rounded-2xl border border-[#DED9CF] bg-white p-5 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="space-y-1">
              <h2 class="font-display text-base font-bold text-[#1D232A]">Instalar App (Habita Studio)</h2>
              <p class="text-xs text-[#5A6570]">
                Adicione o Habita Studio ao ecrã inicial para abrir mais rápido, em ecrã inteiro.
              </p>
            </div>
            <div class="flex items-center gap-2 text-xs font-semibold ${pwa.isInstalled ? 'text-[#15803D]' : 'text-[#DC2626]'}">
              <span class="inline-block h-2.5 w-2.5 rounded-full shrink-0" style="background-color: ${statusDotColor};"></span>
              <span>${statusLabel}</span>
            </div>
          </div>

          ${
            pwa.canPromptInstall && !pwa.isInstalled
              ? `<button
                  type="button"
                  data-pwa-prompt-install
                  class="min-h-[44px] w-full sm:w-auto rounded-lg bg-[#165B68] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case"
                >
                  Instalar App Agora
                </button>`
              : ''
          }

          <div class="space-y-3 rounded-xl border border-[#E5DFD2] bg-[#FAF8F3] p-4">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-semibold text-[#2E3740]">Instruções de instalação</span>
              <div class="flex items-center gap-1 rounded-lg bg-[#EAE5DA] p-1">
                <button
                  type="button"
                  data-pwa-guide-tab="android"
                  class="${
                    this.pwaGuideTab === 'android'
                      ? 'min-h-[30px] rounded-md bg-white px-3 py-1 text-[11px] font-semibold text-[#1D232A] normal-case'
                      : 'min-h-[30px] rounded-md px-3 py-1 text-[11px] font-medium text-[#5A6570] normal-case'
                  }"
                >
                  Android
                </button>
                <button
                  type="button"
                  data-pwa-guide-tab="ios"
                  class="${
                    this.pwaGuideTab === 'ios'
                      ? 'min-h-[30px] rounded-md bg-white px-3 py-1 text-[11px] font-semibold text-[#1D232A] normal-case'
                      : 'min-h-[30px] rounded-md px-3 py-1 text-[11px] font-medium text-[#5A6570] normal-case'
                  }"
                >
                  iPhone / iOS
                </button>
              </div>
            </div>

            ${
              this.pwaGuideTab === 'android'
                ? `<ol class="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[#3E4954]">
                    <li>Abra esta página no navegador <strong>Chrome</strong>.</li>
                    <li>Toque no menu <strong>⋮</strong> (três pontos no canto superior direito).</li>
                    <li>Escolha <strong>Instalar aplicação</strong> ou <strong>Adicionar ao ecrã inicial</strong>.</li>
                    <li>Confirme em <strong>Instalar</strong> e o ícone aparecerá junto às suas aplicações.</li>
                  </ol>`
                : `<ol class="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[#3E4954]">
                    <li>Abra esta página no navegador <strong>Safari</strong>.</li>
                    <li>Toque no botão <strong>Partilhar</strong> (quadrado com seta para cima).</li>
                    <li>Deslize para baixo e toque em <strong>Adicionar ao ecrã inicial</strong>.</li>
                    <li>Toque em <strong>Adicionar</strong> no canto superior direito.</li>
                  </ol>`
            }

            ${
              !pwa.isInstalled
                ? `<div class="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5DFD2]">
                    <span class="text-[11px] text-[#606B76]">Já adicionou manualmente pelo Safari ou Chrome?</span>
                    <button
                      type="button"
                      data-pwa-manual-confirm
                      class="min-h-[34px] rounded-lg border border-[#165B68] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#165B68] hover:bg-[#EEF6F8] normal-case"
                    >
                      Já adicionei ao ecrã inicial
                    </button>
                  </div>`
                : ''
            }
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAE5DA] pt-4">
            <div class="space-y-0.5 min-w-0">
              <div class="text-xs font-semibold text-[#1D232A]">Notificações de atualização</div>
              <div class="text-[11px] text-[#606B76]">
                Estado: <strong class="${pwa.notificationsEnabled ? 'text-[#15803D]' : 'text-[#5A6570]'}">${notifStatusText}</strong>
                · Avisos discretos quando sair uma nova versão.
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              ${
                pwa.notificationsSupported && pwa.notificationPermission !== 'denied'
                  ? `<button
                      type="button"
                      data-pwa-toggle-notif
                      class="min-h-[36px] rounded-lg border border-[#D4CFC4] ${
                        pwa.notificationsEnabled
                          ? 'bg-[#EEF6F8] border-[#165B68] text-[#165B68]'
                          : 'bg-white text-[#1D232A] hover:bg-[#F5F2EB]'
                      } px-3.5 py-1.5 text-xs font-semibold normal-case whitespace-nowrap"
                    >
                      ${pwa.notificationsEnabled ? 'Desativar' : 'Ativar'}
                    </button>`
                  : ''
              }
              <button
                type="button"
                data-pwa-check-update
                class="min-h-[36px] rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[#165B68] hover:bg-[#EEF6F8] normal-case whitespace-nowrap"
              >
                Procurar atualização
              </button>
            </div>
          </div>
        </div>

        <div class="rounded-2xl border border-[#DED9CF] bg-white p-5 sm:p-6 space-y-4">
          <div>
            <h2 class="font-display text-base font-bold text-[#1D232A]">Segurança e Senha</h2>
            <p class="mt-1 text-xs leading-relaxed text-[#5A6570]">
              Por segurança, senhas são gravadas de forma criptografada — nunca ficam visíveis em texto puro depois de salvas.
            </p>
          </div>
          ${
            this.serverAuthProvider === 'email'
              ? `<form data-change-password-form class="space-y-3">
                  <div class="grid gap-3 sm:grid-cols-2">
                    <div class="sm:col-span-2">
                      <label for="acc-curr-pass" class="block text-xs font-semibold text-[#2E3740]">Senha atual</label>
                      <div class="relative mt-1">
                        <input id="acc-curr-pass" name="currentPassword" type="password" required autocomplete="current-password" placeholder="Digite sua senha atual" class="min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] py-2 pl-3 pr-11 text-sm text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none" />
                        <button type="button" data-eye-toggle="acc-curr-pass" aria-label="Mostrar senha" aria-pressed="false" class="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-md text-[#5A6570] hover:bg-[#EAE5DA] hover:text-[#1D232A]">
                          <svg viewBox="0 0 24 24" class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                        </button>
                      </div>
                    </div>
                    <div>
                      <label for="acc-new-pass" class="block text-xs font-semibold text-[#2E3740]">Nova senha</label>
                      <div class="relative mt-1">
                        <input id="acc-new-pass" name="newPassword" type="password" minlength="6" required autocomplete="new-password" placeholder="Mín. 6 caracteres" class="min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] py-2 pl-3 pr-11 text-sm text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none" />
                        <button type="button" data-eye-toggle="acc-new-pass" aria-label="Mostrar senha" aria-pressed="false" class="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-md text-[#5A6570] hover:bg-[#EAE5DA] hover:text-[#1D232A]">
                          <svg viewBox="0 0 24 24" class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                        </button>
                      </div>
                    </div>
                    <div>
                      <label for="acc-confirm-pass" class="block text-xs font-semibold text-[#2E3740]">Confirmar nova senha</label>
                      <div class="relative mt-1">
                        <input id="acc-confirm-pass" name="confirmPassword" type="password" minlength="6" required autocomplete="new-password" placeholder="Repita a nova senha" class="min-h-[44px] w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] py-2 pl-3 pr-11 text-sm text-[#1D232A] focus:border-[#165B68] focus:bg-white focus:outline-none" />
                        <button type="button" data-eye-toggle="acc-confirm-pass" aria-label="Mostrar senha" aria-pressed="false" class="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-md text-[#5A6570] hover:bg-[#EAE5DA] hover:text-[#1D232A]">
                          <svg viewBox="0 0 24 24" class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                        </button>
                      </div>
                    </div>
                  </div>
                  <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span class="text-[11px] text-[#606B76]">Altere sua senha sempre que desejar com segurança.</span>
                    <button type="submit" data-change-pass-btn class="min-h-[42px] rounded-lg bg-[#165B68] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case whitespace-nowrap">
                      Alterar Senha
                    </button>
                  </div>
                </form>`
              : `<div class="rounded-xl border border-[#E5DFD2] bg-[#FAF8F3] p-3.5 text-xs text-[#4E5A65]">
                  Sua conta utiliza <strong>${this.serverAuthProvider === 'apple' ? 'Iniciar com Apple' : 'Login com Google'}</strong>. A senha e a verificação em duas etapas são gerenciadas diretamente na sua conta ${this.serverAuthProvider === 'apple' ? 'Apple' : 'Google'}.
                </div>`
          }
        </div>
      </div>
    `;

    // PWA Install & Notification bindings
    this.accountViewEl.querySelectorAll<HTMLButtonElement>('[data-pwa-guide-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.pwaGuideTab;
        if (next === 'android' || next === 'ios') {
          this.pwaGuideTab = next;
          this.renderAccountView();
        }
      });
    });

    this.accountViewEl.querySelector('[data-pwa-prompt-install]')?.addEventListener('click', async () => {
      const outcome = await pwaManager.promptInstall();
      if (outcome === 'accepted') {
        this.showToast('Habita Studio instalado! A bolinha ficará verde.');
      } else if (outcome === 'unavailable') {
        this.showToast('Siga as instruções abaixo para instalar no seu dispositivo.');
      }
    });

    this.accountViewEl.querySelector('[data-pwa-manual-confirm]')?.addEventListener('click', () => {
      pwaManager.markManualInstalled();
      this.showToast('Instalação confirmada neste dispositivo.');
    });

    this.accountViewEl.querySelector('[data-pwa-toggle-notif]')?.addEventListener('click', async () => {
      if (pwaManager.getSnapshot().notificationsEnabled) {
        pwaManager.disableUpdateNotifications();
        this.showToast('Notificações de atualização desativadas.');
      } else {
        const result = await pwaManager.enableUpdateNotifications();
        if (result === 'granted') {
          this.showToast('Notificações de atualização ativadas!');
        } else if (result === 'denied') {
          this.showToast('Permissão bloqueada. Ative nas definições do navegador.');
        } else {
          this.showToast('Este navegador não suporta notificações.');
        }
      }
    });

    this.accountViewEl.querySelector('[data-pwa-check-update]')?.addEventListener('click', async () => {
      await pwaManager.checkForUpdate();
      if (pwaManager.getSnapshot().updateReady) {
        this.pwaUpdateBannerDismissed = false;
        this.renderPwaBanners();
        this.showToast('Nova atualização pronta! Toque em "Atualizar agora".');
      } else {
        this.showToast('Já está a utilizar a versão mais recente.');
      }
    });

    const eyeOpenSvg = `<svg viewBox="0 0 24 24" class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`;
    const eyeOffSvg = `<svg viewBox="0 0 24 24" class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.52 13.52 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>`;

    this.accountViewEl.querySelectorAll<HTMLButtonElement>('[data-eye-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.dataset.eyeToggle ?? '';
        const inp = this.accountViewEl.querySelector(`#${targetId}`) as HTMLInputElement | null;
        if (!inp) return;
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        btn.innerHTML = show ? eyeOffSvg : eyeOpenSvg;
        btn.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
        btn.setAttribute('aria-pressed', String(show));
      });
    });

    this.accountViewEl.querySelector('[data-acc-upgrade-vitalicio]')?.addEventListener('click', () => {
      this.openUpgradeToVitalicio();
    });

    const changeForm = this.accountViewEl.querySelector('[data-change-password-form]') as HTMLFormElement | null;
    changeForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const currInp = changeForm.querySelector('#acc-curr-pass') as HTMLInputElement | null;
      const newInp = changeForm.querySelector('#acc-new-pass') as HTMLInputElement | null;
      const confirmInp = changeForm.querySelector('#acc-confirm-pass') as HTMLInputElement | null;
      const submitBtn = changeForm.querySelector('[data-change-pass-btn]') as HTMLButtonElement | null;
      const currPass = currInp?.value ?? '';
      const nextPass = newInp?.value ?? '';
      const confirmPass = confirmInp?.value ?? '';

      if (nextPass.length < 6) {
        this.showToast('A nova senha deve ter pelo menos 6 caracteres.');
        return;
      }
      if (nextPass !== confirmPass) {
        this.showToast('As novas senhas não coincidem.');
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      await withProcessing('A atualizar senha...', async () => {
        try {
          const { changeCurrentUserPassword, formatAuthError } = await this.getFirebaseLib();
          try {
            await changeCurrentUserPassword(currPass, nextPass);
            changeForm.reset();
            this.showToast('Senha atualizada com sucesso!');
          } catch (err) {
            this.showToast(formatAuthError(err, 'E-mail'));
          }
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    });

    this.accountViewEl.querySelector('[data-acc-signout]')?.addEventListener('click', () => {
      void this.handleSignOut();
    });
  }
}
