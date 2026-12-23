import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARCHETYPE_LABELS,
  ARCHITECTURAL_STYLE_PALETTES,
  FLOORPLAN_PRESETS,
  LAYOUT_STRATEGIES,
  buildEditableLayeredSvg,
  buildTechnicalA3Svg,
  calculateTotalArea,
  computeAreaBreakdown,
  estimateConstructionCost,
  formatKwanza,
  generateCustomFloorPlan,
  generateModularFloorPlan,
  getEffectiveOpenings,
  getFloorRooms,
  normalizeFloorPlanSpec,
  type ArchitecturalStyle,
  type BuildingArchetype,
  type OpeningSpec,
  type RoomSpec,
} from './floorplan';
import {
  addFurnitureToFirstRoom,
  addOpeningToFirstRoom,
} from '../ui/elementSheet';
import {
  addElectricalPointToFloor,
  buildElectricalA3Svg,
  buildElectricalConduits,
  buildElectricalLayeredSvg,
  computeElectricalLoadSchedule,
  generateElectricalPointsForFloor,
} from './electrical';
import {
  DEFAULT_PROJECT_TEMPLATES,
  getFeaturedHomeTemplates,
  instantiateProjectTemplate,
} from './projectCatalog';
import {
  validateLoginInput,
  validateRegisterInput,
} from './validation';

test('calculateTotalArea sums rooms accurately across 1 to 4 floors', () => {
  const single = FLOORPLAN_PRESETS.casa_compacta;
  const singleArea = calculateTotalArea(single.rooms, 1);
  const twoFloorArea = calculateTotalArea(single.rooms, 2);
  const threeFloorArea = calculateTotalArea(single.rooms, 3);
  const fourFloorArea = calculateTotalArea(single.rooms, 4);

  assert.ok(singleArea > 50 && singleArea < 120, `Unexpected single story area: ${singleArea}`);
  assert.ok(twoFloorArea > singleArea);
  assert.ok(threeFloorArea > twoFloorArea);
  assert.ok(fourFloorArea > threeFloorArea);
});

test('generateCustomFloorPlan supports exact terrain size, multi-story floors, and non-residential types', () => {
  const church = generateCustomFloorPlan({
    buildingType: 'igreja',
    plotWidth: 20,
    plotDepth: 30,
    stories: 2,
  });
  assert.equal(church.buildingType, 'igreja');
  assert.equal(church.plotWidth, 20);
  assert.equal(church.plotDepth, 30);
  assert.equal(church.stories, 2);
  assert.ok(church.rooms.some((r) => r.kind === 'nave'));

  const office = generateCustomFloorPlan({
    buildingType: 'escritorio',
    plotWidth: 16,
    plotDepth: 18,
    stories: 4,
  });
  assert.equal(office.buildingType, 'escritorio');
  assert.equal(office.stories, 4);
  assert.ok(office.rooms.some((r) => r.name.includes('Open Space')));

  const shop = generateCustomFloorPlan({
    buildingType: 'loja',
    plotWidth: 10,
    plotDepth: 14,
    stories: 3,
  });
  assert.equal(shop.buildingType, 'casa'); // Modular casa + lojinha/farmácia
  assert.equal(shop.stories, 3);
  assert.ok(shop.rooms.some((r) => r.kind === 'retail'));
});

test('generateModularFloorPlan creates architect layouts with toggleable shop, annex, and pool', () => {
  const shopHouse = generateModularFloorPlan({
    archetype: 'casa_loja',
    modules: ['loja_anexa', 'anexo_alugar', 'piscina'],
    plotWidth: 12,
    plotDepth: 22,
    stories: 1,
  });
  assert.ok(shopHouse.rooms.some((r) => r.id === 'loja_frente'));
  assert.ok(shopHouse.rooms.some((r) => r.id === 'anexo_studio'));
  assert.equal(shopHouse.hasPool, true);
  assert.ok((shopHouse.openings?.length ?? 0) > 0);
  assert.ok((shopHouse.furniture?.length ?? 0) > 0);

  const withoutShop = generateModularFloorPlan({
    archetype: 'vivenda_t2',
    modules: [],
    plotWidth: 12,
    plotDepth: 18,
    stories: 1,
  });
  assert.ok(!withoutShop.rooms.some((r) => r.id === 'loja_frente'));
  assert.ok(!withoutShop.rooms.some((r) => r.id === 'anexo_studio'));
});

