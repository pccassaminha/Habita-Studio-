import { jsPDF } from 'jspdf';
import 'svg2pdf.js';
import { buildTechnicalA3Svg, type FloorPlanSpec } from './floorplan.ts';
import { buildElectricalA3Svg } from './electrical.ts';

export interface A3PdfExportOptions {
  floorIndex?: number;
  allFloors?: boolean;
  includeArchitectural?: boolean;
  includeElectricalLocacao?: boolean;
  includeElectricalCircuitos?: boolean;
  clientName: string;
  clientPhone: string;
  styleLabel?: string;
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
 * Generates an official A3 Landscape technical PDF (clean — NO furniture) directly in the browser.
 * Exports every floor as its own dimensioned A3 page, plus optional Electrical Complementary A3 sheets
 * (Locação de Pontos and Circuitos / Quadro de Cargas).
 */
export async function exportTechnicalA3Pdf(
  spec: FloorPlanSpec,
  options: A3PdfExportOptions,
): Promise<{ filename: string; usedRasterFallback: boolean; pageCount: number }> {
  const totalStories = Math.max(1, Math.min(10, Math.round(spec.stories || 1)));
  const includeAllFloors = options.allFloors !== false && totalStories > 1;
  const floorIndices = includeAllFloors
    ? Array.from({ length: totalStories }, (_, idx) => idx)
    : [Math.max(0, Math.min(totalStories - 1, options.floorIndex ?? 0))];

  const includeArch = options.includeArchitectural !== false;
  const includeLoc = Boolean(options.includeElectricalLocacao);
  const includeCirc = Boolean(options.includeElectricalCircuitos);

  const pages: Array<{ kind: 'arch' | 'locacao' | 'circuitos'; floorIndex: number }> = [];
  if (includeArch) {
    for (const fi of floorIndices) pages.push({ kind: 'arch', floorIndex: fi });
  }
  if (includeLoc) {
    for (const fi of floorIndices) pages.push({ kind: 'locacao', floorIndex: fi });
  }
  if (includeCirc) {
    for (const fi of floorIndices) pages.push({ kind: 'circuitos', floorIndex: fi });
  }
  if (pages.length === 0) {
    pages.push({ kind: 'arch', floorIndex: floorIndices[0] });
  }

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

  for (let p = 0; p < pages.length; p++) {
    if (p > 0) {
      doc.addPage('a3', 'landscape');
    }
    const page = pages[p];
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

