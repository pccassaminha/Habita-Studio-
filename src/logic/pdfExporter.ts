import { jsPDF } from 'jspdf';
import 'svg2pdf.js';
import {
  ARCHITECTURAL_STYLE_LABELS,
  ARCHITECTURAL_STYLE_PALETTES,
  ARCHETYPE_LABELS,
  BUILDING_TYPE_LABELS,
  buildTechnicalA3Svg,
  computeAreaBreakdown,
  type ArchitecturalStyle,
  type FloorPlanSpec,
} from './floorplan.ts';
import { buildElectricalA3Svg } from './electrical.ts';
import { renderExteriorShotDataUrl } from '../ui/isoPreviewCanvas.ts';
import { planA3PdfPages, type A3PdfPageDescriptor } from './pdfPlan.ts';

export interface A3PdfExportOptions {
  floorIndex?: number;
  allFloors?: boolean;
  includeExterior?: boolean;
  includeArchitectural?: boolean;
  includeElectricalLocacao?: boolean;
  includeElectricalCircuitos?: boolean;
  clientName: string;
  clientPhone: string;
  styleLabel?: string;
}

export interface ExteriorPresentationViews {
  heroFront: string;
  rearSide: string;
  aerialOverview: string;
}

function sanitizeFileName(raw: string): string {
  return (
    raw
      .toLowerCase()
      .normalize('NFD')
      .replaceAll(/[\u0300-\u036f]/g, '')
      .replaceAll(/[^a-z0-9]+/g, '-')
      .replaceAll(/^-+|-+$/g, '')
      .slice(0, 64) || 'projeto-habita-studio'
  );
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [180, 176, 168];
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return [
    Number.isFinite(r) ? r : 180,
    Number.isFinite(g) ? g : 176,
    Number.isFinite(b) ? b : 168,
  ];
}

function truncateText(raw: string, maxLen: number): string {
  if (raw.length <= maxLen) return raw;
  return `${raw.slice(0, Math.max(1, maxLen - 1))}…`;
}

/**
 * Generates three complementary high-resolution daylight exterior 3D presentation views
 * directly from the project's FloorPlanSpec (no WebGL context or DOM mount required).
 */
export function renderExteriorPresentationViews(spec: FloorPlanSpec): ExteriorPresentationViews {
  const heroFront = renderExteriorShotDataUrl(spec, {
    logicalWidth: 920,
    logicalHeight: 530,
    pixelRatio: 2.4,
    yaw: 0.56,
    pitch: 0.34,
    zoomLevel: 1.05,
    atmosphere: 'presentation',
    hideCaption: true,
    mimeType: 'image/jpeg',
    quality: 0.92,
  });

  const rearSide = renderExteriorShotDataUrl(spec, {
    logicalWidth: 572,
    logicalHeight: 336,
    pixelRatio: 2.0,
    yaw: -2.42,
    pitch: 0.42,
    zoomLevel: 0.95,
    atmosphere: 'presentation',
    hideCaption: true,
    mimeType: 'image/jpeg',
    quality: 0.9,
  });

  const aerialOverview = renderExteriorShotDataUrl(spec, {
    logicalWidth: 572,
    logicalHeight: 336,
    pixelRatio: 2.0,
    yaw: 0.88,
    pitch: 0.72,
    zoomLevel: 0.88,
    atmosphere: 'presentation',
    hideCaption: true,
    mimeType: 'image/jpeg',
    quality: 0.9,
  });

  return { heroFront, rearSide, aerialOverview };
}

