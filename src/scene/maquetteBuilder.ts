import * as THREE from 'three';
import {
  ARCHITECTURAL_STYLE_PALETTES,
  computePoolRect,
  generateDefaultFurniture,
  getEffectiveOpenings,
  getFloorRooms,
  type ArchitecturalStyle,
  type FloorPlanSpec,
  type FurnitureSpec,
  type OpeningSpec,
  type RoomSpec,
} from '../logic/floorplan.ts';
import type { ProceduralTexturePack } from './textures.ts';

export type WallCardinal = 'north' | 'south' | 'east' | 'west';

export interface OrientedWallEntry {
  pivot: THREE.Group;
  cardinal: WallCardinal;
  floorIndex: number;
  currentScaleY: number;
}

export interface MaquetteHandles {
  root: THREE.Group;
  roofGroup: THREE.Group;
  floorGroups: THREE.Group[];
  dimensionLabelGroups: THREE.Group[];
  orientedWalls: OrientedWallEntry[];
  floorBaseYs: number[];
  scale: number;
  eyeHeight: number;
  poolWaterMesh: THREE.Mesh | null;
}

function createRoomDimensionSprite(room: RoomSpec, scale: number): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 108;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(20, 32, 40, 0.9)';
    ctx.beginPath();
    ctx.roundRect(10, 8, 300, 92, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 3;
    ctx.stroke();

    const safeName = room.name.length > 20 ? `${room.name.slice(0, 19)}…` : room.name;
    const areaVal = Math.round(room.width * room.depth * 10) / 10;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 28px "Inter", system-ui, sans-serif';
    ctx.fillText(safeName, 160, 38);

    ctx.fillStyle = '#B8E5EE';
    ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.fillText(`${room.width.toFixed(1)}×${room.depth.toFixed(1)} m · ${areaVal} m²`, 160, 72);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 25;
  const wScale = Math.max(0.14, Math.min(0.24, room.width * scale * 0.72));
  sprite.scale.set(wScale, wScale * (108 / 320), 1);
  return sprite;
}

function addPivotedWall(
  parent: THREE.Object3D,
  orientedWalls: OrientedWallEntry[],
  cardinal: WallCardinal,
  floorIndex: number,
  baseY: number,
  x: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  material: THREE.Material,
  castShadow: boolean,
  receiveShadow: boolean,
  capMaterial?: THREE.Material,
  baseboardMaterial?: THREE.Material,
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(x, baseY, z);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.y = height / 2;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  pivot.add(mesh);
  if (baseboardMaterial && height > 0.03) {
    const baseH = Math.min(0.0085, height * 0.08);
    const baseboard = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.0014, baseH, depth + 0.0014),
      baseboardMaterial,
    );
    baseboard.position.y = baseH / 2;
    pivot.add(baseboard);
  }
  if (capMaterial) {
    const capH = 0.0044;
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.0012, capH, depth + 0.0012),
      capMaterial,
    );
    cap.position.y = height + capH / 2 - 0.0005;
    pivot.add(cap);
  }
  parent.add(pivot);
  orientedWalls.push({ pivot, cardinal, floorIndex, currentScaleY: 1 });
  return pivot;
}

function createRoomFloorMaterial(
  room: RoomSpec,
  textures: ProceduralTexturePack,
  archStyle: ArchitecturalStyle,
): THREE.MeshStandardMaterial {
  if (room.kind === 'bedroom' || room.kind === 'closet') {
    return new THREE.MeshStandardMaterial({
      color: archStyle === 'japones' ? 0xd2a87a : archStyle === 'dubai' ? 0xc29364 : 0xc69666,
      map: textures.parquetMap,
      bumpMap: textures.woodBump,
      bumpScale: 0.003,
      roughness: 0.56,
      metalness: 0.04,
    });
  }
  if (room.kind === 'bath') {
    return new THREE.MeshStandardMaterial({
      color: archStyle === 'dubai' ? 0x6f969e : 0x5c8b99,
      map: textures.tileMap,
      bumpMap: textures.tileBump,
      bumpScale: 0.004,
      roughness: 0.34,
      metalness: 0.08,
    });
  }
  if (room.kind === 'kitchen') {
    return new THREE.MeshStandardMaterial({
      color: archStyle === 'mediterraneo' ? 0xb08b6a : 0x8996a1,
      map: textures.tileMap,
      bumpMap: textures.tileBump,
      bumpScale: 0.0035,
      roughness: 0.4,
      metalness: 0.06,
    });
  }
  if (room.kind === 'terrace') {
    return new THREE.MeshStandardMaterial({
      color: archStyle === 'mediterraneo' ? 0xc28056 : 0xb58662,
      map: textures.tileMap,
      bumpMap: textures.tileBump,
      bumpScale: 0.0045,
      roughness: 0.78,
      metalness: 0.03,
    });
  }
  if (room.kind === 'garage') {
    return new THREE.MeshStandardMaterial({
      color: 0x7c8690,
      map: textures.plasterMap,
      roughness: 0.76,
      metalness: 0.06,
    });
  }
  if (room.kind === 'corridor') {
    return new THREE.MeshStandardMaterial({
      color: 0xb09b7e,
      map: textures.tileMap,
      bumpMap: textures.tileBump,
      bumpScale: 0.003,
      roughness: 0.52,
      metalness: 0.04,
    });
  }
  // Living, dining, office, retail, annex, nave: warm travertine-sandstone tiles
  return new THREE.MeshStandardMaterial({
    color: archStyle === 'dubai' ? 0xc8b292 : 0xc2b095,
    map: textures.tileMap,
    bumpMap: textures.tileBump,
    bumpScale: 0.003,
    roughness: 0.48,
    metalness: 0.05,
  });
}

function createGablePrismGeometry(width: number, height: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(0, height);
  shape.lineTo(width / 2, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

function createArchitecturalTree(
  textures: ProceduralTexturePack,
  scale = 1,
  tintHex = 0x5c7c54,
): THREE.Group {
  const tree = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.11 * scale, 18),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.004;
  tree.add(shadow);

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6a4e36,
    roughness: 0.9,
    metalness: 0.02,
  });
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011 * scale, 0.018 * scale, 0.14 * scale, 10),
    trunkMat,
  );
  trunk.position.y = 0.07 * scale;
  tree.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({
    color: tintHex,
    roughness: 0.82,
    metalness: 0.0,
  });
  const crownOffsets: [number, number, number, number][] = [
    [0, 0.16, 0, 0.078],
    [0.036, 0.135, 0.024, 0.056],
    [-0.035, 0.14, -0.022, 0.06],
    [0.01, 0.21, -0.015, 0.052],
  ];
  for (const [cx, cy, cz, r] of crownOffsets) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r * scale, 1), foliageMat);
    puff.position.set(cx * scale, cy * scale, cz * scale);
    tree.add(puff);
  }

  return tree;
}

function createDetailedCar(
  textures: ProceduralTexturePack,
  carLength: number,
  carWidth: number,
  bodyColorHex: number,
  castShadow: boolean,
): THREE.Group {
  const car = new THREE.Group();
  car.name = 'GarageCar';

  // Clamp proportions realistically so the car always looks sleek and grounded
  const L = Math.max(0.14, carLength);
  const W = Math.max(0.068, Math.min(carWidth, L * 0.48));
  const wheelR = Math.max(0.014, Math.min(L * 0.095, W * 0.22));
  const wheelW = Math.max(0.008, wheelR * 0.56);
  const groundClear = wheelR * 0.72;
  const lowerH = Math.max(0.022, L * 0.145);
  const cabinH = Math.max(0.02, L * 0.125);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: bodyColorHex,
    roughness: 0.24,
    metalness: 0.55,
    clearcoat: 0.9,
    clearcoatRoughness: 0.16,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x18232c,
    roughness: 0.08,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e24,
    roughness: 0.78,
    metalness: 0.15,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x181b1f,
    roughness: 0.9,
    metalness: 0.04,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd0d7de,
    roughness: 0.26,
    metalness: 0.85,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffe8a3,
    emissiveIntensity: 0.85,
    roughness: 0.15,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xd93025,
    emissive: 0xb91c1c,
    emissiveIntensity: 0.7,
    roughness: 0.2,
  });

  // Soft grounding contact shadow under car chassis
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 1.24, L * 1.12),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.002;
  car.add(shadow);

  // Lower body shell (+Z is front of car facing driveway)
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(W, lowerH, L), paintMat);
  lowerBody.position.y = groundClear + lowerH / 2;
  lowerBody.castShadow = castShadow;
  lowerBody.receiveShadow = castShadow;
  car.add(lowerBody);

  // Subtle front & rear dark bumper aprons
  const bumperH = lowerH * 0.34;
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(W * 0.98, bumperH, L * 0.05), trimMat);
  frontBumper.position.set(0, groundClear + bumperH * 0.45, L / 2 - L * 0.01);
  car.add(frontBumper);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(W * 0.98, bumperH, L * 0.05), trimMat);
  rearBumper.position.set(0, groundClear + bumperH * 0.45, -L / 2 + L * 0.01);
  car.add(rearBumper);

  // Sculpted hood ridge
  const hood = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, lowerH * 0.18, L * 0.27), paintMat);
  hood.position.set(0, groundClear + lowerH + lowerH * 0.06, L * 0.3);
  car.add(hood);

  // Upper cabin / greenhouse (slightly recessed from front hood & rear deck)
  const cabinL = L * 0.52;
  const cabinW = W * 0.85;
  const cabinZ = -L * 0.06;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(cabinW, cabinH, cabinL), glassMat);
  cabin.position.set(0, groundClear + lowerH + cabinH / 2, cabinZ);
  cabin.castShadow = castShadow;
  car.add(cabin);

  // Painted roof cap
  const roofCap = new THREE.Mesh(
    new THREE.BoxGeometry(cabinW * 0.96, cabinH * 0.18, cabinL * 0.84),
    paintMat,
  );
  roofCap.position.set(0, groundClear + lowerH + cabinH + cabinH * 0.02, cabinZ - cabinL * 0.02);
  car.add(roofCap);

  // Sloped windshield & rear glass panels for unmistakable car silhouette
  const wsGeo = new THREE.BoxGeometry(cabinW * 0.94, cabinH * 0.92, 0.004);
  const windshield = new THREE.Mesh(wsGeo, glassMat);
  windshield.position.set(0, groundClear + lowerH + cabinH * 0.48, cabinZ + cabinL * 0.52);
  windshield.rotation.x = -0.34;
  car.add(windshield);

  const rearGlass = new THREE.Mesh(wsGeo, glassMat);
  rearGlass.position.set(0, groundClear + lowerH + cabinH * 0.48, cabinZ - cabinL * 0.52);
  rearGlass.rotation.x = 0.28;
  car.add(rearGlass);

  // Side mirrors
  const mirrorGeo = new THREE.BoxGeometry(W * 0.11, cabinH * 0.22, L * 0.035);
  for (const sx of [-1, 1]) {
    const mirror = new THREE.Mesh(mirrorGeo, paintMat);
    mirror.position.set(
      sx * (W * 0.51),
      groundClear + lowerH + cabinH * 0.18,
      cabinZ + cabinL * 0.34,
    );
    car.add(mirror);
  }

  // Front grille & LED headlights (+Z)
  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(W * 0.44, lowerH * 0.36, 0.006),
    trimMat,
  );
  grille.position.set(0, groundClear + lowerH * 0.48, L / 2 + 0.002);
  car.add(grille);

  const hlGeo = new THREE.BoxGeometry(W * 0.2, lowerH * 0.19, 0.007);
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(hlGeo, headlightMat);
    hl.position.set(sx * (W * 0.34), groundClear + lowerH * 0.66, L / 2 + 0.002);
    car.add(hl);
  }

  // Rear LED taillights & license plate (-Z)
  const tlGeo = new THREE.BoxGeometry(W * 0.23, lowerH * 0.17, 0.007);
  for (const sx of [-1, 1]) {
    const tl = new THREE.Mesh(tlGeo, taillightMat);
    tl.position.set(sx * (W * 0.32), groundClear + lowerH * 0.66, -L / 2 - 0.002);
    car.add(tl);
  }
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(W * 0.24, lowerH * 0.18, 0.005),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }),
  );
  plate.position.set(0, groundClear + lowerH * 0.46, -L / 2 - 0.002);
  car.add(plate);

  // 4 Wheels with metallic alloy rims
  const tireGeo = new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 18);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(wheelR * 0.62, wheelR * 0.62, wheelW + 0.003, 12);
  rimGeo.rotateZ(Math.PI / 2);

  const axleZ = L * 0.31;
  const trackX = W * 0.5 - wheelW * 0.18;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.position.set(sx * trackX, wheelR, sz * axleZ);
      tire.castShadow = castShadow;
      car.add(tire);

      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.set(sx * trackX, wheelR, sz * axleZ);
      car.add(rim);
    }
  }

  return car;
}