test('normalizeFloorPlanSpec clamps invalid coordinates and populates openings/furniture', () => {
  const normalized = normalizeFloorPlanSpec(
    {
      title: 'Casa Gemini Teste',
      plotWidth: 10,
      plotDepth: 14,
      stories: 2,
      wallColor: 'not-a-color',
      rooms: [
        { id: 'r1', name: 'Sala', x: -5, z: -2, width: 5, depth: 5, kind: 'living', floorColor: '#EEE8DD' },
        { id: 'r2', name: 'Quarto', x: 5.5, z: 1, width: 4, depth: 4, kind: 'bedroom', floorColor: '#EFE7D4' },
      ],
    },
    { buildingType: 'casa' },
  );
  assert.equal(normalized.plotWidth, 10);
  assert.equal(normalized.plotDepth, 14);
  assert.equal(normalized.wallColor, '#F3F0EA');
  assert.ok(normalized.rooms.every((r) => r.x >= 0 && r.z >= 0 && r.x + r.width <= normalized.plotWidth));
  assert.ok((normalized.openings?.length ?? 0) > 0);
  assert.ok((normalized.furniture?.length ?? 0) > 0);
});

test('computeAreaBreakdown matches exact room math and occupancy ratio', () => {
  const spec = FLOORPLAN_PRESETS.casa_terrea;
  const breakdown = computeAreaBreakdown(spec, 0);
  assert.equal(breakdown.terrainArea, spec.plotWidth * spec.plotDepth);
  const sumRooms = spec.rooms.reduce((s, r) => s + r.width * r.depth, 0);
  assert.ok(Math.abs(breakdown.usefulRoomsArea - sumRooms) < 0.05);
  assert.ok(breakdown.occupancyPercent > 0 && breakdown.occupancyPercent <= 100);
});

test('estimateConstructionCost returns bounded Kz estimate including pool addon', () => {
  const withPool = estimateConstructionCost({
    ...FLOORPLAN_PRESETS.casa_terrea,
    hasPool: true,
  });
  const withoutPool = estimateConstructionCost({
    ...FLOORPLAN_PRESETS.casa_terrea,
    hasPool: false,
  });

  assert.ok(withPool.minKz > withoutPool.minKz);
  assert.ok(withPool.maxKz > withPool.minKz);
  assert.equal(formatKwanza(4900), '4.900 Kz');
});

test('buildEditableLayeredSvg supports furniture toggle and interactive element ids', () => {
  const withFurn = buildEditableLayeredSvg(FLOORPLAN_PRESETS.casa_terrea, 0, {
    showFurniture: true,
    interactive: true,
  });
  assert.ok(withFurn.includes('id="layer-terreno"'));
  assert.ok(withFurn.includes('id="layer-estrutura"'));
  assert.ok(withFurn.includes('id="layer-esquadrias"'));
  assert.ok(withFurn.includes('id="layer-mobiliario"'));
  assert.ok(withFurn.includes('id="layer-anotacoes"'));
  assert.ok(withFurn.includes('data-opening-id='));
  assert.ok(withFurn.includes('data-furniture-id='));

  const noFurn = buildEditableLayeredSvg(FLOORPLAN_PRESETS.casa_terrea, 0, {
    showFurniture: false,
    interactive: true,
  });
  assert.ok(!noFurn.includes('data-furniture-id='));
  assert.ok(noFurn.includes('Planta técnica limpa'));

  const svgUpper = buildEditableLayeredSvg(FLOORPLAN_PRESETS.sobrado_moderno, 1);
  assert.ok(svgUpper.includes('1º Andar'));
});

test('buildTechnicalA3Svg generates clean A3 sheet with zero furniture and escaped client details', () => {
  const svg = buildTechnicalA3Svg(FLOORPLAN_PRESETS.casa_terrea, {
    floorIndex: 0,
    clientName: 'Pedro <Teste> & Família',
    clientPhone: '+244 923 555 111',
  });
  assert.ok(svg.includes('viewBox="0 0 1680 1188"'));
  assert.ok(svg.includes('data-clean-technical="true"'));
  assert.ok(!svg.includes('data-furniture-id='));
  assert.ok(svg.includes('QUADRO DE ÁREAS (m²)'));
  assert.ok(svg.includes('ESPECIFICAÇÕES TÉCNICAS'));
  assert.ok(svg.includes('HABITA STUDIO'));
  assert.ok(svg.includes('Pedro &lt;Teste&gt; &amp; Família'));
  assert.ok(svg.includes('+244 923 555 111'));
  assert.ok(svg.includes('PLANTA TÉCNICA OFICIAL LIMPA'));
});

