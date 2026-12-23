import { jsPDF } from 'jspdf';
import 'svg2pdf.js';
import { buildTechnicalA3Svg, type FloorPlanSpec } from './floorplan.ts';

export interface A3PdfExportOptions {
  floorIndex?: number;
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

/**
 * Generates an official A3 Landscape technical PDF (clean — NO furniture) directly in the browser.
 * Attempts crisp vector rendering via svg2pdf.js first and falls back to high-res canvas rasterization inside jsPDF.
 */
export async function exportTechnicalA3Pdf(
  spec: FloorPlanSpec,
  options: A3PdfExportOptions,
): Promise<{ filename: string; usedRasterFallback: boolean }> {
  const floorIndex = options.floorIndex ?? 0;
  const svgMarkup = buildTechnicalA3Svg(spec, {
    floorIndex,
    clientName: options.clientName,
    clientPhone: options.clientPhone,
    styleLabel: options.styleLabel,
  });

  const filename = `${sanitizeFileName(spec.title)}-A3-oficial-piso-${floorIndex + 1}.pdf`;
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a3',
    compress: true,
  });

  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(svgMarkup, 'image/svg+xml');
  const svgEl = parsedDoc.documentElement as unknown as SVGSVGElement;

  let usedRasterFallback = false;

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
    } else {
      throw new Error('svg2pdf plugin unavailable');
    }
  } catch {
    usedRasterFallback = true;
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
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  doc.save(filename);
  return { filename, usedRasterFallback };
}