function addGarageDetails(
  parent: THREE.Object3D,
  orientedWalls: OrientedWallEntry[],
  textures: ProceduralTexturePack,
  room: RoomSpec,
  cx: number,
  cz: number,
  rw: number,
  rd: number,
  wallH: number,
  wallT: number,
  scale: number,
  plotD: number,
  mullionMat: THREE.Material,
  castShadow: boolean,
) {
  const floorTopY = 0.034;

  // Slightly darker concrete epoxy pad inside garage floor for crisp architectural contrast
  const padMat = new THREE.MeshStandardMaterial({
    color: 0xcbd1d6,
    roughness: 0.78,
    metalness: 0.06,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1ea,
    roughness: 0.65,
    metalness: 0.02,
  });
  const stopMat = new THREE.MeshStandardMaterial({
    color: 0xd9a441,
    roughness: 0.7,
    metalness: 0.1,
  });

  // Determine orientation: align cars along the room's natural parking axis
  const alongZ = rd >= rw * 0.78 || room.width >= 5.4;
  const isTwoCar =
    (alongZ && room.width >= 5.4 && room.depth >= 3.6) ||
    (!alongZ && room.depth >= 5.4 && room.width >= 3.6);

  // Inner garage surface border stripes
  const insetX = Math.max(0.012, wallT * 1.4);
  const insetZ = Math.max(0.012, wallT * 1.4);
  const bayW = Math.max(0.06, rw - insetX * 2);
  const bayD = Math.max(0.06, rd - insetZ * 2);
  const lineT = Math.max(0.004, 0.07 * scale);

  const innerPad = new THREE.Mesh(new THREE.BoxGeometry(bayW, 0.003, bayD), padMat);
  innerPad.position.set(cx, floorTopY + 0.001, cz);
  innerPad.receiveShadow = castShadow;
  parent.add(innerPad);

  // Parking bay lane lines & wheel stops
  const carColors = [0x2b3642, 0xe8ecf0, 0x1e5c69];
  const slotCount = isTwoCar ? 2 : 1;

  for (let i = 0; i < slotCount; i++) {
    const slotFrac = slotCount === 2 ? (i === 0 ? -0.25 : 0.25) : 0;

    if (alongZ) {
      const slotW = bayW / slotCount;
      const sx = cx + slotFrac * bayW;
      const carLen = Math.min(4.25 * scale, bayD * 0.76);
      const carWid = Math.min(1.82 * scale, slotW * 0.72, carLen * 0.48);

      // Left/right bay lines
      for (const side of [-1, 1]) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(lineT, 0.002, bayD * 0.88), stripeMat);
        line.position.set(sx + side * (slotW * 0.43), floorTopY + 0.0035, cz);
        parent.add(line);
      }
      // Yellow concrete wheel stop near north back wall
      const stop = new THREE.Mesh(
        new THREE.BoxGeometry(carWid * 0.86, 0.008, Math.max(0.008, 0.14 * scale)),
        stopMat,
      );
      stop.position.set(sx, floorTopY + 0.005, cz - bayD * 0.38);
      parent.add(stop);

      const car = createDetailedCar(textures, carLen, carWid, carColors[i % carColors.length], castShadow);
      car.position.set(sx, floorTopY + 0.002, cz + bayD * 0.03);
      parent.add(car);
    } else {
      const slotD = bayD / slotCount;
      const sz = cz + slotFrac * bayD;
      const carLen = Math.min(4.25 * scale, bayW * 0.76);
      const carWid = Math.min(1.82 * scale, slotD * 0.72, carLen * 0.48);

      for (const side of [-1, 1]) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(bayW * 0.88, 0.002, lineT), stripeMat);
        line.position.set(cx, floorTopY + 0.0035, sz + side * (slotD * 0.43));
        parent.add(line);
      }
      const stop = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(0.008, 0.14 * scale), 0.008, carWid * 0.86),
        stopMat,
      );
      stop.position.set(cx - bayW * 0.38, floorTopY + 0.005, sz);
      parent.add(stop);

      const car = createDetailedCar(textures, carLen, carWid, carColors[i % carColors.length], castShadow);
      car.rotation.y = Math.PI / 2;
      car.position.set(cx + bayW * 0.03, floorTopY + 0.002, sz);
      parent.add(car);
    }
  }

  // Exterior concrete driveway apron + slatted paver strips in grass (inspired by modern sobrado references)
  const southEdgeZ = cz + rd / 2;
  const maxApronD = Math.max(0, plotD / 2 - southEdgeZ - 0.006);
  const apronD = Math.min(Math.max(0.04, 1.3 * scale), maxApronD);
  if (apronD > 0.018) {
    const paverMat = new THREE.MeshStandardMaterial({ color: 0xd9d4c7, roughness: 0.82, metalness: 0.04 });
    const stripCount = apronD >= 0.055 ? 3 : 1;
    if (stripCount === 1) {
      const apron = new THREE.Mesh(new THREE.BoxGeometry(rw * 0.94, 0.01, apronD), paverMat);
      apron.position.set(cx, 0.02, southEdgeZ + apronD / 2);
      apron.receiveShadow = castShadow;
      parent.add(apron);
    } else {
      const stripD = (apronD * 0.72) / stripCount;
      const gap = apronD / stripCount;
      for (let s = 0; s < stripCount; s++) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(rw * 0.94, 0.01, stripD), paverMat);
        strip.position.set(cx, 0.02, southEdgeZ + gap * (s + 0.5));
        strip.receiveShadow = castShadow;
        parent.add(strip);
      }
    }
  }

  // Garage overhead portal header + partially rolled-up sectional door (lowers cleanly with south cutaway!)
  const portalPivot = new THREE.Group();
  portalPivot.position.set(cx, floorTopY, cz + rd / 2 - wallT * 0.5);
  const doorHeaderH = wallH * 0.16;
  const header = new THREE.Mesh(
    new THREE.BoxGeometry(rw, doorHeaderH, wallT * 1.15),
    mullionMat,
  );
  header.position.y = wallH - doorHeaderH / 2;
  header.castShadow = castShadow;
  portalPivot.add(header);

  const slatMat = new THREE.MeshStandardMaterial({
    color: 0xe6e8eb,
    roughness: 0.52,
    metalness: 0.35,
  });
  for (let s = 0; s < 2; s++) {
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(rw - wallT * 1.6, doorHeaderH * 0.34, wallT * 0.45),
      slatMat,
    );
    slat.position.y = wallH - doorHeaderH - (s + 0.55) * (doorHeaderH * 0.42);
    portalPivot.add(slat);
  }

  // Thin vertical pilasters framing the garage entrance
  for (const sx of [-1, 1]) {
    const jamb = new THREE.Mesh(
      new THREE.BoxGeometry(wallT * 0.9, wallH, wallT * 1.2),
      mullionMat,
    );
    jamb.position.set(sx * (rw / 2 - wallT * 0.45), wallH / 2, 0);
    portalPivot.add(jamb);
  }

  parent.add(portalPivot);
  orientedWalls.push({ pivot: portalPivot, cardinal: 'south', floorIndex: 0, currentScaleY: 1 });
}

function buildOpeningMesh(
  op: OpeningSpec,
  room: RoomSpec,
  scale: number,
  wallH: number,
  toLocalX: (m: number) => number,
  toLocalZ: (m: number) => number,
  mullionMat: THREE.Material,
  glassMat: THREE.Material,
  doorWoodMat: THREE.Material,
): THREE.Group {
  const grp = new THREE.Group();
  const isHoriz = op.wall === 'north' || op.wall === 'south';
  const ow = op.width * scale;

  const worldX = isHoriz
    ? toLocalX(room.x + op.offset + op.width / 2)
    : toLocalX(op.wall === 'west' ? room.x : room.x + room.width);
  const worldZ = isHoriz
    ? toLocalZ(op.wall === 'north' ? room.z : room.z + room.depth)
    : toLocalZ(room.z + op.offset + op.width / 2);

  if (op.kind === 'door') {
    const dh = wallH * 0.78;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(ow, dh, 0.012), doorWoodMat);
    panel.position.y = 0.034 + dh / 2;
    grp.add(panel);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(ow + 0.01, 0.008, 0.018), mullionMat);
    frame.position.y = 0.034 + dh;
    grp.add(frame);
  } else {
    const wh = op.style === 'vitrine' ? wallH * 0.68 : wallH * 0.42;
    const wy = op.style === 'vitrine' ? 0.034 + wh / 2 + 0.012 : 0.034 + wallH * 0.56;
    const pane = new THREE.Mesh(new THREE.BoxGeometry(ow, wh, 0.014), glassMat);
    pane.position.y = wy;
    grp.add(pane);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(ow + 0.014, 0.008, 0.022), mullionMat);
    sill.position.y = wy - wh / 2;
    grp.add(sill);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(ow + 0.014, 0.008, 0.022), mullionMat);
    lintel.position.y = wy + wh / 2;
    grp.add(lintel);
  }

  grp.position.set(worldX, 0, worldZ);
  if (!isHoriz) {
    grp.rotation.y = Math.PI / 2;
  }
  return grp;
}