function drawCaptionPill(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  text: string,
  accentHex = '#9A5A16',
) {
  const h = 6.2;
  doc.setFillColor(20, 29, 36);
  doc.rect(x, y, w, h, 'F');
  const [ar, ag, ab] = hexToRgb(accentHex);
  doc.setFillColor(ar, ag, ab);
  doc.rect(x, y, 2.2, h, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.text(text, x + 4.4, y + 4.2);
}

/**
 * Draws the official A3 Landscape Exterior 3D Presentation Cover Sheet matching the exact
 * double-border, header band, north arrow, sidebar divider, and terracotta title block (carimbo)
 * used by the technical SVG sheets.
 */
function renderExteriorCoverSheetToPdf(
  doc: jsPDF,
  spec: FloorPlanSpec,
  views: ExteriorPresentationViews,
  pages: A3PdfPageDescriptor[],
  options: {
    clientName: string;
    clientPhone: string;
    styleLabel?: string;
    sheetNumber: number;
    totalSheets: number;
  },
) {
  const sheetW = 420;
  const sheetH = 297;
  const margin = 7;
  const sideX = 308; // Matches 1680 - 28 - 420 = 1232 px => 308 mm
  const sideW = sheetW - margin - sideX; // 105 mm
  const drawTop = 26;

  const breakdown = computeAreaBreakdown(spec, 0);
  const archStyle: ArchitecturalStyle =
    spec.architecturalStyle && spec.architecturalStyle in ARCHITECTURAL_STYLE_PALETTES
      ? spec.architecturalStyle
      : 'livre';
  const palette = ARCHITECTURAL_STYLE_PALETTES[archStyle];
  const styleText = ARCHITECTURAL_STYLE_LABELS[archStyle];
  const typeLabel = spec.archetype
    ? ARCHETYPE_LABELS[spec.archetype]
    : BUILDING_TYPE_LABELS[spec.buildingType];
  const fullTypology =
    options.styleLabel ??
    `${typeLabel}${archStyle !== 'livre' ? ` · ${styleText}` : ''}`;

  const totalStories = Math.max(1, Math.min(10, Math.round(spec.stories || 1)));
  const totalHeightM = totalStories * spec.wallHeight + (spec.buildingType === 'igreja' ? 3.4 : 1.1);
  const dateLabel = new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const clientName = options.clientName.trim() || 'Cliente Habita Studio';
  const clientPhone = options.clientPhone.trim() || '—';

  // White background & outer architectural frame
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, sheetW, sheetH, 'F');

  doc.setDrawColor(30, 37, 43);
  doc.setLineWidth(0.65);
  doc.rect(margin, margin, sheetW - margin * 2, sheetH - margin * 2);

  // Header band divider
  doc.setLineWidth(0.4);
  doc.line(margin, 24, sheetW - margin, 24);

  doc.setTextColor(17, 24, 32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.text(
    `PERSPETIVA EXTERNA 3D & FACHADA — ${truncateText(spec.title.toUpperCase(), 48)}`,
    margin + 4.5,
    15.5,
  );

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.text(
    `Lote: ${spec.plotWidth.toFixed(2)}m × ${spec.plotDepth.toFixed(2)}m (${breakdown.terrainArea.toFixed(1)} m²)  |  Área Construída: ${breakdown.totalBuiltArea.toFixed(1)} m²  |  ${totalStories} ${totalStories === 1 ? 'Piso' : 'Pisos'}  |  Estilo: ${styleText}`,
    margin + 4.5,
    20.9,
  );

  // North arrow inside header right
  const nx = sideX - 12;
  const ny = 16;
  doc.setDrawColor(30, 37, 43);
  doc.setLineWidth(0.35);
  doc.circle(nx, ny, 4.5, 'S');
  doc.setFillColor(154, 90, 22);
  doc.triangle(nx, ny - 3.8, nx - 1.5, ny + 1.5, nx, ny + 0.5, 'F');
  doc.triangle(nx, ny - 3.8, nx + 1.5, ny + 1.5, nx, ny + 0.5, 'F');
  doc.setTextColor(24, 32, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.text('N', nx, ny - 5.4, { align: 'center' });

  // Soft architectural drafting backdrop behind render frames
  doc.setFillColor(246, 243, 236);
  doc.rect(margin + 2.5, drawTop, sideX - margin - 5, sheetH - margin - drawTop - 2, 'F');

  // 1. Hero 3/4 Front Facade Perspective
  const heroX = margin + 4.5;
  const heroY = drawTop + 2.5;
  const heroW = 291;
  const heroH = 167.5;
  doc.setFillColor(220, 232, 239);
  doc.rect(heroX, heroY, heroW, heroH, 'F');
  doc.addImage(views.heroFront, 'JPEG', heroX, heroY, heroW, heroH, undefined, 'FAST');
  doc.setDrawColor(30, 37, 43);
  doc.setLineWidth(0.45);
  doc.rect(heroX, heroY, heroW, heroH);
  drawCaptionPill(doc, heroX, heroY + heroH - 6.2, 88, 'PERSPETIVA PRINCIPAL · FACHADA FRONTAL 3/4');

  // Subtle architectural corner badge top-right of hero shot
  doc.setFillColor(255, 255, 255);
  doc.rect(heroX + heroW - 44, heroY + 3, 41, 6.2, 'F');
  doc.setDrawColor(214, 209, 198);
  doc.setLineWidth(0.2);
  doc.rect(heroX + heroW - 44, heroY + 3, 41, 6.2);
  doc.setTextColor(22, 91, 104);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.4);
  doc.text(`VISUALIZAÇÃO EXTERNA · ${styleText.toUpperCase().slice(0, 12)}`, heroX + heroW - 23.5, heroY + 7.1, {
    align: 'center',
  });

  // 2. Bottom Dual Complementary Views (Rear/Lateral + Aerial Overview)
  const subY = heroY + heroH + 4.5;
  const subH = 84.5;
  const gap = 4.5;
  const subW = (heroW - gap) / 2;

  doc.addImage(views.rearSide, 'JPEG', heroX, subY, subW, subH, undefined, 'FAST');
  doc.setDrawColor(30, 37, 43);
  doc.setLineWidth(0.35);
  doc.rect(heroX, subY, subW, subH);
  drawCaptionPill(doc, heroX, subY + subH - 6.2, 62, 'VISTA POSTERIOR / LATERAL', '#165B68');

  const rightSubX = heroX + subW + gap;
  doc.addImage(views.aerialOverview, 'JPEG', rightSubX, subY, subW, subH, undefined, 'FAST');
  doc.setDrawColor(30, 37, 43);
  doc.setLineWidth(0.35);
  doc.rect(rightSubX, subY, subW, subH);
  drawCaptionPill(doc, rightSubX, subY + subH - 6.2, 62, 'VISTA AÉREA DO CONJUNTO', '#165B68');

  // Right sidebar divider
  doc.setDrawColor(30, 37, 43);
  doc.setLineWidth(0.4);
  doc.line(sideX, 24, sideX, sheetH - margin);

  // Sidebar Section 1: Project Summary
  const sx = sideX + 4.5;
  const sRight = sheetW - margin - 4.5;
  doc.setTextColor(17, 24, 32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('RESUMO DO PROJETO', sx, 33);
  doc.setLineWidth(0.32);
  doc.line(sideX + 3.5, 35, sheetW - margin - 3.5, 35);

  const summaryRows: Array<[string, string, boolean]> = [
    ['Terreno', `${spec.plotWidth.toFixed(2)}m × ${spec.plotDepth.toFixed(2)}m (${breakdown.terrainArea.toFixed(1)} m²)`, false],
    ['Implantação', `${breakdown.footprintWidth.toFixed(2)}m × ${breakdown.footprintDepth.toFixed(2)}m (${breakdown.footprintArea.toFixed(1)} m²)`, false],
    ['Área Total Construída', `${breakdown.totalBuiltArea.toFixed(1)} m²`, true],
    ['Taxa de Ocupação', `${breakdown.occupancyPercent.toFixed(1)}%`, false],
    ['Pavimentos', `${totalStories} ${totalStories === 1 ? 'piso (Térreo)' : 'pisos'}`, false],
    ['Pé-direito / Alt. est.', `${spec.wallHeight.toFixed(2)} m / ${totalHeightM.toFixed(2)} m`, false],
    ['Tipologia', truncateText(typeLabel, 26), false],
    ['Extras Exteriores', spec.hasPool ? 'Piscina com deck & jardim' : 'Jardim, acesso & garagem', false],
  ];

  let ry = 42;
  for (const [k, v, highlight] of summaryRows) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(71, 85, 105);
    doc.text(k, sx, ry);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(highlight ? 22 : 17, highlight ? 91 : 24, highlight ? 104 : 32);
    doc.text(v, sRight, ry, { align: 'right' });
    doc.setDrawColor(232, 228, 219);
    doc.setLineWidth(0.18);
    doc.line(sideX + 3.5, ry + 2.1, sheetW - margin - 3.5, ry + 2.1);
    ry += 7.2;
  }

  // Sidebar Section 2: Exterior Finishes & Material Palette
  const palY = ry + 6;
  doc.setTextColor(17, 24, 32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.text('PALETA DE ACABAMENTOS EXTERNOS', sx, palY);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.28);
  doc.line(sideX + 3.5, palY + 2, sheetW - margin - 3.5, palY + 2);

  const swatches: Array<{ label: string; sub: string; hex: string }> = [
    { label: 'Fachada', sub: 'Reboco mineral', hex: palette.wallColor },
    { label: 'Cobertura', sub: 'Telhado / laje', hex: palette.roofColor },
    { label: 'Madeira', sub: 'Ripado / deck', hex: palette.woodColor },
    { label: 'Esquadrias', sub: 'Alumínio / friso', hex: palette.trimColor },
  ];

  const swW = (sideW - 11) / 2;
  const swH = 14.5;
  swatches.forEach((sw, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = sx + col * (swW + 2);
    const y = palY + 6 + row * (swH + 2.6);
    doc.setFillColor(250, 248, 243);
    doc.rect(x, y, swW, swH, 'F');
    doc.setDrawColor(218, 212, 200);
    doc.setLineWidth(0.2);
    doc.rect(x, y, swW, swH);

    const [sr, sg, sb] = hexToRgb(sw.hex);
    doc.setFillColor(sr, sg, sb);
    doc.rect(x + 2, y + 2.2, 10, 10, 'F');
    doc.setDrawColor(120, 126, 132);
    doc.setLineWidth(0.15);
    doc.rect(x + 2, y + 2.2, 10, 10);

    doc.setTextColor(17, 24, 32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.text(sw.label, x + 14.2, y + 6.4);
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.text(sw.sub, x + 14.2, y + 10.6);
  });

  // Sidebar Section 3: Contents Index
  const idxY = palY + 46;
  doc.setTextColor(17, 24, 32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.6);
  doc.text('CONTEÚDO DESTE FICHEIRO PDF', sx, idxY);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.28);
  doc.line(sideX + 3.5, idxY + 2, sheetW - margin - 3.5, idxY + 2);

  let py = idxY + 7.2;
  const maxLines = Math.min(pages.length, 9);
  for (let i = 0; i < maxLines; i++) {
    const pg = pages[i];
    const isCurrent = i === options.sheetNumber - 1;
    doc.setFont('helvetica', isCurrent ? 'bold' : 'normal');
    doc.setFontSize(6.8);
    if (isCurrent) {
      doc.setTextColor(22, 91, 104);
    } else {
      doc.setTextColor(51, 65, 85);
    }
    doc.text(`${String(i + 1).padStart(2, '0')} · ${truncateText(pg.label, 38)}`, sx, py);
    py += 5.1;
  }
  if (pages.length > maxLines) {
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.text(`+ ${pages.length - maxLines} pranchas adicionais…`, sx, py);
  }

  // Disclaimer note just above carimbo
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.1);
  doc.text(
    'Estudo ilustrativo preliminar baseado nas dimensões e estilo escolhidos. Vegetação e',
    sx,
    224.8,
  );
  doc.text(
    'texturas têm caráter demonstrativo; validar obra com técnico responsável.',
    sx,
    228.8,
  );

  // Official Title Block (Carimbo) matching SVG sheets identically
  const stampX = sideX + 3.5;
  const stampY = 233;
  const stampW = sideW - 7;
  const stampH = 53.5;

  doc.setFillColor(250, 248, 243);
  doc.rect(stampX, stampY, stampW, stampH, 'F');
  doc.setDrawColor(30, 37, 43);
  doc.setLineWidth(0.38);
  doc.rect(stampX, stampY, stampW, stampH);

  // Terracotta header bar
  doc.setFillColor(154, 90, 22);
  doc.rect(stampX, stampY, stampW, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('HABITA STUDIO', stampX + 3, stampY + 5.3);
  doc.setFontSize(7.4);
  doc.text(
    `PRANCHA ${String(options.sheetNumber).padStart(2, '0')} / ${String(options.totalSheets).padStart(2, '0')}`,
    stampX + stampW - 3,
    stampY + 5.3,
    { align: 'right' },
  );

  const drawRow = (rowTop: number, label: string, val: string, val2?: string) => {
    doc.setDrawColor(226, 220, 208);
    doc.setLineWidth(0.22);
    if (rowTop > stampY + 8) {
      doc.line(stampX, rowTop, stampX + stampW, rowTop);
    }
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.text(label, stampX + 3, rowTop + 5.2);

    doc.setTextColor(17, 24, 32);
    doc.setFontSize(7.5);
    doc.text(truncateText(val, 29), stampX + 27, rowTop + 5.2);
    if (val2) {
      doc.setTextColor(22, 91, 104);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.text(truncateText(val2, 28), stampX + 27, rowTop + 9.2);
    }
  };

  drawRow(stampY + 8, 'PROJETO:', spec.title);
  drawRow(stampY + 16.5, 'TIPOLOGIA:', fullTypology);
  drawRow(stampY + 25, 'CLIENTE:', clientName, `Tel / WhatsApp: ${clientPhone}`);
  drawRow(stampY + 37.5, 'DATA / REF:', `${dateLabel}  |  Fachada & Volumetria`);
  doc.setDrawColor(226, 220, 208);
  doc.setLineWidth(0.22);
  doc.line(stampX, stampY + 45.5, stampX + stampW, stampY + 45.5);
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.text('ESTADO:', stampX + 3, stampY + 50.6);
  doc.setTextColor(20, 83, 60);
  doc.setFontSize(7.1);
  doc.text('APRESENTAÇÃO EXTERNA 3D OFICIAL', stampX + 27, stampY + 50.6);
}

async function renderSvgPageToPdf(
  doc: jsPDF,
  svgMarkup: string,
): Promise<boolean> {
  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(svgMarkup, 'image/svg+xml');
  const svgEl = parsedDoc.documentElement as unknown as SVGSVGElement;

  try {
    const svgWithPdf = doc as jsPDF & {
      svg?: (element: Element, opts: { x: number; y: number; width: number; height: number }) => Promise<jsPDF>;
    };
    if (typeof svgWithPdf.svg === 'function') {
      await svgWithPdf.svg(svgEl, {
        x: 0,
        y: 0,
        width: 420,
        height: 297,
      });
      return false;
    }
    throw new Error('svg2pdf plugin unavailable');
  } catch {
    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Falha ao renderizar folha A3.'));
        el.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = 3360;
      canvas.height = 2376;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Contexto canvas indisponível.');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/png', 0.96);
      doc.addImage(dataUrl, 'PNG', 0, 0, 420, 297);
      return true;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

/**
 * Generates an official A3 Landscape technical PDF directly in the browser:
 * - Sheet 01 (default): Realistic Exterior 3D Presentation Sheet (Hero front, rear/side & aerial views + palette)
 * - Dimensioned clean architectural floor plans for every floor (NO furniture)
 * - Optional Electrical Complementary A3 sheets (Locação de Pontos and Circuitos / Quadro de Cargas)
 */
export async function exportTechnicalA3Pdf(
  spec: FloorPlanSpec,
  options: A3PdfExportOptions,
): Promise<{ filename: string; usedRasterFallback: boolean; pageCount: number }> {
  const { pages, totalStories, includeAllFloors, floorIndices } = planA3PdfPages({
    stories: spec.stories,
    floorIndex: options.floorIndex,
    allFloors: options.allFloors,
    includeExterior: options.includeExterior,
    includeArchitectural: options.includeArchitectural,
    includeElectricalLocacao: options.includeElectricalLocacao,
    includeElectricalCircuitos: options.includeElectricalCircuitos,
  });

  const includeLoc = Boolean(options.includeElectricalLocacao);
  const includeCirc = Boolean(options.includeElectricalCircuitos);
  const elecSuffix = includeLoc || includeCirc ? '-com-eletrico' : '';
  const filename = includeAllFloors
    ? `${sanitizeFileName(spec.title)}-A3-completo-${totalStories}-pisos${elecSuffix}.pdf`
    : `${sanitizeFileName(spec.title)}-A3-oficial-piso-${floorIndices[0] + 1}${elecSuffix}.pdf`;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a3',
    compress: true,
  });

  let usedRasterFallback = false;
  let cachedExteriorViews: ExteriorPresentationViews | null = null;

  for (let p = 0; p < pages.length; p++) {
    if (p > 0) {
      doc.addPage('a3', 'landscape');
    }
    const page = pages[p];
    if (page.kind === 'exterior') {
      if (!cachedExteriorViews) {
        cachedExteriorViews = renderExteriorPresentationViews(spec);
      }
      renderExteriorCoverSheetToPdf(doc, spec, cachedExteriorViews, pages, {
        clientName: options.clientName,
        clientPhone: options.clientPhone,
        styleLabel: options.styleLabel,
        sheetNumber: p + 1,
        totalSheets: pages.length,
      });
      continue;
    }

    const svgMarkup =
      page.kind === 'arch'
        ? buildTechnicalA3Svg(spec, {
            floorIndex: page.floorIndex,
            clientName: options.clientName,
            clientPhone: options.clientPhone,
            styleLabel: options.styleLabel,
          })
        : buildElectricalA3Svg(spec, {
            floorIndex: page.floorIndex,
            mode: page.kind,
            clientName: options.clientName,
            clientPhone: options.clientPhone,
            sheetNumber: p + 1,
            totalSheets: pages.length,
          });
    const usedFallback = await renderSvgPageToPdf(doc, svgMarkup);
    if (usedFallback) usedRasterFallback = true;
  }

  doc.save(filename);
  return { filename, usedRasterFallback, pageCount: pages.length };
}
