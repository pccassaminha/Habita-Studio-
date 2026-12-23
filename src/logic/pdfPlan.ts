export type A3PdfSheetKind = 'exterior' | 'arch' | 'locacao' | 'circuitos';

export interface A3PdfPageDescriptor {
  kind: A3PdfSheetKind;
  floorIndex: number;
  label: string;
}

export interface A3PdfPlanInput {
  stories: number;
  floorIndex?: number;
  allFloors?: boolean;
  includeExterior?: boolean;
  includeArchitectural?: boolean;
  includeElectricalLocacao?: boolean;
  includeElectricalCircuitos?: boolean;
}

/**
 * Pure page-planning helper for the official A3 PDF package.
 * Includes the exterior 3D presentation cover sheet by default (unless explicitly disabled).
 */
export function planA3PdfPages(input: A3PdfPlanInput): {
  pages: A3PdfPageDescriptor[];
  totalStories: number;
  includeAllFloors: boolean;
  floorIndices: number[];
} {
  const totalStories = Math.max(1, Math.min(10, Math.round(input.stories || 1)));
  const includeAllFloors = input.allFloors !== false && totalStories > 1;
  const clampedFloor = Math.max(0, Math.min(totalStories - 1, input.floorIndex ?? 0));
  const floorIndices = includeAllFloors
    ? Array.from({ length: totalStories }, (_, idx) => idx)
    : [clampedFloor];

  const includeExterior = input.includeExterior !== false;
  const includeArch = input.includeArchitectural !== false;
  const includeLoc = Boolean(input.includeElectricalLocacao);
  const includeCirc = Boolean(input.includeElectricalCircuitos);

  const pages: A3PdfPageDescriptor[] = [];
  if (includeExterior) {
    pages.push({
      kind: 'exterior',
      floorIndex: 0,
      label: 'Perspetiva Externa 3D & Fachada',
    });
  }
  if (includeArch) {
    for (const fi of floorIndices) {
      pages.push({
        kind: 'arch',
        floorIndex: fi,
        label: fi === 0 ? 'Planta Baixa — Térreo' : `Planta Baixa — ${fi}º Andar`,
      });
    }
  }
  if (includeLoc) {
    for (const fi of floorIndices) {
      pages.push({
        kind: 'locacao',
        floorIndex: fi,
        label: fi === 0 ? 'Elétrico: Locação — Térreo' : `Elétrico: Locação — ${fi}º Andar`,
      });
    }
  }
  if (includeCirc) {
    for (const fi of floorIndices) {
      pages.push({
        kind: 'circuitos',
        floorIndex: fi,
        label: fi === 0 ? 'Elétrico: Circuitos — Térreo' : `Elétrico: Circuitos — ${fi}º Andar`,
      });
    }
  }

  if (pages.length === 0) {
    pages.push({
      kind: 'exterior',
      floorIndex: 0,
      label: 'Perspetiva Externa 3D & Fachada',
    });
  }

  return { pages, totalStories, includeAllFloors, floorIndices };
}