function buildFurnitureMesh(
  item: FurnitureSpec,
  scale: number,
  toLocalX: (m: number) => number,
  toLocalZ: (m: number) => number,
  collarMat: THREE.Material,
  accentMat: THREE.Material,
  archStyle: ArchitecturalStyle,
  textures: ProceduralTexturePack,
  castShadow: boolean,
  baseFloorY = 0.034,
): THREE.Group {
  const grp = new THREE.Group();
  const fw = Math.max(0.03, item.width * scale);
  const fd = Math.max(0.028, item.depth * scale);
  const floorY = 0.034;

  const isWarmStyle = archStyle === 'dubai' || archStyle === 'mediterraneo';
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.42, metalness: 0.38 });
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x11161c, roughness: 0.14, metalness: 0.55 });
  const woodWalnutMat = new THREE.MeshStandardMaterial({
    color: 0x6f482b,
    map: textures.woodMap,
    roughness: 0.56,
    metalness: 0.05,
  });
  const woodOakMat = new THREE.MeshStandardMaterial({
    color: 0x9b6d43,
    map: textures.woodMap,
    roughness: 0.6,
    metalness: 0.04,
  });
  const graniteMat = new THREE.MeshStandardMaterial({ color: 0x2d353d, roughness: 0.24, metalness: 0.16 });
  const cabinetMat = new THREE.MeshStandardMaterial({
    color: isWarmStyle ? 0x6c462a : 0x2a4854,
    roughness: 0.52,
    metalness: 0.08,
  });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x8d5630, roughness: 0.52, metalness: 0.08 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xf1f4f6, roughness: 0.22, metalness: 0.06 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xede6d9, roughness: 0.86, metalness: 0.0 });
  const cushionAccentMat = new THREE.MeshStandardMaterial({
    color: isWarmStyle ? 0xc28a3d : 0xc46d3b,
    roughness: 0.85,
    metalness: 0.0,
  });
  const fabricMat = new THREE.MeshStandardMaterial({
    color: isWarmStyle ? 0x7b4e34 : 0x2f4d59,
    roughness: 0.88,
    metalness: 0.0,
  });
  const duvetMat = new THREE.MeshStandardMaterial({
    color: isWarmStyle ? 0x8e5c40 : 0x456978,
    roughness: 0.88,
    metalness: 0.0,
  });
  const glassShowerMat = new THREE.MeshPhysicalMaterial({
    color: 0x4d8299,
    roughness: 0.1,
    metalness: 0.14,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  // Soft contact shadow disc grounds every furniture group cleanly against the room floor
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(fw * 1.28, fd * 1.28),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.46,
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = floorY + 0.0008;
  grp.add(contact);

  if (item.kind === 'sofa') {
    const h = 0.026;
    // Contrasting woven area rug (warm camel/terracotta or ornate Dubai Majlis rug)
    const rugOuter = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 1.24, 0.0026, fd * 1.72),
      new THREE.MeshStandardMaterial({
        color: archStyle === 'dubai' ? 0x6b4f36 : 0xa38262,
        roughness: 0.95,
      }),
    );
    rugOuter.position.set(0, floorY + 0.0014, fd * 0.36);
    rugOuter.receiveShadow = castShadow;
    grp.add(rugOuter);

    if (archStyle === 'dubai') {
      const rugInner = new THREE.Mesh(
        new THREE.BoxGeometry(fw * 1.06, 0.0029, fd * 1.48),
        new THREE.MeshStandardMaterial({ color: 0xc59b52, roughness: 0.82, metalness: 0.12 }),
      );
      rugInner.position.set(0, floorY + 0.0022, fd * 0.36);
      grp.add(rugInner);

      const rugCenter = new THREE.Mesh(
        new THREE.BoxGeometry(fw * 0.94, 0.0031, fd * 1.32),
        new THREE.MeshStandardMaterial({ color: 0x523d2d, roughness: 0.94 }),
      );
      rugCenter.position.set(0, floorY + 0.0027, fd * 0.36);
      grp.add(rugCenter);
    } else {
      const rugBorder = new THREE.Mesh(
        new THREE.BoxGeometry(fw * 1.1, 0.0029, fd * 1.54),
        new THREE.MeshStandardMaterial({ color: 0x856649, roughness: 0.94 }),
      );
      rugBorder.position.set(0, floorY + 0.002, fd * 0.36);
      rugBorder.receiveShadow = castShadow;
      grp.add(rugBorder);
    }

    // L-shaped sectional sofa main seat + chaise wing (rich petrol-slate / cognac)
    const mainSeat = new THREE.Mesh(new THREE.BoxGeometry(fw, h, fd * 0.78), fabricMat);
    mainSeat.position.set(0, floorY + h / 2 + 0.003, -fd * 0.1);
    mainSeat.castShadow = castShadow;
    mainSeat.receiveShadow = castShadow;
    grp.add(mainSeat);

    const chaise = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.34, h, fd * 0.72), fabricMat);
    chaise.position.set(fw * 0.33, floorY + h / 2 + 0.003, fd * 0.42);
    chaise.castShadow = castShadow;
    chaise.receiveShadow = castShadow;
    grp.add(chaise);

    const backRest = new THREE.Mesh(new THREE.BoxGeometry(fw, h * 0.95, fd * 0.2), fabricMat);
    backRest.position.set(0, floorY + h + h * 0.36, -fd * 0.39);
    backRest.castShadow = castShadow;
    grp.add(backRest);

    const sideArm = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.1, h * 0.85, fd * 0.78), fabricMat);
    sideArm.position.set(-fw * 0.45, floorY + h * 0.9, -fd * 0.1);
    grp.add(sideArm);

    // Contrasting accent throw pillows along backrest
    for (const px of [-0.28, 0, 0.28]) {
      const cushion = new THREE.Mesh(
        new THREE.BoxGeometry(fw * 0.16, h * 0.5, fd * 0.12),
        px === 0 ? pillowMat : cushionAccentMat,
      );
      cushion.position.set(fw * px, floorY + h + h * 0.19, -fd * 0.24);
      grp.add(cushion);
    }

    // Rich walnut coffee table on dark steel base
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.42, 0.006, fd * 0.46), woodWalnutMat);
    tableTop.position.set(-fw * 0.08, floorY + 0.02, fd * 0.56);
    tableTop.castShadow = castShadow;
    grp.add(tableTop);
    const tableBase = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.32, 0.014, fd * 0.34), darkTrimMat);
    tableBase.position.set(-fw * 0.08, floorY + 0.009, fd * 0.56);
    grp.add(tableBase);

    // Facing dark timber TV console & crisp glossy TV screen
    const tvConsole = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.78, 0.022, fd * 0.22), woodWalnutMat);
    tvConsole.position.set(0, floorY + 0.011, fd * 1.12);
    tvConsole.castShadow = castShadow;
    grp.add(tvConsole);
    const tvScreen = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.54, 0.032, 0.0045), screenMat);
    tvScreen.position.set(0, floorY + 0.038, fd * 1.13);
    grp.add(tvScreen);
  } else if (item.kind === 'cama_casal' || item.kind === 'cama_solteiro') {
    const h = 0.026;
    const isDouble = item.kind === 'cama_casal';
    // Dark walnut bed base frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(fw * 1.04, h * 0.52, fd * 1.03), woodWalnutMat);
    frame.position.set(0, floorY + h * 0.26, 0);
    frame.castShadow = castShadow;
    frame.receiveShadow = castShadow;
    grp.add(frame);
    // Colored architectural duvet (distinct from walls & pillows)
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.96, h * 0.62, fd * 0.96), duvetMat);
    mattress.position.set(0, floorY + h * 0.72, 0);
    mattress.castShadow = castShadow;
    mattress.receiveShadow = castShadow;
    grp.add(mattress);
    // Deep charcoal upholstered headboard
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(fw * 1.08, h * 1.9, fd * 0.095), darkTrimMat);
    headboard.position.set(0, floorY + h * 0.94, -fd * 0.48);
    headboard.castShadow = castShadow;
    grp.add(headboard);
    // Warm terracotta/gold accent throw blanket folded across foot of bed
    const throwMesh = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.98, 0.0075, fd * 0.32), cushionAccentMat);
    throwMesh.position.set(0, floorY + h * 1.06, fd * 0.25);
    grp.add(throwMesh);
    // Warm ivory pillows popping crisply against the dark headboard & colored duvet
    const pillowXs = isDouble ? [-fw * 0.22, fw * 0.22] : [0];
    for (const px of pillowXs) {
      const pil = new THREE.Mesh(
        new THREE.BoxGeometry(isDouble ? fw * 0.36 : fw * 0.62, 0.01, fd * 0.17),
        pillowMat,
      );
      pil.position.set(px, floorY + h * 1.09, -fd * 0.32);
      grp.add(pil);
    }
    // Flanking walnut nightstands + warm glowing amber lamp globes
    const nsW = Math.max(0.014, fw * 0.2);
    const sides = isDouble ? [-1, 1] : [1];
    for (const side of sides) {
      const nsX = side * (fw * 0.54 + nsW * 0.52);
      const ns = new THREE.Mesh(new THREE.BoxGeometry(nsW, h * 0.92, nsW), woodWalnutMat);
      ns.position.set(nsX, floorY + h * 0.46, -fd * 0.36);
      ns.castShadow = castShadow;
      grp.add(ns);
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(nsW * 0.26, 8, 8),
        new THREE.MeshStandardMaterial({
          color: 0xffe4ad,
          emissive: 0xffb84d,
          emissiveIntensity: 0.65,
          roughness: 0.32,
        }),
      );
      lamp.position.set(nsX, floorY + h * 1.06, -fd * 0.36);
      grp.add(lamp);
    }
  } else if (item.kind === 'bancada_cozinha') {
    const h = 0.044;
    // Deep petrol-navy / walnut cabinetry + dark graphite granite countertop
    const cab = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.8, h * 0.88, fd), cabinetMat);
    cab.position.set(-fw * 0.1, floorY + h * 0.44, 0);
    cab.castShadow = castShadow;
    cab.receiveShadow = castShadow;
    grp.add(cab);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.82, h * 0.16, fd * 1.04), graniteMat);
    counter.position.set(-fw * 0.1, floorY + h * 0.94, 0);
    counter.castShadow = castShadow;
    grp.add(counter);
    // Brushed stainless steel sink basin + glossy black cooktop with burner rings
    const sink = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.22, 0.0045, fd * 0.54),
      new THREE.MeshStandardMaterial({ color: 0xaab5c0, roughness: 0.24, metalness: 0.86 }),
    );
    sink.position.set(-fw * 0.28, floorY + h * 1.04, 0);
    grp.add(sink);
    const cooktop = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.24, 0.0045, fd * 0.58), screenMat);
    cooktop.position.set(fw * 0.08, floorY + h * 1.04, 0);
    grp.add(cooktop);
    // Brushed titanium-steel refrigerator on the side (distinct from white walls)
    const fridge = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.22, h * 1.95, fd * 1.02),
      new THREE.MeshStandardMaterial({ color: 0x8b96a3, roughness: 0.28, metalness: 0.72 }),
    );
    fridge.position.set(fw * 0.42, floorY + h * 0.98, 0);
    fridge.castShadow = castShadow;
    grp.add(fridge);
    const fridgeSeam = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.224, 0.003, fd * 1.03), darkTrimMat);
    fridgeSeam.position.set(fw * 0.42, floorY + h * 1.32, 0);
    grp.add(fridgeSeam);
    // 2 breakfast bar stools with dark metal bases & cognac leather seats
    for (const sx of [-fw * 0.24, fw * 0.06]) {
      const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.008, h * 0.68, 10), darkTrimMat);
      stool.position.set(sx, floorY + h * 0.34, fd * 0.72);
      grp.add(stool);
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.0055, 10), leatherMat);
      seat.position.set(sx, floorY + h * 0.7, fd * 0.72);
      grp.add(seat);
    }
  } else if (item.kind === 'mesa_jantar') {
    const h = 0.036;
    const top = new THREE.Mesh(new THREE.BoxGeometry(fw * 1.02, 0.0075, fd * 1.02), woodWalnutMat);
    top.position.set(0, floorY + h, 0);
    top.castShadow = castShadow;
    top.receiveShadow = castShadow;
    grp.add(top);
    const ped = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.62, h * 0.92, fd * 0.52), darkTrimMat);
    ped.position.set(0, floorY + h * 0.46, 0);
    grp.add(ped);
    // Upholstered dining chairs along long sides
    const chairW = Math.min(0.022, fw * 0.26);
    const chairOffsets = fw > 0.085 ? [-fw * 0.3, 0, fw * 0.3] : [-fw * 0.22, fw * 0.22];
    for (const sz of [-1, 1]) {
      for (const cx of chairOffsets) {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(chairW, 0.018, chairW * 0.9), fabricMat);
        seat.position.set(cx, floorY + 0.011, sz * (fd * 0.56));
        seat.castShadow = castShadow;
        grp.add(seat);
        const back = new THREE.Mesh(new THREE.BoxGeometry(chairW, 0.033, 0.0045), woodOakMat);
        back.position.set(cx, floorY + 0.025, sz * (fd * 0.66));
        grp.add(back);
      }
    }
  } else if (item.kind === 'sanitario') {
    // Crisp white ceramic toilet & basin popping cleanly against dark sea-slate WC tile floor + walnut vanity + dark-framed glass shower
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0095, 0.022, 12), ceramicMat);
    bowl.position.set(-fw * 0.28, floorY + 0.011, 0);
    bowl.castShadow = castShadow;
    grp.add(bowl);
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.033, 0.012), ceramicMat);
    tank.position.set(-fw * 0.28, floorY + 0.018, -fd * 0.32);
    tank.castShadow = castShadow;
    grp.add(tank);
    const vanity = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.48, 0.036, fd * 0.56), woodWalnutMat);
    vanity.position.set(fw * 0.16, floorY + 0.018, -fd * 0.18);
    vanity.castShadow = castShadow;
    grp.add(vanity);
    const vanityTop = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.5, 0.004, fd * 0.58), graniteMat);
    vanityTop.position.set(fw * 0.16, floorY + 0.037, -fd * 0.18);
    grp.add(vanityTop);
    const basin = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.32, 0.007, fd * 0.38), ceramicMat);
    basin.position.set(fw * 0.16, floorY + 0.042, -fd * 0.18);
    grp.add(basin);
    const showerGlass = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.088, fd * 0.95), glassShowerMat);
    showerGlass.position.set(fw * 0.48, floorY + 0.044, fd * 0.12);
    grp.add(showerGlass);
    const showerFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.004, fd * 0.97), darkTrimMat);
    showerFrameTop.position.set(fw * 0.48, floorY + 0.088, fd * 0.12);
    grp.add(showerFrameTop);
    const showerFramePost = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.09, 0.006), darkTrimMat);
    showerFramePost.position.set(fw * 0.48, floorY + 0.045, fd * 0.59);
    grp.add(showerFramePost);
  } else if (item.kind === 'guarda_roupa') {
    const h = 0.086;
    const body = new THREE.Mesh(new THREE.BoxGeometry(fw, h, fd), woodOakMat);
    body.position.y = floorY + h / 2;
    body.castShadow = castShadow;
    body.receiveShadow = castShadow;
    grp.add(body);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(fw * 1.02, 0.007, fd * 1.02), darkTrimMat);
    plinth.position.y = floorY + 0.0035;
    grp.add(plinth);
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.0032, h * 0.94, fd * 1.03), darkTrimMat);
    seam.position.y = floorY + h / 2;
    grp.add(seam);
    for (const hx of [-0.008, 0.008]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.0024, h * 0.22, 0.004), accentMat);
      handle.position.set(hx, floorY + h * 0.52, fd * 0.515);
      grp.add(handle);
    }
  } else if (item.kind === 'jacuzzi') {
    const h = 0.038;
    // Outer stone/ceramic spa surround
    const surround = new THREE.Mesh(new THREE.BoxGeometry(fw, h, fd), ceramicMat);
    surround.position.y = floorY + h / 2;
    surround.castShadow = castShadow;
    surround.receiveShadow = castShadow;
    grp.add(surround);
    // Warm dark trim step plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(fw * 1.04, 0.006, fd * 1.04), darkTrimMat);
    plinth.position.y = floorY + 0.003;
    grp.add(plinth);
    // Glossy turquoise water surface recessed inside the rim
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x3ec6d8,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.92,
    });
    const water = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.82, 0.005, fd * 0.78), waterMat);
    water.position.y = floorY + h + 0.0005;
    grp.add(water);
    // Subtle corner hydro-jet bubbles + brass filler spout
    const bubbleMat = new THREE.MeshStandardMaterial({ color: 0xeefbff, roughness: 0.25, metalness: 0.0 });
    for (const [bx, bz] of [
      [-fw * 0.24, -fd * 0.2],
      [fw * 0.24, fd * 0.18],
      [-fw * 0.1, fd * 0.22],
    ]) {
      const bubble = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.002, 8), bubbleMat);
      bubble.position.set(bx, floorY + h + 0.0032, bz);
      grp.add(bubble);
    }
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.018, 10), accentMat);
    spout.position.set(0, floorY + h + 0.009, -fd * 0.43);
    grp.add(spout);
    const spoutHead = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.004, 0.012), accentMat);
    spoutHead.position.set(0, floorY + h + 0.016, -fd * 0.38);
    grp.add(spoutHead);
  } else if (item.kind === 'cinema_tela') {
    const h = 0.072;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(fw, h, Math.max(0.01, fd * 0.42)), darkTrimMat);
    frame.position.set(0, floorY + 0.022 + h / 2, -fd * 0.25);
    frame.castShadow = castShadow;
    grp.add(frame);
    const screenMat = new THREE.MeshStandardMaterial({
      color: 0x0f2536,
      emissive: 0x2c6b94,
      emissiveIntensity: 0.48,
      roughness: 0.18,
      metalness: 0.1,
    });
    const screen = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.92, h * 0.8, 0.004), screenMat);
    screen.position.set(0, floorY + 0.022 + h / 2, -fd * 0.25 + Math.max(0.006, fd * 0.22));
    grp.add(screen);
    const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.88, 0.018, fd * 0.88), woodWalnutMat);
    consoleBase.position.set(0, floorY + 0.009, fd * 0.04);
    consoleBase.castShadow = castShadow;
    grp.add(consoleBase);
  } else if (item.kind === 'esteira_gym') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.88, 0.01, fd * 0.92), darkTrimMat);
    deck.position.y = floorY + 0.005;
    deck.castShadow = castShadow;
    grp.add(deck);
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x1b2128, roughness: 0.86, metalness: 0.08 });
    const belt = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.64, 0.004, fd * 0.72), beltMat);
    belt.position.set(0, floorY + 0.011, fd * 0.05);
    grp.add(belt);
    for (const sx of [-fw * 0.36, fw * 0.36]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.052, 0.008), accentMat);
      post.position.set(sx, floorY + 0.032, -fd * 0.34);
      grp.add(post);
    }
    const consolePanel = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.84, 0.014, 0.016), darkTrimMat);
    consolePanel.position.set(0, floorY + 0.058, -fd * 0.34);
    consolePanel.rotation.x = -0.35;
    grp.add(consolePanel);
  } else if (item.kind === 'piano') {
    const pianoMat = new THREE.MeshPhysicalMaterial({
      color: 0x14171c,
      roughness: 0.14,
      metalness: 0.25,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    });
    const bodyH = 0.024;
    const body = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.92, bodyH, fd * 0.82), pianoMat);
    body.position.set(0, floorY + 0.03 + bodyH / 2, -fd * 0.06);
    body.castShadow = castShadow;
    grp.add(body);
    // Raised lid tilted gracefully
    const lid = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.9, 0.004, fd * 0.68), pianoMat);
    lid.position.set(fw * 0.06, floorY + 0.062, -fd * 0.08);
    lid.rotation.z = 0.28;
    grp.add(lid);
    // Tapered legs
    for (const [lx, lz] of [
      [-fw * 0.36, fd * 0.24],
      [fw * 0.36, fd * 0.24],
      [0, -fd * 0.36],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.003, 0.03, 8), pianoMat);
      leg.position.set(lx, floorY + 0.015, lz);
      grp.add(leg);
    }
    // Ivory keys bar
    const keys = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.78, 0.005, fd * 0.14), ceramicMat);
    keys.position.set(0, floorY + 0.044, fd * 0.37);
    grp.add(keys);
  } else if (item.kind === 'mesa_bilhar') {
    const baseH = 0.034;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(fw, baseH, fd), woodWalnutMat);
    frame.position.y = floorY + baseH / 2 + 0.008;
    frame.castShadow = castShadow;
    grp.add(frame);
    const feltMat = new THREE.MeshStandardMaterial({ color: 0x0f7657, roughness: 0.92, metalness: 0.0 });
    const felt = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.86, 0.005, fd * 0.82), feltMat);
    felt.position.y = floorY + baseH + 0.01;
    grp.add(felt);
    for (const [lx, lz] of [
      [-fw * 0.4, -fd * 0.38],
      [fw * 0.4, -fd * 0.38],
      [-fw * 0.4, fd * 0.38],
      [fw * 0.4, fd * 0.38],
    ]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.012), darkTrimMat);
      leg.position.set(lx, floorY + 0.007, lz);
      grp.add(leg);
    }
    // Cue balls cluster
    const ballColors = [0xfef3c7, 0xdc2626, 0x2563eb, 0xfacc15];
    ballColors.forEach((col, bi) => {
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.0042, 8, 8),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.18, metalness: 0.1 }),
      );
      b.position.set((bi - 1.5) * 0.01, floorY + baseH + 0.016, (bi % 2 === 0 ? -1 : 1) * 0.008);
      grp.add(b);
    });
  } else {
    const h = item.kind === 'balcao_loja' ? 0.046 : 0.036;
    const base = new THREE.Mesh(new THREE.BoxGeometry(fw, h, fd), woodWalnutMat);
    base.position.y = floorY + h / 2;
    base.castShadow = castShadow;
    grp.add(base);
    const top = new THREE.Mesh(new THREE.BoxGeometry(fw * 1.03, 0.008, fd * 1.03), collarMat);
    top.position.y = floorY + h + 0.004;
    grp.add(top);
  }

  grp.position.set(toLocalX(item.x), baseFloorY - 0.034, toLocalZ(item.z));
  grp.rotation.y = (-item.rotation * Math.PI) / 180;
  return grp;
}

