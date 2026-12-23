import * as THREE from 'three';

export interface ProceduralTexturePack {
  plasterMap: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  parquetMap: THREE.CanvasTexture;
  tileMap: THREE.CanvasTexture;
  tileBump: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createProceduralTexturePack(maxAnisotropy = 4): ProceduralTexturePack {
  // 1. Architectural travertine / warm plaster albedo + bump (toned to avoid clipped white glare)
  const [pCanvas, pCtx] = makeCanvas(256, 256);
  pCtx.fillStyle = '#E4DDD1';
  pCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2800; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const v = 212 + ((i * 29) % 26);
    pCtx.fillStyle = `rgb(${v},${v - 5},${v - 11})`;
    pCtx.fillRect(x, y, 2, 2);
  }
  pCtx.strokeStyle = 'rgba(148, 138, 124, 0.28)';
  pCtx.lineWidth = 1;
  for (let y = 0; y < 256; y += 32) {
    pCtx.beginPath();
    pCtx.moveTo(0, y);
    pCtx.lineTo(256, y);
    pCtx.stroke();
  }
  const plasterMap = new THREE.CanvasTexture(pCanvas);
  plasterMap.colorSpace = THREE.SRGBColorSpace;
  plasterMap.wrapS = plasterMap.wrapT = THREE.RepeatWrapping;
  plasterMap.repeat.set(2, 2);
  plasterMap.anisotropy = maxAnisotropy;

