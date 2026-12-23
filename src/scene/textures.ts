import * as THREE from 'three';

export interface ProceduralTexturePack {
  plasterMap: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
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
  // 1. Architectural travertine / plaster albedo + bump
  const [pCanvas, pCtx] = makeCanvas(256, 256);
  pCtx.fillStyle = '#EFECE6';
  pCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const v = 226 + ((i * 29) % 22);
    pCtx.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
    pCtx.fillRect(x, y, 2, 2);
  }
  pCtx.strokeStyle = 'rgba(180, 174, 162, 0.25)';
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
    const v = 112 + ((i * 31) % 34);
    pbCtx.fillStyle = `rgb(${v},${v},${v})`;
    pbCtx.fillRect(x, y, 2, 2);
  }
  const plasterBump = new THREE.CanvasTexture(pbCanvas);
  plasterBump.wrapS = plasterBump.wrapT = THREE.RepeatWrapping;
  plasterBump.repeat.set(2, 2);

  // 2. Cumaru architectural wood grain + bump
  const [wCanvas, wCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#A8794B';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const shade = Math.sin(y * 0.22) * 14 + Math.cos(y * 0.08) * 9;
    const r = Math.min(255, Math.max(0, Math.round(166 + shade)));
    const g = Math.min(255, Math.max(0, Math.round(118 + shade * 0.8)));
    const b = Math.min(255, Math.max(0, Math.round(74 + shade * 0.5)));
    wCtx.fillStyle = `rgb(${r},${g},${b})`;
    wCtx.fillRect(0, y, 256, 2);
  }
  wCtx.strokeStyle = 'rgba(72, 46, 24, 0.35)';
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
    const v = Math.round(128 + Math.sin(y * 0.3) * 26);
    wbCtx.fillStyle = `rgb(${v},${v},${v})`;
    wbCtx.fillRect(0, y, 256, 2);
  }
  const woodBump = new THREE.CanvasTexture(wbCanvas);
  woodBump.wrapS = woodBump.wrapT = THREE.RepeatWrapping;

  // 3. Soft architectural grass lawn
  const [gCanvas, gCtx] = makeCanvas(256, 256);
  gCtx.fillStyle = '#738C68';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = (i * 89) % 256;
    const y = (i * 151) % 256;
    const delta = ((i * 17) % 28) - 14;
    gCtx.fillStyle = `rgb(${112 + delta},${138 + delta},${100 + delta})`;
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
    grassMap,
    contactShadow,
    dispose: () => {
      plasterMap.dispose();
      plasterBump.dispose();
      woodMap.dispose();
      woodBump.dispose();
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
    }
  });
}