export function buildArchitecturalMaquette(
  spec: FloorPlanSpec,
  textures: ProceduralTexturePack,
  castShadow: boolean,
): MaquetteHandles {
  const root = new THREE.Group();
  root.name = 'HabitaArchitecturalMaquette';

  const scale = 1.12 / Math.max(spec.plotWidth, spec.plotDepth);
  const plotW = spec.plotWidth * scale;
  const plotD = spec.plotDepth * scale;
  const wallH = spec.wallHeight * scale;
  const wallT = Math.max(0.012, (spec.wallThicknessInt ?? 0.15) * scale * 0.85);
  const eyeHeight = Math.max(0.085, Math.min(wallH * 0.56, 1.65 * scale));

  const floorGroups: THREE.Group[] = [];
  const orientedWalls: OrientedWallEntry[] = [];
  const floorBaseYs: number[] = [0.034];
  const groundGroup = new THREE.Group();
  groundGroup.name = 'Floor_0';
  root.add(groundGroup);
  floorGroups.push(groundGroup);

  const archStyle: ArchitecturalStyle =
    spec.architecturalStyle && spec.architecturalStyle in ARCHITECTURAL_STYLE_PALETTES
      ? spec.architecturalStyle
      : 'livre';
  const stylePalette = ARCHITECTURAL_STYLE_PALETTES[archStyle];

  const plinthMat = new THREE.MeshStandardMaterial({
    color: archStyle === 'mediterraneo' ? 0x5c5346 : archStyle === 'dubai' ? 0x4b4134 : 0x262c33,
    roughness: 0.72,
    metalness: 0.15,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodMap,
    bumpMap: textures.woodBump,
    bumpScale: 0.004,
    roughness: 0.58,
    metalness: 0.05,
  });
  const lawnMat =
    archStyle === 'dubai'
      ? new THREE.MeshStandardMaterial({
          color: 0xe3d6be,
          map: textures.plasterMap,
          roughness: 0.82,
          metalness: 0.03,
        })
      : new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: textures.grassMap,
          roughness: 0.92,
          metalness: 0.0,
        });
  const baseWallColor = new THREE.Color(
    spec.buildingType === 'igreja' ? spec.wallColor : stylePalette.wallColor,
  ).lerp(new THREE.Color(0xc7b9a5), 0.18);
  const wallMat = new THREE.MeshStandardMaterial({
    color: baseWallColor,
    map: textures.plasterMap,
    bumpMap: textures.plasterBump,
    bumpScale: archStyle === 'mediterraneo' ? 0.0055 : 0.0035,
    roughness: archStyle === 'europeu' || archStyle === 'dubai' ? 0.72 : 0.88,
    metalness: 0.02,
  });
  const wallCapMat = new THREE.MeshStandardMaterial({
    color: archStyle === 'dubai' ? 0x564632 : 0x252b31,
    roughness: 0.62,
    metalness: 0.16,
  });
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: archStyle === 'dubai' ? 0x4f3e2d : 0x352e27,
    roughness: 0.6,
    metalness: 0.12,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.buildingType === 'igreja' ? spec.roofColor : stylePalette.roofColor),
    roughness: archStyle === 'mediterraneo' ? 0.78 : archStyle === 'europeu' ? 0.42 : 0.62,
    metalness: archStyle === 'europeu' || archStyle === 'americano' ? 0.34 : 0.12,
  });
  const mullionMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(stylePalette.trimColor),
    roughness: archStyle === 'americano' ? 0.6 : 0.28,
    metalness: archStyle === 'americano' ? 0.1 : 0.72,
  });
  const doorWoodMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(stylePalette.woodColor),
    roughness: 0.55,
    metalness: 0.08,
  });
  const charredWoodMat = new THREE.MeshStandardMaterial({
    color: 0x2b2a29,
    roughness: 0.82,
    metalness: 0.05,
  });
  const shutterMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(stylePalette.shutterColor),
    roughness: 0.64,
    metalness: 0.08,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: archStyle === 'tropical' ? 0x3d7d8a : 0x4a7b92,
    roughness: 0.08,
    metalness: 0.2,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.buildingType === 'igreja' ? spec.accentColor : stylePalette.accentColor),
    roughness: archStyle === 'dubai' ? 0.26 : 0.44,
    metalness: archStyle === 'dubai' ? 0.74 : archStyle === 'mediterraneo' || archStyle === 'tropical' ? 0.14 : 0.32,
  });

  // 1. Soft grounding shadow under plinth
  const baseShadow = new THREE.Mesh(
    new THREE.CircleGeometry(Math.max(plotW, plotD) * 0.78, 36),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    }),
  );
  baseShadow.rotation.x = -Math.PI / 2;
  baseShadow.position.y = -0.058;
  root.add(baseShadow);

  // 2. Plinth & lawn slab
  const plinthBase = new THREE.Mesh(
    new THREE.BoxGeometry(plotW + 0.14, 0.044, plotD + 0.14),
    plinthMat,
  );
  plinthBase.position.y = -0.034;
  plinthBase.receiveShadow = castShadow;
  root.add(plinthBase);

  const plinthWoodCollar = new THREE.Mesh(
    new THREE.BoxGeometry(plotW + 0.08, 0.016, plotD + 0.08),
    collarMat,
  );
  plinthWoodCollar.position.y = -0.004;
  plinthWoodCollar.receiveShadow = castShadow;
  root.add(plinthWoodCollar);

  const lawnSlab = new THREE.Mesh(new THREE.BoxGeometry(plotW, 0.014, plotD), lawnMat);
  lawnSlab.position.y = 0.008;
  lawnSlab.receiveShadow = castShadow;
  root.add(lawnSlab);

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  const toLocalX = (m: number) => (m - spec.plotWidth / 2) * scale;
  const toLocalZ = (m: number) => (m - spec.plotDepth / 2) * scale;
  const roomMap = new Map(spec.rooms.map((r) => [r.id, r]));

  for (const room of spec.rooms) {
    minX = Math.min(minX, room.x);
    maxX = Math.max(maxX, room.x + room.width);
    minZ = Math.min(minZ, room.z);
    maxZ = Math.max(maxZ, room.z + room.depth);

    const rw = room.width * scale;
    const rd = room.depth * scale;
    const cx = toLocalX(room.x + room.width / 2);
    const cz = toLocalZ(room.z + room.depth / 2);

    const floorSlab = new THREE.Mesh(
      new THREE.BoxGeometry(rw - 0.003, 0.018, rd - 0.003),
      createRoomFloorMaterial(room, textures, archStyle),
    );
    floorSlab.position.set(cx, 0.025, cz);
    floorSlab.receiveShadow = castShadow;
    groundGroup.add(floorSlab);

    if (room.kind !== 'terrace' && room.kind !== 'corridor') {
      // North wall (-Z)
      addPivotedWall(
        groundGroup,
        orientedWalls,
        'north',
        0,
        0.034,
        cx,
        cz - rd / 2 + wallT / 2,
        rw,
        wallH,
        wallT,
        wallMat,
        castShadow,
        castShadow,
        wallCapMat,
        baseboardMat,
      );

      // West wall (-X)
      addPivotedWall(
        groundGroup,
        orientedWalls,
        'west',
        0,
        0.034,
        cx - rw / 2 + wallT / 2,
        cz,
        wallT,
        wallH,
        rd,
        wallMat,
        castShadow,
        castShadow,
        wallCapMat,
        baseboardMat,
      );

      // East wall (+X)
      addPivotedWall(
        groundGroup,
        orientedWalls,
        'east',
        0,
        0.034,
        cx + rw / 2 - wallT / 2,
        cz,
        wallT * 0.85,
        wallH * 0.92,
        rd,
        wallMat,
        false,
        castShadow,
        wallCapMat,
        baseboardMat,
      );

      // South wall (+Z) or front glazing
      if (room.kind === 'living' || room.kind === 'office' || room.kind === 'retail') {
        addPivotedWall(
          groundGroup,
          orientedWalls,
          'south',
          0,
          0.034,
          cx,
          cz + rd / 2 - 0.008,
          rw * 0.82,
          wallH * 0.78,
          0.006,
          glassMat,
          false,
          false,
        );
      } else if (room.kind === 'garage') {
        addGarageDetails(
          groundGroup,
          orientedWalls,
          textures,
          room,
          cx,
          cz,
          rw,
          rd,
          wallH,
          wallT,
          scale,
          plotD,
          mullionMat,
          castShadow,
        );
      } else {
        addPivotedWall(
          groundGroup,
          orientedWalls,
          'south',
          0,
          0.034,
          cx,
          cz + rd / 2 - wallT / 2,
          rw,
          wallH * 0.92,
          wallT * 0.9,
          wallMat,
          castShadow,
          castShadow,
          wallCapMat,
          baseboardMat,
        );
      }
    } else if (room.kind === 'terrace' && spec.hasPergola) {
      const postPositions: [number, number][] = [
        [cx - rw / 2 + 0.016, cz - rd / 2 + 0.016],
        [cx + rw / 2 - 0.016, cz - rd / 2 + 0.016],
        [cx - rw / 2 + 0.016, cz + rd / 2 - 0.016],
        [cx + rw / 2 - 0.016, cz + rd / 2 - 0.016],
      ];
      for (const [px, pz] of postPositions) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.014, wallH, 0.014), mullionMat);
        col.position.set(px, 0.034 + wallH / 2, pz);
        col.castShadow = castShadow;
        groundGroup.add(col);
      }
      const beamCount = 6;
      for (let b = 0; b < beamCount; b++) {
        const t = (b + 0.5) / beamCount;
        const slat = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.01, 0.012), collarMat);
        slat.position.set(cx, 0.034 + wallH - 0.006, cz - rd / 2 + t * rd);
        slat.castShadow = castShadow;
        groundGroup.add(slat);
      }
    }
  }

  // Sync actual edited doors & windows (floorIndex 0)
  if (Array.isArray(spec.openings)) {
    for (const op of spec.openings) {
      if ((op.floorIndex ?? 0) !== 0) continue;
      const room = roomMap.get(op.roomId);
      if (!room) continue;
      const opMesh = buildOpeningMesh(
        op,
        room,
        scale,
        wallH,
        toLocalX,
        toLocalZ,
        mullionMat,
        glassMat,
        doorWoodMat,
      );
      const pivot = new THREE.Group();
      pivot.position.set(opMesh.position.x, 0.034, opMesh.position.z);
      opMesh.position.set(0, -0.034, 0);
      pivot.add(opMesh);
      groundGroup.add(pivot);
      orientedWalls.push({ pivot, cardinal: op.wall, floorIndex: 0, currentScaleY: 1 });
    }
  }

  // Sync actual edited furniture (floorIndex 0)
  if (Array.isArray(spec.furniture)) {
    for (const item of spec.furniture) {
      if ((item.floorIndex ?? 0) !== 0) continue;
      groundGroup.add(
        buildFurnitureMesh(item, scale, toLocalX, toLocalZ, collarMat, accentMat, archStyle, textures, castShadow),
      );
    }
  }

  // 3. Multi-story roof assembly (lifts smoothly in Exploded View)
  const roofGroup = new THREE.Group();
  roofGroup.name = 'RoofAssembly';
  const houseW = Math.max(0.3, (maxX - minX) * scale);
  const houseD = Math.max(0.3, (maxZ - minZ) * scale);
  const houseCX = toLocalX((minX + maxX) / 2);
  const houseCZ = toLocalZ((minZ + maxZ) / 2);

  const groundSlabY = 0.034 + wallH + 0.013;
  const eaveOverhang =
    archStyle === 'tropical' || archStyle === 'brasil'
      ? 0.15
      : archStyle === 'chines'
        ? 0.16
        : archStyle === 'japones' || archStyle === 'africa_sul'
          ? 0.13
          : archStyle === 'mediterraneo'
            ? 0.09
            : archStyle === 'europeu'
              ? 0.015
              : 0.06;

  // Style-specific ground facade architectural accents (south-facing accents lower with south cutaway)
  if (spec.buildingType !== 'igreja') {
    const southAccentPivot = new THREE.Group();
    southAccentPivot.position.set(0, 0.034, 0);
    let hasSouthAccent = false;

    if (archStyle === 'chines') {
      hasSouthAccent = true;
      const lacquerMat = new THREE.MeshStandardMaterial({
        color: '#A82820',
        roughness: 0.42,
        metalness: 0.08,
      });
      const pillarZ = houseCZ + houseD / 2 + 0.04;
      for (const frac of [-0.4, -0.14, 0.14, 0.4]) {
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(0.016, 0.018, wallH * 0.96, 12),
          lacquerMat,
        );
        col.position.set(houseCX + houseW * frac, wallH * 0.48, pillarZ);
        col.castShadow = castShadow;
        southAccentPivot.add(col);
      }
      const friezeBeam = new THREE.Mesh(
        new THREE.BoxGeometry(houseW + 0.08, 0.028, 0.03),
        lacquerMat,
      );
      friezeBeam.position.set(houseCX, wallH * 0.94, pillarZ);
      southAccentPivot.add(friezeBeam);
    } else if (archStyle === 'africa_sul') {
      // South African contemporary Sandton/Bushveld: natural stone feature piers + dark steel stoep pergola beam
      hasSouthAccent = true;
      const stoneMat = new THREE.MeshStandardMaterial({
        color: 0xb79976,
        map: textures.plasterMap,
        bumpMap: textures.plasterBump,
        bumpScale: 0.008,
        roughness: 0.9,
      });
      const pierZ = houseCZ + houseD / 2 + 0.036;
      for (const frac of [-0.42, 0.42]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.034, wallH * 0.98, 0.034), stoneMat);
        pier.position.set(houseCX + houseW * frac, wallH * 0.49, pierZ);
        pier.castShadow = castShadow;
        southAccentPivot.add(pier);
      }
      const steelBeam = new THREE.Mesh(
        new THREE.BoxGeometry(houseW + 0.08, 0.022, 0.028),
        charredWoodMat,
      );
      steelBeam.position.set(houseCX, wallH * 0.95, pierZ);
      southAccentPivot.add(steelBeam);
    } else if (archStyle === 'brasil') {
      // Brazilian modernist cumaru vertical brise-soleil + sleek dark steel pergola brow
      hasSouthAccent = true;
      const slatCount = 10;
      const panelW = houseW * 0.36;
      const startX = houseCX - houseW * 0.44;
      const slatZ = houseCZ + houseD / 2 + 0.018;
      for (let i = 0; i < slatCount; i++) {
        const sx = startX + (panelW * i) / (slatCount - 1);
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.009, wallH * 0.95, 0.016), doorWoodMat);
        slat.position.set(sx, wallH * 0.475, slatZ);
        slat.castShadow = castShadow;
        southAccentPivot.add(slat);
      }
      const brCanopy = new THREE.Mesh(
        new THREE.BoxGeometry(houseW + 0.09, 0.018, 0.056),
        roofMat,
      );
      brCanopy.position.set(houseCX, wallH * 0.96, houseCZ + houseD / 2 + 0.028);
      brCanopy.castShadow = castShadow;
      southAccentPivot.add(brCanopy);
    } else if (archStyle === 'tropical' || archStyle === 'japones') {
      hasSouthAccent = true;
      const slatCount = archStyle === 'japones' ? 11 : 8;
      const panelW = houseW * (archStyle === 'japones' ? 0.36 : 0.32);
      const startX = houseCX - houseW * 0.44;
      const slatZ = houseCZ + houseD / 2 + 0.014;
      if (archStyle === 'japones') {
        const charredBand = new THREE.Mesh(
          new THREE.BoxGeometry(houseW * 0.42, wallH * 0.96, 0.012),
          charredWoodMat,
        );
        charredBand.position.set(houseCX + houseW * 0.28, wallH * 0.48, houseCZ + houseD / 2 + 0.008);
        southAccentPivot.add(charredBand);
      }
      for (let i = 0; i < slatCount; i++) {
        const sx = startX + (panelW * i) / Math.max(1, slatCount - 1);
        const slat = new THREE.Mesh(
          new THREE.BoxGeometry(0.009, wallH * 0.92, 0.014),
          doorWoodMat,
        );
        slat.position.set(sx, wallH * 0.46, slatZ);
        southAccentPivot.add(slat);
      }
    } else if (archStyle === 'mediterraneo') {
      hasSouthAccent = true;
      const shutterOffsets = [-houseW * 0.3, houseW * 0.14];
      for (const sx of shutterOffsets) {
        for (const side of [-1, 1]) {
          const shutter = new THREE.Mesh(
            new THREE.BoxGeometry(0.022, wallH * 0.56, 0.012),
            shutterMat,
          );
          shutter.position.set(houseCX + sx + side * 0.048, wallH * 0.52, houseCZ + houseD / 2 + 0.012);
          southAccentPivot.add(shutter);
        }
      }
      const stonePlinth = new THREE.Mesh(
        new THREE.BoxGeometry(houseW + 0.022, 0.026, houseD + 0.022),
        new THREE.MeshStandardMaterial({ color: 0xd6c4a5, roughness: 0.9, metalness: 0.02 }),
      );
      stonePlinth.position.set(houseCX, 0.044, houseCZ);
      groundGroup.add(stonePlinth);
    } else if (archStyle === 'dubai') {
      hasSouthAccent = true;
      // Signature Dubai villa: brushed champagne-gold mashrabiya lattice screen, grand travertine entry steps & glass balustrade
      const screenW = houseW * 0.28;
      const screenStartX = houseCX + houseW * 0.16;
      const screenZ = houseCZ + houseD / 2 + 0.015;
      for (let s = 0; s < 9; s++) {
        const slat = new THREE.Mesh(
          new THREE.BoxGeometry(0.006, wallH * 0.92, 0.012),
          accentMat,
        );
        slat.position.set(screenStartX + (screenW * s) / 8, wallH * 0.46, screenZ);
        southAccentPivot.add(slat);
      }
      const goldBand = new THREE.Mesh(
        new THREE.BoxGeometry(houseW + 0.04, 0.016, 0.018),
        accentMat,
      );
      goldBand.position.set(houseCX, wallH * 0.95, screenZ);
      southAccentPivot.add(goldBand);

      // Grand stepped travertine entrance stairs (like Dubai villas)
      const stepMat = new THREE.MeshStandardMaterial({ color: 0xe6dac3, roughness: 0.72, metalness: 0.04 });
      for (let st = 0; st < 3; st++) {
        const step = new THREE.Mesh(
          new THREE.BoxGeometry(houseW * 0.24, 0.009, 0.026 + st * 0.018),
          stepMat,
        );
        step.position.set(
          houseCX - houseW * 0.08,
          0.016 + (2 - st) * 0.007,
          houseCZ + houseD / 2 + 0.018 + st * 0.016,
        );
        step.receiveShadow = castShadow;
        groundGroup.add(step);
      }
    } else if (archStyle === 'americano') {
      hasSouthAccent = true;
      const porchD = 0.095;
      const porchW = houseW * 0.62;
      const porchZ = houseCZ + houseD / 2 + porchD / 2;
      const porchRoof = new THREE.Mesh(
        new THREE.BoxGeometry(porchW, 0.018, porchD),
        roofMat,
      );
      porchRoof.position.set(houseCX - houseW * 0.08, groundSlabY - 0.014, porchZ);
      roofGroup.add(porchRoof);
      for (const cxOff of [-porchW * 0.42, 0, porchW * 0.42]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.016, wallH * 0.96, 0.016), mullionMat);
        col.position.set(houseCX - houseW * 0.08 + cxOff, wallH * 0.48, porchZ + porchD / 2 - 0.014);
        southAccentPivot.add(col);
      }
    }

    if (hasSouthAccent) {
      groundGroup.add(southAccentPivot);
      orientedWalls.push({ pivot: southAccentPivot, cardinal: 'south', floorIndex: 0, currentScaleY: 1 });
    }
  }

  const extraFloors = Math.max(0, Math.min(9, (spec.stories || 1) - 1));
  const firstUpperParent: THREE.Object3D = extraFloors > 0 ? new THREE.Group() : roofGroup;
  if (extraFloors > 0) {
    firstUpperParent.name = 'Floor_1';
    root.add(firstUpperParent);
    floorGroups.push(firstUpperParent as THREE.Group);
  }

  const mainSlab = new THREE.Mesh(
    new THREE.BoxGeometry(houseW + eaveOverhang, 0.022, houseD + eaveOverhang),
    roofMat,
  );
  mainSlab.position.set(houseCX, groundSlabY, houseCZ);
  mainSlab.castShadow = castShadow;
  mainSlab.receiveShadow = castShadow;
  firstUpperParent.add(mainSlab);

  const fasciaTrim = new THREE.Mesh(
    new THREE.BoxGeometry(houseW + eaveOverhang + 0.012, 0.01, houseD + eaveOverhang + 0.012),
    archStyle === 'americano' ? mullionMat : accentMat,
  );
  fasciaTrim.position.set(houseCX, groundSlabY + 0.012, houseCZ);
  firstUpperParent.add(fasciaTrim);

  let topY = groundSlabY + 0.014;
  let topW = houseW;
  let topD = houseD;
  let topCX = houseCX;
  let topCZ = houseCZ;

  const baseFloorH = Math.min(wallH * 0.88, 0.18);
  const floorH = extraFloors >= 5 ? baseFloorH * 0.68 : extraFloors >= 3 ? baseFloorH * 0.82 : baseFloorH;
  for (let f = 1; f <= extraFloors; f++) {
    const shrink =
      f === extraFloors && spec.buildingType === 'casa' && extraFloors <= 3
        ? 0.82
        : f === 1
          ? 0.96
          : Math.max(0.76, 0.96 - f * 0.025);
    const uw = houseW * shrink;
    const ud = houseD * shrink;
    const ux = houseCX - (spec.buildingType === 'casa' ? houseW * 0.04 : 0);
    const uz = houseCZ - (spec.buildingType === 'casa' ? houseD * 0.02 : 0);

    const fGroup =
      floorGroups[f] ??
      (() => {
        const g = new THREE.Group();
        g.name = `Floor_${f}`;
        root.add(g);
        floorGroups.push(g);
        return g;
      })();

    floorBaseYs.push(topY);

    // Interior floor deck for this upper story (warm oak parquet for crisp separation)
    const innerFloor = new THREE.Mesh(
      new THREE.BoxGeometry(uw - 0.008, 0.01, ud - 0.008),
      new THREE.MeshStandardMaterial({
        color: 0xc29364,
        map: textures.parquetMap,
        bumpMap: textures.woodBump,
        bumpScale: 0.003,
        roughness: 0.56,
        metalness: 0.04,
      }),
    );
    innerFloor.position.set(ux, topY + 0.005, uz);
    innerFloor.receiveShadow = castShadow;
    fGroup.add(innerFloor);

    // Build 4 oriented exterior walls for this upper floor so cutaway works on every floor!
    const uWallT = Math.max(0.012, wallT);
    addPivotedWall(
      fGroup,
      orientedWalls,
      'north',
      f,
      topY,
      ux,
      uz - ud / 2 + uWallT / 2,
      uw,
      floorH,
      uWallT,
      wallMat,
      castShadow,
      castShadow,
      wallCapMat,
      baseboardMat,
    );
    addPivotedWall(
      fGroup,
      orientedWalls,
      'west',
      f,
      topY,
      ux - uw / 2 + uWallT / 2,
      uz,
      uWallT,
      floorH,
      ud,
      wallMat,
      castShadow,
      castShadow,
      wallCapMat,
      baseboardMat,
    );
    addPivotedWall(
      fGroup,
      orientedWalls,
      'east',
      f,
      topY,
      ux + uw / 2 - uWallT / 2,
      uz,
      uWallT,
      floorH,
      ud,
      wallMat,
      castShadow,
      castShadow,
      wallCapMat,
      baseboardMat,
    );

    const glassRatio = spec.buildingType === 'escritorio' || spec.buildingType === 'loja' ? 0.84 : 0.66;
    const southPivot = addPivotedWall(
      fGroup,
      orientedWalls,
      'south',
      f,
      topY,
      ux,
      uz + ud / 2 - uWallT / 2,
      uw,
      floorH,
      uWallT,
      wallMat,
      castShadow,
      castShadow,
      wallCapMat,
      baseboardMat,
    );
    const upperGlass = new THREE.Mesh(
      new THREE.BoxGeometry(uw * glassRatio, floorH * 0.56, 0.008),
      glassMat,
    );
    upperGlass.position.set(0, floorH * 0.54, uWallT / 2 + 0.004);
    southPivot.add(upperGlass);

    // Contemporary 2-story cantilevered limestone portal frame, brushed metal horizontal balcony rails,
    // stacked-stone accent pillar & tall vertical stairwell glass bay (inspired by modern sobrado render)
    if (
      f === 1 &&
      spec.buildingType === 'casa' &&
      (archStyle === 'livre' || archStyle === 'europeu' || archStyle === 'americano' || archStyle === 'dubai')
    ) {
      const balDepth = Math.min(0.068, ud * 0.16);
      const balWidth = uw * 0.72;
      const balCenterX = -uw * 0.1;

      const whitePortalMat = new THREE.MeshStandardMaterial({
        color: 0xe3dac9,
        map: textures.plasterMap,
        roughness: 0.7,
        metalness: 0.04,
      });
      const taupeRecessMat = new THREE.MeshStandardMaterial({
        color: archStyle === 'dubai' ? 0x857056 : 0x564c44,
        roughness: 0.82,
        metalness: 0.04,
      });
      const stonePillarMat = new THREE.MeshStandardMaterial({
        color: 0xd0be9e,
        map: textures.plasterMap,
        bumpMap: textures.plasterBump,
        bumpScale: 0.008,
        roughness: 0.88,
        metalness: 0.02,
      });
      const railMetalMat = new THREE.MeshStandardMaterial({
        color: archStyle === 'dubai' ? 0xc59b52 : 0xb6c0ca,
        roughness: 0.24,
        metalness: 0.84,
      });

      // Contrasting recessed taupe/espresso facade accent backing the cantilevered balcony
      const recessPanel = new THREE.Mesh(
        new THREE.BoxGeometry(uw * 0.94, floorH * 0.9, 0.006),
        taupeRecessMat,
      );
      recessPanel.position.set(0, floorH * 0.48, uWallT / 2 + 0.002);
      southPivot.add(recessPanel);

      // Cantilevered balcony deck slab + left portal wing + projecting top brow
      const balSlab = new THREE.Mesh(
        new THREE.BoxGeometry(balWidth + 0.02, 0.015, balDepth),
        whitePortalMat,
      );
      balSlab.position.set(balCenterX, 0.008, uWallT / 2 + balDepth / 2);
      balSlab.castShadow = castShadow;
      southPivot.add(balSlab);

      const portalWing = new THREE.Mesh(
        new THREE.BoxGeometry(0.018, floorH + 0.016, balDepth),
        whitePortalMat,
      );
      portalWing.position.set(balCenterX - balWidth / 2 - 0.004, floorH / 2 + 0.006, uWallT / 2 + balDepth / 2);
      portalWing.castShadow = castShadow;
      southPivot.add(portalWing);

      const portalBrow = new THREE.Mesh(
        new THREE.BoxGeometry(uw + 0.04, 0.018, balDepth + 0.008),
        whitePortalMat,
      );
      portalBrow.position.set(0, floorH + 0.008, uWallT / 2 + balDepth / 2);
      portalBrow.castShadow = castShadow;
      southPivot.add(portalBrow);

      // Sleek horizontal brushed-metal balcony guardrails (3 bars + posts)
      const railZ = uWallT / 2 + balDepth - 0.006;
      const railH = floorH * 0.36;
      for (let r = 1; r <= 3; r++) {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(balWidth, 0.0038, 0.0038),
          railMetalMat,
        );
        bar.position.set(balCenterX, 0.016 + (railH * r) / 3, railZ);
        southPivot.add(bar);
      }
      for (const px of [-0.48, 0, 0.48]) {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.005, railH + 0.006, 0.005),
          railMetalMat,
        );
        post.position.set(balCenterX + balWidth * px, 0.016 + railH / 2, railZ);
        southPivot.add(post);
      }

      // Vertical stacked-stone architectural feature column (pedra canjiquinha)
      const pillarW = Math.max(0.032, uw * 0.12);
      const stonePillar = new THREE.Mesh(
        new THREE.BoxGeometry(pillarW, floorH * 1.18, 0.022),
        stonePillarMat,
      );
      stonePillar.position.set(uw * 0.18, floorH * 0.56, uWallT / 2 + 0.014);
      stonePillar.castShadow = castShadow;
      southPivot.add(stonePillar);

      // Tall vertical stairwell glass bay on right flank with crisp horizontal transoms
      const stairGlassW = Math.max(0.04, uw * 0.16);
      const stairGlassX = uw * 0.36;
      const stairGlass = new THREE.Mesh(
        new THREE.BoxGeometry(stairGlassW, floorH * 0.96, 0.01),
        glassMat,
      );
      stairGlass.position.set(stairGlassX, floorH * 0.5, uWallT / 2 + 0.009);
      southPivot.add(stairGlass);
      for (let m = 0; m < 4; m++) {
        const transom = new THREE.Mesh(
          new THREE.BoxGeometry(stairGlassW + 0.008, 0.004, 0.014),
          whitePortalMat,
        );
        transom.position.set(stairGlassX, floorH * (0.14 + m * 0.24), uWallT / 2 + 0.01);
        southPivot.add(transom);
      }
    }

    // Real upper-floor rooms, textured floors, interior partition walls, doors & furniture from getFloorRooms(spec, f)
    const upperRooms = f <= 4 ? getFloorRooms(spec, f) : [];
    const partMat = new THREE.MeshStandardMaterial({
      color: 0xd5cab8,
      map: textures.plasterMap,
      roughness: 0.84,
      metalness: 0.02,
    });
    if (upperRooms.length > 0) {
      let uMinX = Infinity;
      let uMaxX = -Infinity;
      let uMinZ = Infinity;
      let uMaxZ = -Infinity;
      for (const ur of upperRooms) {
        uMinX = Math.min(uMinX, ur.x);
        uMaxX = Math.max(uMaxX, ur.x + ur.width);
        uMinZ = Math.min(uMinZ, ur.z);
        uMaxZ = Math.max(uMaxZ, ur.z + ur.depth);
      }
      const spanX = Math.max(0.5, uMaxX - uMinX);
      const spanZ = Math.max(0.5, uMaxZ - uMinZ);
      const deckInnerW = Math.max(0.2, uw - uWallT * 2);
      const deckInnerD = Math.max(0.2, ud - uWallT * 2);
      const scaleUX = deckInnerW / spanX;
      const scaleUZ = deckInnerD / spanZ;
      const upperScale = (scaleUX + scaleUZ) / 2;
      const toUpperX = (m: number) => ux - deckInnerW / 2 + (m - uMinX) * scaleUX;
      const toUpperZ = (m: number) => uz - deckInnerD / 2 + (m - uMinZ) * scaleUZ;
      const upperFloorTopY = topY + 0.011;
      const upperRoomMap = new Map(upperRooms.map((ur) => [ur.id, ur]));

      for (const ur of upperRooms) {
        const urw = ur.width * scaleUX;
        const urd = ur.depth * scaleUZ;
        const ucx = toUpperX(ur.x + ur.width / 2);
        const ucz = toUpperZ(ur.z + ur.depth / 2);

        const uTile = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.01, urw - 0.002), 0.004, Math.max(0.01, urd - 0.002)),
          createRoomFloorMaterial(ur, textures, archStyle),
        );
        uTile.position.set(ucx, topY + 0.0095, ucz);
        uTile.receiveShadow = castShadow;
        fGroup.add(uTile);

        if (ur.kind !== 'terrace' && ur.kind !== 'corridor') {
          const intH = floorH * 0.84;
          const intT = Math.max(0.008, uWallT * 0.78);
          if (ur.x > uMinX + 0.05) {
            const pWest = new THREE.Mesh(new THREE.BoxGeometry(intT, intH, urd), partMat);
            pWest.position.set(ucx - urw / 2 + intT / 2, upperFloorTopY + intH / 2, ucz);
            fGroup.add(pWest);
            const pWestCap = new THREE.Mesh(new THREE.BoxGeometry(intT + 0.0012, 0.0035, urd), wallCapMat);
            pWestCap.position.set(ucx - urw / 2 + intT / 2, upperFloorTopY + intH + 0.0017, ucz);
            fGroup.add(pWestCap);
          }
          if (ur.z > uMinZ + 0.05) {
            const pNorth = new THREE.Mesh(new THREE.BoxGeometry(urw, intH, intT), partMat);
            pNorth.position.set(ucx, upperFloorTopY + intH / 2, ucz - urd / 2 + intT / 2);
            fGroup.add(pNorth);
            const pNorthCap = new THREE.Mesh(new THREE.BoxGeometry(urw, 0.0035, intT + 0.0012), wallCapMat);
            pNorthCap.position.set(ucx, upperFloorTopY + intH + 0.0017, ucz - urd / 2 + intT / 2);
            fGroup.add(pNorthCap);
          }
        }
      }

      const upperOpenings = getEffectiveOpenings(spec, f);
      for (const op of upperOpenings) {
        const uRoom = upperRoomMap.get(op.roomId);
        if (!uRoom) continue;
        const opMesh = buildOpeningMesh(
          op,
          uRoom,
          upperScale,
          floorH,
          toUpperX,
          toUpperZ,
          mullionMat,
          glassMat,
          doorWoodMat,
        );
        const pivot = new THREE.Group();
        pivot.position.set(opMesh.position.x, upperFloorTopY, opMesh.position.z);
        opMesh.position.set(0, -0.034, 0);
        pivot.add(opMesh);
        fGroup.add(pivot);
        orientedWalls.push({ pivot, cardinal: op.wall, floorIndex: f, currentScaleY: 1 });
      }

      const customUpperFurn = Array.isArray(spec.furniture)
        ? spec.furniture.filter((fi) => (fi.floorIndex ?? 0) === f)
        : [];
      const upperFurn =
        customUpperFurn.length > 0 ? customUpperFurn : generateDefaultFurniture(upperRooms, f);
      for (const item of upperFurn) {
        fGroup.add(
          buildFurnitureMesh(
            item,
            upperScale,
            toUpperX,
            toUpperZ,
            collarMat,
            accentMat,
            archStyle,
            textures,
            castShadow,
            upperFloorTopY,
          ),
        );
      }
    } else {
      const partH = floorH * 0.84;
      const partV = new THREE.Mesh(new THREE.BoxGeometry(0.01, partH, ud * 0.88), partMat);
      partV.position.set(ux, topY + partH / 2 + 0.008, uz);
      fGroup.add(partV);
      const partVCap = new THREE.Mesh(new THREE.BoxGeometry(0.0112, 0.004, ud * 0.88), wallCapMat);
      partVCap.position.set(ux, topY + partH + 0.01, uz);
      fGroup.add(partVCap);
      const partHMesh = new THREE.Mesh(new THREE.BoxGeometry(uw * 0.88, partH, 0.01), partMat);
      partHMesh.position.set(ux, topY + partH / 2 + 0.008, uz - ud * 0.04);
      fGroup.add(partHMesh);
      const partHCap = new THREE.Mesh(new THREE.BoxGeometry(uw * 0.88, 0.004, 0.0112), wallCapMat);
      partHCap.position.set(ux, topY + partH + 0.01, uz - ud * 0.04);
      fGroup.add(partHCap);
    }

    // The slab above floor f belongs to the NEXT floor (or to roofGroup if f === extraFloors)
    const nextSlabParent: THREE.Object3D =
      f < extraFloors
        ? (() => {
            const g = new THREE.Group();
            g.name = `Floor_${f + 1}`;
            return g;
          })()
        : roofGroup;

    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(uw + eaveOverhang, 0.02, ud + eaveOverhang),
      roofMat,
    );
    slab.position.set(ux, topY + floorH + 0.01, uz);
    slab.castShadow = castShadow;
    nextSlabParent.add(slab);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(uw + eaveOverhang + 0.008, 0.008, ud + eaveOverhang + 0.008),
      archStyle === 'americano' ? mullionMat : accentMat,
    );
    trim.position.set(ux, topY + floorH + 0.021, uz);
    nextSlabParent.add(trim);

    if (f < extraFloors) {
      root.add(nextSlabParent);
      floorGroups.push(nextSlabParent as THREE.Group);
    }

    topY += floorH + 0.024;
    topW = uw;
    topD = ud;
    topCX = ux;
    topCZ = uz;
  }

  if (spec.buildingType === 'igreja') {
    const pitched = new THREE.Mesh(
      new THREE.ConeGeometry(Math.min(topW, topD) * 0.56, 0.14, 4),
      roofMat,
    );
    pitched.rotation.y = Math.PI / 4;
    pitched.scale.set(topW / Math.min(topW, topD), 1, topD / Math.min(topW, topD));
    pitched.position.set(topCX, topY + 0.07, topCZ);
    pitched.castShadow = castShadow;
    roofGroup.add(pitched);

    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.08), wallMat);
    tower.position.set(topCX, topY + 0.1, topCZ + topD * 0.34);
    roofGroup.add(tower);

    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.08, 0.012), accentMat);
    crossV.position.set(topCX, topY + 0.22, topCZ + topD * 0.34);
    roofGroup.add(crossV);

    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.012), accentMat);
    crossH.position.set(topCX, topY + 0.235, topCZ + topD * 0.34);
    roofGroup.add(crossH);
  } else if (archStyle === 'europeu') {
    // Steep crisp monolithic gable roof with no overhanging eaves
    const ridgeH = Math.min(0.2, Math.min(topW, topD) * 0.34);
    const gable = new THREE.Mesh(
      createGablePrismGeometry(topW + 0.012, ridgeH, topD + 0.012),
      roofMat,
    );
    gable.position.set(topCX, topY + 0.008, topCZ);
    gable.castShadow = castShadow;
    roofGroup.add(gable);
    const ridgeCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.012, topD + 0.016),
      mullionMat,
    );
    ridgeCap.position.set(topCX, topY + ridgeH + 0.008, topCZ);
    roofGroup.add(ridgeCap);
  } else if (archStyle === 'americano') {
    // Prominent standing-seam cross-gable roof
    const ridgeH = Math.min(0.17, Math.min(topW, topD) * 0.28);
    const mainGable = new THREE.Mesh(
      createGablePrismGeometry(topW + 0.06, ridgeH, topD + 0.06),
      roofMat,
    );
    mainGable.position.set(topCX, topY + 0.008, topCZ);
    mainGable.castShadow = castShadow;
    roofGroup.add(mainGable);

    const crossW = topD * 0.56;
    const crossGable = new THREE.Mesh(
      createGablePrismGeometry(crossW, ridgeH * 0.86, topW * 0.58),
      roofMat,
    );
    crossGable.rotation.y = Math.PI / 2;
    crossGable.position.set(topCX + topW * 0.14, topY + 0.008, topCZ + topD * 0.1);
    crossGable.castShadow = castShadow;
    roofGroup.add(crossGable);

    const ridgeSeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.012, topD + 0.065),
      mullionMat,
    );
    ridgeSeam.position.set(topCX, topY + ridgeH + 0.008, topCZ);
    roofGroup.add(ridgeSeam);
  } else if (archStyle === 'africa_sul') {
    // South African contemporary twin-wing floating mono-pitch / butterfly steel roof
    const leftWing = new THREE.Mesh(
      new THREE.BoxGeometry(topW * 0.62, 0.018, topD + 0.16),
      roofMat,
    );
    leftWing.position.set(topCX - topW * 0.22, topY + 0.044, topCZ);
    leftWing.rotation.z = 0.14;
    leftWing.castShadow = castShadow;
    roofGroup.add(leftWing);

    const rightWing = new THREE.Mesh(
      new THREE.BoxGeometry(topW * 0.56, 0.018, topD + 0.14),
      roofMat,
    );
    rightWing.position.set(topCX + topW * 0.24, topY + 0.036, topCZ);
    rightWing.rotation.z = -0.11;
    rightWing.castShadow = castShadow;
    roofGroup.add(rightWing);

    const clerestory = new THREE.Mesh(
      new THREE.BoxGeometry(topW * 0.16, 0.028, topD * 0.84),
      glassMat,
    );
    clerestory.position.set(topCX, topY + 0.018, topCZ);
    roofGroup.add(clerestory);
  } else if (archStyle === 'brasil') {
    // Brazilian modernist wide cantilevered concrete slab + warm cumaru wood soffit & emerald-teal trim
    const cantileverSlab = new THREE.Mesh(
      new THREE.BoxGeometry(topW + 0.2, 0.022, topD + 0.2),
      roofMat,
    );
    cantileverSlab.position.set(topCX, topY + 0.022, topCZ);
    cantileverSlab.castShadow = castShadow;
    roofGroup.add(cantileverSlab);

    const woodSoffit = new THREE.Mesh(
      new THREE.BoxGeometry(topW + 0.16, 0.009, topD + 0.16),
      collarMat,
    );
    woodSoffit.position.set(topCX, topY + 0.007, topCZ);
    roofGroup.add(woodSoffit);

    const brCrown = new THREE.Mesh(
      new THREE.BoxGeometry(topW * 0.68, 0.016, topD * 0.54),
      wallMat,
    );
    brCrown.position.set(topCX - topW * 0.08, topY + 0.04, topCZ - topD * 0.04);
    roofGroup.add(brCrown);
  } else if (archStyle === 'mediterraneo') {
    // Warm terracotta low-pitch hip roof with ridge tile cap
    const baseSpan = Math.max(0.2, Math.min(topW, topD));
    const hipH = Math.min(0.14, baseSpan * 0.22);
    const hip = new THREE.Mesh(
      new THREE.ConeGeometry(baseSpan * 0.72, hipH, 4),
      roofMat,
    );
    hip.rotation.y = Math.PI / 4;
    hip.scale.set((topW + 0.09) / baseSpan, 1, (topD + 0.09) / baseSpan);
    hip.position.set(topCX, topY + hipH / 2 + 0.008, topCZ);
    hip.castShadow = castShadow;
    roofGroup.add(hip);
    // Decorative terracotta barrel ridge
    const ridgeTile = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, topD * 0.36, 8),
      new THREE.MeshStandardMaterial({ color: 0xa04c2c, roughness: 0.8 }),
    );
    ridgeTile.rotation.x = Math.PI / 2;
    ridgeTile.position.set(topCX, topY + hipH + 0.006, topCZ);
    roofGroup.add(ridgeTile);
  } else if (archStyle === 'tropical') {
    // Broad overhanging resort-style hip roof
    const baseSpan = Math.max(0.2, Math.min(topW, topD));
    const hipH = Math.min(0.15, baseSpan * 0.24);
    const hip = new THREE.Mesh(
      new THREE.ConeGeometry(baseSpan * 0.74, hipH, 4),
      roofMat,
    );
    hip.rotation.y = Math.PI / 4;
    hip.scale.set((topW + 0.16) / baseSpan, 1, (topD + 0.16) / baseSpan);
    hip.position.set(topCX, topY + hipH / 2 + 0.006, topCZ);
    hip.castShadow = castShadow;
    roofGroup.add(hip);
    const crownCap = new THREE.Mesh(new THREE.BoxGeometry(topW * 0.16, 0.012, topD * 0.16), doorWoodMat);
    crownCap.position.set(topCX, topY + hipH + 0.008, topCZ);
    roofGroup.add(crownCap);
  } else if (archStyle === 'chines') {
    // Two-tier Neo-Chinese imperial hipped pagoda roof with sweeping eaves & vermilion ridge crest
    const crimsonMat = new THREE.MeshStandardMaterial({
      color: '#A82820',
      roughness: 0.42,
      metalness: 0.08,
    });
    const baseSpan = Math.max(topW, topD);
    const lowerEave = new THREE.Mesh(
      new THREE.BoxGeometry(topW + 0.24, 0.02, topD + 0.24),
      roofMat,
    );
    lowerEave.position.set(topCX, topY + 0.01, topCZ);
    lowerEave.castShadow = castShadow;
    roofGroup.add(lowerEave);

    const tier1 = new THREE.Mesh(
      new THREE.ConeGeometry(baseSpan * 0.78, 0.11, 4),
      roofMat,
    );
    tier1.rotation.y = Math.PI / 4;
    tier1.scale.set((topW + 0.22) / baseSpan, 1, (topD + 0.22) / baseSpan);
    tier1.position.set(topCX, topY + 0.068, topCZ);
    tier1.castShadow = castShadow;
    roofGroup.add(tier1);

    const collar = new THREE.Mesh(
      new THREE.BoxGeometry(topW * 0.62, 0.045, topD * 0.62),
      wallMat,
    );
    collar.position.set(topCX, topY + 0.11, topCZ);
    roofGroup.add(collar);

    const tier2 = new THREE.Mesh(
      new THREE.ConeGeometry(baseSpan * 0.56, 0.11, 4),
      roofMat,
    );
    tier2.rotation.y = Math.PI / 4;
    tier2.scale.set((topW * 0.74) / baseSpan, 1, (topD * 0.74) / baseSpan);
    tier2.position.set(topCX, topY + 0.17, topCZ);
    tier2.castShadow = castShadow;
    roofGroup.add(tier2);

    const ridgeBeam = new THREE.Mesh(
      new THREE.BoxGeometry(topW * 0.24, 0.022, 0.032),
      crimsonMat,
    );
    ridgeBeam.position.set(topCX, topY + 0.23, topCZ);
    roofGroup.add(ridgeBeam);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cornerTip = new THREE.Mesh(
          new THREE.BoxGeometry(0.038, 0.02, 0.038),
          crimsonMat,
        );
        cornerTip.position.set(
          topCX + sx * (topW / 2 + 0.12),
          topY + 0.03,
          topCZ + sz * (topD / 2 + 0.12),
        );
        roofGroup.add(cornerTip);
      }
    }
  } else if (archStyle === 'japones') {
    // Minimalist low floating eaves (hisashi) with quiet dark wood gable crown
    const floatEave = new THREE.Mesh(
      new THREE.BoxGeometry(topW + 0.18, 0.016, topD + 0.18),
      charredWoodMat,
    );
    floatEave.position.set(topCX, topY + 0.012, topCZ);
    floatEave.castShadow = castShadow;
    roofGroup.add(floatEave);

    const lowGable = new THREE.Mesh(
      createGablePrismGeometry(topW + 0.08, 0.08, topD + 0.08),
      roofMat,
    );
    lowGable.position.set(topCX, topY + 0.02, topCZ);
    roofGroup.add(lowGable);
  } else if (archStyle === 'dubai') {
    // Luxury Dubai stepped modernist white parapet with brushed champagne-gold fascia & cantilevered canopy
    const pH = 0.036;
    const pT = 0.018;
    const pNorth = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.08, pH, pT), wallMat);
    pNorth.position.set(topCX, topY + pH / 2, topCZ - topD / 2 - 0.03);
    roofGroup.add(pNorth);
    const pSouth = pNorth.clone();
    pSouth.position.z = topCZ + topD / 2 + 0.03;
    roofGroup.add(pSouth);
    const pWest = new THREE.Mesh(new THREE.BoxGeometry(pT, pH, topD + 0.08), wallMat);
    pWest.position.set(topCX - topW / 2 - 0.03, topY + pH / 2, topCZ);
    roofGroup.add(pWest);
    const pEast = pWest.clone();
    pEast.position.x = topCX + topW / 2 + 0.03;
    roofGroup.add(pEast);

    const goldCrown = new THREE.Mesh(
      new THREE.BoxGeometry(topW + 0.094, 0.008, topD + 0.094),
      accentMat,
    );
    goldCrown.position.set(topCX, topY + pH + 0.003, topCZ);
    roofGroup.add(goldCrown);

    // Stepped penthouse lounge pergola canopy on roof
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(topW * 0.56, 0.016, topD * 0.42),
      wallMat,
    );
    canopy.position.set(topCX + topW * 0.1, topY + pH + 0.022, topCZ - topD * 0.06);
    canopy.castShadow = castShadow;
    roofGroup.add(canopy);

    const skylightGlass = new THREE.Mesh(
      new THREE.BoxGeometry(topW * 0.24, 0.007, topD * 0.2),
      glassMat,
    );
    skylightGlass.position.set(topCX - topW * 0.18, topY + 0.014, topCZ + topD * 0.04);
    roofGroup.add(skylightGlass);
  } else {
    // Livre / Minimalist modern flat roof with parapet & skylight
    const parapetH = 0.026;
    const pBack = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.06, parapetH, 0.016), wallMat);
    pBack.position.set(topCX, topY + parapetH / 2, topCZ - topD / 2 - 0.022);
    roofGroup.add(pBack);
    const pFront = pBack.clone();
    pFront.position.z = topCZ + topD / 2 + 0.022;
    roofGroup.add(pFront);

    const skylightFrame = new THREE.Mesh(
      new THREE.BoxGeometry(topW * 0.24, 0.014, topD * 0.22),
      mullionMat,
    );
    skylightFrame.position.set(topCX - topW * 0.12, topY + 0.009, topCZ - topD * 0.08);
    roofGroup.add(skylightFrame);

    const skylightGlass = new THREE.Mesh(
      new THREE.BoxGeometry(topW * 0.21, 0.006, topD * 0.19),
      glassMat,
    );
    skylightGlass.position.set(topCX - topW * 0.12, topY + 0.017, topCZ - topD * 0.08);
    roofGroup.add(skylightGlass);
  }

  root.add(roofGroup);

  // 4. Swimming pool + warm timber sundeck & loungers (synced with 2D & PDF via computePoolRect!)
  let poolWaterMesh: THREE.Mesh | null = null;
  const poolRect = computePoolRect(spec, getFloorRooms(spec, 0));
  if (poolRect) {
    const poolW = Math.max(0.08, poolRect.width * scale);
    const poolD = Math.max(0.08, poolRect.depth * scale);
    const poolX = toLocalX(poolRect.x + poolRect.width / 2);
    const poolZ = toLocalZ(poolRect.z + poolRect.depth / 2);
    const deckOnLeft = poolRect.placement !== 'rear_left' && poolRect.placement !== 'side_left';
    const deckOffsetSign = deckOnLeft ? -1 : 1;

    // Warm timber sundeck apron beside pool
    const deckW = poolW + 0.08;
    const deckD = poolD + 0.08;
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(deckW, 0.015, deckD),
      collarMat,
    );
    deck.position.set(poolX + deckOffsetSign * 0.022, 0.021, poolZ - 0.014);
    deck.receiveShadow = castShadow;
    root.add(deck);

    const poolBorder = new THREE.Mesh(
      new THREE.BoxGeometry(poolW + 0.024, 0.02, poolD + 0.024),
      new THREE.MeshStandardMaterial({ color: 0xd4c7b4, roughness: 0.58 }),
    );
    poolBorder.position.set(poolX, 0.025, poolZ);
    root.add(poolBorder);

    poolWaterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(poolW, poolD, 12, 16),
      new THREE.MeshPhysicalMaterial({
        color: 0x1f9ab3,
        roughness: 0.12,
        metalness: 0.08,
        clearcoat: 0.95,
        transparent: true,
        opacity: 0.9,
      }),
    );
    poolWaterMesh.rotation.x = -Math.PI / 2;
    poolWaterMesh.position.set(poolX, 0.037, poolZ);
    root.add(poolWaterMesh);

    // Pair of timber-framed sun loungers placed on the free deck side
    const loungerFrameMat = new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.65 });
    const loungerPadMat = new THREE.MeshStandardMaterial({ color: 0xc98b5b, roughness: 0.86 });
    const loungerX = poolX + deckOffsetSign * (poolW / 2 + 0.034);
    for (const lz of [-0.034, 0.032]) {
      if (Math.abs(loungerX) > plotW / 2 - 0.03) continue;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.006, 0.022), loungerFrameMat);
      frame.position.set(loungerX, 0.031, poolZ + lz);
      root.add(frame);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.0045, 0.018), loungerPadMat);
      pad.position.set(loungerX, 0.036, poolZ + lz);
      root.add(pad);
    }
  }

  // 5. Landscape trees, perimeter hedges & stepping-stone walkway
  // Guard EVERY landscape element against the pool/deck footprint and ground-floor rooms!
  const groundRooms = getFloorRooms(spec, 0);
  const deckPadW = poolRect ? Math.max(0.08, poolRect.width * scale) * 0.5 + 0.075 : 0;
  const deckPadD = poolRect ? Math.max(0.08, poolRect.depth * scale) * 0.5 + 0.065 : 0;
  const poolCenterX = poolRect ? toLocalX(poolRect.x + poolRect.width / 2) : 0;
  const poolCenterZ = poolRect ? toLocalZ(poolRect.z + poolRect.depth / 2) : 0;

  const hitsPoolOrDeck = (x: number, z: number, pad: number): boolean => {
    if (!poolRect) return false;
    return (
      Math.abs(x - poolCenterX) < deckPadW + pad &&
      Math.abs(z - poolCenterZ) < deckPadD + pad
    );
  };

  const hitsGroundHouse = (x: number, z: number, pad: number): boolean => {
    for (const r of groundRooms) {
      const rx0 = toLocalX(r.x) - pad;
      const rx1 = toLocalX(r.x + r.width) + pad;
      const rz0 = toLocalZ(r.z) - pad;
      const rz1 = toLocalZ(r.z + r.depth) + pad;
      if (x >= rx0 && x <= rx1 && z >= rz0 && z <= rz1) {
        return true;
      }
    }
    return false;
  };

  const treeCandidates: [number, number, number, number][] = [
    [-plotW / 2 + 0.07, -plotD / 2 + 0.07, 0.85, 0x56774f],
    [plotW / 2 - 0.08, -plotD / 2 + 0.07, 0.78, 0x4f7149],
    [-plotW / 2 + 0.08, plotD / 2 - 0.08, 0.72, 0x67885a],
    [plotW / 2 - 0.08, plotD / 2 - 0.08, 0.74, 0x5a7e53],
  ];
  let placedTrees = 0;
  for (const [tx, tz, sc, tint] of treeCandidates) {
    if (placedTrees >= 3) break;
    if (hitsPoolOrDeck(tx, tz, 0.055) || hitsGroundHouse(tx, tz, 0.032)) continue;
    const tree = createArchitecturalTree(textures, sc, tint);
    tree.position.set(tx, 0.015, tz);
    root.add(tree);
    placedTrees += 1;
  }

  // Sculpted perimeter hedges & garden walkway stones (skipping pool, deck, and rooms)
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x4b7042, roughness: 0.88 });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xd96b52, roughness: 0.75 });
  const hedgeCount = 6;
  for (let i = 0; i < hedgeCount; i++) {
    const t = -0.38 + (0.76 * i) / (hedgeCount - 1);
    const bx = -plotW / 2 + 0.026;
    const bz = t * plotD;
    if (hitsPoolOrDeck(bx, bz, 0.024) || hitsGroundHouse(bx, bz, 0.018)) continue;
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.02, 1), hedgeMat);
    bush.scale.set(1.1, 0.75, 1.1);
    bush.position.set(bx, 0.026, bz);
    root.add(bush);
    if (archStyle === 'dubai' && i % 2 === 0) {
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), flowerMat);
      bloom.position.set(bx + 0.002, 0.038, bz);
      root.add(bloom);
    }
  }
  if (archStyle !== 'dubai') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xdad4c8, roughness: 0.8 });
    for (let s = 0; s < 4; s++) {
      const px = -plotW / 2 + 0.08;
      const pz = -plotD * 0.14 + s * 0.056;
      if (hitsPoolOrDeck(px, pz, 0.025) || hitsGroundHouse(px, pz, 0.02)) continue;
      const paver = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.004, 0.028), stoneMat);
      paver.position.set(px, 0.017, pz);
      root.add(paver);
    }
  }

  // 6. Per-floor floating room dimension badges (toggled by user in 3D view)
  const dimensionLabelGroups: THREE.Group[] = [];
  const totalFloors = Math.max(1, spec.stories || 1);
  for (let fi = 0; fi < totalFloors; fi++) {
    const labelGroup = new THREE.Group();
    labelGroup.name = `DimensionLabels_Floor_${fi}`;
    labelGroup.visible = false;
    const baseY = floorBaseYs[fi] ?? 0.034;
    const setback = fi === 0 ? 1 : fi === 1 ? 0.94 : Math.max(0.76, 1 - fi * 0.05);
    const rooms = getFloorRooms(spec, fi);
    for (const room of rooms) {
      const rx = (room.x + room.width / 2 - spec.plotWidth / 2) * scale * setback;
      const rz = (room.z + room.depth / 2 - spec.plotDepth / 2) * scale * setback;
      const sprite = createRoomDimensionSprite(room, scale);
      sprite.position.set(rx, baseY + wallH * 0.72, rz);
      labelGroup.add(sprite);
    }
    root.add(labelGroup);
    dimensionLabelGroups.push(labelGroup);
  }

  return {
    root,
    roofGroup,
    floorGroups,
    dimensionLabelGroups,
    orientedWalls,
    floorBaseYs,
    scale,
    eyeHeight,
    poolWaterMesh,
  };
}