  const [pbCanvas, pbCtx] = makeCanvas(256, 256);
  pbCtx.fillStyle = '#808080';
  pbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const x = (i * 59) % 256;
    const y = (i * 113) % 256;
    const v = 108 + ((i * 31) % 40);
    pbCtx.fillStyle = `rgb(${v},${v},${v})`;
    pbCtx.fillRect(x, y, 2, 2);
  }
  const plasterBump = new THREE.CanvasTexture(pbCanvas);
  plasterBump.wrapS = plasterBump.wrapT = THREE.RepeatWrapping;
  plasterBump.repeat.set(2, 2);

  // 2. Cumaru architectural wood grain + bump
  const [wCanvas, wCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#9D6D40';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const shade = Math.sin(y * 0.22) * 16 + Math.cos(y * 0.08) * 10;
    const r = Math.min(255, Math.max(0, Math.round(156 + shade)));
    const g = Math.min(255, Math.max(0, Math.round(108 + shade * 0.78)));
    const b = Math.min(255, Math.max(0, Math.round(64 + shade * 0.52)));
    wCtx.fillStyle = `rgb(${r},${g},${b})`;
    wCtx.fillRect(0, y, 256, 2);
  }
  wCtx.strokeStyle = 'rgba(62, 38, 18, 0.42)';
  wCtx.lineWidth = 2;
  for (let y = 32; y < 256; y += 32) {
    wCtx.beginPath();
    wCtx.moveTo(0, y);
    wCtx.lineTo(256, y);
    wCtx.stroke();
  }
  const woodMap = new THREE.CanvasTexture(wCanvas);
  woodMap.colorSpace = THREE.SRGBColorSpace;
  woodMap.wrapS = woodMap.wrapT = THREE.RepeatWrapping;
  woodMap.repeat.set(2, 2);
  woodMap.anisotropy = maxAnisotropy;

  const [wbCanvas, wbCtx] = makeCanvas(256, 256);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const v = Math.round(128 + Math.sin(y * 0.3) * 28);
    wbCtx.fillStyle = `rgb(${v},${v},${v})`;
    wbCtx.fillRect(0, y, 256, 2);
  }
  const woodBump = new THREE.CanvasTexture(wbCanvas);
  woodBump.wrapS = woodBump.wrapT = THREE.RepeatWrapping;

  // 2b. Warm staggered oak parquet floor planks (neutral-warm base so per-room tint stays rich)
  const [pqCanvas, pqCtx] = makeCanvas(256, 256);
  pqCtx.fillStyle = '#C99B6B';
  pqCtx.fillRect(0, 0, 256, 256);
  const plankH = 32;
  const plankW = 128;
  for (let row = 0; row < 256 / plankH; row++) {
    const offset = (row % 2) * (plankW / 2);
    for (let col = -1; col <= 256 / plankW; col++) {
      const px = col * plankW + offset;
      const py = row * plankH;
      const delta = (((row * 17 + col * 31) & 15) - 8) * 2.2;
      const r = Math.min(240, Math.max(120, Math.round(202 + delta)));
      const g = Math.min(220, Math.max(90, Math.round(156 + delta * 0.85)));
      const b = Math.min(180, Math.max(60, Math.round(108 + delta * 0.65)));
      pqCtx.fillStyle = `rgb(${r},${g},${b})`;
      pqCtx.fillRect(px, py, plankW, plankH);

      // Subtle wood grain fibers inside each plank
      pqCtx.fillStyle = 'rgba(84, 52, 26, 0.12)';
      for (let gLine = 4; gLine < plankH; gLine += 6) {
        pqCtx.fillRect(px + 2, py + gLine, plankW - 4, 1);
      }

      // Crisp bevelled plank seam
      pqCtx.strokeStyle = 'rgba(72, 46, 24, 0.44)';
      pqCtx.lineWidth = 1.5;
      pqCtx.strokeRect(px + 0.5, py + 0.5, plankW - 1, plankH - 1);
    }
  }
  const parquetMap = new THREE.CanvasTexture(pqCanvas);
  parquetMap.colorSpace = THREE.SRGBColorSpace;
  parquetMap.wrapS = parquetMap.wrapT = THREE.RepeatWrapping;
  parquetMap.repeat.set(3, 3);
  parquetMap.anisotropy = maxAnisotropy;

  // 2c. Architectural porcelain / ceramic floor tile grid (neutral light-mid base tinted per room)
  const [tCanvas, tCtx] = makeCanvas(256, 256);
  tCtx.fillStyle = '#D8D4CC';
  tCtx.fillRect(0, 0, 256, 256);
  const tileSize = 64;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const tx = col * tileSize;
      const ty = row * tileSize;
      const tone = 216 + (((row * 13 + col * 23) % 15) - 7) * 2;
      tCtx.fillStyle = `rgb(${tone},${tone - 1},${tone - 3})`;
      tCtx.fillRect(tx + 2, ty + 2, tileSize - 4, tileSize - 4);

      // Soft stone micro-speckle
      tCtx.fillStyle = 'rgba(110, 108, 104, 0.08)';
      for (let s = 0; s < 24; s++) {
        const sx = tx + 4 + ((s * 19 + row * 11) % (tileSize - 8));
        const sy = ty + 4 + ((s * 29 + col * 17) % (tileSize - 8));
        tCtx.fillRect(sx, sy, 2, 2);
      }

      // Crisp grout joints
      tCtx.strokeStyle = 'rgba(84, 88, 92, 0.48)';
      tCtx.lineWidth = 2.5;
      tCtx.strokeRect(tx + 1, ty + 1, tileSize - 2, tileSize - 2);
    }
  }
  const tileMap = new THREE.CanvasTexture(tCanvas);
  tileMap.colorSpace = THREE.SRGBColorSpace;
  tileMap.wrapS = tileMap.wrapT = THREE.RepeatWrapping;
  tileMap.repeat.set(3, 3);
  tileMap.anisotropy = maxAnisotropy;

  const [tbCanvas, tbCtx] = makeCanvas(256, 256);
  tbCtx.fillStyle = '#909090';
  tbCtx.fillRect(0, 0, 256, 256);
  tbCtx.strokeStyle = '#383838';
  tbCtx.lineWidth = 3;
  for (let p = 0; p <= 256; p += tileSize) {
    tbCtx.beginPath();
    tbCtx.moveTo(p, 0);
    tbCtx.lineTo(p, 256);
    tbCtx.stroke();
    tbCtx.beginPath();
    tbCtx.moveTo(0, p);
    tbCtx.lineTo(256, p);
    tbCtx.stroke();
  }
  const tileBump = new THREE.CanvasTexture(tbCanvas);
  tileBump.wrapS = tileBump.wrapT = THREE.RepeatWrapping;
  tileBump.repeat.set(3, 3);

  // 3. Soft architectural grass lawn
  const [gCanvas, gCtx] = makeCanvas(256, 256);
  gCtx.fillStyle = '#6B8560';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = (i * 89) % 256;
    const y = (i * 151) % 256;
    const delta = ((i * 17) % 28) - 14;
    gCtx.fillStyle = `rgb(${104 + delta},${132 + delta},${92 + delta})`;
    gCtx.fillRect(x, y, 2, 3);
  }
  const grassMap = new THREE.CanvasTexture(gCanvas);
  grassMap.colorSpace = THREE.SRGBColorSpace;
  grassMap.wrapS = grassMap.wrapT = THREE.RepeatWrapping;
  grassMap.repeat.set(3, 3);
  grassMap.anisotropy = maxAnisotropy;

  // 4. Radial contact shadow disc texture
  const [sCanvas, sCtx] = makeCanvas(128, 128);
  const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(18, 24, 30, 0.55)');
  grad.addColorStop(0.55, 'rgba(18, 24, 30, 0.22)');
  grad.addColorStop(1, 'rgba(18, 24, 30, 0.0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(sCanvas);

  return {
    plasterMap,
    plasterBump,
    woodMap,
    woodBump,
    parquetMap,
    tileMap,
    tileBump,
    grassMap,
    contactShadow,
    dispose: () => {
      plasterMap.dispose();
      plasterBump.dispose();
      woodMap.dispose();
      woodBump.dispose();
      parquetMap.dispose();
      tileMap.dispose();
      tileBump.dispose();
      grassMap.dispose();
      contactShadow.dispose();
    },
  };
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.Points) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    } else if (obj instanceof THREE.Sprite) {
      const mat = obj.material;
      if (mat.map) {
        mat.map.dispose();
      }
      mat.dispose();
    }
  });
}