test('validateRegisterInput and validateLoginInput enforce email, phone, and password constraints', () => {
  const badReg = validateRegisterInput({
    displayName: 'A',
    phone: '12',
    email: 'sem-arroba',
    password: '123',
    confirmPassword: '456',
  });
  assert.equal(badReg.valid, false);
  assert.ok(badReg.errors.displayName);
  assert.ok(badReg.errors.phone);
  assert.ok(badReg.errors.email);
  assert.ok(badReg.errors.password);
  assert.ok(badReg.errors.confirmPassword);

  const goodReg = validateRegisterInput({
    displayName: 'Paulo Mateus',
    phone: '+244 923 111 222',
    email: 'paulo@exemplo.ao',
    password: 'segura123',
    confirmPassword: 'segura123',
  });
  assert.equal(goodReg.valid, true);

  assert.equal(validateLoginInput({ email: 'invalido', password: '' }).valid, false);
  assert.equal(validateLoginInput({ email: 'paulo@exemplo.ao', password: 'segura123' }).valid, true);
});

test('supports optional international styles, free extras, layout strategies, and custom editable project title in A3 PDF', () => {
  assert.ok(LAYOUT_STRATEGIES.length >= 6);
  const strategyIds = new Set(LAYOUT_STRATEGIES.map((s) => s.id));
  assert.equal(strategyIds.size, LAYOUT_STRATEGIES.length);

  const modular = generateModularFloorPlan({
    archetype: 'vivenda_t3',
    architecturalStyle: 'japones',
    layoutStrategy: 'Pátio Central',
    customExtras: 'closet amplo e sala de leitura silenciosa',
    modules: ['patio_interno', 'escritorio_casa', 'lavandaria'],
    plotWidth: 14,
    plotDepth: 22,
    stories: 2,
    title: 'Residência Jardim do Sol',
  });
  assert.equal(modular.architecturalStyle, 'japones');
  assert.equal(modular.layoutStrategy, 'Pátio Central');
  assert.equal(modular.customExtras, 'closet amplo e sala de leitura silenciosa');
  assert.equal(modular.title, 'Residência Jardim do Sol');
  assert.ok(modular.rooms.some((r) => r.id === 'patio_interno'));
  assert.ok(modular.rooms.some((r) => r.id === 'escritorio_casa'));
  assert.ok(modular.rooms.some((r) => r.id === 'lavandaria_extra'));

  const normalized = normalizeFloorPlanSpec(
    {
      title: 'Título Genérico IA',
      plotWidth: 12,
      plotDepth: 18,
      stories: 1,
      rooms: [
        { id: 'r1', name: 'Sala', x: 1, z: 1, width: 5, depth: 5, kind: 'living', floorColor: '#EEE8DD' },
        { id: 'r2', name: 'Quarto', x: 6, z: 1, width: 4, depth: 4, kind: 'bedroom', floorColor: '#EFE7D4' },
      ],
    },
    {
      title: 'Casa da Família Mendes',
      architecturalStyle: 'mediterraneo',
      layoutStrategy: 'Planta em L',
      customExtras: 'despensa oculta',
    },
  );
  assert.equal(normalized.title, 'Casa da Família Mendes');
  assert.equal(normalized.architecturalStyle, 'mediterraneo');
  assert.equal(normalized.layoutStrategy, 'Planta em L');
  assert.equal(normalized.customExtras, 'despensa oculta');

  const a3 = buildTechnicalA3Svg(normalized, {
    floorIndex: 0,
    clientName: 'Ana Mendes',
    clientPhone: '+244 923 444 555',
  });
  assert.ok(a3.includes('Casa da Família Mendes'));
  assert.ok(a3.includes('CASA DA FAMÍLIA MENDES'));
  assert.ok(a3.includes('Mediterrâneo'));
});

