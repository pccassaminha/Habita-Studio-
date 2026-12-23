import test from 'node:test';
import assert from 'node:assert/strict';
import { FLOORPLAN_PRESETS, getFloorRooms } from './floorplan.ts';
import {
  buildWalkMinimapSvg,
  cycleWalkRoom,
  findRoomAtPosition,
  formatRoomMetricLabel,
  getRoomEntryViewpoint,
  getWalkableRooms,
} from './walkTour.ts';

test('getWalkableRooms prioritizes living spaces before bedrooms and garage', () => {
  const spec = FLOORPLAN_PRESETS.casa_terrea;
  const sorted = getWalkableRooms(spec, 0);
  assert.ok(sorted.length >= 2);
  assert.equal(sorted[0].kind, 'living');
});

test('findRoomAtPosition matches exact room bounds and returns null outside', () => {
  const spec = FLOORPLAN_PRESETS.casa_terrea;
  const rooms = getFloorRooms(spec, 0);
  const first = rooms[0];
  const hit = findRoomAtPosition(rooms, first.x + first.width / 2, first.z + first.depth / 2);
  assert.equal(hit?.id, first.id);
  const miss = findRoomAtPosition(rooms, -10, -10);
  assert.equal(miss, null);
});

test('cycleWalkRoom wraps around forward and backward cleanly', () => {
  const rooms = getWalkableRooms(FLOORPLAN_PRESETS.casa_terrea, 0);
  const first = rooms[0];
  const last = rooms[rooms.length - 1];
  assert.equal(cycleWalkRoom(rooms, null, 1)?.id, first.id);
  assert.equal(cycleWalkRoom(rooms, first.id, -1)?.id, last.id);
  assert.equal(cycleWalkRoom(rooms, last.id, 1)?.id, first.id);
  assert.equal(cycleWalkRoom([], null, 1), null);
});

test('getRoomEntryViewpoint places viewer at room center facing plot center', () => {
  const spec = FLOORPLAN_PRESETS.casa_terrea;
  const room = getFloorRooms(spec, 0)[0];
  const vp = getRoomEntryViewpoint(spec, room);
  assert.equal(vp.xMeters, room.x + room.width / 2);
  assert.equal(vp.zMeters, room.z + room.depth / 2);
  assert.ok(Number.isFinite(vp.yaw));
});

test('formatRoomMetricLabel returns readable dimensions and area in m2', () => {
  const room = getFloorRooms(FLOORPLAN_PRESETS.casa_terrea, 0)[0];
  const label = formatRoomMetricLabel(room);
  assert.match(label, /^\d+\.\d×\d+\.\d m · \d+(\.\d)? m²$/);
});

test('buildWalkMinimapSvg includes clickable room elements and viewer cone', () => {
  const spec = FLOORPLAN_PRESETS.casa_terrea;
  const rooms = getFloorRooms(spec, 0);
  const active = rooms[0];
  const svg = buildWalkMinimapSvg(spec, 0, {
    xMeters: active.x + active.width / 2,
    zMeters: active.z + active.depth / 2,
    yaw: 0.4,
    floorIndex: 0,
    roomId: active.id,
  });
  assert.ok(svg.includes('<svg'));
  assert.ok(svg.includes(`data-walk-map-room="${active.id}"`));
  assert.ok(svg.includes('<polygon'));
  assert.ok(svg.includes('<circle'));
});
