import type { FloorPlanSpec } from './floorplan.ts';

export type InteriorAccessStatus = 'bloqueado' | 'pendente' | 'aprovado' | 'arquivado';

export type InteriorStyleId =
  | 'moderno_quente'
  | 'minimalista_organico'
  | 'luxo_dubai'
  | 'tropical_angolano'
  | 'industrial_elegante'
  | 'classico_europeu';

export type InteriorPaletteId =
  | 'areia_terracota'
  | 'branco_carvalho'
  | 'verde_salvia'
  | 'cinza_petroleo'
  | 'creme_marmore_ouro'
  | 'grafite_nogueira';

export type InteriorFlooringId =
  | 'porcelanato_claro'
  | 'madeira_carvalho'
  | 'marmore_travertino'
  | 'cimento_queimado'
  | 'madeira_quente';

export type InteriorLightingId = 'manha_natural' | 'entardecer_dourado' | 'noite_led_quente';

export type InteriorCameraAngleId = 'ampla' | 'foco_mobiliario' | 'luz_janela';

export type InteriorAspectRatio = '16:9' | '4:3' | '1:1' | '3:4';

export interface InteriorStyleOption {
  id: InteriorStyleId;
  label: string;
  subtitle: string;
  promptCue: string;
}

export interface InteriorPaletteOption {
  id: InteriorPaletteId;
  label: string;
  swatches: [string, string, string];
  promptCue: string;
}

export interface InteriorSimpleOption<T extends string> {
  id: T;
  label: string;
  promptCue: string;
}

export const INTERIOR_STYLES: InteriorStyleOption[] = [
  {
    id: 'moderno_quente',
    label: 'Moderno Quente',
    subtitle: 'Linhas limpas, ripado de madeira e tecidos acolhedores',
    promptCue:
      'warm contemporary modern interior design with clean architectural lines, natural wood slatted accents, linen upholstery, and refined minimalism',
  },
  {
    id: 'minimalista_organico',
    label: 'Minimalista Orgânico',
    subtitle: 'Formas suaves, texturas naturais e muita calma visual',
    promptCue:
      'organic minimalist interior design with soft plaster walls, curved furniture silhouettes, natural stone, bouclé fabrics, and serene uncluttered balance',
  },
  {
    id: 'luxo_dubai',
    label: 'Luxo Contemporâneo',
    subtitle: 'Mármore polido, detalhes dourados e sancas iluminadas',
    promptCue:
      'luxury contemporary Dubai-inspired interior with bookmatched marble panels, brushed champagne brass trims, recessed cove ceiling lighting, and bespoke plush seating',
  },
  {
    id: 'tropical_angolano',
    label: 'Tropical Contemporâneo',
    subtitle: 'Madeiras nobres, plantas vivas e ventilação luminosa',
    promptCue:
      'contemporary tropical African-inspired luxury interior with warm hardwood joinery, indoor tropical greenery, woven natural accents, artisanal ceramic decor, and breezy daylight',
  },
  {
    id: 'industrial_elegante',
    label: 'Industrial Elegante',
    subtitle: 'Cimento queimado, metal preto fosco e iluminação cénica',
    promptCue:
      'refined urban industrial interior with smooth microcement accents, matte black steel framing, warm walnut cabinetry, leather seating, and architectural track spotlights',
  },
  {
    id: 'classico_europeu',
    label: 'Clássico Europeu',
    subtitle: 'Boiseries elegantes, luz difusa e sofisticação intemporal',
    promptCue:
      'timeless European modern-classic interior with subtle wall moldings (boiserie), herringbone flooring, tailored drapery, sculptural pendant lamp, and airy proportions',
  },
];

export const INTERIOR_PALETTES: InteriorPaletteOption[] = [
  {
    id: 'areia_terracota',
    label: 'Areia & Terracota',
    swatches: ['#F2ECE1', '#C47A53', '#2F3A3F'],
    promptCue: 'warm sand beige walls, terracotta clay accents, and deep charcoal contrast details',
  },
  {
    id: 'branco_carvalho',
    label: 'Branco & Carvalho',
    swatches: ['#FAF9F6', '#C9A477', '#3A3D40'],
    promptCue: 'crisp warm-white matte walls, light natural oak wood tones, and soft taupe textiles',
  },
  {
    id: 'verde_salvia',
    label: 'Gelo & Verde Sálvia',
    swatches: ['#F4F6F4', '#7A9182', '#1F353B'],
    promptCue: 'soft off-white walls with muted sage-green accent wall and botanical earthy tones',
  },
  {
    id: 'cinza_petroleo',
    label: 'Cinza & Azul Petróleo',
    swatches: ['#E9ECEF', '#165B68', '#232B32'],
    promptCue: 'soft architectural light grey walls paired with deep teal-petrol accent upholstery and dark graphite trim',
  },
  {
    id: 'creme_marmore_ouro',
    label: 'Creme, Mármore & Ouro',
    swatches: ['#F7F3EA', '#D2B47A', '#2B2723'],
    promptCue: 'creamy ivory walls, veined calacatta marble surfaces, and subtle brushed gold metallic details',
  },
  {
    id: 'grafite_nogueira',
    label: 'Grafite & Nogueira',
    swatches: ['#343A40', '#7C5638', '#EDEAE4'],
    promptCue: 'moody matte charcoal feature wall balanced with rich walnut wood paneling and warm cream textiles',
  },
];