test('ARCHITECTURAL_STYLE_PALETTES assigns distinct roof silhouettes and colors to all 10 house styles including África do Sul, Brasil, Dubai, and Chinês', () => {
  const styles = Object.keys(ARCHITECTURAL_STYLE_PALETTES) as ArchitecturalStyle[];
  assert.equal(styles.length, 10);
  assert.ok(styles.includes('africa_sul'));
  assert.ok(styles.includes('brasil'));
  assert.ok(styles.includes('dubai'));
  assert.ok(styles.includes('chines'));
  const roofTypes = new Set(styles.map((s) => ARCHITECTURAL_STYLE_PALETTES[s].roofType));
  assert.equal(roofTypes.size, 10);

  for (const style of styles) {
    const plan = generateModularFloorPlan({
      archetype: 'vivenda_t2',
      architecturalStyle: style,
      plotWidth: 15,
      plotDepth: 15,
      stories: 1,
    });
    assert.equal(plan.architecturalStyle, style);
    assert.equal(plan.roofColor, ARCHITECTURAL_STYLE_PALETTES[style].roofColor);
    assert.equal(plan.wallColor, ARCHITECTURAL_STYLE_PALETTES[style].wallColor);
    assert.equal(plan.accentColor, ARCHITECTURAL_STYLE_PALETTES[style].accentColor);
  }
});

test('getFeaturedHomeTemplates shows 3 Home highlights (África do Sul, Brasil, Dubai) with 15×15m and 20×20m plots while keeping full catalog intact', () => {
  const featured = getFeaturedHomeTemplates();
  assert.equal(featured.length, 3);
  const styles = new Set(featured.map((t) => t.architecturalStyle));
  assert.ok(styles.has('africa_sul'));
  assert.ok(styles.has('brasil'));
  assert.ok(styles.has('dubai'));
  assert.ok(featured.some((t) => t.plotWidth === 15 && t.plotDepth === 15), 'Expected a 15×15m featured lot');
  assert.ok(featured.some((t) => t.plotWidth === 20 && t.plotDepth === 20), 'Expected a 20×20m featured lot');
  assert.ok(DEFAULT_PROJECT_TEMPLATES.some((t) => t.architecturalStyle === 'americano'));
  assert.ok(DEFAULT_PROJECT_TEMPLATES.some((t) => t.architecturalStyle === 'europeu'));
  assert.ok(DEFAULT_PROJECT_TEMPLATES.some((t) => t.architecturalStyle === 'tropical'));
});

test('DEFAULT_PROJECT_TEMPLATES provides 100+ starter projects spanning every BuildingArchetype and all 8 styles', () => {
  const allArchetypes = Object.keys(ARCHETYPE_LABELS) as BuildingArchetype[];
  const allStyles = Object.keys(ARCHITECTURAL_STYLE_PALETTES) as ArchitecturalStyle[];
  const coveredArchetypes = new Set(DEFAULT_PROJECT_TEMPLATES.map((t) => t.archetype));
  const coveredStyles = new Set(DEFAULT_PROJECT_TEMPLATES.map((t) => t.architecturalStyle));
  const uniqueIds = new Set(DEFAULT_PROJECT_TEMPLATES.map((t) => t.id));

  assert.ok(DEFAULT_PROJECT_TEMPLATES.length >= 100, `Expected 100+ projects, got ${DEFAULT_PROJECT_TEMPLATES.length}`);
  assert.equal(uniqueIds.size, DEFAULT_PROJECT_TEMPLATES.length);

  for (const arch of allArchetypes) {
    assert.ok(coveredArchetypes.has(arch), `Missing starter projects for archetype: ${arch}`);
  }
  for (const st of allStyles) {
    assert.ok(coveredStyles.has(st), `Missing starter projects for style: ${st}`);
  }

  // Spot-instantiate one from every category
  const seenCat = new Set<string>();
  for (const tpl of DEFAULT_PROJECT_TEMPLATES) {
    if (seenCat.has(tpl.category)) continue;
    seenCat.add(tpl.category);
    const spec = instantiateProjectTemplate(tpl);
    assert.equal(spec.archetype, tpl.archetype);
    assert.equal(spec.title, tpl.title);
    assert.equal(spec.savedProjectId, undefined);
    assert.ok(spec.rooms.length >= 2);
  }
});

