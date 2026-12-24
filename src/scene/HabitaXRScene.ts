import * as THREE from 'three';
import * as xb from 'xrblocks';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { FloorPlanSpec } from '../logic/floorplan.ts';
import { FLOORPLAN_PRESETS, getFloorRooms } from '../logic/floorplan.ts';
import {
  createProceduralTexturePack,
  disposeObject3D,
  type ProceduralTexturePack,
} from './textures.ts';
import { buildArchitecturalMaquette, type MaquetteHandles } from './maquetteBuilder.ts';

import {
  normalizeBackgroundPreset,
  resolveStudioBackdropState,
  type BackgroundPreset,
  type LightingPreset,
} from '../logic/studioBackdrop.ts';

export type { BackgroundPreset, LightingPreset };
export type MaquetteViewMode = 'exterior' | 'interior' | 'top' | 'walk';

const BG_STORAGE_KEY = 'habita_bg_preset';

function readStoredBackgroundPreset(): BackgroundPreset {
  try {
    return normalizeBackgroundPreset(window.localStorage.getItem(BG_STORAGE_KEY));
  } catch {
    return 'padrao';
  }
}

export class HabitaXRScene extends xb.Script {
  private stageGroup = new THREE.Group();
  private maquetteHandles: MaquetteHandles | null = null;
  private textures!: ProceduralTexturePack;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private studioBackdropMaterial: THREE.MeshBasicMaterial | null = null;
  private studioBackdropMesh: THREE.Mesh | null = null;

  private spatialCard!: xb.UICard;
  private spatialStatusText!: xb.UIText;

  private lightingPreset: LightingPreset = 'manha';
  private backgroundPreset: BackgroundPreset = readStoredBackgroundPreset();
  private currentFloorPlan: FloorPlanSpec = FLOORPLAN_PRESETS.casa_terrea;

  private autoRotate = true;
  private roofCutaway = false;
  private viewMode: MaquetteViewMode = 'exterior';
  private activeFloorIndex = 0;
  private showRoomDimensions = false;

  // Orbital view state (exterior / interior / top)
  private targetYaw = -0.58;
  private currentYaw = -0.58;
  private targetPitch = 0.24;
  private currentPitch = 0.24;
  private targetScale = 1.05;
  private currentScale = 1.05;
  private targetPanX = 0;
  private targetPanZ = 0;
  private currentPanX = 0;
  private currentPanZ = 0;

  // First-person walkthrough state (walk)
  private walkRoomId: string | null = null;
  private targetWalkX = 0;
  private currentWalkX = 0;
  private targetWalkZ = 0;
  private currentWalkZ = 0;
  private targetWalkYaw = 0;
  private currentWalkYaw = 0;
  private targetWalkPitch = 0.04;
  private currentWalkPitch = 0.04;
  private joystickX = 0;
  private joystickY = 0;
  private pressedKeys = new Set<string>();
  private onWalkRoomChanged?: (roomId: string | null) => void;
  private lastPoseEmitTime = 0;

  private elapsed = 0;
  private isSoftwareGl = false;
  private sceneVisible = false;
  private initialized = false;

  private isPointerDragging = false;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lastPinchDist = 0;
  private lastMidX = 0;
  private lastMidY = 0;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private pointerMovedDist = 0;
  private lastTapTime = 0;
  private lastTapX = 0;
  private lastTapY = 0;
  private isRightOrShiftPan = false;

  private boundPointerDown!: (e: PointerEvent) => void;
  private boundPointerMove!: (e: PointerEvent) => void;
  private boundPointerUp!: (e: PointerEvent) => void;
  private boundContextMenu!: (e: MouseEvent) => void;
  private boundWheel!: (e: WheelEvent) => void;
  private boundKeyDown!: (e: KeyboardEvent) => void;
  private boundKeyUp!: (e: KeyboardEvent) => void;

