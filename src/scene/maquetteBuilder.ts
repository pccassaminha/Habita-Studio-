import * as THREE from 'three';
import {
  ARCHITECTURAL_STYLE_PALETTES,
  type ArchitecturalStyle,
  type FloorPlanSpec,
  type FurnitureSpec,
  type OpeningSpec,
  type RoomSpec,
} from '../logic/floorplan.ts';
import type { ProceduralTexturePack } from './textures.ts';

export interface MaquetteHandles {
  root: THREE.Group;
  roofGroup: THREE.Group;
  poolWaterMesh: THREE.Mesh | null;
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
): THREE.Group {
  const grp = new THREE.Group();
  const fw = Math.max(0.028, item.width * scale);
  const fd = Math.max(0.026, item.depth * scale);

  let h = 0.032;
  let color = 0x5c6770;
  if (item.kind === 'cama_casal' || item.kind === 'cama_solteiro') {
    h = 0.028;
    color = 0xebe5da;
  } else if (item.kind === 'bancada_cozinha' || item.kind === 'balcao_loja') {
    h = 0.044;
    color = 0xd6d0c4;
  } else if (item.kind === 'guarda_roupa') {
    h = 0.078;
    color = 0xbfa98e;
  } else if (item.kind === 'sanitario') {
    h = 0.026;
    color = 0xe9eff2;
  } else if (item.kind === 'mesa_jantar' || item.kind === 'mesa_escritorio' || item.kind === 'altar') {
    h = 0.036;
    color = 0x9b7c58;
  }

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(fw, h, fd),
    new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.05 }),
  );
  base.position.y = 0.034 + h / 2;
  grp.add(base);

  if (item.kind === 'cama_casal' || item.kind === 'cama_solteiro') {
    const throwMesh = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 1.01, 0.008, fd * 0.34),
      accentMat,
    );
    throwMesh.position.set(0, 0.034 + h + 0.004, fd * 0.25);
    grp.add(throwMesh);
  } else if (item.kind === 'sofa') {
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(fw, h * 0.9, fd * 0.26),
      new THREE.MeshStandardMaterial({ color: 0x4b555d, roughness: 0.88 }),
    );
    back.position.set(0, 0.034 + h * 1.15, -fd * 0.37);
    grp.add(back);
  } else if (item.kind === 'balcao_loja' || item.kind === 'mesa_jantar') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(fw * 1.03, 0.008, fd * 1.03), collarMat);
    top.position.y = 0.034 + h + 0.004;
    grp.add(top);
  }

  grp.position.set(toLocalX(item.x), 0, toLocalZ(item.z));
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

  const archStyle: ArchitecturalStyle =
    spec.architecturalStyle && spec.architecturalStyle in ARCHITECTURAL_STYLE_PALETTES
      ? spec.architecturalStyle
      : 'livre';
  const stylePalette = ARCHITECTURAL_STYLE_PALETTES[archStyle];

  const plinthMat = new THREE.MeshStandardMaterial({
    color: archStyle === 'mediterraneo' ? 0x5c5346 : 0x262c33,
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
  const lawnMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.grassMap,
    roughness: 0.92,
    metalness: 0.0,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.buildingType === 'igreja' ? spec.wallColor : stylePalette.wallColor),
    map: textures.plasterMap,
    bumpMap: textures.plasterBump,
    bumpScale: archStyle === 'mediterraneo' ? 0.005 : 0.003,
    roughness: archStyle === 'europeu' ? 0.74 : 0.86,
    metalness: 0.02,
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
    color: archStyle === 'tropical' ? 0x93cbd2 : 0xaad6e2,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.buildingType === 'igreja' ? spec.accentColor : stylePalette.accentColor),
    roughness: 0.44,
    metalness: archStyle === 'mediterraneo' || archStyle === 'tropical' ? 0.14 : 0.32,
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
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(room.floorColor),
        roughness: room.kind === 'terrace' || room.kind === 'garage' ? 0.68 : 0.52,
        metalness: 0.04,
      }),
    );
    floorSlab.position.set(cx, 0.025, cz);
    floorSlab.receiveShadow = castShadow;
    root.add(floorSlab);

    if (room.kind !== 'terrace' && room.kind !== 'corridor') {
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(rw, wallH, wallT), wallMat);
      backWall.position.set(cx, 0.034 + wallH / 2, cz - rd / 2 + wallT / 2);
      backWall.castShadow = castShadow;
      backWall.receiveShadow = castShadow;
      root.add(backWall);

      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, rd), wallMat);
      leftWall.position.set(cx - rw / 2 + wallT / 2, 0.034 + wallH / 2, cz);
      leftWall.castShadow = castShadow;
      leftWall.receiveShadow = castShadow;
      root.add(leftWall);

      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallT * 0.85, wallH * 0.92, rd), wallMat);
      rightWall.position.set(cx + rw / 2 - wallT / 2, 0.034 + wallH * 0.46, cz);
      root.add(rightWall);

      if (room.kind === 'living' || room.kind === 'office' || room.kind === 'retail') {
        const glassPane = new THREE.Mesh(
          new THREE.BoxGeometry(rw * 0.82, wallH * 0.78, 0.006),
          glassMat,
        );
        glassPane.position.set(cx, 0.034 + wallH * 0.42, cz + rd / 2 - 0.008);
        root.add(glassPane);
      } else if (room.kind !== 'garage') {
        const frontWall = new THREE.Mesh(new THREE.BoxGeometry(rw, wallH * 0.92, wallT * 0.9), wallMat);
        frontWall.position.set(cx, 0.034 + wallH * 0.46, cz + rd / 2 - wallT / 2);
        frontWall.castShadow = castShadow;
        root.add(frontWall);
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
        root.add(col);
      }
      const beamCount = 6;
      for (let b = 0; b < beamCount; b++) {
        const t = (b + 0.5) / beamCount;
        const slat = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.01, 0.012), collarMat);
        slat.position.set(cx, 0.034 + wallH - 0.006, cz - rd / 2 + t * rd);
        slat.castShadow = castShadow;
        root.add(slat);
      }
    }
  }

  // Sync actual edited doors & windows (floorIndex 0)
  if (Array.isArray(spec.openings)) {
    for (const op of spec.openings) {
      if ((op.floorIndex ?? 0) !== 0) continue;
      const room = roomMap.get(op.roomId);
      if (!room) continue;
      root.add(
        buildOpeningMesh(op, room, scale, wallH, toLocalX, toLocalZ, mullionMat, glassMat, doorWoodMat),
      );
    }
  }

  // Sync actual edited furniture (floorIndex 0)
  if (Array.isArray(spec.furniture)) {
    for (const item of spec.furniture) {
      if ((item.floorIndex ?? 0) !== 0) continue;
      root.add(buildFurnitureMesh(item, scale, toLocalX, toLocalZ, collarMat, accentMat));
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
    archStyle === 'tropical'
      ? 0.15
      : archStyle === 'chines'
        ? 0.16
        : archStyle === 'japones'
          ? 0.13
          : archStyle === 'mediterraneo'
            ? 0.09
            : archStyle === 'europeu'
              ? 0.015
              : 0.06;

  // Style-specific ground facade architectural accents (louvers, charred wood, shutters, porch, Chinese pillars)
  if (spec.buildingType !== 'igreja') {
    if (archStyle === 'chines') {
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
        col.position.set(houseCX + houseW * frac, 0.034 + wallH * 0.48, pillarZ);
        col.castShadow = castShadow;
        root.add(col);
      }
      const friezeBeam = new THREE.Mesh(
        new THREE.BoxGeometry(houseW + 0.08, 0.028, 0.03),
        lacquerMat,
      );
      friezeBeam.position.set(houseCX, 0.034 + wallH * 0.94, pillarZ);
      root.add(friezeBeam);
    } else if (archStyle === 'tropical' || archStyle === 'japones') {
      const slatCount = archStyle === 'japones' ? 11 : 8;
      const panelW = houseW * (archStyle === 'japones' ? 0.36 : 0.32);
      const startX = houseCX - houseW * 0.44;
      const slatZ = houseCZ + houseD / 2 + 0.014;
      if (archStyle === 'japones') {
        const charredBand = new THREE.Mesh(
          new THREE.BoxGeometry(houseW * 0.42, wallH * 0.96, 0.012),
          charredWoodMat,
        );
        charredBand.position.set(houseCX + houseW * 0.28, 0.034 + wallH * 0.48, houseCZ + houseD / 2 + 0.008);
        root.add(charredBand);
      }
      for (let i = 0; i < slatCount; i++) {
        const sx = startX + (panelW * i) / Math.max(1, slatCount - 1);
        const slat = new THREE.Mesh(
          new THREE.BoxGeometry(0.009, wallH * 0.92, 0.014),
          doorWoodMat,
        );
        slat.position.set(sx, 0.034 + wallH * 0.46, slatZ);
        root.add(slat);
      }
    } else if (archStyle === 'mediterraneo') {
      const shutterOffsets = [-houseW * 0.3, houseW * 0.14];
      for (const sx of shutterOffsets) {
        for (const side of [-1, 1]) {
          const shutter = new THREE.Mesh(
            new THREE.BoxGeometry(0.022, wallH * 0.56, 0.012),
            shutterMat,
          );
          shutter.position.set(houseCX + sx + side * 0.048, 0.034 + wallH * 0.52, houseCZ + houseD / 2 + 0.012);
          root.add(shutter);
        }
      }
      const stonePlinth = new THREE.Mesh(
        new THREE.BoxGeometry(houseW + 0.022, 0.026, houseD + 0.022),
        new THREE.MeshStandardMaterial({ color: 0xd6c4a5, roughness: 0.9, metalness: 0.02 }),
      );
      stonePlinth.position.set(houseCX, 0.044, houseCZ);
      root.add(stonePlinth);
    } else if (archStyle === 'americano') {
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
        col.position.set(houseCX - houseW * 0.08 + cxOff, 0.034 + wallH * 0.48, porchZ + porchD / 2 - 0.014);
        root.add(col);
      }
    }
  }

  const mainSlab = new THREE.Mesh(
    new THREE.BoxGeometry(houseW + eaveOverhang, 0.022, houseD + eaveOverhang),
    roofMat,
  );
  mainSlab.position.set(houseCX, groundSlabY, houseCZ);
  mainSlab.castShadow = castShadow;
  mainSlab.receiveShadow = castShadow;
  roofGroup.add(mainSlab);

  const fasciaTrim = new THREE.Mesh(
    new THREE.BoxGeometry(houseW + eaveOverhang + 0.012, 0.01, houseD + eaveOverhang + 0.012),
    archStyle === 'americano' ? mullionMat : accentMat,
  );
  fasciaTrim.position.set(houseCX, groundSlabY + 0.012, houseCZ);
  roofGroup.add(fasciaTrim);

  let topY = groundSlabY + 0.014;
  let topW = houseW;
  let topD = houseD;
  let topCX = houseCX;
  let topCZ = houseCZ;

  const extraFloors = Math.max(0, Math.min(9, (spec.stories || 1) - 1));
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

    const floorVolume = new THREE.Mesh(new THREE.BoxGeometry(uw, floorH, ud), wallMat);
    floorVolume.position.set(ux, topY + floorH / 2, uz);
    floorVolume.castShadow = castShadow;
    floorVolume.receiveShadow = castShadow;
    roofGroup.add(floorVolume);

    const glassRatio = spec.buildingType === 'escritorio' || spec.buildingType === 'loja' ? 0.84 : 0.66;
    const upperGlass = new THREE.Mesh(
      new THREE.BoxGeometry(uw * glassRatio, floorH * 0.56, 0.008),
      glassMat,
    );
    upperGlass.position.set(ux, topY + floorH * 0.54, uz + ud / 2 + 0.004);
    roofGroup.add(upperGlass);

    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(uw + eaveOverhang, 0.02, ud + eaveOverhang),
      roofMat,
    );
    slab.position.set(ux, topY + floorH + 0.01, uz);
    slab.castShadow = castShadow;
    roofGroup.add(slab);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(uw + eaveOverhang + 0.008, 0.008, ud + eaveOverhang + 0.008),
      archStyle === 'americano' ? mullionMat : accentMat,
    );
    trim.position.set(ux, topY + floorH + 0.021, uz);
    roofGroup.add(trim);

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
  } else {
    // Livre / Minimalist modern flat roof with parapet & skylight + solar panel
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

  // 4. Swimming pool
  let poolWaterMesh: THREE.Mesh | null = null;
  if (spec.hasPool) {
    const poolW = Math.min(0.18, plotW * 0.2);
    const poolD = Math.min(0.28, plotD * 0.24);
    const poolX = plotW / 2 - poolW / 2 - 0.03;
    const poolZ = plotD / 2 - poolD / 2 - 0.03;

    const poolBorder = new THREE.Mesh(
      new THREE.BoxGeometry(poolW + 0.028, 0.02, poolD + 0.028),
      new THREE.MeshStandardMaterial({ color: 0xe6dfd2, roughness: 0.6 }),
    );
    poolBorder.position.set(poolX, 0.024, poolZ);
    root.add(poolBorder);

    poolWaterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(poolW, poolD, 12, 16),
      new THREE.MeshPhysicalMaterial({
        color: 0x2b9db3,
        roughness: 0.14,
        metalness: 0.08,
        clearcoat: 0.9,
        transparent: true,
        opacity: 0.88,
      }),
    );
    poolWaterMesh.rotation.x = -Math.PI / 2;
    poolWaterMesh.position.set(poolX, 0.036, poolZ);
    root.add(poolWaterMesh);
  }

  // 5. Landscape trees
  const treeSpots: [number, number, number, number][] = [
    [-plotW / 2 + 0.07, -plotD / 2 + 0.07, 0.85, 0x56774f],
    [-plotW / 2 + 0.08, plotD / 2 - 0.08, 0.72, 0x67885a],
    [plotW / 2 - 0.08, -plotD / 2 + 0.07, 0.78, 0x4f7149],
  ];
  for (const [tx, tz, sc, tint] of treeSpots) {
    const tree = createArchitecturalTree(textures, sc, tint);
    tree.position.set(tx, 0.015, tz);
    root.add(tree);
  }

  return { root, roofGroup, poolWaterMesh };
}