test('generateModularFloorPlan honors explicit and natural-language bathroom count, corridor, and realistic WC proportions/zoning', () => {
  const oneBathNoCorridor = generateModularFloorPlan({
    archetype: 'vivenda_t3',
    plotWidth: 14,
    plotDepth: 20,
    stories: 1,
    bathrooms: 1,
    includeCorridor: false,
  });
  assert.equal(oneBathNoCorridor.bathrooms, 1);
  assert.equal(oneBathNoCorridor.includeCorridor, false);
  assert.equal(oneBathNoCorridor.rooms.filter((r) => r.kind === 'bath').length, 1);
  assert.equal(oneBathNoCorridor.rooms.filter((r) => r.kind === 'corridor').length, 0);
  // Single bathroom must be public WC Social (never WC Suíte Master alone)
  assert.ok(oneBathNoCorridor.rooms.some((r) => r.kind === 'bath' && r.name.includes('Social')));

  const fourBathsWithCorridor = generateModularFloorPlan({
    archetype: 'vivenda_t4',
    plotWidth: 16,
    plotDepth: 22,
    stories: 1,
    bathrooms: 4,
    includeCorridor: true,
  });
  assert.equal(fourBathsWithCorridor.bathrooms, 4);
  assert.equal(fourBathsWithCorridor.includeCorridor, true);
  assert.equal(fourBathsWithCorridor.rooms.filter((r) => r.kind === 'bath').length, 4);
  assert.ok(fourBathsWithCorridor.rooms.some((r) => r.kind === 'corridor'));

  // Every residential bathroom must have realistic buildable area (<= 6.5 m²)
  for (const bath of fourBathsWithCorridor.rooms.filter((r) => r.kind === 'bath')) {
    const area = bath.width * bath.depth;
    assert.ok(area <= 6.5, `Oversized bath ${bath.name}: ${bath.width}x${bath.depth} = ${area}m²`);
  }

  // Estúdio T0 Duplex (6.5x10m, 2 stories) must have WC Social on BOTH ground and upper floors (never lone WC Suíte Master!)
  const t0Duplex = generateModularFloorPlan({
    archetype: 'casa_compacta',
    plotWidth: 6.5,
    plotDepth: 10,
    stories: 2,
    title: 'Estúdio T0 Duplex',
  });
  const groundBaths = t0Duplex.rooms.filter((r) => r.kind === 'bath');
  assert.equal(groundBaths.length, 1);
  assert.ok(groundBaths[0].name.includes('Social'));
  assert.ok(groundBaths[0].width * groundBaths[0].depth <= 5.5);

  const upperRooms = getFloorRooms(t0Duplex, 1);
  const upperBaths = upperRooms.filter((r) => r.kind === 'bath');
  assert.equal(upperBaths.length, 1);
  assert.ok(upperBaths[0].name.includes('WC Social'), `Expected WC Social on upper floor, got ${upperBaths[0].name}`);

  const fromNaturalText = generateModularFloorPlan({
    archetype: 'vivenda_t2',
    plotWidth: 12,
    plotDepth: 18,
    stories: 1,
    customExtras: 'quero 2 casas de banho e um corredor central',
  });
  assert.equal(fromNaturalText.rooms.filter((r) => r.kind === 'bath').length, 2);
  assert.ok(fromNaturalText.rooms.some((r) => r.kind === 'corridor'));
});

