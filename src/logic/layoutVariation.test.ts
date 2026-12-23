import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FLOORPLAN_PRESETS, type FloorPlanSpec } from './floorplan.ts';
import { rearrangeFloorPlanRooms } from './layoutVariation.ts';

describe('rearrangeFloorPlanRooms', () => {
  it('preserves exact lot dimensions, stories, and room count/areas across all 3 modes', () => {
    const base = FLOORPLAN_PRESETS.casa_terrea;
    for (let step = 1; step <= 3; step++) {
      const { spec, label } = rearrangeFloorPlanRooms(base, step);
      assert.ok(label.length > 0);
      assert.equal(spec.plotWidth, base.plotWidth);
      assert.equal(spec.plotDepth, base.plotDepth);
      assert.equal(spec.stories, base.stories);
      assert.equal(spec.rooms.length, base.rooms.length);
      for (let i = 0; i < base.rooms.length; i++) {
        assert.equal(spec.rooms[i].name, base.rooms[i].name);
        assert.equal(spec.rooms[i].width, base.rooms[i].width);
        assert.equal(spec.rooms[i].depth, base.rooms[i].depth);
        assert.ok(spec.rooms[i].x >= 0);
        assert.ok(spec.rooms[i].z >= 0);
        assert.ok(spec.rooms[i].x + spec.rooms[i].width <= spec.plotWidth + 0.05);
        assert.ok(spec.rooms[i].z + spec.rooms[i].depth <= spec.plotDepth + 0.05);
      }
    }
  });

  it('produces genuinely different room positions and double mirror X returns to origin', () => {
    const base = FLOORPLAN_PRESETS.casa_terrea;
    const { spec: mirrored } = rearrangeFloorPlanRooms(base, 1);
    const anyMoved = base.rooms.some((r, idx) => Math.abs(r.x - mirrored.rooms[idx].x) > 0.1);
    assert.equal(anyMoved, true);
    const { spec: back } = rearrangeFloorPlanRooms(mirrored, 1);
    for (let i = 0; i < base.rooms.length; i++) {
      assert.ok(Math.abs(back.rooms[i].x - base.rooms[i].x) < 0.02);
    }
  });

  it('mirrors openings in real meters and mirrors furniture coordinates and rotations', () => {
    const base = FLOORPLAN_PRESETS.casa_terrea;
    const room = base.rooms[0];
    const custom: FloorPlanSpec = {
      ...base,
      openings: [
        {
          id: 'op1',
          roomId: room.id,
          kind: 'window',
          style: 'correr',
          wall: 'east',
          offset: 0.8,
          width: 1.2,
        },
        {
          id: 'op2',
          roomId: room.id,
          kind: 'door',
          style: 'simples',
          wall: 'north',
          offset: 0.5,
          width: 0.9,
          flip: false,
        },
      ],
      furniture: [
        {
          id: 'f1',
          roomId: room.id,
          kind: 'sofa',
          label: 'Sofá',
          x: room.x + 1.0,
          z: room.z + 1.2,
          width: 2.0,
          depth: 0.9,
          rotation: 90,
        },
      ],
    };

    const flipX = rearrangeFloorPlanRooms(custom, 1).spec;
    assert.equal(flipX.openings![0].wall, 'west');
    assert.equal(flipX.openings![1].wall, 'north');
    assert.ok(Math.abs(flipX.openings![1].offset - (room.width - 0.5 - 0.9)) < 0.02);
    assert.equal(flipX.openings![1].flip, true);
    assert.ok(Math.abs(flipX.furniture![0].x - (custom.plotWidth - (room.x + 1.0))) < 0.02);
    assert.equal(flipX.furniture![0].z, room.z + 1.2);
    assert.equal(flipX.furniture![0].rotation, 270);

    const flipZ = rearrangeFloorPlanRooms(custom, 2).spec;
    assert.equal(flipZ.openings![0].wall, 'east');
    assert.ok(Math.abs(flipZ.openings![0].offset - (room.depth - 0.8 - 1.2)) < 0.02);
    assert.equal(flipZ.openings![1].wall, 'south');
    assert.ok(Math.abs(flipZ.furniture![0].z - (custom.plotDepth - (room.z + 1.2))) < 0.02);
    assert.equal(flipZ.furniture![0].rotation, 90);
  });
});
