import {
  ARCHITECTURAL_STYLE_PALETTES,
  getFloorRooms,
  type ArchitecturalStyle,
  type FloorPlanSpec,
  type FurnitureSpec,
} from '../logic/floorplan.ts';

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Vec2 {
  x: number;
  y: number;
}

interface PolyFace {
  pts: Vec2[];
  depth: number;
  fill: string | CanvasGradient;
  stroke?: string;
  strokeWidth?: number;
  drawExtra?: (ctx: CanvasRenderingContext2D, projected: Vec2[]) => void;
}

interface CanopyOrb {
  x: number;
  y: number;
  z: number;
  radius: number;
  color: string;
}

interface RenderItem {
  depth: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

const SUN_DIR: Vec3 = (() => {
  const lx = -0.52;
  const ly = 0.78;
  const lz = 0.35;
  const len = Math.hypot(lx, ly, lz);
  return { x: lx / len, y: ly / len, z: lz / len };
})();

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [220, 214, 204];
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function shadeColor(hex: string, factor: number, warmShift = 0, coolShift = 0): string {
  const [r, g, b] = parseHex(hex);
  return `rgb(${clampByte(r * factor + warmShift)}, ${clampByte(g * factor + warmShift * 0.3)}, ${clampByte(b * factor + coolShift)})`;
}

function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  return `rgb(${clampByte(ar + (br - ar) * t)}, ${clampByte(ag + (bg - ag) * t)}, ${clampByte(ab + (bb - ab) * t)})`;
}

function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function shadeByNormal(hex: string, normal: Vec3, ambient = 0.76, diffuse = 0.28): string {
  const ndl = Math.max(0, dot3(normal, SUN_DIR));
  const f = ambient + ndl * diffuse;
  // Sunlit faces get faint warm limestone tint; shadowed faces get faint sky-slate tint
  const warm = ndl > 0.35 ? (ndl - 0.35) * 14 : 0;
  const cool = ndl < 0.25 ? (0.25 - ndl) * 18 : 0;
  return shadeColor(hex, f, warm, cool);
}