test('electrical complementary engine generates points, conduits, load schedule, and A3 technical sheets', () => {
  const plan = generateModularFloorPlan({
    archetype: 'vivenda_t3',
    plotWidth: 14,
    plotDepth: 20,
    stories: 2,
    title: 'Vivenda Elétrica Teste',
  });
  const points = generateElectricalPointsForFloor(plan, 0);
  assert.ok(points.some((p) => p.kind === 'quadro_qdc'));
  assert.ok(points.some((p) => p.kind === 'ramal_entrada'));
  assert.ok(points.some((p) => p.kind === 'luz_teto'));
  assert.ok(points.some((p) => p.kind === 'tomada_20a'));
  assert.ok(points.some((p) => p.kind === 'ponto_gas'));

  const conduits = buildElectricalConduits(points);
  assert.ok(conduits.length >= points.length - 3);
  assert.ok(conduits.some((c) => c.route === 'piso'));

  const schedule = computeElectricalLoadSchedule(points);
  assert.ok(schedule.circuits.length >= 4);
  assert.ok(schedule.totalVa > 2000);
  assert.ok(schedule.mainBreakerA >= 32);

  const added = addElectricalPointToFloor(plan, 'tomada_20a', 0);
  assert.ok(added && plan.electrical?.points.some((p) => p.id === added.id));

  const svgLoc = buildElectricalLayeredSvg(plan, 0, { mode: 'locacao', interactive: true });
  assert.ok(svgLoc.includes('data-electrical-id='));
  assert.ok(svgLoc.includes('LOCAÇÃO DE PONTOS'));

  const svgCirc = buildElectricalLayeredSvg(plan, 0, { mode: 'circuitos', interactive: true });
  assert.ok(svgCirc.includes('CIRCUITOS E TUBULAÇÕES'));

  const a3Loc = buildElectricalA3Svg(plan, {
    floorIndex: 0,
    mode: 'locacao',
    clientName: 'Cliente Teste',
    clientPhone: '+244 923 000 000',
    sheetNumber: 2,
    totalSheets: 3,
  });
  assert.ok(a3Loc.includes('LEGENDA DE SÍMBOLOS ELÉTRICOS'));

  const a3Circ = buildElectricalA3Svg(plan, {
    floorIndex: 0,
    mode: 'circuitos',
    clientName: 'Cliente Teste',
    clientPhone: '+244 923 000 000',
    sheetNumber: 3,
    totalSheets: 3,
  });
  assert.ok(a3Circ.includes('QUADRO DE CARGAS E DISJUNTORES'));
});

function getOpeningCenterOnWall(room: RoomSpec, op: OpeningSpec): { x: number; z: number } {
  const c = op.offset + op.width / 2;
  if (op.wall === 'north') return { x: room.x + c, z: room.z };
  if (op.wall === 'south') return { x: room.x + c, z: room.z + room.depth };
  if (op.wall === 'west') return { x: room.x, z: room.z + c };
  return { x: room.x + room.width, z: room.z + c };
}

function findNeighborAcrossWall(rooms: RoomSpec[], room: RoomSpec, op: OpeningSpec): RoomSpec | null {
  const pt = getOpeningCenterOnWall(room, op);
  const eps = 0.08;
  for (const other of rooms) {
    if (other.id === room.id) continue;
    if (op.wall === 'north' && Math.abs(other.z + other.depth - room.z) < eps) {
      if (pt.x > other.x + 0.05 && pt.x < other.x + other.width - 0.05) return other;
    } else if (op.wall === 'south' && Math.abs(other.z - (room.z + room.depth)) < eps) {
      if (pt.x > other.x + 0.05 && pt.x < other.x + other.width - 0.05) return other;
    } else if (op.wall === 'west' && Math.abs(other.x + other.width - room.x) < eps) {
      if (pt.z > other.z + 0.05 && pt.z < other.z + other.depth - 0.05) return other;
    } else if (op.wall === 'east' && Math.abs(other.x - (room.x + room.width)) < eps) {
      if (pt.z > other.z + 0.05 && pt.z < other.z + other.depth - 0.05) return other;
    }
  }
  return null;
}

