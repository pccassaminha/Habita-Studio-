import {
  FURNITURE_CATALOG,
  getFloorRooms,
  type DoorStyle,
  type FloorPlanSpec,
  type FurnitureKind,
  type FurnitureSpec,
  type OpeningSpec,
  type WallSide,
  type WindowStyle,
} from '../logic/floorplan.ts';

import {
  ELECTRICAL_KIND_META,
  type ElectricalPointKind,
} from '../logic/electrical.ts';

export interface SelectedElementRef {
  kind: 'door' | 'window' | 'furniture' | 'electrical';
  id: string;
}

export interface ElementSheetCallbacks {
  onUpdateSpec: (mutator: (spec: FloorPlanSpec) => void) => void;
  onClose: () => void;
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

const WALL_LABELS: Record<WallSide, string> = {
  north: 'Frente (Cima)',
  south: 'Fundo (Baixo)',
  west: 'Esquerda',
  east: 'Direita',
};

const DOOR_STYLE_LABELS: Record<DoorStyle, string> = {
  simples: 'Comum',
  dupla: 'Dupla',
  correr: 'De correr',
};

const WINDOW_STYLE_LABELS: Record<WindowStyle, string> = {
  correr: 'De correr',
  basculante: 'Pequena (ar)',
  vitrine: 'Grande',
};

const DOOR_WIDTH_LABELS: Record<number, string> = {
  0.7: 'Estreita',
  0.8: 'Padrão',
  0.9: 'Larga',
  1.2: 'Bem larga',
};

const WINDOW_WIDTH_LABELS: Record<number, string> = {
  1.0: 'Pequena',
  1.5: 'Média',
  2.0: 'Grande',
};

export function renderElementBottomSheet(
  spec: FloorPlanSpec,
  selected: SelectedElementRef,
  callbacks: ElementSheetCallbacks,
): HTMLElement | null {
  const sheet = document.createElement('div');
  sheet.className =
    'fixed inset-x-0 bottom-0 z-40 mx-auto max-w-xl rounded-t-2xl border border-[#D4CFC4] bg-white p-4 sm:p-5 shadow-2xl space-y-3.5';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-label', 'Ajustar item selecionado');

  const btnCls =
    'min-h-[46px] rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-xs font-semibold text-[#1D232A] active:bg-[#E8E2D6] hover:bg-[#EFECE3] normal-case whitespace-nowrap';
  const activeBtnCls =
    'min-h-[46px] rounded-xl border-2 border-[#165B68] bg-[#EEF6F8] px-3 py-2 text-xs font-semibold text-[#165B68] normal-case whitespace-nowrap';
  const doneCls =
    'min-h-[42px] rounded-xl bg-[#165B68] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case whitespace-nowrap';
  const dangerCls =
    'min-h-[46px] rounded-xl border border-[#E6B8B5] bg-[#FDF2F2] px-4 py-2 text-xs font-semibold text-[#B93B32] hover:bg-[#F9E3E1] normal-case whitespace-nowrap';

  const makeBtn = (label: string, cls: string, onClick: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  };

  if (selected.kind === 'door' || selected.kind === 'window') {
    const op = spec.openings?.find((o) => o.id === selected.id);
    if (!op) return null;
    const opFloorRooms = getFloorRooms(spec, op.floorIndex ?? 0);
    const room = opFloorRooms.find((r) => r.id === op.roomId) ?? spec.rooms.find((r) => r.id === op.roomId);
    if (!room) return null;

    const edgeLen = op.wall === 'north' || op.wall === 'south' ? room.width : room.depth;

    const header = document.createElement('div');
    header.className = 'flex items-center justify-between gap-2';
    const titleBox = document.createElement('div');
    const t = document.createElement('div');
    t.className = 'font-display text-base font-bold text-[#1D232A]';
    t.textContent = op.kind === 'door' ? `Porta — ${room.name}` : `Janela — ${room.name}`;
    const meta = document.createElement('div');
    meta.className = 'text-xs text-[#606B76]';
    meta.textContent = `Parede: ${WALL_LABELS[op.wall]} · Tudo muda na hora na maquete 3D`;
    titleBox.append(t, meta);
    header.append(titleBox, makeBtn('Pronto', doneCls, callbacks.onClose));
    sheet.append(header);

    // Room selector (move door/window directly to Cozinha, Quarto, Corredor, WC, etc.)
    const opRoomRow = document.createElement('div');
    opRoomRow.className = 'flex items-center gap-2';
    const opRoomLbl = document.createElement('label');
    opRoomLbl.htmlFor = 'sheet-op-room';
    opRoomLbl.className = 'text-xs font-semibold text-[#4E5A65] shrink-0';
    opRoomLbl.textContent = 'Cómodo / Sítio:';
    const opRoomSel = document.createElement('select');
    opRoomSel.id = 'sheet-op-room';
    opRoomSel.className =
      'min-h-[42px] flex-1 rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-1.5 text-xs font-semibold text-[#1D232A]';
    for (const r of opFloorRooms) {
      const opt = document.createElement('option');
      opt.value = r.id;
      opt.textContent = `${r.name} (${r.width.toFixed(1)}×${r.depth.toFixed(1)}m)`;
      if (r.id === room.id) opt.selected = true;
      opRoomSel.append(opt);
    }
    opRoomSel.addEventListener('change', () => {
      const nextRoomId = opRoomSel.value;
      const nextRoom = opFloorRooms.find((r) => r.id === nextRoomId);
      if (!nextRoom) return;
      callbacks.onUpdateSpec((draft) => {
        const target = draft.openings?.find((o) => o.id === selected.id);
        if (!target) return;
        target.roomId = nextRoom.id;
        const nextLen = target.wall === 'north' || target.wall === 'south' ? nextRoom.width : nextRoom.depth;
        target.width = round2(Math.min(target.width, Math.max(0.6, nextLen - 0.25)));
        target.offset = round2(clamp((nextLen - target.width) / 2, 0.1, Math.max(0.1, nextLen - target.width - 0.1)));
      });
    });
    opRoomRow.append(opRoomLbl, opRoomSel);
    sheet.append(opRoomRow);

    // Friendly 1-tap Move row
    const moveLbl = document.createElement('div');
    moveLbl.className = 'text-[11px] font-semibold text-[#606B76]';
    moveLbl.textContent = 'Mover de lugar';
    const moveRow = document.createElement('div');
    moveRow.className = 'grid grid-cols-2 sm:grid-cols-4 gap-2';
    moveRow.append(
      makeBtn('◀ Mover', btnCls, () => {
        callbacks.onUpdateSpec((draft) => {
          const target = draft.openings?.find((o) => o.id === selected.id);
          if (!target) return;
          target.offset = round2(clamp(target.offset - 0.3, 0.1, Math.max(0.1, edgeLen - target.width - 0.1)));
        });
      }),
      makeBtn('Mover ▶', btnCls, () => {
        callbacks.onUpdateSpec((draft) => {
          const target = draft.openings?.find((o) => o.id === selected.id);
          if (!target) return;
          target.offset = round2(clamp(target.offset + 0.3, 0.1, Math.max(0.1, edgeLen - target.width - 0.1)));
        });
      }),
      makeBtn('Trocar parede', btnCls, () => {
        const sides: WallSide[] = ['south', 'east', 'north', 'west'];
        callbacks.onUpdateSpec((draft) => {
          const target = draft.openings?.find((o) => o.id === selected.id);
          if (!target) return;
          const nextWall = sides[(sides.indexOf(target.wall) + 1) % sides.length];
          const nextLen = nextWall === 'north' || nextWall === 'south' ? room.width : room.depth;
          target.wall = nextWall;
          target.width = round2(Math.min(target.width, Math.max(0.6, nextLen - 0.3)));
          target.offset = round2(clamp((nextLen - target.width) / 2, 0.1, nextLen - target.width - 0.1));
        });
      }),
      op.kind === 'door'
        ? makeBtn('Virar lado', btnCls, () => {
            callbacks.onUpdateSpec((draft) => {
              const target = draft.openings?.find((o) => o.id === selected.id);
              if (target) target.flip = !target.flip;
            });
          })
        : makeBtn('Centralizar', btnCls, () => {
            callbacks.onUpdateSpec((draft) => {
              const target = draft.openings?.find((o) => o.id === selected.id);
              if (!target) return;
              target.offset = round2(clamp((edgeLen - target.width) / 2, 0.1, Math.max(0.1, edgeLen - target.width - 0.1)));
            });
          }),
    );
    sheet.append(moveLbl, moveRow);

    // Friendly Style & Size row
    const styleLbl = document.createElement('div');
    styleLbl.className = 'text-[11px] font-semibold text-[#606B76]';
    styleLbl.textContent = op.kind === 'door' ? 'Tipo e tamanho da porta' : 'Tipo e tamanho da janela';
    const styleRow = document.createElement('div');
    styleRow.className = 'flex flex-wrap items-center gap-2';

    const styles: (DoorStyle | WindowStyle)[] =
      op.kind === 'door' ? ['simples', 'dupla', 'correr'] : ['correr', 'basculante', 'vitrine'];
    for (const st of styles) {
      const lbl =
        op.kind === 'door'
          ? DOOR_STYLE_LABELS[st as DoorStyle]
          : WINDOW_STYLE_LABELS[st as WindowStyle];
      styleRow.append(
        makeBtn(lbl, op.style === st ? activeBtnCls : btnCls, () => {
          callbacks.onUpdateSpec((draft) => {
            const target = draft.openings?.find((o) => o.id === selected.id);
            if (target) target.style = st;
          });
        }),
      );
    }

    const widths = op.kind === 'door' ? [0.7, 0.8, 0.9, 1.2] : [1.0, 1.5, 2.0];
    for (const w of widths) {
      if (w > edgeLen - 0.25) continue;
      const friendly =
        op.kind === 'door' ? DOOR_WIDTH_LABELS[w] ?? `${w}m` : WINDOW_WIDTH_LABELS[w] ?? `${w}m`;
      styleRow.append(
        makeBtn(friendly, Math.abs(op.width - w) < 0.04 ? activeBtnCls : btnCls, () => {
          callbacks.onUpdateSpec((draft) => {
            const target = draft.openings?.find((o) => o.id === selected.id);
            if (!target) return;
            target.width = w;
            target.offset = round2(clamp(target.offset, 0.1, Math.max(0.1, edgeLen - w - 0.1)));
          });
        }),
      );
    }
    sheet.append(styleLbl, styleRow);

    // Simple footer with clear Remove action
    const foot = document.createElement('div');
    foot.className = 'flex items-center justify-end gap-2 pt-2 border-t border-[#EAE5DA]';
    foot.append(
      makeBtn(op.kind === 'door' ? 'Remover esta porta' : 'Remover esta janela', dangerCls, () => {
        callbacks.onUpdateSpec((draft) => {
          draft.openings = (draft.openings ?? []).filter((o) => o.id !== selected.id);
        });
        callbacks.onClose();
      }),
    );
    sheet.append(foot);
    return sheet;
  }

  if (selected.kind === 'electrical') {
    const pt = spec.electrical?.points.find((p) => p.id === selected.id);
    if (!pt) return null;
    const metaInfo = ELECTRICAL_KIND_META[pt.kind];

    const header = document.createElement('div');
    header.className = 'flex items-center justify-between gap-2';
    const titleBox = document.createElement('div');
    const t = document.createElement('div');
    t.className = 'font-display text-base font-bold text-[#1D232A]';
    t.textContent = metaInfo.label;
    const meta = document.createElement('div');
    meta.className = 'font-mono-tech text-[11px] text-[#606B76] tabular-nums';
    meta.textContent = `Posição X ${(pt.x * 100).toFixed(0)} cm · Z ${(pt.z * 100).toFixed(0)} cm · Circuito ${pt.circuit > 0 ? String(pt.circuit).padStart(2, '0') : 'Geral'}`;
    titleBox.append(t, meta);
    header.append(titleBox, makeBtn('Pronto', doneCls, callbacks.onClose));
    sheet.append(header);

    const elecFloorRooms = getFloorRooms(spec, pt.floorIndex ?? 0);
    const elecRoomRow = document.createElement('div');
    elecRoomRow.className = 'flex items-center gap-2';
    const elecRoomLbl = document.createElement('label');
    elecRoomLbl.htmlFor = 'elec-room-sel';
    elecRoomLbl.className = 'text-xs font-semibold text-[#4E5A65] shrink-0';
    elecRoomLbl.textContent = 'Cómodo / Sítio:';
    const elecRoomSel = document.createElement('select');
    elecRoomSel.id = 'elec-room-sel';
    elecRoomSel.className =
      'min-h-[42px] flex-1 rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-1.5 text-xs font-semibold text-[#1D232A]';
    for (const r of elecFloorRooms) {
      const opt = document.createElement('option');
      opt.value = r.id;
      opt.textContent = r.name;
      if (r.id === pt.roomId) opt.selected = true;
      elecRoomSel.append(opt);
    }
    elecRoomSel.addEventListener('change', () => {
      const nextRoom = elecFloorRooms.find((r) => r.id === elecRoomSel.value);
      if (!nextRoom) return;
      callbacks.onUpdateSpec((draft) => {
        const target = draft.electrical?.points.find((p) => p.id === selected.id);
        if (!target) return;
        target.roomId = nextRoom.id;
        const isWall = target.kind !== 'luz_teto' && target.kind !== 'ramal_entrada';
        target.x = round2(nextRoom.x + nextRoom.width / 2);
        target.z = round2(isWall ? nextRoom.z + 0.08 : nextRoom.z + nextRoom.depth / 2);
        if (isWall) target.wall = 'north';
        if (draft.electrical) draft.electrical.autoGenerated = false;
      });
    });
    elecRoomRow.append(elecRoomLbl, elecRoomSel);
    sheet.append(elecRoomRow);

    const nudgeEl = (dx: number, dz: number) => {
      callbacks.onUpdateSpec((draft) => {
        const target = draft.electrical?.points.find((p) => p.id === selected.id);
        if (!target) return;
        target.x = round2(clamp(target.x + dx, 0.08, draft.plotWidth - 0.08));
        target.z = round2(clamp(target.z + dz, 0.08, draft.plotDepth - 0.08));
        if (draft.electrical) draft.electrical.autoGenerated = false;
      });
    };

    const moveRow = document.createElement('div');
    moveRow.className = 'grid grid-cols-5 gap-1.5';
    moveRow.append(
      makeBtn('◀ 15cm', btnCls, () => nudgeEl(-0.15, 0)),
      makeBtn('▲ 15cm', btnCls, () => nudgeEl(0, -0.15)),
      makeBtn('▼ 15cm', btnCls, () => nudgeEl(0, 0.15)),
      makeBtn('▶ 15cm', btnCls, () => nudgeEl(0.15, 0)),
      makeBtn('Girar lado', activeBtnCls, () => {
        const sides: WallSide[] = ['north', 'east', 'south', 'west'];
        callbacks.onUpdateSpec((draft) => {
          const target = draft.electrical?.points.find((p) => p.id === selected.id);
          if (!target) return;
          const idx = sides.indexOf(target.wall ?? 'north');
          target.wall = sides[(idx + 1) % sides.length];
          if (draft.electrical) draft.electrical.autoGenerated = false;
        });
      }),
    );
    sheet.append(moveRow);

    const fieldsRow = document.createElement('div');
    fieldsRow.className = 'grid grid-cols-2 sm:grid-cols-3 gap-2';

    // Point Kind select
    const kindWrap = document.createElement('div');
    kindWrap.className = 'col-span-2 sm:col-span-1';
    const kindLbl = document.createElement('label');
    kindLbl.htmlFor = 'elec-kind-sel';
    kindLbl.className = 'block text-[11px] font-semibold text-[#606B76] mb-1';
    kindLbl.textContent = 'Tipo de ponto';
    const kindSel = document.createElement('select');
    kindSel.id = 'elec-kind-sel';
    kindSel.className =
      'min-h-[42px] w-full rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-2.5 text-xs font-medium text-[#1D232A]';
    for (const [k, info] of Object.entries(ELECTRICAL_KIND_META)) {
      const opt = document.createElement('option');
      opt.value = k;
      opt.textContent = info.shortLabel;
      if (k === pt.kind) opt.selected = true;
      kindSel.append(opt);
    }
    kindSel.addEventListener('change', () => {
      const nextKind = kindSel.value as ElectricalPointKind;
      const nextMeta = ELECTRICAL_KIND_META[nextKind];
      callbacks.onUpdateSpec((draft) => {
        const target = draft.electrical?.points.find((p) => p.id === selected.id);
        if (!target) return;
        target.kind = nextKind;
        target.powerVa = nextMeta.defaultVa;
        target.heightCm = nextMeta.defaultHeightCm;
        target.circuit = nextMeta.defaultCircuit;
        if (draft.electrical) draft.electrical.autoGenerated = false;
      });
    });
    kindWrap.append(kindLbl, kindSel);

    // Circuit select
    const circWrap = document.createElement('div');
    const circLbl = document.createElement('label');
    circLbl.htmlFor = 'elec-circ-sel';
    circLbl.className = 'block text-[11px] font-semibold text-[#606B76] mb-1';
    circLbl.textContent = 'Circuito';
    const circSel = document.createElement('select');
    circSel.id = 'elec-circ-sel';
    circSel.className =
      'min-h-[42px] w-full rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-2.5 font-mono-tech text-xs font-semibold text-[#1D232A]';
    for (let c = 0; c <= 12; c++) {
      const opt = document.createElement('option');
      opt.value = String(c);
      opt.textContent = c === 0 ? 'Geral / N/A' : `Circuito ${String(c).padStart(2, '0')}`;
      if (c === pt.circuit) opt.selected = true;
      circSel.append(opt);
    }
    circSel.addEventListener('change', () => {
      const nextCirc = Number.parseInt(circSel.value, 10) || 0;
      callbacks.onUpdateSpec((draft) => {
        const target = draft.electrical?.points.find((p) => p.id === selected.id);
        if (!target) return;
        target.circuit = nextCirc;
        if (draft.electrical) draft.electrical.autoGenerated = false;
      });
    });
    circWrap.append(circLbl, circSel);

    // Power VA select
    const powWrap = document.createElement('div');
    const powLbl = document.createElement('label');
    powLbl.htmlFor = 'elec-pow-sel';
    powLbl.className = 'block text-[11px] font-semibold text-[#606B76] mb-1';
    powLbl.textContent = 'Potência (VA/W)';
    const powSel = document.createElement('select');
    powSel.id = 'elec-pow-sel';
    powSel.className =
      'min-h-[42px] w-full rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-2.5 font-mono-tech text-xs font-semibold text-[#1D232A]';
    const powerChoices = [0, 60, 100, 200, 300, 600, 1200, 1500, 2200, 2500, 3500];
    if (!powerChoices.includes(pt.powerVa)) powerChoices.push(pt.powerVa);
    powerChoices.sort((a, b) => a - b);
    for (const val of powerChoices) {
      const opt = document.createElement('option');
      opt.value = String(val);
      opt.textContent = val === 0 ? '0 VA (comando)' : `${val} VA`;
      if (val === pt.powerVa) opt.selected = true;
      powSel.append(opt);
    }
    powSel.addEventListener('change', () => {
      const nextVa = Number.parseInt(powSel.value, 10) || 0;
      callbacks.onUpdateSpec((draft) => {
        const target = draft.electrical?.points.find((p) => p.id === selected.id);
        if (!target) return;
        target.powerVa = nextVa;
        if (draft.electrical) draft.electrical.autoGenerated = false;
      });
    });
    powWrap.append(powLbl, powSel);

    fieldsRow.append(kindWrap, circWrap, powWrap);
    sheet.append(fieldsRow);

    // Tag / Command input
    const tagRow = document.createElement('div');
    tagRow.className = 'flex items-center gap-2';
    const tagLbl = document.createElement('label');
    tagLbl.htmlFor = 'elec-tag-inp';
    tagLbl.className = 'text-xs font-semibold text-[#4E5A65] shrink-0';
    tagLbl.textContent = 'Etiqueta:';
    const tagInp = document.createElement('input');
    tagInp.id = 'elec-tag-inp';
    tagInp.type = 'text';
    tagInp.maxLength = 16;
    tagInp.value = pt.tag ?? '';
    tagInp.placeholder = 'Ex.: FORNO, TV, AC 20A, S1A';
    tagInp.className =
      'min-h-[42px] flex-1 rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-3 text-xs font-medium text-[#1D232A]';
    tagInp.addEventListener('change', () => {
      callbacks.onUpdateSpec((draft) => {
        const target = draft.electrical?.points.find((p) => p.id === selected.id);
        if (!target) return;
        target.tag = tagInp.value.trim() || undefined;
        if (draft.electrical) draft.electrical.autoGenerated = false;
      });
    });
    tagRow.append(tagLbl, tagInp);
    sheet.append(tagRow);

    const foot = document.createElement('div');
    foot.className = 'flex items-center justify-end gap-2 pt-2 border-t border-[#EAE5DA]';
    foot.append(
      makeBtn('Remover ponto elétrico', dangerCls, () => {
        callbacks.onUpdateSpec((draft) => {
          if (draft.electrical) {
            draft.electrical.points = draft.electrical.points.filter((p) => p.id !== selected.id);
            draft.electrical.autoGenerated = false;
          }
        });
        callbacks.onClose();
      }),
    );
    sheet.append(foot);
    return sheet;
  }

  // Friendly Furniture editing sheet
  const item = spec.furniture?.find((f) => f.id === selected.id);
  if (!item) return null;

  const header = document.createElement('div');
  header.className = 'flex items-center justify-between gap-2';
  const titleBox = document.createElement('div');
  const t = document.createElement('div');
  t.className = 'font-display text-base font-bold text-[#1D232A]';
  t.textContent = item.label;
  const meta = document.createElement('div');
  meta.className = 'text-xs text-[#606B76]';
  meta.textContent = 'Toque nas setas para mudar de lugar ou troque o móvel abaixo';
  titleBox.append(t, meta);
  header.append(titleBox, makeBtn('Pronto', doneCls, callbacks.onClose));
  sheet.append(header);

  // Move furniture directly to another room (Cozinha, Quarto, Sala, Corredor, etc.)
  const furnFloorRooms = getFloorRooms(spec, item.floorIndex ?? 0);
  const furnRoomRow = document.createElement('div');
  furnRoomRow.className = 'flex items-center gap-2';
  const furnRoomLbl = document.createElement('label');
  furnRoomLbl.htmlFor = 'sheet-furn-room';
  furnRoomLbl.className = 'text-xs font-semibold text-[#4E5A65] shrink-0';
  furnRoomLbl.textContent = 'Cómodo / Sítio:';
  const furnRoomSel = document.createElement('select');
  furnRoomSel.id = 'sheet-furn-room';
  furnRoomSel.className =
    'min-h-[42px] flex-1 rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-1.5 text-xs font-semibold text-[#1D232A]';
  for (const r of furnFloorRooms) {
    const opt = document.createElement('option');
    opt.value = r.id;
    opt.textContent = `${r.name} (${r.width.toFixed(1)}×${r.depth.toFixed(1)}m)`;
    if (r.id === item.roomId) opt.selected = true;
    furnRoomSel.append(opt);
  }
  furnRoomSel.addEventListener('change', () => {
    const nextRoom = furnFloorRooms.find((r) => r.id === furnRoomSel.value);
    if (!nextRoom) return;
    callbacks.onUpdateSpec((draft) => {
      const target = draft.furniture?.find((f) => f.id === selected.id);
      if (!target) return;
      target.roomId = nextRoom.id;
      target.x = round2(nextRoom.x + nextRoom.width / 2);
      target.z = round2(nextRoom.z + nextRoom.depth / 2);
      target.width = round2(Math.min(target.width, Math.max(0.45, nextRoom.width * 0.78)));
      target.depth = round2(Math.min(target.depth, Math.max(0.45, nextRoom.depth * 0.78)));
    });
  });
  furnRoomRow.append(furnRoomLbl, furnRoomSel);
  sheet.append(furnRoomRow);

  const nudge = (dx: number, dz: number) => {
    callbacks.onUpdateSpec((draft) => {
      const target = draft.furniture?.find((f) => f.id === selected.id);
      if (!target) return;
      target.x = round2(clamp(target.x + dx, 0.4, draft.plotWidth - 0.4));
      target.z = round2(clamp(target.z + dz, 0.4, draft.plotDepth - 0.4));
    });
  };

  const moveGrid = document.createElement('div');
  moveGrid.className = 'grid grid-cols-5 gap-1.5';
  moveGrid.append(
    makeBtn('◀', btnCls, () => nudge(-0.3, 0)),
    makeBtn('▲', btnCls, () => nudge(0, -0.3)),
    makeBtn('▼', btnCls, () => nudge(0, 0.3)),
    makeBtn('▶', btnCls, () => nudge(0.3, 0)),
    makeBtn('Girar', activeBtnCls, () => {
      callbacks.onUpdateSpec((draft) => {
        const target = draft.furniture?.find((f) => f.id === selected.id);
        if (!target) return;
        target.rotation = (((target.rotation + 90) % 360) as 0 | 90 | 180 | 270);
      });
    }),
  );
  sheet.append(moveGrid);

  // Swap furniture model
  const swapRow = document.createElement('div');
  swapRow.className = 'flex items-center gap-2';
  const swapLbl = document.createElement('label');
  swapLbl.htmlFor = 'sheet-swap-furn';
  swapLbl.className = 'text-xs font-semibold text-[#4E5A65] shrink-0';
  swapLbl.textContent = 'Trocar por:';
  const swapSel = document.createElement('select');
  swapSel.id = 'sheet-swap-furn';
  swapSel.className =
    'min-h-[46px] flex-1 rounded-xl border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-xs font-medium text-[#1D232A]';
  for (const [k, metaVal] of Object.entries(FURNITURE_CATALOG)) {
    const opt = document.createElement('option');
    opt.value = k;
    opt.textContent = metaVal.label;
    if (k === item.kind) opt.selected = true;
    swapSel.append(opt);
  }
  swapSel.addEventListener('change', () => {
    const nextKind = swapSel.value as FurnitureKind;
    const cat = FURNITURE_CATALOG[nextKind];
    if (!cat) return;
    callbacks.onUpdateSpec((draft) => {
      const target = draft.furniture?.find((f) => f.id === selected.id);
      if (!target) return;
      target.kind = nextKind;
      target.label = cat.label;
      target.width = cat.width;
      target.depth = cat.depth;
    });
  });
  swapRow.append(swapLbl, swapSel);
  sheet.append(swapRow);

  const foot = document.createElement('div');
  foot.className = 'flex items-center justify-end gap-2 pt-2 border-t border-[#EAE5DA]';
  foot.append(
    makeBtn('Remover este móvel', dangerCls, () => {
      callbacks.onUpdateSpec((draft) => {
        draft.furniture = (draft.furniture ?? []).filter((f) => f.id !== selected.id);
      });
      callbacks.onClose();
    }),
  );
  sheet.append(foot);
  return sheet;
}

export function addOpeningToFirstRoom(
  spec: FloorPlanSpec,
  kind: 'door' | 'window',
  floorIndex: number,
  targetRoomId?: string,
): OpeningSpec | null {
  const floorRooms = getFloorRooms(spec, floorIndex);
  const room =
    (targetRoomId ? floorRooms.find((r) => r.id === targetRoomId) : undefined) ??
    floorRooms[0] ??
    spec.rooms[0];
  if (!room) return null;
  const wall: WallSide = kind === 'door' ? 'south' : 'north';
  const edgeLen = room.width;
  const width =
    kind === 'door'
      ? Math.min(room.kind === 'bath' || room.kind === 'closet' ? 0.7 : 0.8, Math.max(0.6, edgeLen - 0.25))
      : Math.min(1.2, Math.max(0.6, edgeLen * 0.42));
  const op: OpeningSpec = {
    id: `op-${kind}-${Date.now()}`,
    roomId: room.id,
    kind,
    style: kind === 'door' ? 'simples' : room.kind === 'bath' ? 'basculante' : 'correr',
    wall,
    offset: round2(clamp((edgeLen - width) / 2, 0.12, Math.max(0.12, edgeLen - width - 0.12))),
    width: round2(width),
    floorIndex,
  };
  if (!Array.isArray(spec.openings)) spec.openings = [];
  spec.openings.push(op);
  return op;
}

export function addFurnitureToFirstRoom(
  spec: FloorPlanSpec,
  kind: FurnitureKind,
  floorIndex: number,
  targetRoomId?: string,
): FurnitureSpec | null {
  const floorRooms = getFloorRooms(spec, floorIndex);
  const room =
    (targetRoomId ? floorRooms.find((r) => r.id === targetRoomId) : undefined) ??
    floorRooms[0] ??
    spec.rooms[0];
  if (!room) return null;
  // Pick a context-aware default furniture item when adding to a specific room
  const effectiveKind: FurnitureKind =
    kind === 'sofa' && room.kind === 'bedroom'
      ? 'cama_casal'
      : kind === 'sofa' && room.kind === 'kitchen'
        ? 'bancada_cozinha'
        : kind === 'sofa' && room.kind === 'bath'
          ? 'sanitario'
          : kind === 'sofa' && room.kind === 'office'
            ? 'mesa_escritorio'
            : kind;
  const cat = FURNITURE_CATALOG[effectiveKind];
  const furn: FurnitureSpec = {
    id: `furn-${Date.now()}`,
    roomId: room.id,
    kind: effectiveKind,
    label: cat.label,
    x: round2(room.x + room.width / 2),
    z: round2(room.z + room.depth / 2),
    width: round2(Math.min(cat.width, Math.max(0.45, room.width * 0.65))),
    depth: round2(Math.min(cat.depth, Math.max(0.45, room.depth * 0.65))),
    rotation: 0,
    floorIndex,
  };
  if (!Array.isArray(spec.furniture)) spec.furniture = [];
  spec.furniture.push(furn);
  return furn;
}
