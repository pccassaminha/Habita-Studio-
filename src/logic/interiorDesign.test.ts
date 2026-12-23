import test from 'node:test';
import assert from 'node:assert/strict';
import { FLOORPLAN_PRESETS } from './floorplan.ts';
import {
  buildInteriorDesignPrompt,
  canAccessInteriorStudio,
  extractRoomContextForInterior,
  isValidInteriorAccessStatus,
} from './interiorDesign.ts';
import {
  DEFAULT_PAYMENT_SETTINGS,
  buildWhatsAppInteriorPaymentMessage,
  sanitizePaymentSettingsInput,
} from './paymentSettings.ts';

test('canAccessInteriorStudio grants access to admins and approved clients only', () => {
  assert.equal(canAccessInteriorStudio('admin', 'bloqueado'), true);
  assert.equal(canAccessInteriorStudio('admin', null), true);
  assert.equal(canAccessInteriorStudio('user', 'aprovado'), true);
  assert.equal(canAccessInteriorStudio('user', 'bloqueado'), false);
  assert.equal(canAccessInteriorStudio('user', 'pendente'), false);
  assert.equal(canAccessInteriorStudio('user', 'arquivado'), false);
  assert.equal(canAccessInteriorStudio('user', undefined), false);
});

test('isValidInteriorAccessStatus accepts only known states', () => {
  assert.equal(isValidInteriorAccessStatus('bloqueado'), true);
  assert.equal(isValidInteriorAccessStatus('pendente'), true);
  assert.equal(isValidInteriorAccessStatus('aprovado'), true);
  assert.equal(isValidInteriorAccessStatus('arquivado'), true);
  assert.equal(isValidInteriorAccessStatus('invalid'), false);
  assert.equal(isValidInteriorAccessStatus(null), false);
});

test('extractRoomContextForInterior extracts room dimensions, floor label, and openings from floor plan', () => {
  const spec = FLOORPLAN_PRESETS.casa_terrea;
  const firstRoom = spec.rooms[0];
  assert.ok(firstRoom, 'Preset must contain at least one room');

  const ctx = extractRoomContextForInterior(spec, firstRoom.id);
  assert.ok(ctx);
  assert.equal(ctx.roomName, firstRoom.name);
  assert.equal(ctx.roomWidthM, Number(firstRoom.width.toFixed(2)));
  assert.equal(ctx.roomDepthM, Number(firstRoom.depth.toFixed(2)));
  assert.equal(ctx.floorLabel, 'Térreo');
  assert.equal(extractRoomContextForInterior(spec, 'missing-room'), null);
});

test('buildInteriorDesignPrompt includes room context, style, palette, and custom colors', () => {
  const prompt = buildInteriorDesignPrompt({
    projectTitle: 'Vivenda Luanda Sul',
    roomName: 'Sala de Estar',
    roomWidthM: 5.2,
    roomDepthM: 4.0,
    floorLabel: 'Térreo',
    windowCount: 2,
    doorCount: 1,
    furnitureNames: ['Sofá em L', 'Mesa de Centro'],
    styleId: 'moderno_quente',
    paletteId: 'areia_terracota',
    flooringId: 'madeira_carvalho',
    lightingId: 'entardecer_dourado',
    angleId: 'ampla',
    customColors: 'parede principal bege areia e sofá terracota',
    customNotes: 'painel ripado para televisão',
  });

  assert.match(prompt, /Vivenda Luanda Sul/);
  assert.match(prompt, /Sala de Estar/);
  assert.match(prompt, /5\.2m × 4\.0m/);
  assert.match(prompt, /bege areia/);
  assert.match(prompt, /painel ripado/);
  assert.match(prompt, /no text, no logos, no watermarks/i);
});

test('buildInteriorDesignPrompt switches to edit prompt when editInstruction is provided', () => {
  const editPrompt = buildInteriorDesignPrompt({
    projectTitle: 'Casa Teste',
    roomName: 'Quarto Principal',
    styleId: 'minimalista_organico',
    paletteId: 'verde_salvia',
    flooringId: 'porcelanato_claro',
    lightingId: 'manha_natural',
    angleId: 'foco_mobiliario',
    editInstruction: 'Trocar a cor da parede atrás da cama para verde sálvia',
  });

  assert.match(editPrompt, /Edit this photorealistic architectural interior photograph/);
  assert.match(editPrompt, /Quarto Principal/);
  assert.match(editPrompt, /verde sálvia/);
});

test('paymentSettings defaults interiorPriceKz to 1600 Kz and validates custom values', () => {
  assert.equal(DEFAULT_PAYMENT_SETTINGS.interiorPriceKz, 1600);

  const okDefault = sanitizePaymentSettingsInput({
    ...DEFAULT_PAYMENT_SETTINGS,
    interiorPriceKz: undefined,
  });
  assert.equal(okDefault.valid, true);
  assert.equal(okDefault.data.interiorPriceKz, 1600);

  const okCustom = sanitizePaymentSettingsInput({
    ...DEFAULT_PAYMENT_SETTINGS,
    interiorPriceKz: 2500,
  });
  assert.equal(okCustom.valid, true);
  assert.equal(okCustom.data.interiorPriceKz, 2500);

  const badLow = sanitizePaymentSettingsInput({
    ...DEFAULT_PAYMENT_SETTINGS,
    interiorPriceKz: 50,
  });
  assert.equal(badLow.valid, false);
  assert.ok(badLow.errors.interiorPriceKz);

  const waMsg = buildWhatsAppInteriorPaymentMessage({
    displayName: 'Maria Manuel',
    phone: '+244 923 111 222',
    email: 'maria@exemplo.ao',
    method: 'multicaixa_express',
    interiorPriceKz: 1600,
  });
  assert.match(waMsg, /Design de Interiores/);
  assert.match(waMsg, /1\.600 Kz/);
  assert.match(waMsg, /Multicaixa Express/);
});