test('ALL 100+ templates enforce architectural door circulation, zero bedroom exterior doors, zero interior windows, and real bounds', () => {
  for (const tpl of DEFAULT_PROJECT_TEMPLATES) {
    const spec = instantiateProjectTemplate(tpl);
    const rooms = spec.rooms;
    const roomMap = new Map(rooms.map((r) => [r.id, r]));
    const openings = getEffectiveOpenings(spec, 0);

    // 1. Every room fits strictly inside real lot bounds
    for (const r of rooms) {
      assert.ok(
        r.x >= -0.01 && r.z >= -0.01 && r.x + r.width <= spec.plotWidth + 0.02 && r.z + r.depth <= spec.plotDepth + 0.02,
        `Template ${tpl.id}: room ${r.id} overflows lot ${spec.plotWidth}x${spec.plotDepth}`,
      );
    }

    // Build interior door adjacency graph & verify door/window rules
    const adj = new Map<string, Set<string>>(rooms.map((r) => [r.id, new Set()]));
    const exteriorEntries: RoomSpec[] = [];

    for (const op of openings) {
      const host = roomMap.get(op.roomId);
      assert.ok(host, `Template ${tpl.id}: opening ${op.id} references missing room ${op.roomId}`);
      const neighbor = findNeighborAcrossWall(rooms, host, op);

      if (op.kind === 'window') {
        assert.equal(
          neighbor,
          null,
          `Template ${tpl.id}: window ${op.id} in ${host.id} (${op.wall}) was placed on interior wall touching ${neighbor?.id}`,
        );
      } else if (op.kind === 'door') {
        if (neighbor) {
          adj.get(host.id)!.add(neighbor.id);
          adj.get(neighbor.id)!.add(host.id);
        } else {
          // Exterior door: NEVER on bedroom, bath, or closet!
          assert.ok(
            host.kind !== 'bedroom' && host.kind !== 'bath' && host.kind !== 'closet',
            `Template ${tpl.id}: illegal exterior door on private room ${host.id} (${host.kind})`,
          );
          exteriorEntries.push(host);
        }
      }
    }

    // 2. Every room must be reachable indoors from at least one exterior entry door!
    assert.ok(exteriorEntries.length >= 1, `Template ${tpl.id}: missing exterior entry door`);
    const seen = new Set<string>(exteriorEntries.map((r) => r.id));
    const q = exteriorEntries.map((r) => r.id);
    while (q.length > 0) {
      const cur = q.shift()!;
      for (const nxt of adj.get(cur) ?? []) {
        if (!seen.has(nxt)) {
          seen.add(nxt);
          q.push(nxt);
        }
      }
    }
    for (const r of rooms) {
      assert.ok(seen.has(r.id), `Template ${tpl.id}: isolated room ${r.id} (${r.name}) unreachable via doors!`);
    }

    // 3. Public WC Social must be reachable from exterior entry WITHOUT passing through a bedroom!
    const publicWc = rooms.find((r) => r.kind === 'bath' && r.name.toLowerCase().includes('social'));
    if (publicWc) {
      const pubSeen = new Set<string>(exteriorEntries.map((r) => r.id));
      const pq = exteriorEntries.map((r) => r.id);
      while (pq.length > 0) {
        const cur = pq.shift()!;
        for (const nxt of adj.get(cur) ?? []) {
          const nxtRoom = roomMap.get(nxt);
          if (!nxtRoom || pubSeen.has(nxt)) continue;
          if (nxtRoom.kind === 'bedroom') continue; // Do not walk through bedrooms!
          pubSeen.add(nxt);
          pq.push(nxt);
        }
      }
      assert.ok(
        pubSeen.has(publicWc.id),
        `Template ${tpl.id}: public ${publicWc.name} is only reachable by walking through a bedroom!`,
      );
    }
  }

  // Spot-check Estúdio T0 Duplex (6.5×10m) specifically from user screenshot
  const t0 = generateModularFloorPlan({
    archetype: 'casa_compacta',
    plotWidth: 6.5,
    plotDepth: 10,
    stories: 2,
    title: 'Estúdio T0 Duplex',
  });
  assert.ok(t0.rooms.some((r) => r.kind === 'corridor'), 'Estúdio T0 Duplex must include an interior Corredor');
  const t0Svg = buildEditableLayeredSvg(t0, 0, { showFurniture: false });
  assert.ok(t0Svg.includes('Corredor'), 'Estúdio T0 Duplex SVG should label Corredor');
});

