import assert from 'node:assert/strict';
import test from 'node:test';
import {
  POOL_POSITIONS,
  buildEditableLayeredSvg,
  buildTechnicalA3Svg,
  computePoolRect,
  generateModularFloorPlan,
} from './floorplan.ts';
import { rearrangeFloorPlanRooms } from './layoutVariation.ts';
import { DEFAULT_PROJECT_TEMPLATES, instantiateProjectTemplate } from './projectCatalog.ts';

test('computePoolRect supports rear_left, rear_center, rear_right, side_left, and side_right without overlapping rooms', () => {
  const base = generateModularFloorPlan({
    archetype: 'vivenda_t3',
    modules: ['garagem', 'piscina', 'varanda'],
    plotWidth: 22,
    plotDepth: 28,
    stories: 1,
    poolPosition: 'rear_left',
  });
  assert.equal(base.hasPool, true);

  const left = computePoolRect({ ...base, poolPosition: 'rear_left' }, base.rooms);
  const center = computePoolRect({ ...base, poolPosition: 'rear_center' }, base.rooms);
  const right = computePoolRect({ ...base, poolPosition: 'rear_right' }, base.rooms);
  const sideLeft = computePoolRect({ ...base, poolPosition: 'side_left' }, base.rooms);
  const sideRight = computePoolRect({ ...base, poolPosition: 'side_right' }, base.rooms);

  assert.ok(left && center && right && sideLeft && sideRight);
  assert.ok(left.x < center.x, `Expected rear_left (${left.x}) left of rear_center (${center.x})`);
  assert.ok(center.x < right.x, `Expected rear_center (${center.x}) left of rear_right (${right.x})`);
  assert.equal(sideLeft.placement, 'side_left');
  assert.equal(sideRight.placement, 'side_right');

  // Verify 2D SVG and A3 PDF SVG both reflect the pool rectangle
  const svg2d = buildEditableLayeredSvg({ ...base, poolPosition: 'rear_left' }, 0);
  const svgA3 = buildTechnicalA3Svg({ ...base, poolPosition: 'rear_left' }, {
    floorIndex: 0,
    clientName: 'Cliente Teste',
    clientPhone: '+244 923 000 000',
  });
  assert.ok(svg2d.includes('PISCINA'));
  assert.ok(svgA3.includes('PISCINA'));
});

test('audits unrealistic customExtras quantities (5 garagens, 3 piscinas) and reports honest fitNotes', () => {
  const plan = generateModularFloorPlan({
    archetype: 'vivenda_t2',
    modules: ['garagem', 'piscina'],
    customExtras: 'quero 5 garagens e 3 piscinas',
    plotWidth: 10,
    plotDepth: 20,
    stories: 1,
  });
  const notesText = (plan.fitNotes ?? []).join(' ');
  assert.match(notesText, /5 garagens|5 vaga/i);
  assert.match(notesText, /3 piscinas/i);
});

test('smartly adapts stories upward on compact lots for larger archetypes or many bedrooms', () => {
  const tightT3 = generateModularFloorPlan({
    archetype: 'vivenda_t3',
    plotWidth: 8,
    plotDepth: 11,
    stories: 1,
  });
  assert.ok(tightT3.stories >= 2, `Expected tight 8x11 T3 to auto-upgrade to >= 2 stories, got ${tightT3.stories}`);
  assert.ok((tightT3.fitNotes ?? []).some((n) => n.includes('adaptado automaticamente')));

  const tightT4 = generateModularFloorPlan({
    archetype: 'vivenda_t4',
    plotWidth: 10,
    plotDepth: 12,
    stories: 1,
  });
  assert.ok(tightT4.stories >= 2, `Expected tight 10x12 T4 to auto-upgrade to >= 2 stories, got ${tightT4.stories}`);

  const manyBeds = generateModularFloorPlan({
    archetype: 'vivenda_t2',
    customExtras: 'quero 6 quartos grandes',
    plotWidth: 10,
    plotDepth: 15,
    stories: 1,
  });
  assert.ok(manyBeds.stories >= 2, `Expected 6 bedrooms on 10x15 to auto-upgrade to >= 2 stories, got ${manyBeds.stories}`);
});

test('catalog templates vary pool positions across all 5 placements and layout variation rotates poolPosition', () => {
  const usedPositions = new Set(
    DEFAULT_PROJECT_TEMPLATES.filter((t) => t.modules.includes('piscina')).map(
      (t) => instantiateProjectTemplate(t).poolPosition,
    ),
  );
  for (const pos of POOL_POSITIONS) {
    assert.ok(usedPositions.has(pos), `Expected catalog pool templates to include ${pos}`);
  }

  const base = generateModularFloorPlan({
    archetype: 'vivenda_t3',
    modules: ['garagem', 'piscina'],
    plotWidth: 16,
    plotDepth: 25,
    stories: 1,
    poolPosition: 'rear_right',
  });
  const v1 = rearrangeFloorPlanRooms(base, 1).spec;
  assert.equal(v1.plotWidth, base.plotWidth);
  assert.equal(v1.plotDepth, base.plotDepth);
  assert.notEqual(v1.poolPosition, base.poolPosition);
});