export const INTERIOR_FLOORINGS: InteriorSimpleOption<InteriorFlooringId>[] = [
  {
    id: 'porcelanato_claro',
    label: 'Porcelanato acetinado claro',
    promptCue: 'large-format satin light beige porcelain tile flooring with minimal grout lines',
  },
  {
    id: 'madeira_carvalho',
    label: 'Madeira carvalho natural',
    promptCue: 'wide-plank natural matte oak hardwood flooring',
  },
  {
    id: 'marmore_travertino',
    label: 'Mármore travertino',
    promptCue: 'honed travertine marble stone tile flooring',
  },
  {
    id: 'cimento_queimado',
    label: 'Cimento queimado polido',
    promptCue: 'seamless warm microcement polished concrete floor',
  },
  {
    id: 'madeira_quente',
    label: 'Madeira cumaru / nogueira',
    promptCue: 'rich warm tropical cumaru/walnut timber flooring',
  },
];

export const INTERIOR_LIGHTING: InteriorSimpleOption<InteriorLightingId>[] = [
  {
    id: 'manha_natural',
    label: 'Luz natural da manhã',
    promptCue: 'bright crisp morning natural daylight streaming softly through windows with airy shadows',
  },
  {
    id: 'entardecer_dourado',
    label: 'Entardecer dourado',
    promptCue: 'warm golden-hour afternoon sunlight casting long soft architectural shadows with cozy accent lamps',
  },
  {
    id: 'noite_led_quente',
    label: 'Noite com LED indireto',
    promptCue: 'evening atmospheric lighting with warm 3000K recessed ceiling LED coves, designer pendant lights, and soft table lamps',
  },
];

export const INTERIOR_ANGLES: InteriorSimpleOption<InteriorCameraAngleId>[] = [
  {
    id: 'ampla',
    label: 'Perspetiva ampla do espaço',
    promptCue: 'wide-angle eye-level architectural interior photograph (24mm lens) capturing the full room depth and proportions',
  },
  {
    id: 'foco_mobiliario',
    label: 'Foco no mobiliário principal',
    promptCue: 'editorial 35mm eye-level interior photograph focused on the main furniture arrangement and wall finishes',
  },
  {
    id: 'luz_janela',
    label: 'Ângulo lateral com janela',
    promptCue: 'three-quarter diagonal architectural photograph showcasing window daylight, curtains, flooring texture, and wall colors',
  },
];

export const INTERIOR_ASPECT_RATIOS: { id: InteriorAspectRatio; label: string }[] = [
  { id: '16:9', label: '16:9 (Paisagem)' },
  { id: '4:3', label: '4:3 (Apresentação)' },
  { id: '1:1', label: '1:1 (Quadrado)' },
  { id: '3:4', label: '3:4 (Vertical)' },
];

export function canAccessInteriorStudio(
  role: string | null | undefined,
  interiorStatus: string | null | undefined,
): boolean {
  if (role === 'admin') return true;
  return interiorStatus === 'aprovado';
}

export function isValidInteriorAccessStatus(value: unknown): value is InteriorAccessStatus {
  return (
    value === 'bloqueado' ||
    value === 'pendente' ||
    value === 'aprovado' ||
    value === 'arquivado'
  );
}

export interface InteriorPromptRequest {
  projectTitle: string;
  architecturalStyle?: string;
  roomName: string;
  roomCategory?: string;
  roomWidthM?: number;
  roomDepthM?: number;
  floorLabel?: string;
  furnitureNames?: string[];
  windowCount?: number;
  doorCount?: number;
  styleId: InteriorStyleId;
  paletteId: InteriorPaletteId;
  flooringId: InteriorFlooringId;
  lightingId: InteriorLightingId;
  angleId: InteriorCameraAngleId;
  customColors?: string;
  customNotes?: string;
  editInstruction?: string;
}

