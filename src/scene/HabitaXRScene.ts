import * as THREE from 'three';
import * as xb from 'xrblocks';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { FloorPlanSpec } from '../logic/floorplan.ts';
import { FLOORPLAN_PRESETS } from '../logic/floorplan.ts';
import {
  createProceduralTexturePack,
  disposeObject3D,
  type ProceduralTexturePack,
} from './textures.ts';
import { buildArchitecturalMaquette, type MaquetteHandles } from './maquetteBuilder.ts';

export type LightingPreset = 'manha' | 'por_do_sol' | 'noite';
export type MaquetteViewMode = 'exterior' | 'interior' | 'top' | 'walk';

export class HabitaXRScene extends xb.Script {
  private stageGroup = new THREE.Group();
  private maquetteHandles: MaquetteHandles | null = null;
  private textures!: ProceduralTexturePack;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;

  private spatialCard!: xb.UICard;
  private spatialStatusText!: xb.UIText;

  private lightingPreset: LightingPreset = 'manha';
  private currentFloorPlan: FloorPlanSpec = FLOORPLAN_PRESETS.casa_terrea;

  private autoRotate = true;
  private roofCutaway = false;
  private roofLiftCurrent = 0;
  private viewMode: MaquetteViewMode = 'exterior';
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
  private walkRoomId: string | null = null;
  private elapsed = 0;
  private isSoftwareGl = false;
  private sceneVisible = false;

  private isPointerDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private boundPointerDown!: (e: PointerEvent) => void;
  private boundPointerMove!: (e: PointerEvent) => void;
  private boundPointerUp!: () => void;
  private boundWheel!: (e: WheelEvent) => void;
  private boundKeyDown!: (e: KeyboardEvent) => void;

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
      renderer.toneMappingExposure = 1.08;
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