function lerpVec2(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function bilerpQuad(q: Vec2[], u: number, v: number): Vec2 {
  const left = lerpVec2(q[0], q[1], v);
  const right = lerpVec2(q[3], q[2], v);
  return lerpVec2(left, right, u);
}

function fillPoly(
  ctx: CanvasRenderingContext2D,
  pts: Vec2[],
  fill: string | CanvasGradient,
  stroke?: string,
  strokeWidth = 0.65,
) {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

export type IsoViewMode = 'exterior' | 'interior' | 'top';

export interface ExteriorShotOptions {
  logicalWidth?: number;
  logicalHeight?: number;
  pixelRatio?: number;
  yaw?: number;
  pitch?: number;
  zoomLevel?: number;
  atmosphere?: 'studio' | 'presentation';
  hideCaption?: boolean;
  mimeType?: 'image/png' | 'image/jpeg';
  quality?: number;
}

export class IsoPreviewCanvas {
  private container: HTMLElement | null;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private spec: FloorPlanSpec;
  private yaw = 0.62;
  private pitch = 0.44;
  private zoomLevel = 1.0;
  private viewMode: IsoViewMode = 'exterior';
  private roofCutaway = false;
  private activeFloorIndex = 0;
  private showRoomDimensions = false;
  private atmosphere: 'studio' | 'presentation' = 'studio';
  private hideCaption = false;
  private logicalPixelRatio: number | null = null;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement | null, initialSpec: FloorPlanSpec, offscreenOpts?: ExteriorShotOptions) {
    this.container = container;
    this.spec = initialSpec;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'block h-full w-full cursor-grab active:cursor-grabbing touch-none select-none';
    this.canvas.setAttribute('aria-label', `Prévia 3D interativa de ${initialSpec.title}`);
    this.canvas.dataset.testid = 'home-iso-3d-canvas';

    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D canvas context unavailable');
    }
    this.ctx = ctx;

    if (offscreenOpts) {
      this.atmosphere = offscreenOpts.atmosphere ?? 'presentation';
      this.hideCaption = offscreenOpts.hideCaption ?? true;
      this.yaw = offscreenOpts.yaw ?? 0.56;
      this.pitch = offscreenOpts.pitch ?? 0.34;
      this.zoomLevel = offscreenOpts.zoomLevel ?? 1.04;
      const lw = Math.max(320, Math.round(offscreenOpts.logicalWidth ?? 880));
      const lh = Math.max(200, Math.round(offscreenOpts.logicalHeight ?? 528));
      const pr = Math.max(1, Math.min(3, offscreenOpts.pixelRatio ?? 2.5));
      this.logicalPixelRatio = pr;
      this.canvas.width = Math.round(lw * pr);
      this.canvas.height = Math.round(lh * pr);
      this.ctx.setTransform(pr, 0, 0, pr, 0, 0);
      this.draw();
      return;
    }

    if (this.container) {
      this.container.innerHTML = '';
      this.container.append(this.canvas);
      this.bindEvents();
      this.resize();
    }
    this.draw();
  }

  public toDataUrl(mimeType: 'image/png' | 'image/jpeg' = 'image/jpeg', quality = 0.92): string {
    return this.canvas.toDataURL(mimeType, quality);
  }

  private bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activePointers.size === 1) {
        this.dragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.lastPinchDist = null;
      } else if (this.activePointers.size === 2) {
        this.dragging = false;
        const pts = Array.from(this.activePointers.values());
        this.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      }
      this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (this.lastPinchDist && dist > 10) {
          this.zoomLevel = Math.max(0.55, Math.min(2.6, this.zoomLevel * (dist / this.lastPinchDist)));
          this.draw();
        }
        this.lastPinchDist = dist;
        return;
      }

      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.yaw += dx * 0.011;
      const minPitch = this.viewMode === 'top' ? 1.05 : this.viewMode === 'interior' ? 0.42 : 0.24;
      const maxPitch = this.viewMode === 'top' ? 1.3 : this.viewMode === 'interior' ? 1.22 : 0.96;
      this.pitch = Math.max(minPitch, Math.min(maxPitch, this.pitch + dy * 0.0055));
      this.draw();
    });

    this.canvas.addEventListener('dblclick', () => {
      this.resetView();
    });

    const stopDrag = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) {
        this.lastPinchDist = null;
      }
      if (this.activePointers.size === 0) {
        this.dragging = false;
      }
    };
    this.canvas.addEventListener('pointerup', stopDrag);
    this.canvas.addEventListener('pointercancel', stopDrag);

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY > 0 ? 0.9 : 1.12;
        this.zoomLevel = Math.max(0.55, Math.min(2.6, this.zoomLevel * factor));
        this.draw();
      },
      { passive: false },
    );

    if (typeof ResizeObserver !== 'undefined' && this.container) {
      this.resizeObserver = new ResizeObserver(() => {
        this.resize();
        this.draw();
      });
      this.resizeObserver.observe(this.container);
    }
  }

  public setSpec(spec: FloorPlanSpec) {
    this.spec = spec;
    const maxFloor = Math.max(0, (spec.stories || 1) - 1);
    if (this.activeFloorIndex > maxFloor) {
      this.activeFloorIndex = 0;
    }
    this.canvas.setAttribute('aria-label', `Prévia 3D interativa de ${spec.title}`);
    this.draw();
  }

  public getFloorCount(): number {
    return Math.max(1, Math.min(10, this.spec.stories || 1));
  }

  public getActiveFloor(): number {
    return this.activeFloorIndex;
  }

  public setActiveFloor(floorIndex: number) {
    const maxFloor = this.getFloorCount() - 1;
    this.activeFloorIndex = Math.max(0, Math.min(maxFloor, Math.round(floorIndex)));
    if (!this.roofCutaway) {
      this.roofCutaway = true;
      this.viewMode = 'interior';
      this.pitch = 0.68;
      this.zoomLevel = 1.08;
    }
    this.draw();
  }

  public setShowRoomDimensions(show: boolean) {
    this.showRoomDimensions = show;
    if (show && !this.roofCutaway) {
      this.roofCutaway = true;
      this.viewMode = 'interior';
      this.pitch = Math.max(0.68, this.pitch);
    }
    this.draw();
  }

  public isShowingRoomDimensions(): boolean {
    return this.showRoomDimensions;
  }

  public rotateStep(deltaRad = 0.62) {
    this.yaw += deltaRad;
    this.draw();
  }

  public zoomBy(delta: number) {
    this.zoomLevel = Math.max(0.55, Math.min(2.6, this.zoomLevel + delta));
    this.draw();
  }

  public setViewMode(mode: IsoViewMode) {
    this.viewMode = mode;
    if (mode === 'exterior') {
      this.roofCutaway = false;
      this.pitch = 0.44;
      this.zoomLevel = 1.0;
    } else if (mode === 'interior') {
      this.roofCutaway = true;
      this.pitch = 0.68;
      this.zoomLevel = 1.08;
    } else {
      // 'top': directly above the house looking straight down inside
      this.roofCutaway = true;
      this.pitch = 1.24;
      this.zoomLevel = 1.06;
    }
    this.draw();
  }

  public getViewMode(): IsoViewMode {
    return this.viewMode;
  }

  public resetView() {
    this.yaw = 0.62;
    this.setViewMode('exterior');
  }

  public toggleCutaway(): boolean {
    this.roofCutaway = !this.roofCutaway;
    this.viewMode = this.roofCutaway ? 'interior' : 'exterior';
    this.draw();
    return this.roofCutaway;
  }

  public isCutaway(): boolean {
    return this.roofCutaway;
  }

  public resize() {
    if (!this.container) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(280, Math.round(rect.width || 560));
    const h = Math.max(240, Math.round(rect.height || 310));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private rotatePoint(p: Vec3): Vec3 {
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    const x1 = p.x * cy - p.z * sy;
    const z1 = p.x * sy + p.z * cy;

    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    const y2 = p.y * cp - z1 * sp;
    const z2 = p.y * sp + z1 * cp;

    return { x: x1, y: y2, z: z2 };
  }

  private projectPoint(p: Vec3, originX: number, originY: number, scale: number, persp = 54): { pt: Vec2; depth: number } {
    const r = this.rotatePoint(p);
    // Gentle architectural perspective so verticals feel grounded and monumental
    const f = persp / (persp - Math.min(28, r.z * 0.55));
    return {
      pt: {
        x: originX + r.x * scale * f,
        y: originY - r.y * scale * f,
      },
      depth: r.z,
    };
  }

  private pushQuad(
    items: RenderItem[],
    pts3: Vec3[],
    normal: Vec3,
    fill: string | CanvasGradient,
    stroke: string | undefined,
    originX: number,
    originY: number,
    scale: number,
    cull = true,
    strokeWidth = 0.6,
    depthBias = 0,
    drawExtra?: (ctx: CanvasRenderingContext2D, projected: Vec2[]) => void,
  ) {
    const projected = pts3.map((p) => this.projectPoint(p, originX, originY, scale));
    if (cull) {
      const ux = projected[1].pt.x - projected[0].pt.x;
      const uy = projected[1].pt.y - projected[0].pt.y;
      const vx = projected[2].pt.x - projected[0].pt.x;
      const vy = projected[2].pt.y - projected[0].pt.y;
      // In screen coordinates (Y down), outward CCW faces have negative cross
      if (ux * vy - uy * vx >= -0.01) return;
    }
    const depth =
      projected.reduce((acc, p) => acc + p.depth, 0) / projected.length + depthBias;
    const pts = projected.map((p) => p.pt);
    const face: PolyFace = { pts, depth, fill, stroke, strokeWidth, drawExtra };
    items.push({
      depth: face.depth,
      draw: (ctx) => {
        fillPoly(ctx, face.pts, face.fill, face.stroke, face.strokeWidth);
        if (face.drawExtra) {
          face.drawExtra(ctx, face.pts);
        }
      },
    });
    void normal;
  }

  private addArchBox(
    items: RenderItem[],
    cx: number,
    y0: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    opts: {
      topColor: string;
      wallColor: string;
      stroke?: string;
      strokeWidth?: number;
      ambient?: number;
      diffuse?: number;
      depthBias?: number;
      topExtra?: (ctx: CanvasRenderingContext2D, q: Vec2[]) => void;
      frontExtra?: (ctx: CanvasRenderingContext2D, q: Vec2[]) => void;
      backExtra?: (ctx: CanvasRenderingContext2D, q: Vec2[]) => void;
      rightExtra?: (ctx: CanvasRenderingContext2D, q: Vec2[]) => void;
      leftExtra?: (ctx: CanvasRenderingContext2D, q: Vec2[]) => void;
    },
    originX: number,
    originY: number,
    scale: number,
  ) {
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const z0 = cz - d / 2;
    const z1 = cz + d / 2;
    const y1 = y0 + h;
    const stroke = opts.stroke ?? 'rgba(29,35,42,0.08)';
    const sw = opts.strokeWidth ?? 0.55;
    const amb = opts.ambient ?? 0.74;
    const dif = opts.diffuse ?? 0.3;
    const bias = opts.depthBias ?? 0;

    // Top (+Y)
    const nTop = { x: 0, y: 1, z: 0 };
    this.pushQuad(
      items,
      [
        { x: x0, y: y1, z: z0 },
        { x: x0, y: y1, z: z1 },
        { x: x1, y: y1, z: z1 },
        { x: x1, y: y1, z: z0 },
      ],
      nTop,
      shadeByNormal(opts.topColor, nTop, amb + 0.04, dif * 0.65),
      stroke,
      originX,
      originY,
      scale,
      true,
      sw,
      bias,
      opts.topExtra,
    );

    // Front (+Z)
    const nFront = { x: 0, y: 0, z: 1 };
    this.pushQuad(
      items,
      [
        { x: x0, y: y1, z: z1 },
        { x: x0, y: y0, z: z1 },
        { x: x1, y: y0, z: z1 },
        { x: x1, y: y1, z: z1 },
      ],
      nFront,
      shadeByNormal(opts.wallColor, nFront, amb, dif),
      stroke,
      originX,
      originY,
      scale,
      true,
      sw,
      bias,
      opts.frontExtra,
    );

    // Back (-Z)
    const nBack = { x: 0, y: 0, z: -1 };
    this.pushQuad(
      items,
      [
        { x: x1, y: y1, z: z0 },
        { x: x1, y: y0, z: z0 },
        { x: x0, y: y0, z: z0 },
        { x: x0, y: y1, z: z0 },
      ],
      nBack,
      shadeByNormal(opts.wallColor, nBack, amb - 0.02, dif),
      stroke,
      originX,
      originY,
      scale,
      true,
      sw,
      bias,
      opts.backExtra,
    );

    // Right (+X)
    const nRight = { x: 1, y: 0, z: 0 };
    this.pushQuad(
      items,
      [
        { x: x1, y: y1, z: z1 },
        { x: x1, y: y0, z: z1 },
        { x: x1, y: y0, z: z0 },
        { x: x1, y: y1, z: z0 },
      ],
      nRight,
      shadeByNormal(opts.wallColor, nRight, amb - 0.02, dif),
      stroke,
      originX,
      originY,
      scale,
      true,
      sw,
      bias,
      opts.rightExtra,
    );

    // Left (-X)
    const nLeft = { x: -1, y: 0, z: 0 };
    this.pushQuad(
      items,
      [
        { x: x0, y: y1, z: z0 },
        { x: x0, y: y0, z: z0 },
        { x: x0, y: y0, z: z1 },
        { x: x0, y: y1, z: z1 },
      ],
      nLeft,
      shadeByNormal(opts.wallColor, nLeft, amb, dif),
      stroke,
      originX,
      originY,
      scale,
      true,
      sw,
      bias,
      opts.leftExtra,
    );
  }

  /** Draws a pitched gable roof prism (ridge running along Z axis). */
  private addGableRoof(
    items: RenderItem[],
    cx: number,
    yBase: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    roofHex: string,
    gableWallHex: string,
    originX: number,
    originY: number,
    scale: number,
    ridgeAxis: 'z' | 'x' = 'z',
    tileRibs = false,
  ) {
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const z0 = cz - d / 2;
    const z1 = cz + d / 2;
    const yTop = yBase + h;
    const stroke = 'rgba(20,24,28,0.22)';

    const pushSlope = (pts3: Vec3[], n: Vec3) => {
      const len = Math.hypot(n.x, n.y, n.z) || 1;
      const nn = { x: n.x / len, y: n.y / len, z: n.z / len };
      this.pushQuad(
        items,
        pts3,
        nn,
        shadeByNormal(roofHex, nn, 0.72, 0.34),
        stroke,
        originX,
        originY,
        scale,
        false,
        0.6,
        0.04,
        tileRibs
          ? (c, q) => {
              c.strokeStyle = 'rgba(28,16,10,0.22)';
              c.lineWidth = 0.6;
              for (let i = 1; i < 8; i++) {
                const t = i / 8;
                const a = bilerpQuad(q, t, 0);
                const b = bilerpQuad(q, t, 1);
                c.beginPath();
                c.moveTo(a.x, a.y);
                c.lineTo(b.x, b.y);
                c.stroke();
              }
            }
          : undefined,
      );
    };

    const pushTri = (pts3: Vec3[], n: Vec3, fillHex: string) => {
      const projected = pts3.map((p) => this.projectPoint(p, originX, originY, scale));
      const depth = projected.reduce((acc, p) => acc + p.depth, 0) / 3 + 0.03;
      const pts = projected.map((p) => p.pt);
      items.push({
        depth,
        draw: (ctx) => {
          fillPoly(ctx, pts, shadeByNormal(fillHex, n, 0.76, 0.24), stroke, 0.55);
        },
      });
    };

    if (ridgeAxis === 'z') {
      // Left & right slopes
      pushSlope(
        [
          { x: cx, y: yTop, z: z0 },
          { x: x0, y: yBase, z: z0 },
          { x: x0, y: yBase, z: z1 },
          { x: cx, y: yTop, z: z1 },
        ],
        { x: -h, y: w / 2, z: 0 },
      );
      pushSlope(
        [
          { x: cx, y: yTop, z: z1 },
          { x: x1, y: yBase, z: z1 },
          { x: x1, y: yBase, z: z0 },
          { x: cx, y: yTop, z: z0 },
        ],
        { x: h, y: w / 2, z: 0 },
      );
      // Front & back triangles
      pushTri(
        [
          { x: x0, y: yBase, z: z1 },
          { x: x1, y: yBase, z: z1 },
          { x: cx, y: yTop, z: z1 },
        ],
        { x: 0, y: 0, z: 1 },
        gableWallHex,
      );
      pushTri(
        [
          { x: x1, y: yBase, z: z0 },
          { x: x0, y: yBase, z: z0 },
          { x: cx, y: yTop, z: z0 },
        ],
        { x: 0, y: 0, z: -1 },
        gableWallHex,
      );
    } else {
      pushSlope(
        [
          { x: x0, y: yTop, z: cz },
          { x: x0, y: yBase, z: z1 },
          { x: x1, y: yBase, z: z1 },
          { x: x1, y: yTop, z: cz },
        ],
        { x: 0, y: d / 2, z: h },
      );
      pushSlope(
        [
          { x: x1, y: yTop, z: cz },
          { x: x1, y: yBase, z: z0 },
          { x: x0, y: yBase, z: z0 },
          { x: x0, y: yTop, z: cz },
        ],
        { x: 0, y: d / 2, z: -h },
      );
      pushTri(
        [
          { x: x0, y: yBase, z: z0 },
          { x: x0, y: yBase, z: z1 },
          { x: x0, y: yTop, z: cz },
        ],
        { x: -1, y: 0, z: 0 },
        gableWallHex,
      );
      pushTri(
        [
          { x: x1, y: yBase, z: z1 },
          { x: x1, y: yBase, z: z0 },
          { x: x1, y: yTop, z: cz },
        ],
        { x: 1, y: 0, z: 0 },
        gableWallHex,
      );
    }
  }

  /** Draws a 4-slope pyramidal/hip roof (for Tropical & Mediterranean styles). */
  private addHipRoof(
    items: RenderItem[],
    cx: number,
    yBase: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    roofHex: string,
    originX: number,
    originY: number,
    scale: number,
    terracottaLines = false,
  ) {
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const z0 = cz - d / 2;
    const z1 = cz + d / 2;
    const ridgeHalf = Math.max(0.2, Math.abs(w - d) * 0.42);
    const wideX = w >= d;
    const rA = wideX ? { x: cx - ridgeHalf, y: yBase + h, z: cz } : { x: cx, y: yBase + h, z: cz - ridgeHalf };
    const rB = wideX ? { x: cx + ridgeHalf, y: yBase + h, z: cz } : { x: cx, y: yBase + h, z: cz + ridgeHalf };

    const stroke = terracottaLines ? 'rgba(92,38,18,0.28)' : 'rgba(22,18,14,0.24)';
    const pushFace = (pts3: Vec3[], n: Vec3) => {
      const len = Math.hypot(n.x, n.y, n.z) || 1;
      const nn = { x: n.x / len, y: n.y / len, z: n.z / len };
      const projected = pts3.map((p) => this.projectPoint(p, originX, originY, scale));
      const depth = projected.reduce((acc, p) => acc + p.depth, 0) / projected.length + 0.05;
      const pts = projected.map((p) => p.pt);
      items.push({
        depth,
        draw: (ctx) => {
          fillPoly(ctx, pts, shadeByNormal(roofHex, nn, 0.72, 0.34), stroke, 0.65);
          if (terracottaLines && pts.length >= 3) {
            ctx.strokeStyle = 'rgba(255,216,184,0.16)';
            ctx.lineWidth = 0.6;
            for (let i = 1; i < 6; i++) {
              const t = i / 6;
              const p1 = lerpVec2(pts[0], pts[1], t);
              const p2 = lerpVec2(pts[pts.length - 1], pts[pts.length === 4 ? 2 : 1], t);
              ctx.beginPath();
              ctx.moveTo(p1.x, p1.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.stroke();
            }
          }
        },
      });
    };

    if (wideX) {
      pushFace([{ x: x0, y: yBase, z: z1 }, { x: x1, y: yBase, z: z1 }, rB, rA], { x: 0, y: d / 2, z: h });
      pushFace([{ x: x1, y: yBase, z: z0 }, { x: x0, y: yBase, z: z0 }, rA, rB], { x: 0, y: d / 2, z: -h });
      pushFace([{ x: x0, y: yBase, z: z0 }, { x: x0, y: yBase, z: z1 }, rA], { x: -h, y: w / 2, z: 0 });
      pushFace([{ x: x1, y: yBase, z: z1 }, { x: x1, y: yBase, z: z0 }, rB], { x: h, y: w / 2, z: 0 });
    } else {
      pushFace([{ x: x0, y: yBase, z: z0 }, { x: x0, y: yBase, z: z1 }, rB, rA], { x: -h, y: w / 2, z: 0 });
      pushFace([{ x: x1, y: yBase, z: z1 }, { x: x1, y: yBase, z: z0 }, rA, rB], { x: h, y: w / 2, z: 0 });
      pushFace([{ x: x0, y: yBase, z: z1 }, { x: x1, y: yBase, z: z1 }, rB], { x: 0, y: d / 2, z: h });
      pushFace([{ x: x1, y: yBase, z: z0 }, { x: x0, y: yBase, z: z0 }, rA], { x: 0, y: d / 2, z: -h });
    }
  }

  /** Draws a recessed architectural glass window/slider onto a wall face quad q=[TL,BL,BR,TR]. */
  private drawWindowBay(
    ctx: CanvasRenderingContext2D,
    q: Vec2[],
    u0: number,
    u1: number,
    v0: number,
    v1: number,
    mullions: number,
    style: 'glass' | 'stained' | 'louver' | 'shopfront',
  ) {
    const outer = [
      bilerpQuad(q, u0, v0),
      bilerpQuad(q, u0, v1),
      bilerpQuad(q, u1, v1),
      bilerpQuad(q, u1, v0),
    ];

    // Dark anodized aluminum surround
    fillPoly(ctx, outer, '#232B32', 'rgba(18,24,29,0.55)', 0.5);

    const padU = Math.min(0.012, (u1 - u0) * 0.06);
    const padV = Math.min(0.032, (v1 - v0) * 0.08);
    const inner = [
      bilerpQuad(q, u0 + padU, v0 + padV),
      bilerpQuad(q, u0 + padU, v1 - padV),
      bilerpQuad(q, u1 - padU, v1 - padV),
      bilerpQuad(q, u1 - padU, v0 + padV),
    ];

    const grad = ctx.createLinearGradient(inner[0].x, inner[0].y, inner[2].x, inner[2].y);
    if (style === 'stained') {
      grad.addColorStop(0, '#3D7E94');
      grad.addColorStop(0.45, '#5DA4B0');
      grad.addColorStop(0.72, '#D79E52');
      grad.addColorStop(1, '#265363');
    } else if (style === 'shopfront') {
      grad.addColorStop(0, '#3C5866');
      grad.addColorStop(0.45, '#72929C');
      grad.addColorStop(0.78, '#D7C19A');
      grad.addColorStop(1, '#584B3C');
    } else if (style === 'louver') {
      grad.addColorStop(0, '#8A5D3B');
      grad.addColorStop(1, '#613E24');
    } else {
      // Modern cool sky reflection + subtle warm interior hint near bottom
      grad.addColorStop(0, '#2F5E72');
      grad.addColorStop(0.42, '#5C8EA0');
      grad.addColorStop(0.75, '#7EA4AF');
      grad.addColorStop(1, '#4C646B');
    }
    fillPoly(ctx, inner, grad);

    if (style === 'louver') {
      ctx.strokeStyle = 'rgba(42,24,12,0.55)';
      ctx.lineWidth = 0.9;
      for (let i = 1; i < 8; i++) {
        const vt = v0 + padV + ((v1 - v0 - padV * 2) * i) / 8;
        const pL = bilerpQuad(q, u0 + padU, vt);
        const pR = bilerpQuad(q, u1 - padU, vt);
        ctx.beginPath();
        ctx.moveTo(pL.x, pL.y);
        ctx.lineTo(pR.x, pR.y);
        ctx.stroke();
      }
      return;
    }

    // Diagonal specular sky sheen
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(inner[0].x, inner[0].y);
    ctx.lineTo(inner[1].x, inner[1].y);
    ctx.lineTo(inner[2].x, inner[2].y);
    ctx.lineTo(inner[3].x, inner[3].y);
    ctx.closePath();
    ctx.clip();

    const s1 = [
      bilerpQuad(q, u0 + (u1 - u0) * 0.14, v0),
      bilerpQuad(q, u0 + (u1 - u0) * 0.02, v1),
      bilerpQuad(q, u0 + (u1 - u0) * 0.19, v1),
      bilerpQuad(q, u0 + (u1 - u0) * 0.34, v0),
    ];
    fillPoly(ctx, s1, 'rgba(255,255,255,0.22)');

    const s2 = [
      bilerpQuad(q, u0 + (u1 - u0) * 0.44, v0),
      bilerpQuad(q, u0 + (u1 - u0) * 0.32, v1),
      bilerpQuad(q, u0 + (u1 - u0) * 0.37, v1),
      bilerpQuad(q, u0 + (u1 - u0) * 0.49, v0),
    ];
    fillPoly(ctx, s2, 'rgba(255,255,255,0.12)');

    // Subtle warm interior light floor glow for shopfront/residential glass
    const glow = [
      bilerpQuad(q, u0 + padU, v0 + (v1 - v0) * 0.56),
      bilerpQuad(q, u0 + padU, v1 - padV),
      bilerpQuad(q, u1 - padU, v1 - padV),
      bilerpQuad(q, u1 - padU, v0 + (v1 - v0) * 0.56),
    ];
    fillPoly(
      ctx,
      glow,
      style === 'shopfront' ? 'rgba(255,222,160,0.28)' : 'rgba(255,228,185,0.12)',
    );
    ctx.restore();

    // Aluminum mullions
    ctx.strokeStyle = '#242D35';
    ctx.lineWidth = Math.max(0.8, (outer[2].x - outer[1].x) * 0.014);
    for (let i = 1; i < mullions; i++) {
      const u = u0 + padU + ((u1 - u0 - padU * 2) * i) / mullions;
      const a = bilerpQuad(q, u, v0 + padV);
      const b = bilerpQuad(q, u, v1 - padV);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Subtle horizontal transom on tall commercial glass
    if (style === 'shopfront' || style === 'stained') {
      const a = bilerpQuad(q, u0 + padU, v0 + (v1 - v0) * 0.34);
      const b = bilerpQuad(q, u1 - padU, v0 + (v1 - v0) * 0.34);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  /** Draws a timber-slatted feature wall panel onto face quad q=[TL,BL,BR,TR]. */
  private drawTimberPanel(
    ctx: CanvasRenderingContext2D,
    q: Vec2[],
    u0: number,
    u1: number,
    v0: number,
    v1: number,
    vertical = true,
  ) {
    const poly = [
      bilerpQuad(q, u0, v0),
      bilerpQuad(q, u0, v1),
      bilerpQuad(q, u1, v1),
      bilerpQuad(q, u1, v0),
    ];
    fillPoly(ctx, poly, '#A67346', 'rgba(65,39,20,0.32)', 0.5);

    ctx.strokeStyle = 'rgba(58,34,17,0.38)';
    ctx.lineWidth = 0.7;
    const count = vertical ? 9 : 7;
    for (let i = 1; i < count; i++) {
      if (vertical) {
        const u = u0 + ((u1 - u0) * i) / count;
        const a = bilerpQuad(q, u, v0);
        const b = bilerpQuad(q, u, v1);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else {
        const v = v0 + ((v1 - v0) * i) / count;
        const a = bilerpQuad(q, u0, v);
        const b = bilerpQuad(q, u1, v);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }

  /** Draws a subtle ambient occlusion strip just under the roof slab overhang. */
  private drawSoffitShadow(ctx: CanvasRenderingContext2D, q: Vec2[], depth = 0.14) {
    const shadow = [
      bilerpQuad(q, 0, 0),
      bilerpQuad(q, 0, depth),
      bilerpQuad(q, 1, depth),
      bilerpQuad(q, 1, 0),
    ];
    fillPoly(ctx, shadow, 'rgba(22,30,38,0.16)');
  }

  /** Draws an architectural front entrance door with brass pull handle. */
  private drawFrontDoor(
    ctx: CanvasRenderingContext2D,
    q: Vec2[],
    u0: number,
    u1: number,
    v0 = 0.24,
    v1 = 1.0,
  ) {
    const frame = [
      bilerpQuad(q, u0, v0),
      bilerpQuad(q, u0, v1),
      bilerpQuad(q, u1, v1),
      bilerpQuad(q, u1, v0),
    ];
    fillPoly(ctx, frame, '#252A30');

    const pad = (u1 - u0) * 0.08;
    const leaf = [
      bilerpQuad(q, u0 + pad, v0 + 0.04),
      bilerpQuad(q, u0 + pad, v1),
      bilerpQuad(q, u1 - pad, v1),
      bilerpQuad(q, u1 - pad, v0 + 0.04),
    ];
    fillPoly(ctx, leaf, '#6E472B');

    // Horizontal wood grooves
    ctx.strokeStyle = 'rgba(40,22,12,0.38)';
    ctx.lineWidth = 0.6;
    for (const vt of [0.46, 0.68, 0.86]) {
      const a = bilerpQuad(q, u0 + pad, vt);
      const b = bilerpQuad(q, u1 - pad, vt);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Long brushed-brass pull bar
    const hTop = bilerpQuad(q, u1 - pad * 2.1, v0 + 0.22);
    const hBot = bilerpQuad(q, u1 - pad * 2.1, v0 + 0.56);
    ctx.strokeStyle = '#DFC086';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hTop.x, hTop.y);
    ctx.lineTo(hBot.x, hBot.y);
    ctx.stroke();
  }

  /** Draws subtle sculpted architectural trees (tapered trunk + shaded layered foliage spheres). */
  private addArchitecturalTree(
    items: RenderItem[],
    tx: number,
    tz: number,
    size: number,
    originX: number,
    originY: number,
    scale: number,
    palette: 'olive' | 'cypress' = 'olive',
  ) {
    const trunkH = 1.25 * size;
    // Soft ground contact shadow disc
    const shadowPos = this.projectPoint({ x: tx + 0.35 * size, y: 0.09, z: tz + 0.15 * size }, originX, originY, scale);
    items.push({
      depth: shadowPos.depth - 0.12,
      draw: (ctx) => {
        ctx.save();
        ctx.fillStyle = 'rgba(30,44,32,0.16)';
        ctx.beginPath();
        ctx.ellipse(
          shadowPos.pt.x,
          shadowPos.pt.y,
          1.25 * size * scale,
          0.62 * size * scale,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.restore();
      },
    });

    // Tapered trunk
    this.addArchBox(
      items,
      tx,
      0.08,
      tz,
      0.19 * size,
      trunkH,
      0.19 * size,
      { topColor: '#6E523B', wallColor: '#7C5D44', stroke: 'rgba(42,28,18,0.15)', ambient: 0.68 },
      originX,
      originY,
      scale,
    );

    const orbs: CanopyOrb[] =
      palette === 'cypress'
        ? [
            { x: tx, y: 0.08 + trunkH + 0.35 * size, z: tz, radius: 0.62 * size, color: '#4B6B4F' },
            { x: tx - 0.15 * size, y: 0.08 + trunkH + 0.92 * size, z: tz - 0.08 * size, radius: 0.54 * size, color: '#587A5A' },
            { x: tx + 0.12 * size, y: 0.08 + trunkH + 1.45 * size, z: tz + 0.08 * size, radius: 0.42 * size, color: '#6E916D' },
            { x: tx - 0.05 * size, y: 0.08 + trunkH + 1.92 * size, z: tz, radius: 0.28 * size, color: '#83A67F' },
          ]
        : [
            { x: tx + 0.32 * size, y: 0.08 + trunkH + 0.36 * size, z: tz + 0.22 * size, radius: 0.64 * size, color: '#4E6B4C' },
            { x: tx - 0.36 * size, y: 0.08 + trunkH + 0.44 * size, z: tz - 0.14 * size, radius: 0.68 * size, color: '#587856' },
            { x: tx + 0.12 * size, y: 0.08 + trunkH + 0.62 * size, z: tz - 0.34 * size, radius: 0.56 * size, color: '#62855E' },
            { x: tx - 0.1 * size, y: 0.08 + trunkH + 0.86 * size, z: tz + 0.12 * size, radius: 0.72 * size, color: '#6D9268' },
            { x: tx - 0.26 * size, y: 0.08 + trunkH + 1.15 * size, z: tz - 0.06 * size, radius: 0.46 * size, color: '#84AA7B' },
          ];

    for (const orb of orbs) {
      const p = this.projectPoint({ x: orb.x, y: orb.y, z: orb.z }, originX, originY, scale);
      const rPx = Math.max(4, orb.radius * scale);
      items.push({
        depth: p.depth,
        draw: (ctx) => {
          const g = ctx.createRadialGradient(
            p.pt.x - rPx * 0.32,
            p.pt.y - rPx * 0.34,
            rPx * 0.12,
            p.pt.x,
            p.pt.y,
            rPx,
          );
          g.addColorStop(0, shadeColor(orb.color, 1.24, 10, 0));
          g.addColorStop(0.55, orb.color);
          g.addColorStop(1, shadeColor(orb.color, 0.72, 0, 8));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.pt.x, p.pt.y, rPx, 0, Math.PI * 2);
          ctx.fill();
        },
      });
    }
  }

  private addFurnitureItem(
    items: RenderItem[],
    item: FurnitureSpec,
    yBase: number,
    pw: number,
    pd: number,
    setback: number,
    originX: number,
    originY: number,
    scale: number,
  ) {
    const isRot = item.rotation === 90 || item.rotation === 270;
    const fw = (isRot ? item.depth : item.width) * setback;
    const fd = (isRot ? item.width : item.depth) * setback;
    const fx = (item.x - pw / 2) * setback;
    const fz = (item.z - pd / 2) * setback;

    switch (item.kind) {
      case 'sofa': {
        this.addArchBox(items, fx, yBase, fz, fw, 0.42, fd, { topColor: '#365866', wallColor: '#26414C' }, originX, originY, scale);
        this.addArchBox(items, fx, yBase + 0.42, fz - fd * 0.34, fw, 0.34, fd * 0.28, { topColor: '#2B4854', wallColor: '#1E353E' }, originX, originY, scale);
        break;
      }
      case 'cama_casal':
      case 'cama_solteiro': {
        this.addArchBox(items, fx, yBase, fz, fw, 0.36, fd, { topColor: '#486E7D', wallColor: '#6E482B' }, originX, originY, scale);
        // Folded warm terracotta throw blanket
        this.addArchBox(items, fx, yBase + 0.36, fz + fd * 0.22, fw * 0.96, 0.09, fd * 0.42, { topColor: '#C46F3D', wallColor: '#9C5228' }, originX, originY, scale);
        // Dark headboard + warm ivory pillows
        this.addArchBox(items, fx, yBase + 0.36, fz - fd * 0.36, fw * 0.78, 0.14, fd * 0.22, { topColor: '#EDE6D8', wallColor: '#2B333B' }, originX, originY, scale);
        break;
      }
      case 'mesa_jantar':
      case 'mesa_escritorio': {
        this.addArchBox(items, fx, yBase, fz, fw * 0.18, 0.68, fd * 0.18, { topColor: '#2A3038', wallColor: '#1E242B' }, originX, originY, scale);
        this.addArchBox(items, fx, yBase + 0.68, fz, fw, 0.09, fd, { topColor: '#8B5C38', wallColor: '#694326' }, originX, originY, scale);
        break;
      }
      case 'bancada_cozinha':
      case 'balcao_loja': {
        this.addArchBox(items, fx, yBase, fz, fw, 0.85, fd, { topColor: '#313942', wallColor: '#2B4A54' }, originX, originY, scale);
        break;
      }
      case 'sanitario': {
        this.addArchBox(items, fx, yBase, fz, fw * 0.6, 0.44, fd * 0.72, { topColor: '#F2F5F7', wallColor: '#6E492D' }, originX, originY, scale);
        break;
      }
      case 'guarda_roupa': {
        this.addArchBox(items, fx, yBase, fz, fw, 1.45, fd, { topColor: '#93643B', wallColor: '#734C2B' }, originX, originY, scale);
        break;
      }
      case 'jacuzzi': {
        this.addArchBox(items, fx, yBase, fz, fw, 0.52, fd, { topColor: '#EDF6F8', wallColor: '#CFDCE0' }, originX, originY, scale);
        this.addArchBox(items, fx, yBase + 0.52, fz, fw * 0.78, 0.06, fd * 0.74, { topColor: '#43BDD0', wallColor: '#1E7E8F' }, originX, originY, scale);
        break;
      }
      case 'cinema_tela': {
        this.addArchBox(items, fx, yBase, fz + fd * 0.08, fw * 0.9, 0.42, fd * 0.85, { topColor: '#694326', wallColor: '#4E311B' }, originX, originY, scale);
        this.addArchBox(items, fx, yBase + 0.42, fz - fd * 0.25, fw, 1.45, Math.max(0.14, fd * 0.3), { topColor: '#1F2C38', wallColor: '#2A638C' }, originX, originY, scale);
        break;
      }
      case 'esteira_gym': {
        this.addArchBox(items, fx, yBase, fz, fw * 0.88, 0.24, fd * 0.92, { topColor: '#262C33', wallColor: '#1B2026' }, originX, originY, scale);
        this.addArchBox(items, fx, yBase + 0.24, fz - fd * 0.34, fw * 0.82, 0.95, Math.max(0.18, fd * 0.16), { topColor: '#3D4852', wallColor: '#232B33' }, originX, originY, scale);
        break;
      }
      case 'piano': {
        this.addArchBox(items, fx, yBase, fz - fd * 0.06, fw * 0.92, 0.88, fd * 0.82, { topColor: '#1C2026', wallColor: '#101317' }, originX, originY, scale);
        this.addArchBox(items, fx, yBase + 0.62, fz + fd * 0.38, fw * 0.78, 0.12, fd * 0.16, { topColor: '#F5F2EA', wallColor: '#C8C1B4' }, originX, originY, scale);
        break;
      }
      case 'mesa_bilhar': {
        this.addArchBox(items, fx, yBase, fz, fw, 0.74, fd, { topColor: '#7A502F', wallColor: '#56361E' }, originX, originY, scale);
        this.addArchBox(items, fx, yBase + 0.74, fz, fw * 0.86, 0.08, fd * 0.82, { topColor: '#138260', wallColor: '#0C5C44' }, originX, originY, scale);
        break;
      }
      case 'banco_igreja':
      case 'altar': {
        this.addArchBox(items, fx, yBase, fz, fw, 0.56, fd, { topColor: '#8A5D36', wallColor: '#684324' }, originX, originY, scale);
        break;
      }
      default: {
        this.addArchBox(items, fx, yBase, fz, fw, 0.48, fd, { topColor: '#8B623D', wallColor: '#68472A' }, originX, originY, scale);
      }
    }
  }

  public draw() {
    const dpr = this.logicalPixelRatio ?? Math.min(window.devicePixelRatio || 1, 2);
    const width = this.canvas.width / dpr;
    const height = this.canvas.height / dpr;
    const ctx = this.ctx;
    const isPresentation = this.atmosphere === 'presentation';

    // 1. Crisp warm daylight architectural backdrop (with rich sky, clouds & distant horizon in presentation mode)
    if (isPresentation) {
      const horizonY = height * 0.61;
      const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
      sky.addColorStop(0, '#5A93C2');
      sky.addColorStop(0.36, '#8EC0E2');
      sky.addColorStop(0.74, '#CFE4F0');
      sky.addColorStop(1, '#F6EFE1');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, horizonY + 4);

      // Warm daylight sun bloom aligned with SUN_DIR (upper left)
      const sunX = width * 0.22;
      const sunY = height * 0.2;
      const sunBloom = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, Math.max(width, height) * 0.52);
      sunBloom.addColorStop(0, 'rgba(255,252,238,0.88)');
      sunBloom.addColorStop(0.18, 'rgba(255,246,220,0.42)');
      sunBloom.addColorStop(0.55, 'rgba(255,242,212,0.1)');
      sunBloom.addColorStop(1, 'rgba(255,242,212,0)');
      ctx.fillStyle = sunBloom;
      ctx.fillRect(0, 0, width, height);

      // Soft painterly cumulus clouds (single unified path with soft gradient fill — zero overlapping ellipse seams)
      const paintCloud = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
        ctx.save();
        const cg = ctx.createLinearGradient(cx, cy - ry * 1.1, cx, cy + ry * 0.9);
        cg.addColorStop(0, `rgba(255,255,255,${alpha})`);
        cg.addColorStop(1, `rgba(244,248,252,${alpha * 0.35})`);
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(cx - rx * 1.05, cy + ry * 0.45);
        ctx.bezierCurveTo(cx - rx * 1.15, cy - ry * 0.15, cx - rx * 0.72, cy - ry * 0.55, cx - rx * 0.38, cy - ry * 0.35);
        ctx.bezierCurveTo(cx - rx * 0.25, cy - ry * 1.05, cx + rx * 0.28, cy - ry * 1.08, cx + rx * 0.42, cy - ry * 0.42);
        ctx.bezierCurveTo(cx + rx * 0.78, cy - ry * 0.62, cx + rx * 1.18, cy - ry * 0.08, cx + rx * 1.04, cy + ry * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      paintCloud(width * 0.17, height * 0.2, width * 0.085, height * 0.036, 0.72);
      paintCloud(width * 0.52, height * 0.13, width * 0.115, height * 0.034, 0.66);
      paintCloud(width * 0.82, height * 0.21, width * 0.095, height * 0.038, 0.7);
      paintCloud(width * 0.69, height * 0.32, width * 0.072, height * 0.024, 0.44);

      // Distant atmospheric hills (far cool ridge + closer warm sage ridge)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.bezierCurveTo(width * 0.18, horizonY - height * 0.06, width * 0.32, horizonY - height * 0.02, width * 0.52, horizonY - height * 0.055);
      ctx.bezierCurveTo(width * 0.72, horizonY - height * 0.09, width * 0.88, horizonY - height * 0.035, width, horizonY - height * 0.06);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fillStyle = '#B7C9C3';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, horizonY + height * 0.015);
      ctx.bezierCurveTo(width * 0.14, horizonY - height * 0.025, width * 0.36, horizonY + height * 0.01, width * 0.58, horizonY - height * 0.018);
      ctx.bezierCurveTo(width * 0.78, horizonY - height * 0.038, width * 0.92, horizonY + height * 0.004, width, horizonY - height * 0.012);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fillStyle = '#9BB196';
      ctx.fill();
      ctx.restore();

      // Sunlit ground meadow / presentation apron fading softly forward
      const ground = ctx.createLinearGradient(0, horizonY, 0, height);
      ground.addColorStop(0, '#AEBE9E');
      ground.addColorStop(0.28, '#D7DAC7');
      ground.addColorStop(0.68, '#ECE7DA');
      ground.addColorStop(1, '#E2DCCE');
      ctx.fillStyle = ground;
      ctx.fillRect(0, horizonY + height * 0.008, width, height - horizonY);

      // Soft organic treeline silhouettes along horizon behind the house
      ctx.save();
      ctx.fillStyle = 'rgba(112, 136, 102, 0.28)';
      ctx.beginPath();
      ctx.moveTo(0, horizonY + height * 0.012);
      for (let i = 0; i <= 40; i++) {
        const tx = (i / 40) * width;
        const hVar =
          6 +
          Math.abs(Math.sin(i * 0.85)) * 11 +
          Math.abs(Math.cos(i * 1.9)) * 7;
        ctx.lineTo(tx, horizonY + height * 0.01 - hVar);
      }
      ctx.lineTo(width, horizonY + height * 0.018);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#DCE8EF');
      sky.addColorStop(0.46, '#EEF3F5');
      sky.addColorStop(1, '#F6F1E6');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // Subtle sunlit halo behind the hero architecture
      const halo = ctx.createRadialGradient(
        width * 0.46,
        height * 0.36,
        10,
        width * 0.46,
        height * 0.42,
        Math.max(width, height) * 0.55,
      );
      halo.addColorStop(0, 'rgba(255,250,236,0.75)');
      halo.addColorStop(0.55, 'rgba(255,248,232,0.18)');
      halo.addColorStop(1, 'rgba(255,248,232,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height);
    }

    const spec = this.spec;
    const pw = spec.plotWidth;
    const pd = spec.plotDepth;
    const stories = Math.max(1, Math.min(10, spec.stories));
    const storyH = spec.buildingType === 'igreja' ? 3.5 : spec.buildingType === 'escritorio' ? 3.1 : 2.95;
    const totalH = stories * storyH + (spec.buildingType === 'igreja' ? 3.6 : 1.15);
    const maxSpan = Math.max(pw * 1.1, pd * 1.1, totalH * 1.48);
    const scale = (Math.min(width * 0.78, height * 0.86) / maxSpan) * (isPresentation ? 0.86 : 0.9) * this.zoomLevel;
    const originX = width * 0.5;
    const originY = height * (this.pitch > 0.95 ? 0.53 : isPresentation ? 0.65 : 0.66) + Math.min(stories - 1, 5) * (this.pitch > 0.95 ? 3 : 8);

    // Soft floating ground contact shadow directly below plinth (seamless feathering, zero hard edge)
    ctx.save();
    const shOffsetX = isPresentation ? 18 : 0;
    const shOffsetY = isPresentation ? 24 : 24;
    const shRadiusX = scale * Math.max(pw, pd) * (isPresentation ? 0.84 : 0.74);
    const shGrad = ctx.createRadialGradient(0, 0, shRadiusX * 0.08, 0, 0, shRadiusX);
    shGrad.addColorStop(0, isPresentation ? 'rgba(22,30,36,0.24)' : 'rgba(28,36,42,0.22)');
    shGrad.addColorStop(0.45, isPresentation ? 'rgba(22,30,36,0.1)' : 'rgba(28,36,42,0.09)');
    shGrad.addColorStop(0.78, 'rgba(22,30,36,0.025)');
    shGrad.addColorStop(1, 'rgba(28,36,42,0)');
    ctx.translate(originX + shOffsetX * 0.5, originY + shOffsetY);
    ctx.scale(1, isPresentation ? 0.42 : 0.48);
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.arc(0, 0, shRadiusX, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const items: RenderItem[] = [];

    // 2. Multi-tier Architectural Maquette Plinth (dark slate base + travertine rim + lush lawn)
    this.addArchBox(
      items,
      0,
      -0.78,
      0,
      pw + 2.2,
      0.66,
      pd + 2.2,
      { topColor: '#363E46', wallColor: '#293037', stroke: 'rgba(18,22,26,0.35)', ambient: 0.76, diffuse: 0.2 },
      originX,
      originY,
      scale,
    );
    this.addArchBox(
      items,
      0,
      -0.12,
      0,
      pw + 1.15,
      0.2,
      pd + 1.15,
      { topColor: '#DFD7C8', wallColor: '#C4BBA9', stroke: 'rgba(42,36,28,0.12)', ambient: 0.8 },
      originX,
      originY,
      scale,
    );
    this.addArchBox(
      items,
      0,
      0.08,
      0,
      pw,
      0.06,
      pd,
      {
        topColor: spec.buildingType === 'escritorio' || spec.buildingType === 'loja' ? '#DCD9D1' : '#85A073',
        wallColor: '#698359',
        stroke: 'rgba(42,58,34,0.12)',
        topExtra: (c, q) => {
          // Subtle mowing stripes on residential lawns
          if (spec.buildingType === 'casa' || spec.buildingType === 'igreja') {
            c.save();
            for (let i = 0; i < 6; i += 2) {
              const u0 = i / 6;
              const u1 = (i + 1) / 6;
              fillPoly(
                c,
                [bilerpQuad(q, u0, 0), bilerpQuad(q, u0, 1), bilerpQuad(q, u1, 1), bilerpQuad(q, u1, 0)],
                'rgba(255,255,240,0.06)',
              );
            }
            c.restore();
          } else {
            // Urban plaza paver grid
            c.strokeStyle = 'rgba(70,76,82,0.12)';
            c.lineWidth = 0.6;
            for (let i = 1; i < 8; i++) {
              const t = i / 8;
              const a = bilerpQuad(q, t, 0);
              const b = bilerpQuad(q, t, 1);
              c.beginPath();
              c.moveTo(a.x, a.y);
              c.lineTo(b.x, b.y);
              c.stroke();
              const d = bilerpQuad(q, 0, t);
              const e = bilerpQuad(q, 1, t);
              c.beginPath();
              c.moveTo(d.x, d.y);
              c.lineTo(e.x, e.y);
              c.stroke();
            }
          }
        },
      },
      originX,
      originY,
      scale,
    );

    // Compute footprint bounds from rooms
    let minX = pw;
    let maxX = 0;
    let minZ = pd;
    let maxZ = 0;
    for (const r of spec.rooms) {
      minX = Math.min(minX, r.x);
      maxX = Math.max(maxX, r.x + r.width);
      minZ = Math.min(minZ, r.z);
      maxZ = Math.max(maxZ, r.z + r.depth);
    }
    const footW = Math.max(4.4, maxX - minX);
    const footD = Math.max(4.2, maxZ - minZ);
    const footCx = (minX + maxX) / 2 - pw / 2;
    const footCz = (minZ + maxZ) / 2 - pd / 2;

    // 3. Landscape details: Concrete driveway, stepping stones, perimeter hedges
    if (spec.buildingType === 'casa') {
      // Stone driveway slab right-front
      const drvW = Math.min(3.3, pw * 0.24);
      const drvD = Math.max(1.8, pd / 2 - (footCz + footD / 2) - 0.15);
      if (drvD > 0.6) {
        this.addArchBox(
          items,
          footCx + footW * 0.3,
          0.14,
          footCz + footD / 2 + drvD / 2 + 0.05,
          drvW,
          0.04,
          drvD,
          { topColor: '#CFCAC0', wallColor: '#ABA59B', stroke: 'rgba(50,50,50,0.08)' },
          originX,
          originY,
          scale,
        );
      }

      // Floating travertine stepping stones leading to front entrance
      const frontEdgeZ = footCz + footD / 2;
      for (let i = 0; i < 3; i++) {
        const sz = frontEdgeZ + 0.55 + i * 0.85;
        if (sz + 0.3 < pd / 2) {
          this.addArchBox(
            items,
            footCx - footW * 0.14,
            0.14,
            sz,
            1.35,
            0.045,
            0.55,
            { topColor: '#ECE7DC', wallColor: '#C9C1B2' },
            originX,
            originY,
            scale,
          );
        }
      }

      // Subtle clipped garden hedges along back corner
      this.addArchBox(
        items,
        -pw * 0.34,
        0.14,
        -pd * 0.44,
        pw * 0.28,
        0.58,
        0.65,
        { topColor: '#5C7E55', wallColor: '#486843', stroke: 'rgba(28,46,24,0.14)' },
        originX,
        originY,
        scale,
      );
    }

    // 4. Swimming Pool with timber deck, travertine coping & water gradient shimmer
    if (spec.hasPool && spec.buildingType === 'casa') {
      const poolW = Math.min(3.5, pw * 0.26);
      const poolD = Math.min(2.15, pd * 0.2);
      const px = pw * 0.27;
      const pz = pd * 0.34;
      // Timber pool deck apron
      this.addArchBox(
        items,
        px,
        0.14,
        pz,
        poolW + 1.0,
        0.05,
        poolD + 0.85,
        {
          topColor: '#B88B5E',
          wallColor: '#8E6642',
          topExtra: (c, q) => {
            c.strokeStyle = 'rgba(72,46,24,0.34)';
            c.lineWidth = 0.6;
            for (let i = 1; i < 10; i++) {
              const t = i / 10;
              const a = bilerpQuad(q, t, 0);
              const b = bilerpQuad(q, t, 1);
              c.beginPath();
              c.moveTo(a.x, a.y);
              c.lineTo(b.x, b.y);
              c.stroke();
            }
          },
        },
        originX,
        originY,
        scale,
      );
      // Travertine stone coping rim
      this.addArchBox(
        items,
        px,
        0.19,
        pz,
        poolW + 0.38,
        0.06,
        poolD + 0.38,
        { topColor: '#ECE7DC', wallColor: '#CCC3B3' },
        originX,
        originY,
        scale,
      );
      // Water volume with caustic shimmer
      this.addArchBox(
        items,
        px,
        0.2,
        pz,
        poolW,
        0.06,
        poolD,
        {
          topColor: '#4EB0C2',
          wallColor: '#2E7E8F',
          stroke: 'rgba(18,74,88,0.22)',
          depthBias: 0.02,
          topExtra: (c, q) => {
            const wg = c.createLinearGradient(q[0].x, q[0].y, q[2].x, q[2].y);
            wg.addColorStop(0, '#6AD0DC');
            wg.addColorStop(0.5, '#3A9CB0');
            wg.addColorStop(1, '#267788');
            fillPoly(c, q, wg);
            // Diagonal sunlit ripple glints
            c.strokeStyle = 'rgba(255,255,255,0.42)';
            c.lineWidth = 1;
            for (const [u0, v0, u1, v1] of [
              [0.12, 0.25, 0.42, 0.14],
              [0.36, 0.62, 0.72, 0.48],
              [0.58, 0.8, 0.86, 0.7],
            ]) {
              const a = bilerpQuad(q, u0, v0);
              const b = bilerpQuad(q, u1, v1);
              c.beginPath();
              c.moveTo(a.x, a.y);
              c.lineTo(b.x, b.y);
              c.stroke();
            }
          },
        },
        originX,
        originY,
        scale,
      );
    }

    // 5. Floor slabs, volumes, glazing, timber louvers & cutaway interior
    const archStyle: ArchitecturalStyle =
      spec.architecturalStyle && spec.architecturalStyle in ARCHITECTURAL_STYLE_PALETTES
        ? spec.architecturalStyle
        : 'livre';
    const stylePalette = ARCHITECTURAL_STYLE_PALETTES[archStyle];
    const wallBaseHex =
      spec.buildingType === 'escritorio'
        ? '#E7EEF2'
        : spec.buildingType === 'igreja'
          ? '#F6F2EA'
          : stylePalette.wallColor;
    const fasciaHex =
      spec.buildingType === 'igreja'
        ? '#4C3D35'
        : archStyle === 'americano'
          ? '#FAF9F6'
          : stylePalette.trimColor;

    const safeActiveFloor = Math.max(0, Math.min(stories - 1, this.activeFloorIndex));
    const maxVisibleFloor = this.roofCutaway ? safeActiveFloor : stories - 1;
    const roomLabelAnchors: { x: number; y: number; name: string; dims: string; area: string; areaVal: number }[] = [];

    for (let floor = 0; floor <= maxVisibleFloor; floor++) {
      const yBase = 0.14 + floor * storyH;
      const isCutawayFloor = this.roofCutaway && floor === safeActiveFloor;
      const setback = floor === 0 ? 1 : floor === 1 ? 0.94 : floor === 2 ? 0.88 : 0.82;
      const fw = footW * setback;
      const fd = footD * setback;

      if (isCutawayFloor) {
        // Architectural section cutaway: crisp floor pads, charcoal-capped thin walls & furniture
        this.addArchBox(
          items,
          footCx,
          yBase,
          footCz,
          fw + 0.35,
          0.18,
          fd + 0.35,
          { topColor: '#DDD7CC', wallColor: '#B8B0A2' },
          originX,
          originY,
          scale,
        );

        const wallH = 1.42;
        const activeRooms = getFloorRooms(spec, floor);
        for (const room of activeRooms) {
          const rx = (room.x + room.width / 2 - pw / 2) * setback;
          const rz = (room.z + room.depth / 2 - pd / 2) * setback;
          const rw = Math.max(0.8, room.width * setback);
          const rd = Math.max(0.8, room.depth * setback);
          if (this.showRoomDimensions && floor === safeActiveFloor) {
            const pCenter = this.projectPoint(
              { x: rx, y: yBase + 0.65, z: rz },
              originX,
              originY,
              scale,
            );
            const areaVal = Math.round(room.width * room.depth * 10) / 10;
            roomLabelAnchors.push({
              x: pCenter.pt.x,
              y: pCenter.pt.y,
              name: room.name.length > 14 ? `${room.name.slice(0, 13)}…` : room.name,
              dims: `${room.width.toFixed(1)}×${room.depth.toFixed(1)}m`,
              area: `${areaVal} m²`,
              areaVal,
            });
          }

          // Room tile/wood floor with rich visual contrast per room type
          const roomFloorHex =
            room.kind === 'bedroom' || room.kind === 'closet'
              ? '#C99B6B'
              : room.kind === 'bath'
                ? '#62909E'
                : room.kind === 'kitchen'
                  ? '#8D9AA6'
                  : room.kind === 'terrace'
                    ? '#BD8860'
                    : room.kind === 'garage'
                      ? '#848E98'
                      : '#CBB89C';
          this.addArchBox(
            items,
            rx,
            yBase + 0.18,
            rz,
            Math.max(0.4, rw - 0.16),
            0.05,
            Math.max(0.4, rd - 0.16),
            {
              topColor: roomFloorHex,
              wallColor: shadeColor(roomFloorHex, 0.82),
              stroke: 'rgba(29,35,42,0.18)',
              topExtra: (c, q) => {
                c.strokeStyle = 'rgba(29,35,42,0.11)';
                c.lineWidth = 0.5;
                for (let g = 1; g < 4; g++) {
                  const t = g / 4;
                  const a = bilerpQuad(q, t, 0);
                  const b = bilerpQuad(q, t, 1);
                  c.beginPath();
                  c.moveTo(a.x, a.y);
                  c.lineTo(b.x, b.y);
                  c.stroke();
                  const d = bilerpQuad(q, 0, t);
                  const e = bilerpQuad(q, 1, t);
                  c.beginPath();
                  c.moveTo(d.x, d.y);
                  c.lineTo(e.x, e.y);
                  c.stroke();
                }
              },
            },
            originX,
            originY,
            scale,
          );

          // Crisp architectural cutaway walls capped in dark graphite (#232A30) with warm toned plaster
          this.addArchBox(
            items,
            rx,
            yBase + 0.23,
            rz - rd / 2 + 0.08,
            rw,
            wallH,
            0.16,
            { topColor: '#232A30', wallColor: '#DFD6C7', stroke: 'rgba(29,35,42,0.2)' },
            originX,
            originY,
            scale,
          );
          this.addArchBox(
            items,
            rx - rw / 2 + 0.08,
            yBase + 0.23,
            rz,
            0.16,
            wallH,
            rd,
            { topColor: '#232A30', wallColor: '#DFD6C7', stroke: 'rgba(29,35,42,0.2)' },
            originX,
            originY,
            scale,
          );
        }

        // Miniature 3D furniture inside rooms (ground floor uses spec.furniture directly)
        if (floor === 0) {
          const furn = spec.furniture ?? [];
          for (const item of furn) {
            this.addFurnitureItem(items, item, yBase + 0.23, pw, pd, setback, originX, originY, scale);
          }
        }
        continue;
      }

      // Ground raised concrete terrace / upper floor cantilevered slab
      const slabOverhang = floor === 0 ? 0.55 : 0.72;
      this.addArchBox(
        items,
        footCx,
        yBase,
        footCz,
        fw + slabOverhang,
        0.24,
        fd + slabOverhang,
        { topColor: '#E5DFD3', wallColor: fasciaHex, stroke: 'rgba(18,22,26,0.22)' },
        originX,
        originY,
        scale,
      );

      // Subtle architectural body volume
      const bodyH = storyH - 0.24;
      const bodyY = yBase + 0.24;

      this.addArchBox(
        items,
        footCx,
        bodyY,
        footCz,
        fw,
        bodyH,
        fd,
        {
          topColor: '#ECE7DC',
          wallColor: wallBaseHex,
          stroke: 'rgba(29,35,42,0.09)',
          frontExtra: (c, q) => {
            this.drawSoffitShadow(c, q, 0.14);
            if (spec.buildingType === 'igreja') {
              // Tall symmetrical stained-glass lancet bays
              this.drawWindowBay(c, q, 0.1, 0.23, 0.18, 0.78, 1, 'stained');
              this.drawWindowBay(c, q, 0.77, 0.9, 0.18, 0.78, 1, 'stained');
              // Warm grand double sanctuary doors
              this.drawFrontDoor(c, q, 0.4, 0.6, 0.34, 1.0);
              return;
            }
            if (spec.buildingType === 'escritorio') {
              // Sleek full-width curtain wall + vertical brise-soleil fins
              this.drawWindowBay(c, q, 0.06, 0.94, 0.14, 0.88, 6, 'glass');
              this.drawTimberPanel(c, q, 0.82, 0.94, 0.14, 0.88, true);
              return;
            }
            if (floor === 0 && (spec.buildingType === 'loja' || spec.buildingType === 'restaurante')) {
              this.drawWindowBay(c, q, 0.06, 0.68, 0.24, 0.98, 3, 'shopfront');
              this.drawFrontDoor(c, q, 0.73, 0.88, 0.3, 1.0);
              return;
            }
            if (floor === 0) {
              if (archStyle === 'chines') {
                // Symmetrical vermilion pillars & framed doorway + lattice windows
                const beam = [bilerpQuad(q, 0.04, 0.08), bilerpQuad(q, 0.04, 0.16), bilerpQuad(q, 0.96, 0.16), bilerpQuad(q, 0.96, 0.08)];
                fillPoly(c, beam, '#A82820', '#6E1813', 0.6);
                for (const pu of [0.06, 0.34, 0.66, 0.92]) {
                  const col = [bilerpQuad(q, pu, 0.12), bilerpQuad(q, pu, 1.0), bilerpQuad(q, pu + 0.032, 1.0), bilerpQuad(q, pu + 0.032, 0.12)];
                  fillPoly(c, col, '#A82820', '#6E1813', 0.45);
                }
                this.drawFrontDoor(c, q, 0.42, 0.58, 0.25, 1.0);
                this.drawWindowBay(c, q, 0.12, 0.31, 0.26, 0.78, 2, 'glass');
                this.drawWindowBay(c, q, 0.71, 0.89, 0.26, 0.78, 2, 'glass');
              } else if (archStyle === 'japones') {
                // Charred wood (Shou Sugi Ban) wing + cedar koshi vertical slats
                const charred = [bilerpQuad(q, 0.56, 0.06), bilerpQuad(q, 0.56, 1.0), bilerpQuad(q, 0.96, 1.0), bilerpQuad(q, 0.96, 0.06)];
                fillPoly(c, charred, '#2B2A29', 'rgba(18,16,14,0.35)', 0.5);
                this.drawTimberPanel(c, q, 0.06, 0.36, 0.08, 1.0, true);
                this.drawFrontDoor(c, q, 0.14, 0.28, 0.26, 1.0);
                this.drawWindowBay(c, q, 0.4, 0.54, 0.2, 0.94, 1, 'glass');
                this.drawWindowBay(c, q, 0.64, 0.88, 0.26, 0.78, 2, 'glass');
              } else if (archStyle === 'mediterraneo') {
                // Sun-washed stucco with muted sage wooden shutters
                this.drawFrontDoor(c, q, 0.14, 0.29, 0.24, 1.0);
                const sh = (u0: number, u1: number) =>
                  fillPoly(c, [bilerpQuad(q, u0, 0.26), bilerpQuad(q, u0, 0.78), bilerpQuad(q, u1, 0.78), bilerpQuad(q, u1, 0.26)], stylePalette.shutterColor);
                sh(0.39, 0.44);
                this.drawWindowBay(c, q, 0.45, 0.62, 0.26, 0.78, 2, 'glass');
                sh(0.63, 0.68);
                sh(0.73, 0.78);
                this.drawWindowBay(c, q, 0.79, 0.91, 0.26, 0.78, 1, 'glass');
                sh(0.92, 0.96);
              } else if (archStyle === 'tropical') {
                this.drawTimberPanel(c, q, 0.05, 0.32, 0.06, 1.0, true);
                this.drawFrontDoor(c, q, 0.12, 0.26, 0.22, 1.0);
                this.drawWindowBay(c, q, 0.36, 0.72, 0.14, 0.98, 3, 'glass');
                this.drawTimberPanel(c, q, 0.75, 0.95, 0.1, 0.98, true);
              } else if (archStyle === 'europeu') {
                // Clean monolithic plaster with tall minimal glazing & dark zinc band
                this.drawWindowBay(c, q, 0.06, 0.32, 0.12, 0.96, 2, 'glass');
                this.drawFrontDoor(c, q, 0.38, 0.52, 0.22, 1.0);
                this.drawWindowBay(c, q, 0.58, 0.94, 0.12, 0.96, 3, 'glass');
              } else if (archStyle === 'americano') {
                // Welcoming symmetrical board-and-batten facade
                this.drawWindowBay(c, q, 0.08, 0.3, 0.26, 0.82, 2, 'glass');
                this.drawFrontDoor(c, q, 0.42, 0.58, 0.24, 1.0);
                this.drawWindowBay(c, q, 0.7, 0.92, 0.26, 0.82, 2, 'glass');
              } else if (archStyle === 'africa_sul') {
                // South African contemporary Sandton/Bushveld stone cladding + panoramic stoep glass
                const stone = [bilerpQuad(q, 0.04, 0.06), bilerpQuad(q, 0.04, 1.0), bilerpQuad(q, 0.28, 1.0), bilerpQuad(q, 0.28, 0.06)];
                fillPoly(c, stone, '#B08F6B', 'rgba(65,45,28,0.35)', 0.5);
                this.drawFrontDoor(c, q, 0.1, 0.23, 0.22, 1.0);
                this.drawWindowBay(c, q, 0.34, 0.94, 0.14, 0.96, 4, 'glass');
              } else if (archStyle === 'brasil') {
                // Brazilian contemporary cumaru wood slats + wide integrated veranda glazing
                this.drawTimberPanel(c, q, 0.04, 0.3, 0.06, 1.0, true);
                this.drawFrontDoor(c, q, 0.12, 0.25, 0.22, 1.0);
                this.drawWindowBay(c, q, 0.36, 0.76, 0.12, 0.98, 3, 'glass');
                this.drawTimberPanel(c, q, 0.8, 0.96, 0.1, 0.98, true);
              } else if (archStyle === 'dubai') {
                // Dubai contemporary villa: crisp stucco + brushed champagne-gold mashrabiya screen + panoramic Majlis glass
                const band = [bilerpQuad(q, 0.02, 0.04), bilerpQuad(q, 0.02, 0.1), bilerpQuad(q, 0.98, 0.1), bilerpQuad(q, 0.98, 0.04)];
                fillPoly(c, band, '#C59B52', '#8B6F43', 0.4);
                this.drawFrontDoor(c, q, 0.1, 0.25, 0.2, 1.0);
                this.drawWindowBay(c, q, 0.3, 0.68, 0.14, 0.96, 3, 'glass');
                for (let sl = 0; sl < 6; sl++) {
                  const su = 0.73 + sl * 0.038;
                  const slat = [bilerpQuad(q, su, 0.12), bilerpQuad(q, su, 0.98), bilerpQuad(q, su + 0.016, 0.98), bilerpQuad(q, su + 0.016, 0.12)];
                  fillPoly(c, slat, '#C59B52', '#7A5E35', 0.3);
                }
              } else {
                // Contemporary residential villa facade: timber feature panel + front door + wide sliding glass living wall
                this.drawTimberPanel(c, q, 0.05, 0.34, 0.08, 1.0, true);
                this.drawFrontDoor(c, q, 0.16, 0.3, 0.22, 1.0);
                this.drawWindowBay(c, q, 0.42, 0.91, 0.16, 0.96, 3, 'glass');
              }
            } else {
              // Upper floor suites: horizontal wood cladding accent + panoramic balcony sliders
              this.drawWindowBay(c, q, 0.07, 0.56, 0.16, 0.94, 3, 'glass');
              this.drawTimberPanel(c, q, 0.6, 0.93, 0.14, 0.92, archStyle === 'japones' || archStyle === 'tropical');
              this.drawWindowBay(c, q, 0.67, 0.86, 0.26, 0.72, 1, 'glass');
            }
          },
          rightExtra: (c, q) => {
            this.drawSoffitShadow(c, q, 0.14);
            if (spec.buildingType === 'igreja') {
              this.drawWindowBay(c, q, 0.14, 0.27, 0.18, 0.74, 1, 'stained');
              this.drawWindowBay(c, q, 0.43, 0.56, 0.18, 0.74, 1, 'stained');
              this.drawWindowBay(c, q, 0.72, 0.85, 0.18, 0.74, 1, 'stained');
              return;
            }
            if (spec.buildingType === 'escritorio') {
              this.drawWindowBay(c, q, 0.08, 0.92, 0.14, 0.88, 5, 'glass');
              return;
            }
            // Residential / Commercial side glazing + architectural louvers
            this.drawWindowBay(c, q, 0.1, 0.46, 0.2, 0.88, 2, 'glass');
            this.drawTimberPanel(c, q, 0.52, 0.66, 0.14, 0.94, true);
            this.drawWindowBay(c, q, 0.72, 0.9, 0.26, 0.74, 1, 'glass');
          },
          leftExtra: (c, q) => {
            this.drawSoffitShadow(c, q, 0.14);
            this.drawWindowBay(c, q, 0.15, 0.48, 0.24, 0.78, 2, spec.buildingType === 'igreja' ? 'stained' : 'glass');
            this.drawTimberPanel(c, q, 0.64, 0.88, 0.16, 0.94, true);
          },
          backExtra: (c, q) => {
            this.drawSoffitShadow(c, q, 0.14);
            this.drawWindowBay(c, q, 0.14, 0.54, 0.22, 0.76, 2, 'glass');
            this.drawWindowBay(c, q, 0.66, 0.86, 0.28, 0.72, 1, 'glass');
          },
        },
        originX,
        originY,
        scale,
      );

      // Ground-floor modern cantilevered entrance canopy / timber pergola
      if (floor === 0 && spec.buildingType === 'casa') {
        const pergY = bodyY + bodyH - 0.12;
        const pergW = fw * 0.48;
        const pergD = 1.45;
        const pergX = footCx - fw * 0.18;
        const pergZ = footCz + fd / 2 + pergD / 2;
        // Dark steel fascia frame
        this.addArchBox(
          items,
          pergX,
          pergY,
          pergZ,
          pergW,
          0.16,
          pergD,
          { topColor: '#363E46', wallColor: '#252B31' },
          originX,
          originY,
          scale,
        );
        // Cumaru wood pergola rafters
        const slats = 6;
        for (let i = 0; i < slats; i++) {
          const sx = pergX - pergW * 0.42 + ((pergW * 0.84) * i) / (slats - 1);
          this.addArchBox(
            items,
            sx,
            pergY - 0.04,
            pergZ,
            0.12,
            0.14,
            pergD * 0.92,
            { topColor: '#B57F4E', wallColor: '#8F5F35', stroke: 'rgba(40,22,12,0.18)' },
            originX,
            originY,
            scale,
          );
        }
        // Slender steel column supporting front corner of canopy
        this.addArchBox(
          items,
          pergX - pergW / 2 + 0.12,
          0.14,
          pergZ + pergD / 2 - 0.12,
          0.14,
          bodyH + 0.24,
          0.14,
          { topColor: '#2A3138', wallColor: '#20262B' },
          originX,
          originY,
          scale,
        );
      }

      // Upper-floor frameless glass balcony railing
      if (floor > 0 && spec.buildingType === 'casa') {
        const railZ = footCz + fd / 2 + 0.34;
        const railW = fw * 0.62;
        this.addArchBox(
          items,
          footCx - fw * 0.14,
          yBase + 0.24,
          railZ,
          railW,
          0.92,
          0.06,
          {
            topColor: '#2C343C',
            wallColor: '#89B5C2',
            stroke: 'rgba(28,60,72,0.35)',
            ambient: 0.85,
            frontExtra: (c, q) => {
              fillPoly(c, q, 'rgba(130,185,202,0.42)', 'rgba(36,52,60,0.65)', 0.9);
            },
            backExtra: (c, q) => {
              fillPoly(c, q, 'rgba(130,185,202,0.32)', 'rgba(36,52,60,0.55)', 0.8);
            },
          },
          originX,
          originY,
          scale,
        );
      }

      // Commercial fascia signage awning for Loja / Restaurante
      if (floor === 0 && (spec.buildingType === 'loja' || spec.buildingType === 'restaurante')) {
        this.addArchBox(
          items,
          footCx,
          bodyY + bodyH - 0.68,
          footCz + fd / 2 + 0.42,
          fw * 0.92,
          0.56,
          0.84,
          {
            topColor: shadeColor(spec.accentColor, 1.08),
            wallColor: spec.accentColor,
            frontExtra: (c, q) => {
              // Clean geometric architectural signage bars
              const bar = [
                bilerpQuad(q, 0.16, 0.36),
                bilerpQuad(q, 0.16, 0.62),
                bilerpQuad(q, 0.64, 0.62),
                bilerpQuad(q, 0.64, 0.36),
              ];
              fillPoly(c, bar, 'rgba(255,255,255,0.88)');
            },
          },
          originX,
          originY,
          scale,
        );
      }
    }

    // 6. Roof & Iconic Architectural Crown
    if (!this.roofCutaway) {
      const topSetback = stories === 1 ? 1 : stories === 2 ? 0.94 : stories === 3 ? 0.88 : 0.82;
      const rw = footW * topSetback;
      const rd = footD * topSetback;
      const roofY = 0.14 + stories * storyH;

      if (spec.buildingType === 'igreja') {
        // Stepped pitched roof in warm architectural terracotta-slate
        this.addArchBox(items, footCx, roofY, footCz, rw + 0.85, 0.28, rd + 0.85, { topColor: '#6E5346', wallColor: '#4E3B32' }, originX, originY, scale);
        this.addArchBox(items, footCx, roofY + 0.28, footCz, rw * 0.78, 0.62, rd * 0.9, { topColor: '#866353', wallColor: '#684B3E' }, originX, originY, scale);
        this.addArchBox(items, footCx, roofY + 0.9, footCz, rw * 0.52, 0.62, rd * 0.82, { topColor: '#987260', wallColor: '#765647' }, originX, originY, scale);
        this.addArchBox(items, footCx, roofY + 1.52, footCz, rw * 0.24, 0.55, rd * 0.76, { topColor: '#A9816D', wallColor: '#856252' }, originX, originY, scale);

        // Bell tower with recessed louvered belfry + bronze cross
        const towerX = footCx - rw * 0.34;
        const towerZ = footCz + rd * 0.34;
        this.addArchBox(
          items,
          towerX,
          roofY + 0.15,
          towerZ,
          1.95,
          2.9,
          1.95,
          {
            topColor: '#ECE7DD',
            wallColor: '#F6F2EA',
            frontExtra: (c, q) => this.drawWindowBay(c, q, 0.25, 0.75, 0.2, 0.62, 1, 'louver'),
            rightExtra: (c, q) => this.drawWindowBay(c, q, 0.25, 0.75, 0.2, 0.62, 1, 'louver'),
          },
          originX,
          originY,
          scale,
        );
        this.addArchBox(items, towerX, roofY + 3.05, towerZ, 2.25, 0.24, 2.25, { topColor: '#6E5346', wallColor: '#4E3B32' }, originX, originY, scale);
        // Sculpted bronze cross
        this.addArchBox(items, towerX, roofY + 3.29, towerZ, 0.18, 1.55, 0.18, { topColor: '#D6AE68', wallColor: '#B58B47' }, originX, originY, scale);
        this.addArchBox(items, towerX, roofY + 4.18, towerZ, 0.96, 0.18, 0.18, { topColor: '#D6AE68', wallColor: '#B58B47' }, originX, originY, scale);
      } else if (archStyle === 'europeu') {
        // Steep crisp monolithic gable roof without overhangs in dark slate zinc
        this.addGableRoof(
          items,
          footCx,
          roofY,
          footCz,
          rw + 0.18,
          Math.min(2.6, Math.min(rw, rd) * 0.36),
          rd + 0.18,
          stylePalette.roofColor,
          wallBaseHex,
          originX,
          originY,
          scale,
          'z',
          true,
        );
      } else if (archStyle === 'americano') {
        // Prominent standing-seam cross-gable roof
        const rH = Math.min(2.2, Math.min(rw, rd) * 0.28);
        this.addGableRoof(
          items,
          footCx,
          roofY,
          footCz,
          rw + 0.8,
          rH,
          rd + 0.8,
          stylePalette.roofColor,
          wallBaseHex,
          originX,
          originY,
          scale,
          'z',
          true,
        );
        this.addGableRoof(
          items,
          footCx + rw * 0.14,
          roofY,
          footCz + rd * 0.16,
          rw * 0.56,
          rH * 0.84,
          rd * 0.58,
          stylePalette.roofColor,
          '#FAF9F6',
          originX,
          originY,
          scale,
          'x',
          true,
        );
      } else if (archStyle === 'africa_sul') {
        // South African stepped dark-steel mono-pitch butterfly roof with terracotta accent fascia
        this.addArchBox(
          items,
          footCx - rw * 0.16,
          roofY,
          footCz,
          rw * 0.74 + 0.9,
          0.26,
          rd + 1.15,
          { topColor: '#363C44', wallColor: '#24292F' },
          originX,
          originY,
          scale,
        );
        this.addArchBox(
          items,
          footCx + rw * 0.22,
          roofY + 0.28,
          footCz,
          rw * 0.56 + 0.8,
          0.22,
          rd + 1.0,
          { topColor: '#2B3036', wallColor: '#B56B3E' },
          originX,
          originY,
          scale,
        );
      } else if (archStyle === 'brasil') {
        // Brazilian modernist cantilevered concrete & cumaru soffit roof
        this.addArchBox(
          items,
          footCx,
          roofY,
          footCz,
          rw + 1.45,
          0.14,
          rd + 1.45,
          { topColor: '#A96B3A', wallColor: '#7E4E28' },
          originX,
          originY,
          scale,
        );
        this.addArchBox(
          items,
          footCx,
          roofY + 0.14,
          footCz,
          rw + 1.6,
          0.28,
          rd + 1.6,
          { topColor: '#485058', wallColor: '#333A40' },
          originX,
          originY,
          scale,
        );
      } else if (archStyle === 'dubai') {
        // Stepped white & champagne-gold Dubai luxury parapet roof with penthouse canopy
        this.addArchBox(
          items,
          footCx,
          roofY,
          footCz,
          rw + 0.8,
          0.34,
          rd + 0.8,
          { topColor: '#EFE7D8', wallColor: '#FAF8F3' },
          originX,
          originY,
          scale,
        );
        this.addArchBox(
          items,
          footCx,
          roofY + 0.34,
          footCz,
          rw + 0.92,
          0.1,
          rd + 0.92,
          { topColor: '#D4B06A', wallColor: '#B88D44' },
          originX,
          originY,
          scale,
        );
        this.addArchBox(
          items,
          footCx + rw * 0.08,
          roofY + 0.44,
          footCz - rd * 0.06,
          rw * 0.54,
          0.26,
          rd * 0.42,
          { topColor: '#F5EFE2', wallColor: '#E8DFCE' },
          originX,
          originY,
          scale,
        );
      } else if (archStyle === 'mediterraneo') {
        // Warm terracotta barrel-tile hip roof with overhanging eaves
        this.addArchBox(
          items,
          footCx,
          roofY,
          footCz,
          rw + 1.0,
          0.22,
          rd + 1.0,
          { topColor: '#D6C4A5', wallColor: '#8C6D46' },
          originX,
          originY,
          scale,
        );
        this.addHipRoof(
          items,
          footCx,
          roofY + 0.22,
          footCz,
          rw + 1.12,
          Math.min(1.85, Math.min(rw, rd) * 0.22),
          rd + 1.12,
          stylePalette.roofColor,
          originX,
          originY,
          scale,
          true,
        );
      } else if (archStyle === 'tropical') {
        // Deep resort-style overhanging hip roof with warm cedar fascia
        this.addArchBox(
          items,
          footCx,
          roofY,
          footCz,
          rw + 1.55,
          0.2,
          rd + 1.55,
          { topColor: '#754F2B', wallColor: '#5C3C1E' },
          originX,
          originY,
          scale,
        );
        this.addHipRoof(
          items,
          footCx,
          roofY + 0.2,
          footCz,
          rw + 1.65,
          Math.min(1.95, Math.min(rw, rd) * 0.24),
          rd + 1.65,
          stylePalette.roofColor,
          originX,
          originY,
          scale,
          false,
        );
      } else if (archStyle === 'chines') {
        // Two-tier imperial glazed-slate hip pagoda roof with crimson ridge accents
        this.addArchBox(
          items,
          footCx,
          roofY,
          footCz,
          rw + 1.9,
          0.16,
          rd + 1.9,
          { topColor: '#1F2930', wallColor: '#A82820' },
          originX,
          originY,
          scale,
        );
        this.addHipRoof(
          items,
          footCx,
          roofY + 0.16,
          footCz,
          rw + 1.85,
          1.35,
          rd + 1.85,
          '#1F2930',
          originX,
          originY,
          scale,
          false,
        );
        this.addHipRoof(
          items,
          footCx,
          roofY + 1.25,
          footCz,
          rw * 0.74 + 0.8,
          1.25,
          rd * 0.74 + 0.8,
          '#29353E',
          originX,
          originY,
          scale,
          false,
        );
        this.addArchBox(
          items,
          footCx,
          roofY + 2.38,
          footCz,
          rw * 0.32,
          0.22,
          0.42,
          { topColor: '#C5362C', wallColor: '#8F231C' },
          originX,
          originY,
          scale,
        );
      } else if (archStyle === 'japones') {
        // Minimalist floating low eaves (hisashi) with dark charred timber & low quiet gable
        this.addArchBox(
          items,
          footCx,
          roofY,
          footCz,
          rw + 1.6,
          0.18,
          rd + 1.6,
          { topColor: '#2B2A29', wallColor: '#1E1D1C' },
          originX,
          originY,
          scale,
        );
        this.addGableRoof(
          items,
          footCx,
          roofY + 0.18,
          footCz,
          rw + 0.85,
          0.95,
          rd + 0.85,
          '#373533',
          '#2B2A29',
          originX,
          originY,
          scale,
          'z',
          false,
        );
      } else {
        // Contemporary flat overhanging concrete roof slab with parapet coping
        this.addArchBox(
          items,
          footCx,
          roofY,
          footCz,
          rw + 0.92,
          0.32,
          rd + 0.92,
          {
            topColor: '#58626B',
            wallColor: '#2B333A',
            stroke: 'rgba(18,22,26,0.28)',
            topExtra: (c, q) => {
              // Inner recessed gravel ballast roof surface
              const inner = [
                bilerpQuad(q, 0.08, 0.08),
                bilerpQuad(q, 0.08, 0.92),
                bilerpQuad(q, 0.92, 0.92),
                bilerpQuad(q, 0.92, 0.08),
              ];
              fillPoly(c, inner, '#C9C4B8', 'rgba(42,48,54,0.25)', 0.65);

              // Sleek rooftop solar panel array
              for (let i = 0; i < 3; i++) {
                const u0 = 0.56 + i * 0.1;
                const panel = [
                  bilerpQuad(q, u0, 0.18),
                  bilerpQuad(q, u0, 0.48),
                  bilerpQuad(q, u0 + 0.08, 0.48),
                  bilerpQuad(q, u0 + 0.08, 0.18),
                ];
                fillPoly(c, panel, '#22455A', '#94B2C2', 0.65);
              }
            },
          },
          originX,
          originY,
          scale,
        );

        // Elevated architectural clerestory / skylight volume
        this.addArchBox(
          items,
          footCx - rw * 0.16,
          roofY + 0.32,
          footCz - rd * 0.1,
          rw * 0.42,
          spec.buildingType === 'escritorio' ? 0.95 : 0.48,
          rd * 0.4,
          {
            topColor: '#4B555E',
            wallColor: mixHex(wallBaseHex, spec.accentColor, 0.12),
            frontExtra: (c, q) => this.drawWindowBay(c, q, 0.12, 0.88, 0.22, 0.82, 3, 'glass'),
            topExtra: (c, q) => {
              const skyLight = [
                bilerpQuad(q, 0.18, 0.22),
                bilerpQuad(q, 0.18, 0.78),
                bilerpQuad(q, 0.82, 0.78),
                bilerpQuad(q, 0.82, 0.22),
              ];
              fillPoly(c, skyLight, '#8BB6C4', '#2C343C', 0.9);
            },
          },
          originX,
          originY,
          scale,
        );
      }
    }

    // 7. Sculpted Architectural Trees (varied heights & silhouettes)
    const trees: { x: number; z: number; size: number; palette: 'olive' | 'cypress' }[] = [
      { x: -pw * 0.44, z: -pd * 0.41, size: 1.05, palette: 'olive' },
      { x: -pw * 0.44, z: pd * 0.38, size: 0.82, palette: 'cypress' },
      { x: pw * 0.44, z: -pd * 0.38, size: 0.94, palette: 'olive' },
    ];
    for (const t of trees) {
      this.addArchitecturalTree(items, t.x, t.z, t.size, originX, originY, scale, t.palette);
    }

    // Sort all faces, shadows, trunks, and foliage spheres far-to-near
    items.sort((a, b) => a.depth - b.depth);
    for (const item of items) {
      item.draw(ctx);
    }

    // 7b. Crisp floating room dimension badges (active floor only, collision-culled largest-first)
    if (this.roofCutaway && this.showRoomDimensions && roomLabelAnchors.length > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const sortedLabels = [...roomLabelAnchors].sort((a, b) => b.areaVal - a.areaVal);
      const placedBoxes: { x0: number; y0: number; x1: number; y1: number }[] = [];
      const pad = 3;

      for (const lbl of sortedLabels) {
        const line1 = lbl.name;
        const line2 = `${lbl.dims} · ${lbl.area}`;
        ctx.font = '700 8.5px "Inter", system-ui, sans-serif';
        const w1 = ctx.measureText(line1).width;
        ctx.font = '600 7.5px "JetBrains Mono", monospace';
        const w2 = ctx.measureText(line2).width;
        const bw = Math.max(w1, w2) + 10;
        const bh = 22;
        const bx = Math.max(6, Math.min(width - bw - 6, lbl.x - bw / 2));
        const by = Math.max(6, Math.min(height - 44 - bh, lbl.y - bh / 2));

        const overlaps = placedBoxes.some(
          (b) => !(bx + bw + pad < b.x0 || bx - pad > b.x1 || by + bh + pad < b.y0 || by - pad > b.y1),
        );
        if (overlaps) continue;
        placedBoxes.push({ x0: bx, y0: by, x1: bx + bw, y1: by + bh });

        ctx.fillStyle = 'rgba(20, 29, 36, 0.86)';
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.42)';
        ctx.lineWidth = 0.75;
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 8.5px "Inter", system-ui, sans-serif';
        ctx.fillText(line1, bx + bw / 2, by + 7);
        ctx.fillStyle = '#B8E5EE';
        ctx.font = '600 7.5px "JetBrains Mono", monospace';
        ctx.fillText(line2, bx + bw / 2, by + 16);
      }
      ctx.restore();
    }

    // 8. Minimal architectural corner caption & subtle north arrow (optional when exporting clean presentation frames)
    if (!this.hideCaption) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.beginPath();
      ctx.roundRect(12, height - 34, 210, 22, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(29,35,42,0.1)';
      ctx.lineWidth = 0.75;
      ctx.stroke();

      ctx.fillStyle = '#33404A';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillText(
        `TERRENO ${spec.plotWidth}m × ${spec.plotDepth}m · ${stories} ${stories === 1 ? 'PISO' : 'PISOS'}`,
        20,
        height - 19,
      );

      // Subtle North indicator bottom-right
      const nx = width - 26;
      const ny = height - 24;
      ctx.strokeStyle = 'rgba(29,35,42,0.32)';
      ctx.fillStyle = '#165B68';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(nx, ny, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(nx, ny - 8);
      ctx.lineTo(nx + 4, ny + 4);
      ctx.lineTo(nx, ny + 1);
      ctx.lineTo(nx - 4, ny + 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (isPresentation) {
      // Very subtle architectural frame vignette for publication polish
      ctx.save();
      const vig = ctx.createRadialGradient(
        width * 0.5,
        height * 0.48,
        Math.min(width, height) * 0.36,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.72,
      );
      vig.addColorStop(0, 'rgba(20,28,36,0)');
      vig.addColorStop(1, 'rgba(20,28,36,0.14)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  public dispose() {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }
}

/**
 * Renders a crisp high-resolution exterior 3D presentation image of the given FloorPlanSpec
 * without attaching any DOM node or WebGL context. Ideal for A3 PDF cover sheets and previews.
 */
export function renderExteriorShotDataUrl(spec: FloorPlanSpec, options?: ExteriorShotOptions): string {
  const instance = new IsoPreviewCanvas(null, spec, {
    atmosphere: 'presentation',
    hideCaption: true,
    ...options,
  });
  const url = instance.toDataUrl(options?.mimeType ?? 'image/jpeg', options?.quality ?? 0.93);
  instance.dispose();
  return url;
}