export function extractRoomContextForInterior(
  spec: FloorPlanSpec,
  roomId: string,
): {
  roomName: string;
  roomCategory: string;
  roomWidthM: number;
  roomDepthM: number;
  floorLabel: string;
  furnitureNames: string[];
  windowCount: number;
  doorCount: number;
} | null {
  const room = spec.rooms.find((r) => r.id === roomId);
  if (!room) return null;
  const floorLabel = spec.stories > 1 ? `Planta (${spec.stories} pisos)` : 'Térreo';
  const furnitureNames = (spec.furniture ?? [])
    .filter((f) => f.roomId === room.id)
    .map((f) => f.label || f.kind)
    .filter(Boolean)
    .slice(0, 10);
  const windowCount = (spec.openings ?? []).filter(
    (o) => o.roomId === room.id && o.kind === 'window',
  ).length;
  const doorCount = (spec.openings ?? []).filter(
    (o) => o.roomId === room.id && o.kind === 'door',
  ).length;

  return {
    roomName: room.name,
    roomCategory: room.kind,
    roomWidthM: Number(room.width.toFixed(2)),
    roomDepthM: Number(room.depth.toFixed(2)),
    floorLabel,
    furnitureNames,
    windowCount,
    doorCount,
  };
}

function cleanText(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function buildInteriorDesignPrompt(params: InteriorPromptRequest): string {
  const style = INTERIOR_STYLES.find((s) => s.id === params.styleId) ?? INTERIOR_STYLES[0];
  const palette = INTERIOR_PALETTES.find((p) => p.id === params.paletteId) ?? INTERIOR_PALETTES[0];
  const flooring =
    INTERIOR_FLOORINGS.find((f) => f.id === params.flooringId) ?? INTERIOR_FLOORINGS[0];
  const lighting =
    INTERIOR_LIGHTING.find((l) => l.id === params.lightingId) ?? INTERIOR_LIGHTING[0];
  const angle = INTERIOR_ANGLES.find((a) => a.id === params.angleId) ?? INTERIOR_ANGLES[0];

  const roomName = cleanText(params.roomName, 80) || 'Sala de Estar & Jantar';
  const projectTitle = cleanText(params.projectTitle, 100) || 'Residência Habita Studio';
  const customColors = cleanText(params.customColors, 220);
  const customNotes = cleanText(params.customNotes, 360);
  const editInstruction = cleanText(params.editInstruction, 360);

  if (editInstruction) {
    return [
      `Edit this photorealistic architectural interior photograph of "${roomName}" while preserving the room layout, perspective, and architectural realism.`,
      `Requested adjustment: ${editInstruction}.`,
      customColors ? `Color direction to respect: ${customColors}.` : '',
      `Keep ultra-realistic global illumination, sharp architectural photography quality, no text labels, no watermarks, no people.`,
    ]
      .filter(Boolean)
      .join(' ');
  }

  const dimsPart =
    params.roomWidthM && params.roomDepthM
      ? `real room dimensions approximately ${params.roomWidthM.toFixed(1)}m × ${params.roomDepthM.toFixed(1)}m (${(params.roomWidthM * params.roomDepthM).toFixed(1)} m²) on the ${params.floorLabel || 'ground floor'}`
      : `well-proportioned residential room on the ${params.floorLabel || 'ground floor'}`;

  const openingsPart =
    (params.windowCount ?? 0) > 0 || (params.doorCount ?? 0) > 0
      ? `Architectural openings from floor plan: ${params.windowCount ?? 1} window(s) and ${params.doorCount ?? 1} doorway(s) placed naturally.`
      : '';

  const furniturePart =
    params.furnitureNames && params.furnitureNames.length > 0
      ? `Furniture layout inspired by the floor plan: ${params.furnitureNames.join(', ')}.`
      : '';

  return [
    `Photorealistic architectural interior render for the project "${projectTitle}", room: "${roomName}", with ${dimsPart}.`,
    `Interior design style: ${style.promptCue}.`,
    `Color palette & wall finishes: ${palette.promptCue}.${customColors ? ` Specific user color choices: ${customColors}.` : ''}`,
    `Flooring material: ${flooring.promptCue}.`,
    `Lighting atmosphere: ${lighting.promptCue}.`,
    `Camera framing: ${angle.promptCue}.`,
    openingsPart,
    furniturePart,
    customNotes ? `Additional client preferences: ${customNotes}.` : '',
    `Architectural visualization magazine quality (ArchDaily / AD photography), realistic materials, accurate proportions, straight vertical lines, no text, no logos, no watermarks, no floorplan overlay.`,
  ]
    .filter(Boolean)
    .join(' ');
}