    this.hemiLight = new THREE.HemisphereLight(0xedf4fa, 0x8f877b, 1.35);
    this.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1dc, 2.35);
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

    this.rimLight = new THREE.DirectionalLight(0xbcd8eb, 0.85);
    this.rimLight.position.set(-2.2, 1.8, -2.0);
    this.add(this.rimLight);

    this.stageGroup.position.set(0, xb.user.height - 0.52, -Math.max(1.38, xb.user.objectDistance));
    this.stageGroup.rotation.x = 0.22;
    this.stageGroup.rotation.y = this.currentYaw;
    (this.stageGroup as THREE.Object3D & { xb?: Record<string, unknown> }).xb = {
      manipulation: true,
    };
    this.add(this.stageGroup);

    this.rebuildMaquette(this.currentFloorPlan);
    this.applyLighting();
    this.buildSpatialCard();
    this.bindDesktopControls();
    this.stageGroup.visible = this.sceneVisible;
    if (this.spatialCard) this.spatialCard.visible = this.sceneVisible;
  }

  public setSceneVisible(visible: boolean) {
    this.sceneVisible = visible;
    this.stageGroup.visible = visible;
    if (this.spatialCard) {
      this.spatialCard.visible = visible;
    }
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
          onClick: () => this.toggleRoofCutaway(),
        }),
        new xb.UIButton({
          label: 'Ver de cima',
          onClick: () => this.setCameraView('top'),
        }),
        new xb.UIButton({
          label: 'Girar / Pausar',
          onClick: () => this.toggleAutoRotate(),
        }),
        new xb.UIButton({
          label: 'Trocar Luz',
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

  private bindDesktopControls() {
    const canvas = xb.core.renderer.domElement;

    this.boundPointerDown = (e: PointerEvent) => {
      if (e.target !== canvas) return;
      this.isPointerDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.autoRotate = false;
    };
    this.boundPointerMove = (e: PointerEvent) => {
      if (!this.isPointerDragging) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.targetYaw += dx * 0.008;
      const bounds = this.getViewBounds();
      this.targetPitch = THREE.MathUtils.clamp(
        this.targetPitch + dy * 0.005,
        bounds.minPitch,
        bounds.maxPitch,
      );
    };
    this.boundPointerUp = () => {
      this.isPointerDragging = false;
    };
    this.boundWheel = (e: WheelEvent) => {
      if (e.target !== canvas) return;
      const bounds = this.getViewBounds();
      this.targetScale = THREE.MathUtils.clamp(
        this.targetScale - e.deltaY * 0.0012,
        bounds.minScale,
        bounds.maxScale,
      );
    };
    this.boundKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      if (this.viewMode === 'walk') {
        if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
          this.walkStep(0, 1);
          return;
        }
        if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
          this.walkStep(0, -1);
          return;
        }
        if (e.key === 'a' || e.key === 'A') {
          this.walkStep(-1, 0);
          return;
        }
        if (e.key === 'd' || e.key === 'D') {
          this.walkStep(1, 0);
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

    window.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);
    window.addEventListener('wheel', this.boundWheel, { passive: true });
    window.addEventListener('keydown', this.boundKeyDown);
  }

  public setLightingPreset(preset: LightingPreset) {
    this.lightingPreset = preset;
    this.applyLighting();
    this.updateSpatialLabel();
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
    this.viewMode = mode;
    this.autoRotate = false;
    if (mode === 'exterior') {
      this.roofCutaway = false;
      this.targetPitch = 0.24;
      this.targetScale = 1.05;
      this.targetPanX = 0;
      this.targetPanZ = 0;
      this.walkRoomId = null;
    } else if (mode === 'interior') {
      this.roofCutaway = true;
      this.targetPitch = 0.56;
      this.targetScale = 1.2;
      this.targetPanX = 0;
      this.targetPanZ = 0;
    } else if (mode === 'walk') {
      this.roofCutaway = true;
      this.targetPitch = 0.16;
      this.targetScale = 2.65;
      const firstRoom =
        this.currentFloorPlan.rooms.find((r) => r.kind === 'living') ??
        this.currentFloorPlan.rooms[0];
      if (firstRoom) {
        this.focusRoom(firstRoom.id);
      } else {
        this.targetPanX = 0;
        this.targetPanZ = 0;
      }
    } else {
      // Top-down straight over the roof / rooms
      this.roofCutaway = true;
      this.targetPitch = 1.24;
      this.targetScale = 1.12;
      this.targetPanX = 0;
      this.targetPanZ = 0;
    }
  }

  public focusRoom(roomId: string) {
    const room = this.currentFloorPlan.rooms.find((r) => r.id === roomId);
    if (!room) return;
    this.walkRoomId = room.id;
    this.viewMode = 'walk';
    this.roofCutaway = true;
    this.autoRotate = false;
    const scale = 1.12 / Math.max(this.currentFloorPlan.plotWidth, this.currentFloorPlan.plotDepth);
    const lx = (room.x + room.width / 2 - this.currentFloorPlan.plotWidth / 2) * scale;
    const lz = (room.z + room.depth / 2 - this.currentFloorPlan.plotDepth / 2) * scale;
    this.targetPanX = -lx;
    this.targetPanZ = -lz;
    this.targetPitch = 0.16;
    if (this.targetScale < 2.1) {
      this.targetScale = 2.65;
    }
  }

  public getActiveWalkRoomId(): string | null {
    return this.walkRoomId;
  }

  private getViewBounds(): {
    minPitch: number;
    maxPitch: number;
    minScale: number;
    maxScale: number;
  } {
    if (this.viewMode === 'walk') {
      return { minPitch: 0.08, maxPitch: 0.42, minScale: 1.85, maxScale: 3.8 };
    }
    if (this.viewMode === 'top') {
      return { minPitch: 0.98, maxPitch: 1.28, minScale: 0.65, maxScale: 2.8 };
    }
    if (this.viewMode === 'interior') {
      return { minPitch: 0.34, maxPitch: 1.22, minScale: 0.65, maxScale: 3.0 };
    }
    return { minPitch: 0.14, maxPitch: 1.0, minScale: 0.58, maxScale: 2.8 };
  }

  public walkStep(rightDelta: number, forwardDelta: number) {
    if (this.viewMode !== 'walk') {
      this.setCameraView('walk');
    }
    const step = 0.1;
    const cos = Math.cos(this.targetYaw);
    const sin = Math.sin(this.targetYaw);
    // Move model relative to viewer's current facing yaw
    const dx = (-rightDelta * cos + forwardDelta * sin) * step;
    const dz = (rightDelta * sin + forwardDelta * cos) * step;
    const modelScale = 1.12 / Math.max(this.currentFloorPlan.plotWidth, this.currentFloorPlan.plotDepth);
    const maxPanX = Math.max(0.18, (this.currentFloorPlan.plotWidth * modelScale) * 0.42);
    const maxPanZ = Math.max(0.18, (this.currentFloorPlan.plotDepth * modelScale) * 0.42);
    this.targetPanX = THREE.MathUtils.clamp(this.targetPanX + dx, -maxPanX, maxPanX);
    this.targetPanZ = THREE.MathUtils.clamp(this.targetPanZ + dz, -maxPanZ, maxPanZ);
    this.walkRoomId = null;
  }

  public getCameraView(): MaquetteViewMode {
    return this.viewMode;
  }

  public zoomBy(delta: number) {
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
    this.rebuildMaquette(spec);
    this.updateSpatialLabel();
  }

  public captureSnapshotDataUrl(): string | null {
    try {
      const renderer = xb.core.renderer;
      if (!(renderer instanceof THREE.WebGLRenderer)) return null;
      renderer.render(xb.core.scene, xb.core.camera);
      return renderer.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  private rebuildMaquette(spec: FloorPlanSpec) {
    if (this.maquetteHandles) {
      this.stageGroup.remove(this.maquetteHandles.root);
      disposeObject3D(this.maquetteHandles.root);
      this.maquetteHandles = null;
    }
    this.maquetteHandles = buildArchitecturalMaquette(spec, this.textures, !this.isSoftwareGl);
    this.stageGroup.add(this.maquetteHandles.root);
  }

  private applyLighting() {
    const scene = xb.core.scene;
    if (this.lightingPreset === 'por_do_sol') {
      scene.background = new THREE.Color(0xe6d6c5);
      scene.fog = new THREE.FogExp2(0xe6d6c5, 0.055);
      this.hemiLight.color.setHex(0xffe7cf);
      this.hemiLight.groundColor.setHex(0x6e625a);
      this.hemiLight.intensity = 1.25;
      this.keyLight.color.setHex(0xffb46e);
      this.keyLight.intensity = 2.45;
      this.keyLight.position.set(3.2, 2.0, 2.4);
    } else if (this.lightingPreset === 'noite') {
      scene.background = new THREE.Color(0x1a2129);
      scene.fog = new THREE.FogExp2(0x1a2129, 0.075);
      this.hemiLight.color.setHex(0x7d9bb8);
      this.hemiLight.groundColor.setHex(0x1d232b);
      this.hemiLight.intensity = 0.85;
      this.keyLight.color.setHex(0xffe1b8);
      this.keyLight.intensity = 1.65;
      this.keyLight.position.set(-2.0, 3.2, 2.6);
    } else {
      scene.background = new THREE.Color(0xedeae2);
      scene.fog = new THREE.FogExp2(0xedeae2, 0.045);
      this.hemiLight.color.setHex(0xf3f7fa);
      this.hemiLight.groundColor.setHex(0x8e8679);
      this.hemiLight.intensity = 1.38;
      this.keyLight.color.setHex(0xfff4e3);
      this.keyLight.intensity = 2.3;
      this.keyLight.position.set(2.4, 3.8, 2.2);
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
    if (!this.sceneVisible) return;
    const dt = Math.min(0.05, xb.getDeltaTime() || 0.016);
    this.elapsed += dt;

    if (this.autoRotate) {
      this.targetYaw += dt * 0.14;
    }

    const dampFactor = 1 - Math.exp(-7 * dt);
    this.currentYaw += (this.targetYaw - this.currentYaw) * dampFactor;
    this.currentPitch += (this.targetPitch - this.currentPitch) * dampFactor;
    this.currentScale += (this.targetScale - this.currentScale) * dampFactor;
    this.currentPanX += (this.targetPanX - this.currentPanX) * dampFactor;
    this.currentPanZ += (this.targetPanZ - this.currentPanZ) * dampFactor;
    this.stageGroup.rotation.x = this.currentPitch;
    this.stageGroup.rotation.y = this.currentYaw;
    this.stageGroup.rotation.z = 0;
    this.stageGroup.scale.setScalar(this.currentScale);

    // Smoothly translate the maquette root inside stageGroup so the chosen room sits centered for walkthrough
    if (this.maquetteHandles) {
      this.maquetteHandles.root.position.set(this.currentPanX, 0, this.currentPanZ);

      const isWalk = this.viewMode === 'walk';
      this.maquetteHandles.roofGroup.visible = !isWalk;
      const targetLift = this.roofCutaway ? 0.24 : 0;
      this.roofLiftCurrent += (targetLift - this.roofLiftCurrent) * dampFactor;
      this.maquetteHandles.roofGroup.position.y = this.roofLiftCurrent;

      const baseY = xb.user.height - (isWalk ? 0.4 : 0.52);
      const baseZ = -Math.max(isWalk ? 1.02 : 1.38, xb.user.objectDistance * (isWalk ? 0.78 : 1));
      this.stageGroup.position.y += (baseY - this.stageGroup.position.y) * dampFactor;
      this.stageGroup.position.z += (baseZ - this.stageGroup.position.z) * dampFactor;

      if (this.maquetteHandles.poolWaterMesh) {
        const mat = this.maquetteHandles.poolWaterMesh.material as THREE.MeshPhysicalMaterial;
        mat.opacity = 0.84 + Math.sin(this.elapsed * 2.2) * 0.05;
      }
    }
  }

  dispose() {
    window.removeEventListener('pointerdown', this.boundPointerDown);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);
    window.removeEventListener('wheel', this.boundWheel);
    window.removeEventListener('keydown', this.boundKeyDown);

    if (this.maquetteHandles) disposeObject3D(this.maquetteHandles.root);
    this.textures?.dispose();
    this.envRenderTarget?.dispose();
  }
}
