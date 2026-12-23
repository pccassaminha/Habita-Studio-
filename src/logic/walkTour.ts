import {
  getFloorRooms,
  type FloorPlanSpec,
  type RoomKind,
  type RoomSpec,
} from './floorplan.ts';

export interface WalkViewerPose {
  xMeters: number;
  zMeters: number;
  yaw: number;
  floorIndex: number;
  roomId: string | null;
}

const ROOM_TOUR_PRIORITY: Record<RoomKind, number> = {
  living: 1,
  corridor: 2,
  nave: 2,
  dining: 3,
  kitchen: 4,
  office: 5,
  retail: 5,
  bedroom: 6,
  closet: 7,
  bath: 8,
  altar: 9,
  storage: 10,
  terrace: 11,
  annex: 12,
  garage: 13,
};

const ROOM_FILL_COLORS: Record<RoomKind, string> = {
  living: '#EFE7DA',
  kitchen: '#E2ECEE',
  bedroom: '#E8E3F0',
  bath: '#D8ECF0',
  office: '#E4EBE4',
  terrace: '#E6F0DF',
  nave: '#EFE9DE',
  altar: '#F4E5C8',
  retail: '#E9ECEF',
  storage: '#E5E2DC',
  dining: '#F2E8DC',
  garage: '#DDE0E3',
  corridor: '#ECE9E2',
  closet: '#EBE4D8',
  annex: '#E8ECE6',
};

function escapeSvgText(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function getWalkableRooms(spec: FloorPlanSpec, floorIndex: number): RoomSpec[] {
  const rooms = getFloorRooms(spec, floorIndex);
  return [...rooms].sort((a, b) => {
    const pa = ROOM_TOUR_PRIORITY[a.kind] ?? 99;
    const pb = ROOM_TOUR_PRIORITY[b.kind] ?? 99;
    if (pa !== pb) return pa - pb;
    if (a.z !== b.z) return a.z - b.z;
    return a.x - b.x;
  });
}

export function findRoomAtPosition(
  rooms: RoomSpec[],
  xMeters: number,
  zMeters: number,
): RoomSpec | null {
  for (const room of rooms) {
    if (
      xMeters >= room.x &&
      xMeters <= room.x + room.width &&
      zMeters >= room.z &&
      zMeters <= room.z + room.depth
    ) {
      return room;
    }
  }
  return null;
}

export function cycleWalkRoom(
  rooms: RoomSpec[],
  currentRoomId: string | null,
  direction: 1 | -1,
): RoomSpec | null {
  if (rooms.length === 0) return null;
  const idx = currentRoomId ? rooms.findIndex((r) => r.id === currentRoomId) : -1;
  if (idx < 0) return rooms[0];
  const nextIdx = (idx + direction + rooms.length) % rooms.length;
  return rooms[nextIdx];
}

export function getRoomEntryViewpoint(
  spec: FloorPlanSpec,
  room: RoomSpec,
): { xMeters: number; zMeters: number; yaw: number } {
  const xMeters = room.x + room.width / 2;
  const zMeters = room.z + room.depth / 2;
  const toCenterX = spec.plotWidth / 2 - xMeters;
  const toCenterZ = spec.plotDepth / 2 - zMeters;
  const yaw =
    Math.hypot(toCenterX, toCenterZ) > 0.35
      ? Math.atan2(toCenterX, -toCenterZ)
      : 0;
  return { xMeters, zMeters, yaw };
}

export function formatRoomMetricLabel(room: RoomSpec): string {
  const area = Math.round(room.width * room.depth * 10) / 10;
  return `${room.width.toFixed(1)}×${room.depth.toFixed(1)} m · ${area} m²`;
}

export function buildWalkMinimapSvg(
  spec: FloorPlanSpec,
  floorIndex: number,
  pose: WalkViewerPose,
  options?: { width?: number; height?: number },
): string {
  const svgW = options?.width ?? 220;
  const svgH = options?.height ?? 172;
  const pad = 12;
  const plotW = Math.max(1, spec.plotWidth);
  const plotD = Math.max(1, spec.plotDepth);
  const scale = Math.min((svgW - pad * 2) / plotW, (svgH - pad * 2) / plotD);
  const offsetX = (svgW - plotW * scale) / 2;
  const offsetY = (svgH - plotD * scale) / 2;

  const toX = (m: number) => offsetX + m * scale;
  const toY = (m: number) => offsetY + m * scale;

  const rooms = getFloorRooms(spec, floorIndex);
  const roomsSvg = rooms
    .map((r) => {
      const rx = toX(r.x);
      const ry = toY(r.z);
      const rw = Math.max(6, r.width * scale);
      const rh = Math.max(6, r.depth * scale);
      const active = r.id === pose.roomId;
      const fill = active ? '#CFE8ED' : (ROOM_FILL_COLORS[r.kind] ?? '#ECEAE4');
      const stroke = active ? '#165B68' : '#7D8790';
      const strokeW = active ? 2 : 0.9;
      const shortName = r.name.length > 10 ? `${r.name.slice(0, 9)}…` : r.name;
      const showLabel = rw >= 30 && rh >= 18;
      return `
        <g data-walk-map-room="${escapeSvgText(r.id)}" style="cursor:pointer" role="button" aria-label="Ir para ${escapeSvgText(r.name)}">
          <rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}" />
          ${
            showLabel
              ? `<text x="${(rx + rw / 2).toFixed(1)}" y="${(ry + rh / 2 + 2.5).toFixed(1)}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="${rw < 42 ? '6.5' : '7.5'}" font-weight="${active ? '700' : '600'}" fill="${active ? '#0F434D' : '#33404B'}">${escapeSvgText(shortName)}</text>`
              : ''
          }
        </g>
      `;
    })
    .join('');

  // Viewer dot & directional FOV cone matching HabitaXRScene forward = (sin(yaw), -cos(yaw))
  const vx = Math.max(offsetX, Math.min(offsetX + plotW * scale, toX(pose.xMeters)));
  const vy = Math.max(offsetY, Math.min(offsetY + plotD * scale, toY(pose.zMeters)));
  const fwdX = Math.sin(pose.yaw);
  const fwdY = -Math.cos(pose.yaw);
  const rightX = Math.cos(pose.yaw);
  const rightY = Math.sin(pose.yaw);
  const coneLen = 18;
  const coneHalfW = 9;
  const tipX = vx + fwdX * coneLen;
  const tipY = vy + fwdY * coneLen;
  const p1x = tipX - rightX * coneHalfW;
  const p1y = tipY - rightY * coneHalfW;
  const p2x = tipX + rightX * coneHalfW;
  const p2y = tipY + rightY * coneHalfW;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" role="img" aria-label="Minimapa da planta baixa" class="block w-full h-auto select-none">
    <rect x="${offsetX.toFixed(1)}" y="${offsetY.toFixed(1)}" width="${(plotW * scale).toFixed(1)}" height="${(plotD * scale).toFixed(1)}" rx="4" fill="#FAF8F3" stroke="#C8C2B6" stroke-width="1.2" />
    ${roomsSvg}
    <g pointer-events="none">
      <polygon points="${vx.toFixed(1)},${vy.toFixed(1)} ${p1x.toFixed(1)},${p1y.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)}" fill="rgba(22, 91, 104, 0.30)" stroke="#165B68" stroke-width="0.7" />
      <circle cx="${vx.toFixed(1)}" cy="${vy.toFixed(1)}" r="4.5" fill="#165B68" stroke="#FFFFFF" stroke-width="1.6" />
    </g>
  </svg>`;
}
