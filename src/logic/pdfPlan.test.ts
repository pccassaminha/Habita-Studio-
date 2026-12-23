import test from 'node:test';
import assert from 'node:assert/strict';
import { planA3PdfPages } from './pdfPlan.ts';

test('includes exterior 3D cover sheet first by default for single-story house', () => {
  const plan = planA3PdfPages({ stories: 1 });
  assert.equal(plan.pages.length, 2);
  assert.equal(plan.pages[0].kind, 'exterior');
  assert.equal(plan.pages[1].kind, 'arch');
  assert.equal(plan.pages[1].floorIndex, 0);
});

test('includes exterior cover plus all floors for multi-story building', () => {
  const plan = planA3PdfPages({
    stories: 3,
    includeElectricalLocacao: true,
  });
  assert.deepEqual(
    plan.pages.map((p) => `${p.kind}:${p.floorIndex}`),
    ['exterior:0', 'arch:0', 'arch:1', 'arch:2', 'locacao:0', 'locacao:1', 'locacao:2'],
  );
});

test('allows excluding exterior sheet when user unchecks it', () => {
  const plan = planA3PdfPages({
    stories: 1,
    includeExterior: false,
    includeArchitectural: true,
  });
  assert.deepEqual(
    plan.pages.map((p) => p.kind),
    ['arch'],
  );
});

test('falls back safely when every checkbox is disabled', () => {
  const plan = planA3PdfPages({
    stories: 1,
    includeExterior: false,
    includeArchitectural: false,
    includeElectricalLocacao: false,
    includeElectricalCircuitos: false,
  });
  assert.equal(plan.pages.length, 1);
  assert.equal(plan.pages[0].kind, 'exterior');
});
