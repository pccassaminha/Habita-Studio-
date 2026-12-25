import type {
  FloorPlanSpec,
  FurnitureSpec,
  OpeningSpec,
  RoomSpec,
  WallSide,
} from './floorplan.ts';
import type { ElectricalPointSpec } from './electrical.ts';

export const LAYOUT_VARIATION_LABELS = [
  'Espelhada Horizontal (Esquerda ↔ Direita)',
  'Invertida (Frente ↔ Fundos)',
  'Girada 180° (Diagonal)',
] as const;

function flipWallX(side: WallSide): WallSide {
  if (side === 'east') return 'west';
  if (side === 'west') return 'east';
  return side;
}

function flipWallZ(side: WallSide): WallSide {
  if (side === 'north') return 'south';
  if (side === 'south') return 'north';
  return side;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function normalizeRotation(deg: number): 0 | 90 | 180 | 270 {
  const norm = ((Math.round(deg / 90) * 90) % 360 + 360) % 360;
  if (norm === 90 || norm === 180 || norm === 270) return norm;
  return 0;
}

function transformRoom(
  room: RoomSpec,
  plotWidth: number,
  plotDepth: number,
  flipX: boolean,
  flipZ: boolean,
): RoomSpec {
  const nextX = flipX ? round2(plotWidth - (room.x + room.width)) : room.x;
  const nextZ = flipZ ? round2(plotDepth - (room.z + room.depth)) : room.z;
  return {
    ...room,
    x: Math.max(0, nextX),
    z: Math.max(0, nextZ),
  };
}

function transformOpening(
  op: OpeningSpec,
  roomById: Map<string, RoomSpec>,
  flipX: boolean,
  flipZ: boolean,
): OpeningSpec {
  const room = roomById.get(op.roomId);
  let wall = op.wall;
  let offset = op.offset;
  let flip = op.flip;

  if (flipX) {
    wall = flipWallX(wall);
    if ((wall === 'north' || wall === 'south') && room) {
      offset = round2(Math.max(0, room.width - op.offset - op.width));
    }
    if (op.kind === 'door') {
      flip = !flip;
    }
  }
  if (flipZ) {
    wall = flipWallZ(wall);
    if ((wall === 'east' || wall === 'west') && room) {
      offset = round2(Math.max(0, room.depth - op.offset - op.width));
    }
    if (op.kind === 'door') {
      flip = !flip;
    }
  }

  return {
    ...op,
    wall,
    offset,
    ...(flip !== undefined ? { flip } : {}),
  };
}

function transformFurniture(
  item: FurnitureSpec,
  plotWidth: number,
  plotDepth: number,
  flipX: boolean,
  flipZ: boolean,
): FurnitureSpec {
  const rot = item.rotation ?? 0;
  const nextRot =
    flipX && flipZ
      ? normalizeRotation(rot + 180)
      : flipX
        ? normalizeRotation(360 - rot)
        : flipZ
          ? normalizeRotation(180 - rot)
          : rot;

  return {
    ...item,
    x: flipX ? round2(plotWidth - item.x) : item.x,
    z: flipZ ? round2(plotDepth - item.z) : item.z,
    rotation: nextRot,
  };
}

function transformElectricalPoint(
  pt: ElectricalPointSpec,
  plotWidth: number,
  plotDepth: number,
  flipX: boolean,
  flipZ: boolean,
): ElectricalPointSpec {
  let wall = pt.wall;
  if (wall && flipX) wall = flipWallX(wall);
  if (wall && flipZ) wall = flipWallZ(wall);
  return {
    ...pt,
    x: flipX ? round2(plotWidth - pt.x) : pt.x,
    z: flipZ ? round2(plotDepth - pt.z) : pt.z,
    ...(wall !== undefined ? { wall } : {}),
  };
}

/**
 * Generates an alternative room arrangement keeping the EXACT same lot dimensions,
 * building type, stories, room list, areas, doors, windows, furniture, and style.
 * Cycles deterministically across horizontal mirror, vertical mirror, and 180° flip
 * so the user always gets a fresh, architecturally valid layout with one click.
 */
export function rearrangeFloorPlanRooms(
  spec: FloorPlanSpec,
  variationStep: number,
): { spec: FloorPlanSpec; label: string } {
  const modeIdx = ((Math.floor(variationStep) - 1) % 3 + 3) % 3;
  const flipX = modeIdx === 0 || modeIdx === 2;
  const flipZ = modeIdx === 1 || modeIdx === 2;
  const label = LAYOUT_VARIATION_LABELS[modeIdx];

  const roomById = new Map<string, RoomSpec>(spec.rooms.map((r) => [r.id, r]));

  const rooms = spec.rooms.map((r) =>
    transformRoom(r, spec.plotWidth, spec.plotDepth, flipX, flipZ),
  );

  const openings = spec.openings?.map((o) => transformOpening(o, roomById, flipX, flipZ));

  const furniture = spec.furniture?.map((f) =>
    transformFurniture(f, spec.plotWidth, spec.plotDepth, flipX, flipZ),
  );

  const electrical = spec.electrical
    ? {
        ...spec.electrical,
        points: spec.electrical.points.map((pt) =>
          transformElectricalPoint(pt, spec.plotWidth, spec.plotDepth, flipX, flipZ),
        ),
      }
    : undefined;

  const basePoolPos = spec.poolPosition ?? 'rear_right';
  const nextPoolPosition =
    modeIdx === 0
      ? basePoolPos === 'rear_right'
        ? 'rear_left'
        : basePoolPos === 'rear_left'
          ? 'rear_right'
          : basePoolPos === 'side_right'
            ? 'side_left'
            : basePoolPos === 'side_left'
              ? 'side_right'
              : 'rear_left'
      : modeIdx === 1
        ? basePoolPos === 'rear_center'
          ? 'side_right'
          : 'rear_center'
        : basePoolPos === 'rear_right'
          ? 'side_left'
          : basePoolPos === 'rear_left'
            ? 'side_right'
            : basePoolPos === 'side_left'
              ? 'rear_right'
              : 'rear_left';

  return {
    label,
    spec: {
      ...spec,
      poolPosition: nextPoolPosition,
      rooms,
      ...(openings ? { openings } : {}),
      ...(furniture ? { furniture } : {}),
      ...(electrical ? { electrical } : {}),
    },
  };
}