  init() {
    const renderer = xb.core.renderer;
    const scene = xb.core.scene;
    let maxAniso = 4;

    if (renderer instanceof THREE.WebGLRenderer) {
      try {
        const gl = renderer.getContext();
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        this.isSoftwareGl = false;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.96;
      renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = !this.isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const pmrem = new THREE.PMREMGenerator(renderer);
      this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = this.envRenderTarget.texture;
      pmrem.dispose();

      maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    }
    this.textures = createProceduralTexturePack(maxAniso);

    this.hemiLight = new THREE.HemisphereLight(0xdce9f5, 0x62574b, 0.92);
    this.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffedd4, 2.15);
    this.keyLight.position.set(2.4, 3.8, 2.2);
    this.keyLight.castShadow = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.keyLight.shadow.mapSize.set(1024, 1024);
      this.keyLight.shadow.camera.near = 0.5;
      this.keyLight.shadow.camera.far = 12;
      this.keyLight.shadow.camera.left = -1.6;
      this.keyLight.shadow.camera.right = 1.6;
      this.keyLight.shadow.camera.top = 1.6;
      this.keyLight.shadow.camera.bottom = -1.6;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }
    this.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x9bc0de, 0.68);
    this.rimLight.position.set(-2.2, 1.8, -2.0);
    this.add(this.rimLight);

    this.stageGroup.position.set(0, xb.user.height - 0.52, -Math.max(1.38, xb.user.objectDistance));
    this.stageGroup.rotation.x = 0.22;
    this.stageGroup.rotation.y = this.currentYaw;
    (this.stageGroup as THREE.Object3D & { xb?: Record<string, unknown> }).xb = {
      manipulation: false,
    };
    this.add(this.stageGroup);

    const backdropGeo = new THREE.SphereGeometry(24, 24, 16);
    this.studioBackdropMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
      toneMapped: false,
    });
    this.studioBackdropMesh = new THREE.Mesh(backdropGeo, this.studioBackdropMaterial);
    this.studioBackdropMesh.name = 'StudioBackdropSphere';
    this.studioBackdropMesh.renderOrder = -1000;
    this.studioBackdropMesh.frustumCulled = false;
    this.studioBackdropMesh.visible = false;
    (this.studioBackdropMesh as THREE.Object3D & { xb?: Record<string, unknown> }).xb = {
      pointerEvents: 'none',
      interactionEnabled: false,
    };
    this.add(this.studioBackdropMesh);

    this.initialized = true;
    this.rebuildMaquette(this.currentFloorPlan);
    this.applyLighting();
    this.buildSpatialCard();
    this.disableSimulatorControls();
    this.bindDesktopControls();
    this.stageGroup.visible = this.sceneVisible;
    if (this.spatialCard) {
      this.spatialCard.visible = this.sceneVisible && Boolean(xb.core?.renderer?.xr?.isPresenting);
    }
    this.syncBackgroundEnvironment();
  }

  private disableSimulatorControls() {
    const sim = xb.core?.simulator as
      | {
          controls?: {
            setEnabled?: (enabled: boolean) => void;
            disconnect?: () => void;
            enabled?: boolean;
          };
        }
      | undefined;
    if (sim?.controls) {
      sim.controls.setEnabled?.(false);
      sim.controls.disconnect?.();
      if ('enabled' in sim.controls) {
        sim.controls.enabled = false;
      }
    }
    const canvas = xb.core?.renderer?.domElement;
    if (canvas) {
      canvas.style.touchAction = 'none';
      canvas.style.userSelect = 'none';
      canvas.style.setProperty('-webkit-user-select', 'none');
      canvas.style.setProperty('-webkit-touch-callout', 'none');
    }
  }

  public override onSimulatorStarted() {
    this.disableSimulatorControls();
    this.syncBackgroundEnvironment();
  }

  public setSceneVisible(visible: boolean) {
    this.sceneVisible = visible;
    this.stageGroup.visible = visible;
    if (visible) {
      this.disableSimulatorControls();
    } else {
      this.activePointers.clear();
      this.isPointerDragging = false;
    }
    if (this.spatialCard) {
      this.spatialCard.visible = visible && Boolean(xb.core?.renderer?.xr?.isPresenting);
    }
    this.syncBackgroundEnvironment();
  }

  private buildSpatialCard() {
    this.spatialStatusText = new xb.UIText({
      text: 'Maquete 3D · Dia Claro',
      style: { fontSize: 18, color: '#D7E5EA' },
    });

    this.spatialCard = new xb.UICard({
      size: { width: 0.42, height: 'auto' },
      manipulation: true,
      edge: true,
      style: {
        flexDirection: 'column',
        gap: 10,
        padding: 18,
        backgroundColor: '#1E242B',
        borderRadius: 20,
      },
      children: [
        new xb.UIText({
          text: 'HABITA STUDIO XR',
          style: { fontSize: 22, color: '#FFFFFF' },
        }),
        this.spatialStatusText,
        new xb.UIButton({
          label: 'Ver por dentro',
          style: { backgroundColor: '#2B3540', color: '#FFFFFF', borderRadius: 10 },
          onClick: () => this.toggleRoofCutaway(),
        }),
        new xb.UIButton({
          label: 'Ver de cima',
          style: { backgroundColor: '#2B3540', color: '#FFFFFF', borderRadius: 10 },
          onClick: () => this.setCameraView('top'),
        }),
        new xb.UIButton({
          label: 'Girar / Pausar',
          style: { backgroundColor: '#2B3540', color: '#FFFFFF', borderRadius: 10 },
          onClick: () => this.toggleAutoRotate(),
        }),
        new xb.UIButton({
          label: 'Trocar Luz',
          style: { backgroundColor: '#165B68', color: '#FFFFFF', borderRadius: 10 },
          onClick: () => {
            const order: LightingPreset[] = ['manha', 'por_do_sol', 'noite'];
            const next = order[(order.indexOf(this.lightingPreset) + 1) % order.length];
            this.setLightingPreset(next);
          },
        }),
      ],
    });
    this.spatialCard.position.set(
      0.86,
      xb.user.height - 0.22,
      -Math.max(1.45, xb.user.objectDistance),
    );
    this.spatialCard.rotation.y = -0.35;
    this.add(this.spatialCard);
  }

  private applyScreenPan(dx: number, dy: number) {
    const panScale = 0.0022 / Math.max(0.55, this.currentScale);
    const cos = Math.cos(this.currentYaw);
    const sin = Math.sin(this.currentYaw);
    const deltaLocalX = (dx * cos - dy * sin) * panScale;
    const deltaLocalZ = (dx * sin + dy * cos) * panScale;
    this.targetPanX = THREE.MathUtils.clamp(this.targetPanX + deltaLocalX, -0.65, 0.65);
    this.targetPanZ = THREE.MathUtils.clamp(this.targetPanZ + deltaLocalZ, -0.65, 0.65);
  }

  private bindDesktopControls() {
    const canvas = xb.core.renderer.domElement;
    if (!canvas) return;
    canvas.style.touchAction = 'none';
    canvas.style.userSelect = 'none';
    canvas.style.setProperty('-webkit-user-select', 'none');
    canvas.style.setProperty('-webkit-touch-callout', 'none');
    canvas.style.cursor = 'grab';

    const getTwoPointers = () => {
      const vals = Array.from(this.activePointers.values());
      return vals.length >= 2 ? ([vals[0], vals[1]] as const) : null;
    };

    this.boundContextMenu = (e: MouseEvent) => {
      if (this.sceneVisible) e.preventDefault();
    };

    this.boundPointerDown = (e: PointerEvent) => {
      if (!this.sceneVisible || e.target !== canvas) return;
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2 && e.button !== 1) return;
      e.preventDefault();
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore pointer capture errors on synthetic events
      }

      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.isPointerDragging = true;
      this.autoRotate = false;
      canvas.style.cursor = 'grabbing';

      if (this.activePointers.size === 1) {
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.pointerDownX = e.clientX;
        this.pointerDownY = e.clientY;
        this.pointerMovedDist = 0;
        this.lastPinchDist = 0;
        this.isRightOrShiftPan =
          e.pointerType === 'mouse' && (e.button === 2 || e.button === 1 || e.shiftKey);
      } else if (this.activePointers.size === 2) {
        const pair = getTwoPointers();
        if (pair) {
          this.lastPinchDist = Math.hypot(pair[1].x - pair[0].x, pair[1].y - pair[0].y);
          this.lastMidX = (pair[0].x + pair[1].x) * 0.5;
          this.lastMidY = (pair[0].y + pair[1].y) * 0.5;
          this.pointerMovedDist = 999; // prevent double-tap trigger after multi-touch
        }
      }
    };

    this.boundPointerMove = (e: PointerEvent) => {
      if (!this.sceneVisible || !this.activePointers.has(e.pointerId)) return;
      e.preventDefault();
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size >= 2) {
        const pair = getTwoPointers();
        if (!pair) return;
        const dist = Math.hypot(pair[1].x - pair[0].x, pair[1].y - pair[0].y);
        const midX = (pair[0].x + pair[1].x) * 0.5;
        const midY = (pair[0].y + pair[1].y) * 0.5;

        if (this.lastPinchDist > 8 && dist > 8) {
          if (this.viewMode === 'walk') {
            const pinchDelta = dist - this.lastPinchDist;
            if (Math.abs(pinchDelta) > 0.5) {
              this.applyWalkMovement(0, pinchDelta > 0 ? 1 : -1, Math.min(0.45, Math.abs(pinchDelta) * 0.012));
            }
          } else {
            const bounds = this.getViewBounds();
            const ratio = dist / this.lastPinchDist;
            this.targetScale = THREE.MathUtils.clamp(
              this.targetScale * ratio,
              bounds.minScale,
              bounds.maxScale,
            );
            this.applyScreenPan(midX - this.lastMidX, midY - this.lastMidY);
          }
        }
        this.lastPinchDist = dist;
        this.lastMidX = midX;
        this.lastMidY = midY;
        return;
      }

      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.pointerMovedDist += Math.hypot(dx, dy);

      const touchBoost = e.pointerType === 'touch' ? 1.28 : 1.0;

      if (this.viewMode === 'walk') {
        // Street-view style drag to look 360° horizontally and tilt smoothly up/down
        this.targetWalkYaw += dx * 0.0068 * touchBoost;
        this.targetWalkPitch = THREE.MathUtils.clamp(
          this.targetWalkPitch - dy * 0.0046 * touchBoost,
          -0.42,
          0.48,
        );
        return;
      }

      if (this.isRightOrShiftPan) {
        this.applyScreenPan(dx, dy);
        return;
      }

      this.targetYaw += dx * 0.0085 * touchBoost;
      const bounds = this.getViewBounds();
      this.targetPitch = THREE.MathUtils.clamp(
        this.targetPitch + dy * 0.0056 * touchBoost,
        bounds.minPitch,
        bounds.maxPitch,
      );
    };

    this.boundPointerUp = (e: PointerEvent) => {
      if (!this.activePointers.has(e.pointerId)) return;
      const wasSingle = this.activePointers.size === 1;
      this.activePointers.delete(e.pointerId);
      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }

      if (this.activePointers.size === 1) {
        // Smooth handoff from 2 fingers down to 1 finger without jumping
        const remaining = Array.from(this.activePointers.values())[0];
        this.lastPointerX = remaining.x;
        this.lastPointerY = remaining.y;
        this.lastPinchDist = 0;
        this.isRightOrShiftPan = false;
        return;
      }

      if (this.activePointers.size === 0) {
        this.isPointerDragging = false;
        this.lastPinchDist = 0;
        this.isRightOrShiftPan = false;
        canvas.style.cursor = 'grab';

        // Double-tap / double-click on canvas in orbit mode recenters the maquette
        if (
          wasSingle &&
          e.type === 'pointerup' &&
          this.viewMode !== 'walk' &&
          this.pointerMovedDist < 14
        ) {
          const now = performance.now();
          const tapDist = Math.hypot(
            this.pointerDownX - this.lastTapX,
            this.pointerDownY - this.lastTapY,
          );
          if (now - this.lastTapTime < 320 && tapDist < 34) {
            this.resetFraming();
            this.lastTapTime = 0;
          } else {
            this.lastTapTime = now;
            this.lastTapX = this.pointerDownX;
            this.lastTapY = this.pointerDownY;
          }
        }
      }
    };

    this.boundWheel = (e: WheelEvent) => {
      if (!this.sceneVisible || e.target !== canvas) return;
      e.preventDefault();
      if (this.viewMode === 'walk') {
        this.walkStep(0, e.deltaY < 0 ? 1 : -1);
        return;
      }
      const bounds = this.getViewBounds();
      this.targetScale = THREE.MathUtils.clamp(
        this.targetScale - e.deltaY * 0.0012,
        bounds.minScale,
        bounds.maxScale,
      );
    };

    this.boundKeyDown = (e: KeyboardEvent) => {
      if (!this.sceneVisible || typeof e.key !== 'string') return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (this.viewMode === 'walk') {
        if (k === 'w' || k === 'a' || k === 's' || k === 'd' || e.key.startsWith('Arrow')) {
          this.pressedKeys.add(
            k === 'arrowup'
              ? 'w'
              : k === 'arrowdown'
                ? 's'
                : k === 'arrowleft'
                  ? 'a'
                  : k === 'arrowright'
                    ? 'd'
                    : k,
          );
          return;
        }
      }
      if (e.key === 'ArrowLeft') {
        this.autoRotate = false;
        this.targetYaw -= 0.2;
      } else if (e.key === 'ArrowRight') {
        this.autoRotate = false;
        this.targetYaw += 0.2;
      } else if (e.key === 'r' || e.key === 'R') {
        this.autoRotate = !this.autoRotate;
      } else if (e.key === '+' || e.key === '=') {
        this.zoomBy(0.32);
      } else if (e.key === '-' || e.key === '_') {
        this.zoomBy(-0.28);
      }
    };

    this.boundKeyUp = (e: KeyboardEvent) => {
      if (typeof e.key !== 'string') return;
      const k = e.key.toLowerCase();
      const mapped =
        k === 'arrowup'
          ? 'w'
          : k === 'arrowdown'
            ? 's'
            : k === 'arrowleft'
              ? 'a'
              : k === 'arrowright'
                ? 'd'
                : k;
      this.pressedKeys.delete(mapped);
    };

    canvas.addEventListener('pointerdown', this.boundPointerDown, { passive: false });
    canvas.addEventListener('contextmenu', this.boundContextMenu);
    canvas.addEventListener('wheel', this.boundWheel, { passive: false });
    window.addEventListener('pointermove', this.boundPointerMove, { passive: false });
    window.addEventListener('pointerup', this.boundPointerUp);
    window.addEventListener('pointercancel', this.boundPointerUp);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
  }

  public setWalkRoomChangedListener(cb: (roomId: string | null) => void) {
    this.onWalkRoomChanged = cb;
  }

  public setWalkInput(moveX: number, moveY: number) {
    this.joystickX = THREE.MathUtils.clamp(moveX, -1, 1);
    this.joystickY = THREE.MathUtils.clamp(moveY, -1, 1);
  }

  public getActiveFloor(): number {
    return this.activeFloorIndex;
  }

  public getFloorCount(): number {
    return Math.max(1, this.currentFloorPlan.stories || 1);
  }

  public setActiveFloor(floorIndex: number) {
    const maxIdx = Math.max(0, (this.currentFloorPlan.stories || 1) - 1);
    this.activeFloorIndex = THREE.MathUtils.clamp(Math.round(floorIndex), 0, maxIdx);
    if (this.viewMode === 'walk') {
      const floorRooms = getFloorRooms(this.currentFloorPlan, this.activeFloorIndex);
      const targetRoom =
        floorRooms.find((r) => r.kind === 'bedroom' || r.kind === 'living') ?? floorRooms[0];
      if (targetRoom) {
        this.focusRoom(targetRoom.id);
      }
    }
    this.updateSpatialLabel();
  }

  public isShowingRoomDimensions(): boolean {
    return this.showRoomDimensions;
  }

  public setShowRoomDimensions(show: boolean) {
    this.showRoomDimensions = show;
    this.updateSpatialLabel();
  }

  public setLightingPreset(preset: LightingPreset) {
    this.lightingPreset = preset;
    this.applyLighting();
    this.updateSpatialLabel();
  }

  public getBackgroundPreset(): BackgroundPreset {
    return this.backgroundPreset;
  }

  public setBackgroundPreset(preset: BackgroundPreset) {
    this.backgroundPreset = preset;
    try {
      window.localStorage.setItem(BG_STORAGE_KEY, preset);
    } catch {
      // Ignore storage unavailability
    }
    if (this.hemiLight && xb.core?.scene) {
      this.applyLighting();
    }
  }

  public toggleAutoRotate(): boolean {
    this.autoRotate = !this.autoRotate;
    return this.autoRotate;
  }

  public toggleRoofCutaway(): boolean {
    this.roofCutaway = !this.roofCutaway;
    this.viewMode = this.roofCutaway ? 'interior' : 'exterior';
    return this.roofCutaway;
  }

  public setCameraView(mode: MaquetteViewMode) {
    const prevMode = this.viewMode;
    this.viewMode = mode;
    this.autoRotate = false;
    this.joystickX = 0;
    this.joystickY = 0;
    this.pressedKeys.clear();

    if (mode === 'exterior') {
      this.roofCutaway = false;
      this.targetPitch = 0.24;
      this.targetScale = 1.05;
      this.targetPanX = 0;
      this.targetPanZ = 0;
      this.walkRoomId = null;
      this.onWalkRoomChanged?.(null);
    } else if (mode === 'interior') {
      this.roofCutaway = true;
      this.targetPitch = 0.56;
      this.targetScale = 1.2;
      this.targetPanX = 0;
      this.targetPanZ = 0;
      if (prevMode === 'exterior') {
        this.activeFloorIndex = 0;
      }
    } else if (mode === 'walk') {
      this.roofCutaway = true;
      this.activeFloorIndex = Math.min(this.activeFloorIndex, Math.max(0, (this.currentFloorPlan.stories || 1) - 1));
      const floorRooms = getFloorRooms(this.currentFloorPlan, this.activeFloorIndex);
      const firstRoom =
        floorRooms.find((r) => r.kind === 'living' || r.kind === 'bedroom') ??
        floorRooms[0];
      if (firstRoom) {
        this.focusRoom(firstRoom.id);
      } else {
        this.targetWalkX = 0;
        this.targetWalkZ = 0;
        this.targetWalkYaw = 0;
        this.targetWalkPitch = 0.04;
      }
    } else {
      // Top-down straight down into the open floor (roof completely hidden!)
      this.roofCutaway = true;
      this.targetPitch = 1.28;
      this.targetScale = 1.15;
      this.targetPanX = 0;
      this.targetPanZ = 0;
      if (prevMode === 'exterior') {
        this.activeFloorIndex = 0;
      }
    }
    this.applyLighting();
    this.updateSpatialLabel();
  }

  public focusRoom(roomId: string) {
    const activeFloorRooms = getFloorRooms(this.currentFloorPlan, this.activeFloorIndex);
    let room = activeFloorRooms.find((r) => r.id === roomId);
    if (!room) {
      room = this.currentFloorPlan.rooms.find((r) => r.id === roomId);
      if (!room) return;
      this.activeFloorIndex = 0;
    }
    this.walkRoomId = room.id;
    this.viewMode = 'walk';
    this.roofCutaway = true;
    this.autoRotate = false;

    const scale = this.maquetteHandles?.scale ?? 1.12 / Math.max(this.currentFloorPlan.plotWidth, this.currentFloorPlan.plotDepth);
    const lx = (room.x + room.width / 2 - this.currentFloorPlan.plotWidth / 2) * scale;
    const lz = (room.z + room.depth / 2 - this.currentFloorPlan.plotDepth / 2) * scale;
    this.targetWalkX = lx;
    this.targetWalkZ = lz;

    // Face slightly toward the center of the house so the user always sees walls & furniture first
    const toCenterX = -lx;
    const toCenterZ = -lz;
    if (Math.hypot(toCenterX, toCenterZ) > 0.04) {
      // Local forward is (sin(yaw), -cos(yaw))
      this.targetWalkYaw = Math.atan2(toCenterX, -toCenterZ);
    } else {
      this.targetWalkYaw = 0;
    }
    this.targetWalkPitch = 0.06;
    this.onWalkRoomChanged?.(room.id);
    this.applyLighting();
  }

  public getActiveWalkRoomId(): string | null {
    return this.walkRoomId;
  }

  public getWalkPose(): {
    xMeters: number;
    zMeters: number;
    yaw: number;
    floorIndex: number;
    roomId: string | null;
  } {
    const scale =
      this.maquetteHandles?.scale ??
      1.12 / Math.max(this.currentFloorPlan.plotWidth, this.currentFloorPlan.plotDepth);
    return {
      xMeters: this.targetWalkX / scale + this.currentFloorPlan.plotWidth / 2,
      zMeters: this.targetWalkZ / scale + this.currentFloorPlan.plotDepth / 2,
      yaw: this.targetWalkYaw,
      floorIndex: this.activeFloorIndex,
      roomId: this.walkRoomId,
    };
  }

  private getViewBounds(): {
    minPitch: number;
    maxPitch: number;
    minScale: number;
    maxScale: number;
  } {
    if (this.viewMode === 'walk') {
      return { minPitch: -0.42, maxPitch: 0.48, minScale: 3.5, maxScale: 8.5 };
    }
    if (this.viewMode === 'top') {
      return { minPitch: 0.92, maxPitch: 1.44, minScale: 0.65, maxScale: 2.8 };
    }
    if (this.viewMode === 'interior') {
      return { minPitch: 0.28, maxPitch: 1.28, minScale: 0.65, maxScale: 3.0 };
    }
    return { minPitch: 0.14, maxPitch: 1.05, minScale: 0.58, maxScale: 2.8 };
  }

  private applyWalkMovement(rightDelta: number, forwardDelta: number, stepMeters: number) {
    const scale = this.maquetteHandles?.scale ?? 1.12 / Math.max(this.currentFloorPlan.plotWidth, this.currentFloorPlan.plotDepth);
    const step = stepMeters * scale;
    const cos = Math.cos(this.targetWalkYaw);
    const sin = Math.sin(this.targetWalkYaw);
    // stageGroup.rotation.y = yaw (with XYZ order):
    // local forward = (sin(yaw), -cos(yaw)), local right = (cos(yaw), sin(yaw))
    const dx = (forwardDelta * sin + rightDelta * cos) * step;
    const dz = (-forwardDelta * cos + rightDelta * sin) * step;

    const halfW = (this.currentFloorPlan.plotWidth * scale) * 0.46;
    const halfD = (this.currentFloorPlan.plotDepth * scale) * 0.46;
    this.targetWalkX = THREE.MathUtils.clamp(this.targetWalkX + dx, -halfW, halfW);
    this.targetWalkZ = THREE.MathUtils.clamp(this.targetWalkZ + dz, -halfD, halfD);

    // Detect which room on the ACTIVE floor the viewer is currently standing inside
    const worldM_X = this.targetWalkX / scale + this.currentFloorPlan.plotWidth / 2;
    const worldM_Z = this.targetWalkZ / scale + this.currentFloorPlan.plotDepth / 2;
    const activeRooms = getFloorRooms(this.currentFloorPlan, this.activeFloorIndex);
    const found = activeRooms.find(
      (r) =>
        worldM_X >= r.x &&
        worldM_X <= r.x + r.width &&
        worldM_Z >= r.z &&
        worldM_Z <= r.z + r.depth,
    );
    const nextRoomId = found?.id ?? null;
    if (nextRoomId !== this.walkRoomId) {
      this.walkRoomId = nextRoomId;
      this.onWalkRoomChanged?.(nextRoomId);
    }
  }

  public walkStep(rightDelta: number, forwardDelta: number) {
    if (this.viewMode !== 'walk') {
      this.setCameraView('walk');
    }
    this.applyWalkMovement(rightDelta, forwardDelta, 0.85);
  }

  public getCameraView(): MaquetteViewMode {
    return this.viewMode;
  }

  public zoomBy(delta: number) {
    if (this.viewMode === 'walk') {
      this.walkStep(0, delta > 0 ? 1 : -1);
      return;
    }
    const bounds = this.getViewBounds();
    this.targetScale = THREE.MathUtils.clamp(
      this.targetScale + delta,
      bounds.minScale,
      bounds.maxScale,
    );
  }

  public resetFraming() {
    this.targetYaw = -0.58;
    this.setCameraView(this.viewMode);
  }

  public updateFloorPlan(spec: FloorPlanSpec) {
    this.currentFloorPlan = spec;
    const maxFloor = Math.max(0, (spec.stories || 1) - 1);
    if (this.activeFloorIndex > maxFloor) {
      this.activeFloorIndex = 0;
    }
    this.rebuildMaquette(spec);
    if (this.viewMode === 'walk') {
      const firstRoom =
        spec.rooms.find((r) => r.kind === 'living') ?? spec.rooms[0];
      if (firstRoom) this.focusRoom(firstRoom.id);
    }
    this.updateSpatialLabel();
  }

  public captureSnapshotDataUrl(): string | null {
    try {
      const renderer = xb.core.renderer;
      if (!(renderer instanceof THREE.WebGLRenderer)) return null;
      this.syncBackgroundEnvironment();
      renderer.render(xb.core.scene, xb.core.camera);
      return renderer.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  private rebuildMaquette(spec: FloorPlanSpec) {
    if (!this.initialized || !this.textures) return;
    if (this.maquetteHandles) {
      this.stageGroup.remove(this.maquetteHandles.root);
      disposeObject3D(this.maquetteHandles.root);
      this.maquetteHandles = null;
    }
    this.maquetteHandles = buildArchitecturalMaquette(spec, this.textures, !this.isSoftwareGl);
    this.stageGroup.add(this.maquetteHandles.root);
  }

  private applyLighting() {
    if (!this.initialized || !this.hemiLight || !this.keyLight || !this.rimLight || !xb.core?.scene) return;
    const scene = xb.core.scene;
    let defaultBgHex = 0xe3ded4;
    let defaultFogDensity = 0.042;

    if (this.lightingPreset === 'por_do_sol') {
      defaultBgHex = 0xdecbb8;
      defaultFogDensity = 0.05;
      this.hemiLight.color.setHex(0xffdfc0);
      this.hemiLight.groundColor.setHex(0x5a4c42);
      this.hemiLight.intensity = 0.86;
      this.keyLight.color.setHex(0xffa95e);
      this.keyLight.intensity = 2.25;
      this.keyLight.position.set(3.2, 2.0, 2.4);
      this.rimLight.intensity = 0.66;
    } else if (this.lightingPreset === 'noite') {
      defaultBgHex = 0x161d25;
      defaultFogDensity = 0.072;
      this.hemiLight.color.setHex(0x7392b0);
      this.hemiLight.groundColor.setHex(0x181e26);
      this.hemiLight.intensity = 0.72;
      this.keyLight.color.setHex(0xffdfa8);
      this.keyLight.intensity = 1.6;
      this.keyLight.position.set(-2.0, 3.2, 2.6);
      this.rimLight.intensity = 0.88;
    } else {
      defaultBgHex = 0xe3ded4;
      defaultFogDensity = 0.042;
      this.hemiLight.color.setHex(0xdce9f5);
      this.hemiLight.groundColor.setHex(0x62574b);
      this.hemiLight.intensity = 0.92;
      this.keyLight.color.setHex(0xffedd4);
      this.keyLight.intensity = 2.15;
      this.keyLight.position.set(2.4, 3.8, 2.2);
      this.rimLight.intensity = 0.68;
    }

    // Gently lift hemisphere bounce light when walking inside rooms so corridors, bedrooms, and baths stay bright & legible
    if (this.viewMode === 'walk') {
      this.hemiLight.intensity = Math.max(this.hemiLight.intensity, this.lightingPreset === 'noite' ? 0.92 : 1.18);
      this.rimLight.intensity = Math.max(this.rimLight.intensity, 0.85);
    }

    const backdrop = resolveStudioBackdropState({
      backgroundPreset: this.backgroundPreset,
      lightingPreset: this.lightingPreset,
      sceneVisible: this.sceneVisible,
      isXrPresenting: Boolean(xb.core?.renderer?.xr?.isPresenting),
    });

    if (this.backgroundPreset === 'branco') {
      scene.background = new THREE.Color(backdrop.colorHex);
      scene.fog = null;
      if (this.lightingPreset === 'noite') {
        this.hemiLight.intensity = 0.9;
      }
      this.rimLight.intensity = 0.62;
    } else if (this.backgroundPreset === 'preto') {
      scene.background = new THREE.Color(backdrop.colorHex);
      scene.fog = null;
      // Gently boost rim & hemi so roof edges, walls, and dark cars separate sharply against pure black
      this.rimLight.intensity = Math.max(this.rimLight.intensity, 1.15);
      this.hemiLight.intensity = Math.max(this.hemiLight.intensity, 0.98);
    } else {
      scene.background = new THREE.Color(defaultBgHex);
      scene.fog = new THREE.FogExp2(defaultBgHex, defaultFogDensity);
    }
    if (xb.core.renderer?.domElement) {
      xb.core.renderer.domElement.style.backgroundColor = backdrop.cssColor;
    }
    this.syncBackgroundEnvironment();
  }

  private syncBackgroundEnvironment() {
    if (!this.initialized) return;
    const isXrPresenting = Boolean(xb.core?.renderer?.xr?.isPresenting);
    const backdrop = resolveStudioBackdropState({
      backgroundPreset: this.backgroundPreset,
      lightingPreset: this.lightingPreset,
      sceneVisible: this.sceneVisible,
      isXrPresenting,
    });

    if (this.studioBackdropMesh && this.studioBackdropMaterial) {
      this.studioBackdropMaterial.color.setHex(backdrop.colorHex);
      this.studioBackdropMesh.visible = backdrop.useBackdropDome;
      if (backdrop.useBackdropDome && xb.core?.camera) {
        this.studioBackdropMesh.position.copy(xb.core.camera.position);
      }
    }

    const simulator = xb.core?.simulator as
      | { simulatorScene?: THREE.Scene & { environmentRoot?: THREE.Object3D } }
      | undefined;
    const envRoot = simulator?.simulatorScene?.environmentRoot;
    if (envRoot && envRoot.visible !== backdrop.showSimulatorRoom) {
      envRoot.visible = backdrop.showSimulatorRoom;
    }
  }

  private updateSpatialLabel() {
    if (!this.spatialStatusText) return;
    const labelMap: Record<LightingPreset, string> = {
      manha: 'Dia Claro',
      por_do_sol: 'Entardecer',
      noite: 'Noturno',
    };
    const pisos = this.currentFloorPlan.stories;
    this.spatialStatusText.text = `Maquete ${pisos}P · ${labelMap[this.lightingPreset]}`;
  }

  update() {
    this.syncBackgroundEnvironment();
    if (!this.sceneVisible) return;
    const dt = Math.min(0.05, xb.getDeltaTime() || 0.016);
    this.elapsed += dt;

    const isExterior = this.viewMode === 'exterior';
    const isWalk = this.viewMode === 'walk';
    const isCutaway = this.viewMode === 'interior' || this.viewMode === 'top';
    const dampFactor = 1 - Math.exp(-8 * dt);

    const isXrPresenting = Boolean(xb.core?.renderer?.xr?.isPresenting);
    const stageXb = (this.stageGroup as THREE.Object3D & { xb?: Record<string, unknown> }).xb;
    if (stageXb) {
      stageXb.manipulation = isXrPresenting;
    }
    if (this.spatialCard) {
      this.spatialCard.visible = this.sceneVisible && !isWalk && isXrPresenting;
    }

    if (isWalk && this.maquetteHandles) {
      // Combine continuous joystick + held keyboard keys (WASD / Arrows)
      let moveX = this.joystickX;
      let moveY = this.joystickY;
      if (this.pressedKeys.has('a')) moveX -= 1;
      if (this.pressedKeys.has('d')) moveX += 1;
      if (this.pressedKeys.has('w')) moveY += 1;
      if (this.pressedKeys.has('s')) moveY -= 1;
      const mag = Math.hypot(moveX, moveY);
      if (mag > 0.02) {
        const clamped = Math.min(1, mag);
        const speedMetersPerSec = 3.2;
        this.applyWalkMovement(
          (moveX / mag) * clamped,
          (moveY / mag) * clamped,
          speedMetersPerSec * dt,
        );
      }

      const walkDamp = 1 - Math.exp(-10 * dt);
      this.currentWalkX += (this.targetWalkX - this.currentWalkX) * walkDamp;
      this.currentWalkZ += (this.targetWalkZ - this.currentWalkZ) * walkDamp;
      this.currentWalkYaw += (this.targetWalkYaw - this.currentWalkYaw) * walkDamp;
      this.currentWalkPitch += (this.targetWalkPitch - this.currentWalkPitch) * walkDamp;

      // Keep 1 real meter ≈ 0.65 world units so rooms feel spacious and walls never clip the near plane
      const targetWalkScale = 0.65 / this.maquetteHandles.scale;
      this.currentScale += (targetWalkScale - this.currentScale) * dampFactor;

      const eyeY = this.maquetteHandles.eyeHeight;
      const floorY = this.maquetteHandles.floorBaseYs[this.activeFloorIndex] ?? 0.034;
      const camPos = xb.core.camera?.position;
      const viewerX = camPos ? camPos.x : 0;
      const viewerY = camPos ? camPos.y : xb.user.height;
      const viewerZ = camPos ? camPos.z : 0;

      // XYZ order: Ry(yaw) spins room around vertical axis first, Rx(pitch) tilts horizon cleanly!
      this.stageGroup.rotation.order = 'XYZ';
      this.stageGroup.rotation.set(this.currentWalkPitch, this.currentWalkYaw, 0);
      this.stageGroup.position.x += (viewerX - this.stageGroup.position.x) * walkDamp;
      this.stageGroup.position.y += (viewerY - this.stageGroup.position.y) * walkDamp;
      this.stageGroup.position.z += (viewerZ - this.stageGroup.position.z) * walkDamp;
      this.stageGroup.scale.setScalar(this.currentScale);

      this.maquetteHandles.root.position.set(
        -this.currentWalkX,
        -(floorY + eyeY),
        -this.currentWalkZ,
      );

      // Gently notify HUD/minimap at ~8Hz while rotating or walking
      if (this.elapsed - this.lastPoseEmitTime > 0.12) {
        this.lastPoseEmitTime = this.elapsed;
        this.onWalkRoomChanged?.(this.walkRoomId);
      }
    } else {
      if (this.autoRotate) {
        this.targetYaw += dt * 0.14;
      }

      this.currentYaw += (this.targetYaw - this.currentYaw) * dampFactor;
      this.currentPitch += (this.targetPitch - this.currentPitch) * dampFactor;
      this.currentScale += (this.targetScale - this.currentScale) * dampFactor;
      this.currentPanX += (this.targetPanX - this.currentPanX) * dampFactor;
      this.currentPanZ += (this.targetPanZ - this.currentPanZ) * dampFactor;

      this.stageGroup.rotation.order = 'XYZ';
      this.stageGroup.rotation.set(this.currentPitch, this.currentYaw, 0);
      this.stageGroup.scale.setScalar(this.currentScale);

      const baseY = xb.user.height - 0.52;
      const baseZ = -Math.max(1.38, xb.user.objectDistance);
      this.stageGroup.position.x += (0 - this.stageGroup.position.x) * dampFactor;
      this.stageGroup.position.y += (baseY - this.stageGroup.position.y) * dampFactor;
      this.stageGroup.position.z += (baseZ - this.stageGroup.position.z) * dampFactor;

      if (this.maquetteHandles) {
        this.maquetteHandles.root.position.set(this.currentPanX, 0, this.currentPanZ);
      }
    }

    if (this.maquetteHandles) {
      // 1. Totally hide roof in interior, top, and walk modes — only show in exterior!
      this.maquetteHandles.roofGroup.visible = isExterior;
      this.maquetteHandles.roofGroup.position.y = 0;

      // 2. Per-floor visibility: exterior shows all floors; interior/top/walk show 0..activeFloorIndex
      const fGroups = this.maquetteHandles.floorGroups;
      for (let i = 0; i < fGroups.length; i++) {
        fGroups[i].visible = isExterior || i <= this.activeFloorIndex;
      }

      // 2b. Floating room dimension badges visible only on active cutaway floor when toggled ON
      const dGroups = this.maquetteHandles.dimensionLabelGroups;
      for (let i = 0; i < dGroups.length; i++) {
        dGroups[i].visible = this.showRoomDimensions && isCutaway && i === this.activeFloorIndex;
      }

      // 3. Automatic directional wall cutaway in interior/top modes
      const camDirX = -Math.sin(this.currentYaw);
      const camDirZ = Math.cos(this.currentYaw);
      for (const entry of this.maquetteHandles.orientedWalls) {
        let targetY = 1;
        if (isCutaway && entry.floorIndex <= this.activeFloorIndex) {
          let dot = 0;
          if (entry.cardinal === 'south') dot = camDirZ;
          else if (entry.cardinal === 'north') dot = -camDirZ;
          else if (entry.cardinal === 'east') dot = camDirX;
          else if (entry.cardinal === 'west') dot = -camDirX;
          if (dot > 0.2) {
            targetY = 0.1;
          }
        }
        entry.currentScaleY += (targetY - entry.currentScaleY) * dampFactor;
        entry.pivot.scale.y = entry.currentScaleY;
      }

      if (this.maquetteHandles.poolWaterMesh) {
        const mat = this.maquetteHandles.poolWaterMesh.material as THREE.MeshPhysicalMaterial;
        mat.opacity = 0.84 + Math.sin(this.elapsed * 2.2) * 0.05;
      }
    }
  }

  dispose() {
    const canvas = xb.core?.renderer?.domElement;
    if (canvas) {
      if (this.boundPointerDown) canvas.removeEventListener('pointerdown', this.boundPointerDown);
      if (this.boundContextMenu) canvas.removeEventListener('contextmenu', this.boundContextMenu);
      if (this.boundWheel) canvas.removeEventListener('wheel', this.boundWheel);
    }
    if (this.boundPointerMove) window.removeEventListener('pointermove', this.boundPointerMove);
    if (this.boundPointerUp) {
      window.removeEventListener('pointerup', this.boundPointerUp);
      window.removeEventListener('pointercancel', this.boundPointerUp);
    }
    if (this.boundKeyDown) window.removeEventListener('keydown', this.boundKeyDown);
    if (this.boundKeyUp) window.removeEventListener('keyup', this.boundKeyUp);

    if (this.maquetteHandles) disposeObject3D(this.maquetteHandles.root);
    this.studioBackdropMesh?.geometry.dispose();
    this.studioBackdropMaterial?.dispose();
    this.textures?.dispose();
    this.envRenderTarget?.dispose();
  }
}