test('realistic dimensioning omits fake Quintal/pool on tight lots and computes real Quintal & built area on spacious lots', () => {
  // Tight lot: T3 + piscina + area_gourmet on 8×11m -> NO fake quintal, NO fake pool, NO area_gourmet!
  const tight = generateModularFloorPlan({
    archetype: 'vivenda_t3',
    modules: ['piscina', 'area_gourmet'],
    plotWidth: 8,
    plotDepth: 11,
    stories: 1,
  });
  const tightBreakdown = computeAreaBreakdown(tight, 0);
  assert.equal(tightBreakdown.hasQuintal, false, 'Tight 8x11m T3 must not have a fake Quintal');
  assert.equal(tightBreakdown.rearYardDepth, 0, 'Tight 8x11m T3 should build to rear line (0m rear yard)');
  assert.equal(tight.hasPool, false, 'Tight 8x11m T3 must omit impossible pool');
  assert.ok(!tight.rooms.some((r) => r.id === 'area_gourmet'), 'Tight 8x11m T3 must omit impossible area_gourmet');
  assert.ok((tight.fitNotes?.length ?? 0) > 0, 'Tight 8x11m T3 should explain omissions in fitNotes');
  const tightSvg = buildEditableLayeredSvg(tight, 0);
  assert.ok(tightSvg.includes('SEM QUINTAL'), 'Tight SVG must honestly say SEM QUINTAL');

  // Spacious lot: T2 + piscina on 15×28m -> REAL measured Quintal + REAL pool + non-oversized rooms!
  const spacious = generateModularFloorPlan({
    archetype: 'vivenda_t2',
    modules: ['varanda', 'garagem', 'piscina'],
    plotWidth: 15,
    plotDepth: 28,
    stories: 2,
  });
  const spaciousBreakdown = computeAreaBreakdown(spacious, 0);
  assert.equal(spaciousBreakdown.hasQuintal, true, 'Spacious 15x28m lot must have a real Quintal');
  assert.ok(spaciousBreakdown.rearYardDepth >= 3.0, `Expected spacious rear yard >= 3m, got ${spaciousBreakdown.rearYardDepth}`);
  assert.equal(spacious.hasPool, true, 'Spacious 15x28m lot should keep pool inside real rear yard');
  const spaciousSvg = buildEditableLayeredSvg(spacious, 0);
  assert.ok(spaciousSvg.includes('QUINTAL'), 'Spacious SVG should display real QUINTAL dimensions');

  // Real multi-floor totalBuiltArea = exact sum of floor 0 + floor 1 (no fictitious 0.72 multiplier!)
  const f0Sum = getFloorRooms(spacious, 0).reduce((s, r) => s + r.width * r.depth, 0);
  const f1Sum = getFloorRooms(spacious, 1).reduce((s, r) => s + r.width * r.depth, 0);
  assert.ok(
    Math.abs(spaciousBreakdown.totalBuiltArea - (f0Sum + f1Sum)) < 0.1,
    `Expected exact real floor sum ${(f0Sum + f1Sum).toFixed(2)}, got ${spaciousBreakdown.totalBuiltArea}`,
  );
});

test('room-targeted placement puts new doors, windows, furniture, and electrical points directly in the chosen room', () => {
  const plan = generateModularFloorPlan({
    archetype: 'vivenda_t2',
    plotWidth: 12,
    plotDepth: 18,
    stories: 1,
  });
  const kitchen = plan.rooms.find((r) => r.kind === 'kitchen');
  const bedroom = plan.rooms.find((r) => r.kind === 'bedroom');
  const corridor = plan.rooms.find((r) => r.kind === 'corridor');
  assert.ok(kitchen && bedroom && corridor);

  const door = addOpeningToFirstRoom(plan, 'door', 0, kitchen.id);
  assert.equal(door?.roomId, kitchen.id);

  const win = addOpeningToFirstRoom(plan, 'window', 0, bedroom.id);
  assert.equal(win?.roomId, bedroom.id);

  const bedFurn = addFurnitureToFirstRoom(plan, 'sofa', 0, bedroom.id);
  assert.equal(bedFurn?.roomId, bedroom.id);
  assert.equal(bedFurn?.kind, 'cama_casal');

  const elecPt = addElectricalPointToFloor(plan, 'luz_teto', 0, corridor.id);
  assert.equal(elecPt?.roomId, corridor.id);
});

test('multi-floor room zoning separates T0 Duplex floors and preserves upper Sala Íntima', () => {
  const t0Duplex = generateModularFloorPlan({
    archetype: 'casa_compacta',
    plotWidth: 6.5,
    plotDepth: 10,
    stories: 2,
    modules: ['terraco_lazer'],
    title: 'Estúdio T0 Duplex',
  });
  assert.equal(
    t0Duplex.rooms.some((r) => r.kind === 'bedroom'),
    false,
    'T0 Duplex ground floor should stay social/office and move sleeping suite upstairs',
  );
  const t0Upper = getFloorRooms(t0Duplex, 1);
  assert.ok(t0Upper.some((r) => r.kind === 'bedroom' && r.name.includes('Suíte Principal')));
  assert.ok(t0Upper.some((r) => r.kind === 'closet' && r.name.includes('Closet')));
  assert.ok(t0Upper.some((r) => r.kind === 'terrace' && r.name.includes('Terraço')));

  const vivenda = generateModularFloorPlan({
    archetype: 'vivenda_t3',
    plotWidth: 15,
    plotDepth: 20,
    stories: 2,
  });
  const vUpper = getFloorRooms(vivenda, 1);
  assert.ok(vUpper.some((r) => r.kind === 'living' && r.name.includes('Sala Íntima')));
});
