import type { ElectricalPlanData } from './electrical.ts';

export type BuildingType = 'casa' | 'igreja' | 'escritorio' | 'loja' | 'restaurante';
export type WcDistributionMode = 'auto' | 'social_only' | 'master_suite' | 'all_suites';

export type BuildingArchetype =
  | 'vivenda_t2'
  | 'vivenda_t3'
  | 'vivenda_t4'
  | 'casa_compacta'
  | 'casa_anexo'
  | 'casa_loja'
  | 'escritorio'
  | 'igreja'
  | 'restaurante';

export type ProjectModule =
  | 'loja_anexa'
  | 'anexo_alugar'
  | 'garagem'
  | 'varanda'
  | 'piscina'
  | 'terraco_lazer'
  | 'area_gourmet'
  | 'patio_interno'
  | 'escritorio_casa'
  | 'lavandaria';

export type ArchitecturalStyle =
  | 'livre'
  | 'europeu'
  | 'americano'
  | 'dubai'
  | 'tropical'
  | 'mediterraneo'
  | 'japones'
  | 'chines';

export type WallSide = 'north' | 'south' | 'east' | 'west';
export type DoorStyle = 'simples' | 'dupla' | 'correr';
export type WindowStyle = 'correr' | 'basculante' | 'vitrine';

export type RoomKind =
  | 'living'
  | 'kitchen'
  | 'bedroom'
  | 'bath'
  | 'office'
  | 'terrace'
  | 'nave'
  | 'altar'
  | 'retail'
  | 'storage'
  | 'dining'
  | 'garage'
  | 'corridor'
  | 'closet'
  | 'annex';

export type FurnitureKind =
  | 'sofa'
  | 'mesa_jantar'
  | 'cama_casal'
  | 'cama_solteiro'
  | 'bancada_cozinha'
  | 'sanitario'
  | 'balcao_loja'
  | 'mesa_escritorio'
  | 'banco_igreja'
  | 'altar'
  | 'guarda_roupa';

export const BUILDING_TYPE_LABELS: Record<BuildingType, string> = {
  casa: 'Casa Residencial',
  igreja: 'Igreja / Templo',
  escritorio: 'Escritório',
  loja: 'Loja Comercial',
  restaurante: 'Restaurante / Café',
};

export const ARCHETYPE_LABELS: Record<BuildingArchetype, string> = {
  vivenda_t2: 'Vivenda Familiar T2',
  vivenda_t3: 'Vivenda Familiar T3',
  vivenda_t4: 'Vivenda Familiar T4',
  casa_compacta: 'Casa Compacta (Terreno Pequeno)',
  casa_anexo: 'Casa + Anexo para Alugar (T0/T1)',
  casa_loja: 'Casa + Lojinha / Farmácia',
  escritorio: 'Escritório Corporativo',
  igreja: 'Igreja / Templo',
  restaurante: 'Restaurante / Café',
};

export const ARCHETYPE_DESCRIPTIONS: Record<BuildingArchetype, string> = {
  vivenda_t2: 'Sala, cozinha, suíte master com closet, quarto, WC e garagem.',
  vivenda_t3: 'Três quartos (1 suíte master), sala ampla, cozinha e varanda.',
  vivenda_t4: 'Quatro quartos para família grande com área social integrada.',
  casa_compacta: 'Otimizada para lotes pequenos (ex.: 7×10m a 10×14m) sem desperdício.',
  casa_anexo: 'Casa principal na frente + anexo independente no fundo para renda.',
  casa_loja: 'Lojinha ou farmácia com porta para rua + residência privada atrás.',
  escritorio: 'Recepção, open space, sala de reuniões, diretoria e copa.',
  igreja: 'Nave principal, altar elevado, sacristia, salas de apoio e WC.',
  restaurante: 'Salão de mesas, balcão bar, cozinha industrial e despensa.',
};

export const ARCHETYPE_TO_BUILDING_TYPE: Record<BuildingArchetype, BuildingType> = {
  vivenda_t2: 'casa',
  vivenda_t3: 'casa',
  vivenda_t4: 'casa',
  casa_compacta: 'casa',
  casa_anexo: 'casa',
  casa_loja: 'casa',
  escritorio: 'escritorio',
  igreja: 'igreja',
  restaurante: 'restaurante',
};

export const MODULE_LABELS: Record<ProjectModule, string> = {
  garagem: 'Garagem',
  varanda: 'Varanda Frontal',
  loja_anexa: 'Lojinha / Farmácia',
  anexo_alugar: 'Anexo para Alugar',
  piscina: 'Piscina',
  terraco_lazer: 'Terraço no Topo',
  area_gourmet: 'Área Gourmet / Quintal',
  patio_interno: 'Pátio / Jardim Interno',
  escritorio_casa: 'Escritório / Estudo',
  lavandaria: 'Lavandaria',
};

export const ARCHITECTURAL_STYLE_LABELS: Record<ArchitecturalStyle, string> = {
  livre: 'Livre',
  europeu: 'Europeu',
  americano: 'Americano',
  dubai: 'Dubai / Árabe',
  tropical: 'Tropical',
  mediterraneo: 'Mediterrâneo',
  japones: 'Japonês',
  chines: 'Chinês',
};

export type RoofSilhouette =
  | 'flat'
  | 'gable_steep'
  | 'gable_cross'
  | 'dubai_parapet'
  | 'hip_deep'
  | 'terracotta_hip'
  | 'floating_eaves'
  | 'pagoda_tiered';

export interface ArchitecturalStylePalette {
  shortLabel: string;
  roofType: RoofSilhouette;
  wallColor: string;
  roofColor: string;
  accentColor: string;
  trimColor: string;
  shutterColor: string;
  woodColor: string;
}

export const ARCHITECTURAL_STYLE_PALETTES: Record<ArchitecturalStyle, ArchitecturalStylePalette> = {
  livre: {
    shortLabel: 'Simples Moderno',
    roofType: 'flat',
    wallColor: '#F3F0EA',
    roofColor: '#2C333A',
    accentColor: '#165B68',
    trimColor: '#3E4750',
    shutterColor: '#2C333A',
    woodColor: '#A67346',
  },
  europeu: {
    shortLabel: 'Europeu',
    roofType: 'gable_steep',
    wallColor: '#F2F4F5',
    roofColor: '#343A40',
    accentColor: '#4A5568',
    trimColor: '#22262A',
    shutterColor: '#3B4249',
    woodColor: '#8B735B',
  },
  americano: {
    shortLabel: 'Americano',
    roofType: 'gable_cross',
    wallColor: '#F0EDE6',
    roofColor: '#31373E',
    accentColor: '#3C5A6D',
    trimColor: '#FAF9F6',
    shutterColor: '#2B3E4C',
    woodColor: '#9C734B',
  },
  dubai: {
    shortLabel: 'Dubai',
    roofType: 'dubai_parapet',
    wallColor: '#FAF8F3',
    roofColor: '#DFD4C0',
    accentColor: '#C59B52',
    trimColor: '#5B4B36',
    shutterColor: '#8B6F43',
    woodColor: '#8A633C',
  },
  tropical: {
    shortLabel: 'Tropical',
    roofType: 'hip_deep',
    wallColor: '#EFE8DA',
    roofColor: '#4B3A2E',
    accentColor: '#A46F3D',
    trimColor: '#754F2B',
    shutterColor: '#7A5230',
    woodColor: '#B57B45',
  },
  mediterraneo: {
    shortLabel: 'Mediterrâneo',
    roofType: 'terracotta_hip',
    wallColor: '#F7EFE0',
    roofColor: '#B85D3B',
    accentColor: '#8C6D46',
    trimColor: '#D6C4A5',
    shutterColor: '#4D6457',
    woodColor: '#9A6942',
  },
  japones: {
    shortLabel: 'Japonês',
    roofType: 'floating_eaves',
    wallColor: '#ECEAE3',
    roofColor: '#2B2A29',
    accentColor: '#9E7347',
    trimColor: '#222120',
    shutterColor: '#2B2A29',
    woodColor: '#B28452',
  },
  chines: {
    shortLabel: 'Chinês',
    roofType: 'pagoda_tiered',
    wallColor: '#F4EFE4',
    roofColor: '#1F2930',
    accentColor: '#A82820',
    trimColor: '#2B1B18',
    shutterColor: '#8F231C',
    woodColor: '#7A3A24',
  },
};

export const ARCHITECTURAL_STYLE_HINTS: Record<ArchitecturalStyle, string> = {
  livre: 'Sem estilo fixo — o desenho segue totalmente a sua ideia e terreno.',
  europeu: 'Linhas limpas, luz natural, cozinha integrada com copa oculta e zonas bem divididas.',
  americano: 'Sala ampla integrada para receber família, ilha central e suíte separada dos outros quartos.',
  dubai: 'Villa contemporânea estilo Dubai: fachada branca com ouro-champanhe, Majlis de recepção, pátio em travertino e grandes envidraçados.',
  tropical: 'Ventilação cruzada, varandas frescas, sombra e boa circulação de ar.',
  mediterraneo: 'Ambientes voltados para um pátio/jardim central com privacidade e ligação ao exterior.',
  japones: 'Aproveitamento inteligente em lotes compactos, entrada reservada e jardim de luz interno.',
  chines: 'Equilíbrio simétrico, pátio sereno, beirais curvados marcantes e detalhes em madeira escura e vermelho nobre.',
};

export const ARCHITECTURAL_STYLE_PROMPTS: Record<ArchitecturalStyle, string> = {
  livre:
    'Sem estilo arquitetônico fixo: escolha livremente a solução contemporânea mais inteligente e funcional para o terreno e o pedido do cliente.',
  europeu:
    'Inspiração Contemporâneo Europeu: soft open-plan com transições suaves, muita iluminação natural, cozinha elegante integrada com área de apoio/despensa oculta, zonas dia/noite bem separadas, paleta neutra quente (pedra, madeira clara, branco suave).',
  americano:
    'Inspiração Moderno Americano: núcleo social amplo e fluido integrando estar, jantar e cozinha aberta com ilha, lavabo social próximo à entrada, garagem prática, e suíte principal em ala privada afastada dos demais quartos.',
  dubai:
    'Inspiração Villa Contemporânea de Dubai / Golfo Árabe: volumes brancos puros com platibandas escalonadas e detalhes em dourado-champanhe e mashrabiya, Majlis amplo de recepção com tapete central e sala familiar separada, pátio pavimentado em pedra travertino, garagem espaçosa e piscina com deck de madeira.',
  tropical:
    'Inspiração Tropical Moderno: ventilação cruzada favorecendo janelas em faces opostas, ambientes rasos para brisa circular, varandas e terraços profundos de sombra, conexão franca entre interior e quintal/jardim.',
  mediterraneo:
    'Inspiração Mediterrâneo Contemporâneo: planta voltada para dentro (em L ou U) abraçando um pátio/jardim central ensolarado, privacidade em relação à rua, paredes claras e fluxo contínuo entre sala, varanda e jardim.',
  japones:
    'Inspiração Minimalista Japonês: máxima eficiência em terrenos compactos sem corredores desperdiçados, hall de entrada de transição (genkan), pátio/jardim de luz interno (tsuboniwa) levando claridade ao centro da planta e áreas úmidas agrupadas.',
  chines:
    'Inspiração Contemporâneo Chinês (Siheyuan / Neo-Chinês): eixo simétrico sereno, pátio interno de contemplação com luz natural, circulação equilibrada entre área social e íntima, madeira escura e toques discretos em vermelho laca.',
};

export interface LayoutStrategyOption {
  id: string;
  label: string;
  instruction: string;
}

export const LAYOUT_STRATEGIES: LayoutStrategyOption[] = [
  {
    id: 'em_l_patio',
    label: 'Planta em L',
    instruction:
      'Organize os compartimentos em formato de L abraçando um pátio, varanda ou quintal lateral aberto para luz e ventilação.',
  },
  {
    id: 'patio_central',
    label: 'Pátio Central',
    instruction:
      'Crie uma organização com um jardim/pátio interno ou núcleo descoberto no meio ou lateral, iluminando os ambientes vizinhos com privacidade.',
  },
  {
    id: 'alas_separadas',
    label: 'Alas Separadas',
    instruction:
      'Separe claramente a ala social (sala, cozinha, varanda) de um lado do terreno e a ala íntima (quartos, WC, closet) do lado oposto, com eixo curto de ligação.',
  },
  {
    id: 'conceito_aberto',
    label: 'Conceito Aberto',
    instruction:
      'Priorize um grande ambiente social fluido integrando estar, jantar e cozinha no trecho mais iluminado, com quartos compactos e funcionais nos fundos.',
  },
  {
    id: 'fita_linear',
    label: 'Fita Ventilada',
    instruction:
      'Distribua os ambientes em sequência linear ao longo do comprimento do lote com ventilação cruzada e aberturas em fachadas opostas, evitando espaços escuros.',
  },
  {
    id: 'nucleo_luz',
    label: 'Núcleo de Luz',
    instruction:
      'Agrupe áreas molhadas/serviços (WC, cozinha, despensa, lavandaria) em um núcleo técnico central compacto, liberando as bordas externas com janelas para sala e quartos.',
  },
  {
    id: 'frente_ativa',
    label: 'Frente Ativa',
    instruction:
      'Valorize a frente do lote com um espaço acolhedor voltado à rua (varanda ampla, escritório com acesso próprio, ou loja/estúdio) e preserve o máximo de silêncio nos fundos.',
  },
  {
    id: 'compacta_flex',
    label: 'Compacta Inteligente',
    instruction:
      'Minimize corredores ao máximo (próximo de zero), usando circulação direta entre ambientes e aproveitando cada metro quadrado para ampliar quartos e área social.',
  },
];

export const FURNITURE_CATALOG: Record<
  FurnitureKind,
  { label: string; width: number; depth: number; fill: string; stroke: string }
> = {
  sofa: { label: 'Sofá', width: 2.2, depth: 0.9, fill: '#CBC4B6', stroke: '#5C646B' },
  mesa_jantar: { label: 'Mesa de Jantar', width: 1.8, depth: 1.0, fill: '#D5C7B0', stroke: '#6E604C' },
  cama_casal: { label: 'Cama de Casal', width: 1.6, depth: 2.0, fill: '#E4DDD0', stroke: '#5C646B' },
  cama_solteiro: { label: 'Cama Solteiro', width: 1.0, depth: 1.9, fill: '#E4DDD0', stroke: '#5C646B' },
  bancada_cozinha: { label: 'Bancada Cozinha', width: 2.2, depth: 0.65, fill: '#C8D0D5', stroke: '#4E5A65' },
  sanitario: { label: 'Kit WC', width: 1.1, depth: 0.75, fill: '#DCE6E8', stroke: '#4D6169' },
  balcao_loja: { label: 'Balcão / Caixa', width: 2.0, depth: 0.7, fill: '#D9C8AE', stroke: '#6C593F' },
  mesa_escritorio: { label: 'Mesa Trabalho', width: 1.5, depth: 0.75, fill: '#D5DCE0', stroke: '#4E5A65' },
  banco_igreja: { label: 'Banco Nave', width: 2.4, depth: 0.5, fill: '#CBB697', stroke: '#6E5A3E' },
  altar: { label: 'Mesa Altar', width: 2.2, depth: 1.0, fill: '#D5BE9A', stroke: '#6E5A3E' },
  guarda_roupa: { label: 'Guarda-roupa', width: 1.8, depth: 0.6, fill: '#D8D1C4', stroke: '#5C646B' },
};

export interface RoomSpec {
  id: string;
  name: string;
  x: number; // meters from left of plot
  z: number; // meters from front of plot
  width: number; // meters
  depth: number; // meters
  kind: RoomKind;
  floorColor: string;
}

export interface OpeningSpec {
  id: string;
  roomId: string;
  kind: 'door' | 'window';
  style: DoorStyle | WindowStyle;
  wall: WallSide;
  /** Offset in meters along the wall from its left/top corner */
  offset: number;
  /** Opening width in meters */
  width: number;
  /** Reverses door swing direction */
  flip?: boolean;
  floorIndex?: number;
}

export interface FurnitureSpec {
  id: string;
  roomId: string;
  kind: FurnitureKind;
  label: string;
  /** Center X in meters from left of plot */
  x: number;
  /** Center Z in meters from front of plot */
  z: number;
  width: number;
  depth: number;
  rotation: 0 | 90 | 180 | 270;
  floorIndex?: number;
}

export interface FloorPlanSpec {
  id: string;
  title: string;
  subtitle: string;
  buildingType: BuildingType;
  archetype?: BuildingArchetype;
  architecturalStyle?: ArchitecturalStyle;
  layoutStrategy?: string;
  customExtras?: string;
  bathrooms?: number;
  includeCorridor?: boolean;
  wcDistribution?: WcDistributionMode;
  savedProjectId?: number;
  modules?: ProjectModule[];
  plotWidth: number;
  plotDepth: number;
  wallHeight: number;
  wallThicknessExt?: number;
  wallThicknessInt?: number;
  stories: number;
  hasPool: boolean;
  hasPergola: boolean;
  wallColor: string;
  roofColor: string;
  accentColor: string;
  memorial: string;
  rooms: RoomSpec[];
  openings?: OpeningSpec[];
  furniture?: FurnitureSpec[];
  electrical?: ElectricalPlanData;
}

export interface AreaBreakdown {
  terrainArea: number;
  footprintWidth: number;
  footprintDepth: number;
  footprintArea: number;
  usefulRoomsArea: number;
  totalBuiltArea: number;
  occupancyPercent: number;
  groundRooms: RoomSpec[];
}

export interface SvgLayerState {
  id: string;
  label: string;
  visible: boolean;
}

const WALL_EXT_DEFAULT = 0.2;
const WALL_INT_DEFAULT = 0.15;

const VALID_ROOM_KINDS = new Set<RoomKind>([
  'living',
  'kitchen',
  'bedroom',
  'bath',
  'office',
  'terrace',
  'nave',
  'altar',
  'retail',
  'storage',
  'dining',
  'garage',
  'corridor',
  'closet',
  'annex',
]);

const round2 = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function getStoryLabel(stories: number): string {
  const n = Math.max(1, Math.min(10, Math.round(stories || 1)));
  if (n <= 1) return 'Térreo (1 piso)';
  if (n === 2) return 'Térreo + 1º Andar';
  if (n === 3) return 'Térreo + 1º e 2º Andar';
  return `Térreo + 1º ao ${n - 1}º Andar (${n} pisos)`;
}

export function getFloorName(floorIndex: number): string {
  if (floorIndex <= 0) return 'Térreo';
  return `${floorIndex}º Andar`;
}

export function formatKwanza(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: 0,
  }).format(safeAmount);
  return `${formatted} Kz`;
}

export const PLAN_PRICES_KZ = {
  gratuito: 0,
  profissional: 4900,
  acessoCompleto: 4900,
} as const;

export function getFloorRooms(spec: FloorPlanSpec, floorIndex: number): RoomSpec[] {
  if (floorIndex <= 0) return spec.rooms;
  let bedroomCounter = 1;
  let bathCounter = 1;
  return spec.rooms.map((room, idx) => {
    if (spec.buildingType === 'casa') {
      if (room.kind === 'garage') {
        return {
          ...room,
          name: `Varanda Superior (${floorIndex}º)`,
          kind: 'terrace',
          floorColor: '#E5DCCB',
        };
      }
      if (room.kind === 'bath') {
        const lowerName = room.name.toLowerCase();
        let label = room.name;
        if (lowerName.includes('social')) {
          label = 'WC Social';
        } else if (lowerName.includes('suíte') || lowerName.includes('suite') || lowerName.includes('master')) {
          label = 'WC Suíte Master';
        } else if (lowerName.includes('apoio') || lowerName.includes('quarto')) {
          label = room.name;
        } else {
          label = bathCounter === 1 ? 'WC Social' : `WC Suíte ${bathCounter}`;
        }
        bathCounter += 1;
        return { ...room, name: `${label} (${floorIndex}º)` };
      }
      if (room.kind === 'kitchen' || room.kind === 'dining') {
        return {
          ...room,
          name: `Sala Íntima (${floorIndex}º)`,
          kind: 'living',
          floorColor: '#EDE4D4',
        };
      }
      if (room.kind === 'corridor' || room.kind === 'closet') {
        return { ...room, name: `${room.name} (${floorIndex}º)` };
      }
      if (room.kind === 'terrace') {
        return { ...room, name: `Sacada / Varanda (${floorIndex}º)` };
      }
      const bedLabel =
        bedroomCounter === 1
          ? 'Suíte Master'
          : bedroomCounter === 2
            ? 'Quarto 02'
            : bedroomCounter === 3
              ? 'Quarto 03'
              : bedroomCounter === 4
                ? 'Home Office / Suíte'
                : `Quarto ${String(bedroomCounter).padStart(2, '0')}`;
      bedroomCounter += 1;
      return {
        ...room,
        name: `${bedLabel} (${floorIndex}º)`,
        kind: 'bedroom',
        floorColor: '#EFE4CC',
      };
    }
    if (spec.buildingType === 'escritorio') {
      const upperNames = ['Salas Privativas', 'Sala de Diretoria', 'Auditório', 'Lounge Equipe', 'WC Andar'];
      return { ...room, name: upperNames[idx % upperNames.length] };
    }
    if (spec.buildingType === 'loja') {
      const upperNames = ['Mezanino Vendas', 'Showroom', 'Depósito Superior', 'Administração', 'WC'];
      return { ...room, name: upperNames[idx % upperNames.length] };
    }
    if (spec.buildingType === 'igreja') {
      const upperNames = ['Galeria Superior', 'Sala de Som', 'Salas de Ensino', 'Sala Jovens', 'WC', 'Mezanino'];
      return { ...room, name: upperNames[idx % upperNames.length] };
    }
    return { ...room, name: `${room.name} (${floorIndex}º)` };
  });
}

export function generateDefaultOpenings(rooms: RoomSpec[], floorIndex = 0): OpeningSpec[] {
  const openings: OpeningSpec[] = [];
  if (rooms.length === 0) return openings;

  const minX = Math.min(...rooms.map((r) => r.x));
  const maxX = Math.max(...rooms.map((r) => r.x + r.width));
  const minZ = Math.min(...rooms.map((r) => r.z));
  const maxZ = Math.max(...rooms.map((r) => r.z + r.depth));
  const eps = 0.25;

  rooms.forEach((room, idx) => {
    const isOnNorth = Math.abs(room.z - minZ) < eps;
    const isOnSouth = Math.abs(room.z + room.depth - maxZ) < eps;
    const isOnWest = Math.abs(room.x - minX) < eps;
    const isOnEast = Math.abs(room.x + room.width - maxX) < eps;

    if (room.kind === 'corridor') {
      return;
    }

    // Main door placement (prefer short offset near edge so room center labels remain unobstructed)
    const doorW =
      room.kind === 'garage'
        ? Math.min(2.6, Math.max(1.8, room.width * 0.6))
        : room.kind === 'retail' || room.kind === 'nave'
          ? Math.min(1.4, Math.max(0.9, room.width * 0.25))
          : room.kind === 'bath' || room.kind === 'closet'
            ? 0.7
            : 0.8;

    const doorWall: WallSide =
      room.kind === 'garage' || (room.kind === 'retail' && isOnNorth)
        ? 'north'
        : isOnSouth && room.kind === 'terrace'
          ? 'south'
          : isOnNorth && room.kind === 'living'
            ? 'north'
            : room.kind === 'bath' || room.kind === 'closet'
              ? isOnWest
                ? 'east'
                : 'west'
              : 'south';

    const doorEdgeLen = doorWall === 'north' || doorWall === 'south' ? room.width : room.depth;
    if (doorEdgeLen >= doorW + 0.35) {
      const preferredOffset = doorWall === 'north' || doorWall === 'south' ? 0.25 : 0.25;
      openings.push({
        id: `op-door-${floorIndex}-${room.id}-${idx}`,
        roomId: room.id,
        kind: 'door',
        style: room.kind === 'garage' ? 'correr' : room.kind === 'nave' ? 'dupla' : 'simples',
        wall: doorWall,
        offset: round2(clamp(preferredOffset, 0.15, doorEdgeLen - doorW - 0.15)),
        width: round2(doorW),
        flip: room.kind === 'bath' ? true : false,
        floorIndex,
      });
    }

    // Windows on exterior walls (not garage or corridor or closet)
    if (room.kind === 'garage' || room.kind === 'closet' || room.kind === 'terrace') {
      return;
    }

    let winWall: WallSide | null = null;
    if (isOnNorth && room.kind !== 'bath') winWall = 'north';
    else if (isOnWest) winWall = 'west';
    else if (isOnEast) winWall = 'east';
    else if (isOnSouth && room.kind !== 'living') winWall = 'south';

    if (winWall) {
      const edgeLen = winWall === 'north' || winWall === 'south' ? room.width : room.depth;
      const maxWin = room.kind === 'retail' ? 2.6 : room.kind === 'bath' ? 0.8 : 1.6;
      const winW = round2(Math.min(maxWin, Math.max(0.6, edgeLen * 0.42)));
      if (edgeLen >= winW + 0.4) {
        const winOffset = round2(
          winWall === doorWall
            ? clamp(edgeLen - winW - 0.25, 0.2, edgeLen - winW - 0.15)
            : clamp((edgeLen - winW) / 2, 0.2, edgeLen - winW - 0.15),
        );
        openings.push({
          id: `op-win-${floorIndex}-${room.id}-${idx}`,
          roomId: room.id,
          kind: 'window',
          style: room.kind === 'retail' ? 'vitrine' : room.kind === 'bath' ? 'basculante' : 'correr',
          wall: winWall,
          offset: winOffset,
          width: winW,
          floorIndex,
        });
      }
    }
  });

  return openings;
}

export function generateDefaultFurniture(rooms: RoomSpec[], floorIndex = 0): FurnitureSpec[] {
  const items: FurnitureSpec[] = [];

  const pushFitted = (
    room: RoomSpec,
    suffix: string,
    kind: FurnitureKind,
    relX: number,
    relZ: number,
    rotation: 0 | 90 | 180 | 270 = 0,
    scaleW = 1,
    scaleD = 1,
  ) => {
    const meta = FURNITURE_CATALOG[kind];
    const w = round2(Math.min(meta.width * scaleW, Math.max(0.45, room.width * 0.72)));
    const d = round2(Math.min(meta.depth * scaleD, Math.max(0.4, room.depth * 0.72)));
    const x = round2(
      clamp(room.x + room.width * relX, room.x + w / 2 + 0.2, room.x + room.width - w / 2 - 0.2),
    );
    const z = round2(
      clamp(room.z + room.depth * relZ, room.z + d / 2 + 0.2, room.z + room.depth - d / 2 - 0.2),
    );
    if (room.width < 1.1 || room.depth < 1.1) return;
    items.push({
      id: `furn-${floorIndex}-${room.id}-${suffix}`,
      roomId: room.id,
      kind,
      label: meta.label,
      x,
      z,
      width: w,
      depth: d,
      rotation,
      floorIndex,
    });
  };

  for (const room of rooms) {
    if (room.kind === 'living') {
      pushFitted(room, 'sofa', 'sofa', 0.28, 0.34, 0, 0.9, 0.9);
      pushFitted(room, 'mesa', 'mesa_jantar', 0.72, 0.72, 0, 0.85, 0.85);
    } else if (room.kind === 'bedroom') {
      pushFitted(room, 'cama', 'cama_casal', 0.5, 0.34, 0, 0.92, 0.88);
      if (room.width >= 3.0) {
        pushFitted(room, 'armario', 'guarda_roupa', 0.5, 0.84, 0, 0.9, 0.85);
      }
    } else if (room.kind === 'kitchen') {
      pushFitted(room, 'bancada', 'bancada_cozinha', 0.5, 0.22, 0, 0.95, 0.9);
    } else if (room.kind === 'bath') {
      pushFitted(room, 'wc', 'sanitario', 0.55, 0.28, 0, 0.8, 0.85);
    } else if (room.kind === 'office') {
      pushFitted(room, 'desk', 'mesa_escritorio', 0.5, 0.36, 0, 0.95, 0.9);
    } else if (room.kind === 'retail') {
      pushFitted(room, 'balcao', 'balcao_loja', 0.5, 0.74, 0, 0.92, 0.9);
    } else if (room.kind === 'dining') {
      pushFitted(room, 'mesa1', 'mesa_jantar', 0.3, 0.36, 0, 0.78, 0.85);
      pushFitted(room, 'mesa2', 'mesa_jantar', 0.7, 0.66, 0, 0.78, 0.85);
    } else if (room.kind === 'nave') {
      pushFitted(room, 'banco1', 'banco_igreja', 0.28, 0.3, 0, 0.85, 1);
      pushFitted(room, 'banco2', 'banco_igreja', 0.72, 0.3, 0, 0.85, 1);
      pushFitted(room, 'banco3', 'banco_igreja', 0.28, 0.68, 0, 0.85, 1);
      pushFitted(room, 'banco4', 'banco_igreja', 0.72, 0.68, 0, 0.85, 1);
    } else if (room.kind === 'altar') {
      pushFitted(room, 'altar', 'altar', 0.5, 0.45, 0, 1, 0.9);
    } else if (room.kind === 'annex') {
      pushFitted(room, 'cama', 'cama_solteiro', 0.32, 0.38, 0, 0.9, 0.9);
      pushFitted(room, 'bancada', 'bancada_cozinha', 0.74, 0.25, 0, 0.65, 0.85);
    }
  }

  return items;
}

export function generateModularFloorPlan(params: {
  archetype?: BuildingArchetype;
  buildingType?: BuildingType;
  architecturalStyle?: ArchitecturalStyle;
  layoutStrategy?: string;
  customExtras?: string;
  bathrooms?: number;
  includeCorridor?: boolean;
  wcDistribution?: WcDistributionMode;
  modules?: ProjectModule[];
  plotWidth: number;
  plotDepth: number;
  stories: number;
  hasPool?: boolean;
  title?: string;
}): FloorPlanSpec {
  const archetype: BuildingArchetype =
    params.archetype ??
    (params.buildingType === 'igreja'
      ? 'igreja'
      : params.buildingType === 'escritorio'
        ? 'escritorio'
        : params.buildingType === 'restaurante'
          ? 'restaurante'
          : params.buildingType === 'loja'
            ? 'casa_loja'
            : 'vivenda_t2');

  const buildingType: BuildingType = ARCHETYPE_TO_BUILDING_TYPE[archetype];
  const modules = new Set<ProjectModule>(params.modules ?? []);
  if (params.hasPool) modules.add('piscina');

  const w = clamp(Math.round(params.plotWidth * 10) / 10, 6, 60);
  const d = clamp(Math.round(params.plotDepth * 10) / 10, 8, 80);
  const stories = clamp(Math.round(params.stories || 1), 1, 10);

  // Realistic setback margins (smaller plots use tighter urban setbacks)
  const mx = round2(w <= 9 ? 0.6 : clamp(w * 0.08, 1.0, 2.0));
  const mzTop = round2(d <= 12 ? 1.0 : clamp(d * 0.1, 1.5, 3.0));
  const mzBottom = round2(d <= 12 ? 1.0 : clamp(d * 0.12, 1.5, 3.5));

  const innerW = round2(w - mx * 2);
  let availD = round2(d - mzTop - mzBottom);
  let curZ = mzTop;
  const rooms: RoomSpec[] = [];

  // Optional rear gourmet / leisure backyard zone
  if (modules.has('area_gourmet') && buildingType === 'casa' && availD >= 10) {
    const gourmetD = round2(clamp(availD * 0.2, 2.2, 3.4));
    const gourmetGap = 0.6;
    availD = round2(availD - gourmetD - gourmetGap);
    rooms.push({
      id: 'area_gourmet',
      name: 'Área Gourmet / Quintal',
      x: mx,
      z: round2(curZ + availD + gourmetGap),
      width: innerW,
      depth: gourmetD,
      kind: 'terrace',
      floorColor: '#E5DEC9',
    });
  }

  // Optional internal garden / patio lightwell band
  if (modules.has('patio_interno') && buildingType === 'casa' && availD >= 10) {
    const patioD = round2(clamp(availD * 0.16, 1.8, 2.8));
    const patioW = round2(clamp(innerW * 0.45, 2.5, innerW));
    rooms.push({
      id: 'patio_interno',
      name: 'Pátio / Jardim Interno',
      x: round2(mx + (innerW - patioW) / 2),
      z: round2(curZ + availD - patioD),
      width: patioW,
      depth: patioD,
      kind: 'terrace',
      floorColor: '#DDE7D5',
    });
    availD = round2(availD - patioD);
  }

  // Optional home office / laundry strip when requested on residential plots
  if ((modules.has('escritorio_casa') || modules.has('lavandaria')) && buildingType === 'casa' && availD >= 9.5) {
    const stripD = round2(clamp(availD * 0.16, 1.8, 2.8));
    const stripZ = round2(curZ + availD - stripD);
    if (modules.has('escritorio_casa') && modules.has('lavandaria') && innerW >= 5.6) {
      const offW = round2(innerW * 0.58);
      rooms.push(
        {
          id: 'escritorio_casa',
          name: 'Escritório / Estudo',
          x: mx,
          z: stripZ,
          width: offW,
          depth: stripD,
          kind: 'office',
          floorColor: '#E3EAEB',
        },
        {
          id: 'lavandaria_extra',
          name: 'Lavandaria',
          x: round2(mx + offW),
          z: stripZ,
          width: round2(innerW - offW),
          depth: stripD,
          kind: 'storage',
          floorColor: '#E9E6DE',
        },
      );
    } else if (modules.has('escritorio_casa')) {
      rooms.push({
        id: 'escritorio_casa',
        name: 'Escritório / Estudo',
        x: mx,
        z: stripZ,
        width: innerW,
        depth: stripD,
        kind: 'office',
        floorColor: '#E3EAEB',
      });
    } else {
      rooms.push({
        id: 'lavandaria_extra',
        name: 'Lavandaria',
        x: mx,
        z: stripZ,
        width: innerW,
        depth: stripD,
        kind: 'storage',
        floorColor: '#E9E6DE',
      });
    }
    availD = round2(availD - stripD);
  }

  // Optional rear backyard rental annex
  const wantAnnex = modules.has('anexo_alugar') || archetype === 'casa_anexo';
  let annexDepth = 0;
  if (wantAnnex && buildingType === 'casa') {
    annexDepth = round2(clamp(availD * 0.24, 2.8, 4.2));
    const courtyardGap = availD >= 11 ? 1.2 : 0.7;
    availD = round2(availD - annexDepth - courtyardGap);
    const annexZ = round2(curZ + availD + courtyardGap);
    const annexWcW = round2(clamp(innerW * 0.24, 1.3, 2.1));
    const annexMainW = round2(innerW - annexWcW);
    rooms.push(
      {
        id: 'anexo_studio',
        name: 'Anexo T0 (Alugar)',
        x: mx,
        z: annexZ,
        width: annexMainW,
        depth: annexDepth,
        kind: 'annex',
        floorColor: '#ECE4D6',
      },
      {
        id: 'anexo_wc',
        name: 'WC Anexo',
        x: round2(mx + annexMainW),
        z: annexZ,
        width: annexWcW,
        depth: annexDepth,
        kind: 'bath',
        floorColor: '#D6E2E3',
      },
    );
  }

  // Optional front street shop / pharmacy module
  const wantShop = modules.has('loja_anexa') || archetype === 'casa_loja';
  if (wantShop && buildingType === 'casa') {
    const shopD = round2(clamp(availD * 0.26, 2.8, 4.2));
    const shopW = round2(clamp(innerW * 0.56, 3.2, innerW - 2.6));
    const hallW = round2(innerW - shopW);
    rooms.push(
      {
        id: 'loja_frente',
        name: 'Lojinha / Farmácia',
        x: mx,
        z: curZ,
        width: shopW,
        depth: shopD,
        kind: 'retail',
        floorColor: '#EAE1D2',
      },
      {
        id: modules.has('garagem') ? 'garagem' : 'varanda_acesso',
        name: modules.has('garagem') ? 'Garagem' : 'Varanda Acesso',
        x: round2(mx + shopW),
        z: curZ,
        width: hallW,
        depth: shopD,
        kind: modules.has('garagem') ? 'garage' : 'terrace',
        floorColor: modules.has('garagem') ? '#E5E7E9' : '#E2D4C0',
      },
    );
    curZ = round2(curZ + shopD);
    availD = round2(availD - shopD);
  }

  // Non-residential archetypes
  if (archetype === 'igreja') {
    const altarD = round2(availD * 0.22);
    const naveD = round2(availD * 0.58);
    const foyerD = round2(availD - altarD - naveD);
    const sideW = round2(innerW * 0.24);
    const mainW = round2(innerW - sideW);
    rooms.push(
      { id: 'altar', name: 'Altar & Púlpito', x: mx, z: curZ, width: mainW, depth: altarD, kind: 'altar', floorColor: '#E8DFCF' },
      { id: 'sacristia', name: 'Sacristia', x: round2(mx + mainW), z: curZ, width: sideW, depth: altarD, kind: 'office', floorColor: '#E1DDD3' },
      { id: 'nave', name: 'Nave Principal', x: mx, z: round2(curZ + altarD), width: mainW, depth: naveD, kind: 'nave', floorColor: '#EFEAE0' },
      { id: 'apoio', name: 'Salas de Apoio', x: round2(mx + mainW), z: round2(curZ + altarD), width: sideW, depth: round2(naveD * 0.65), kind: 'office', floorColor: '#E4DFD4' },
      { id: 'wc', name: 'WC Fiéis', x: round2(mx + mainW), z: round2(curZ + altarD + naveD * 0.65), width: sideW, depth: round2(naveD * 0.35), kind: 'bath', floorColor: '#D6E2E3' },
      { id: 'recepcao', name: 'Átrio & Recepção', x: mx, z: round2(curZ + altarD + naveD), width: innerW, depth: foyerD, kind: 'terrace', floorColor: '#DED4C3' },
    );
  } else if (archetype === 'escritorio') {
    const frontD = round2(availD * 0.48);
    const backD = round2(availD - frontD);
    const leftW = round2(innerW * 0.56);
    const rightW = round2(innerW - leftW);
    const dirW = round2(innerW * 0.42);
    const copaW = round2(innerW * 0.34);
    const wcW = round2(innerW - dirW - copaW);
    rooms.push(
      { id: 'openspace', name: 'Open Space', x: mx, z: curZ, width: leftW, depth: frontD, kind: 'office', floorColor: '#E9ECEE' },
      { id: 'reunioes', name: 'Sala de Reuniões', x: round2(mx + leftW), z: curZ, width: rightW, depth: frontD, kind: 'office', floorColor: '#DFE7EA' },
      { id: 'diretoria', name: 'Diretoria', x: mx, z: round2(curZ + frontD), width: dirW, depth: backD, kind: 'office', floorColor: '#E5E2DC' },
      { id: 'copa', name: 'Recepção & Copa', x: round2(mx + dirW), z: round2(curZ + frontD), width: copaW, depth: backD, kind: 'kitchen', floorColor: '#E6E1D7' },
      { id: 'wc', name: 'WC Corporativo', x: round2(mx + dirW + copaW), z: round2(curZ + frontD), width: wcW, depth: backD, kind: 'bath', floorColor: '#D6E2E3' },
    );
  } else if (archetype === 'restaurante') {
    const salaoD = round2(availD * 0.58);
    const backD = round2(availD - salaoD);
    const mesasW = round2(innerW * 0.7);
    const barW = round2(innerW - mesasW);
    const cozW = round2(innerW * 0.56);
    const despW = round2(innerW * 0.24);
    const wcW = round2(innerW - cozW - despW);
    rooms.push(
      { id: 'salao', name: 'Salão de Mesas', x: mx, z: curZ, width: mesasW, depth: salaoD, kind: 'dining', floorColor: '#EFE6D8' },
      { id: 'bar', name: 'Balcão & Bar', x: round2(mx + mesasW), z: curZ, width: barW, depth: salaoD, kind: 'terrace', floorColor: '#E2D0B7' },
      { id: 'cozinha', name: 'Cozinha Industrial', x: mx, z: round2(curZ + salaoD), width: cozW, depth: backD, kind: 'kitchen', floorColor: '#DFE4E6' },
      { id: 'despensa', name: 'Despensa', x: round2(mx + cozW), z: round2(curZ + salaoD), width: despW, depth: backD, kind: 'storage', floorColor: '#E4E0D8' },
      { id: 'wc', name: 'WC Clientes', x: round2(mx + cozW + despW), z: round2(curZ + salaoD), width: wcW, depth: backD, kind: 'bath', floorColor: '#D6E2E3' },
    );
  } else {
    // Residential family layouts (inspired by user's vivenda-familiar-A3-OFICIAL.pdf)
    const addFrontBand =
      !wantShop && (modules.has('varanda') || modules.has('garagem') || archetype === 'vivenda_t2' || archetype === 'vivenda_t3' || archetype === 'vivenda_t4');

    if (addFrontBand && availD >= 8.5) {
      const bandD = round2(clamp(availD * 0.26, 2.4, 3.8));
      const hasVar = modules.has('varanda') || archetype !== 'casa_compacta';
      const hasGar = modules.has('garagem') || archetype === 'vivenda_t2' || archetype === 'vivenda_t3' || archetype === 'vivenda_t4';

      if (hasVar && hasGar && innerW >= 7.5) {
        const varW = round2(innerW * 0.55);
        const garW = round2(innerW - varW);
        rooms.push(
          { id: 'varanda', name: 'Varanda Frontal', x: mx, z: curZ, width: varW, depth: bandD, kind: 'terrace', floorColor: '#E6D9C7' },
          { id: 'garagem', name: 'Garagem', x: round2(mx + varW), z: curZ, width: garW, depth: bandD, kind: 'garage', floorColor: '#E7E9EB' },
        );
      } else if (hasGar) {
        rooms.push({ id: 'garagem', name: 'Garagem', x: mx, z: curZ, width: innerW, depth: bandD, kind: 'garage', floorColor: '#E7E9EB' });
      } else {
        rooms.push({ id: 'varanda', name: 'Varanda Frontal', x: mx, z: curZ, width: innerW, depth: bandD, kind: 'terrace', floorColor: '#E6D9C7' });
      }
      curZ = round2(curZ + bandD);
      availD = round2(availD - bandD);
    }

    // Parse optional bathroom count & corridor preferences (explicit controls or free-text extras)
    const extrasNorm = (params.customExtras ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    let desiredBathrooms: number | undefined =
      typeof params.bathrooms === 'number' && Number.isFinite(params.bathrooms)
        ? clamp(Math.round(params.bathrooms), 1, 4)
        : undefined;
    if (desiredBathrooms === undefined && extrasNorm) {
      const numMatch = extrasNorm.match(/\b([1-4])\s*(?:casas?\s*de\s*banho|wcs?|banheiros?|banhos?)\b/);
      if (numMatch) {
        desiredBathrooms = clamp(Number.parseInt(numMatch[1], 10), 1, 4);
      } else if (/\b(?:uma)\s*(?:casa\s*de\s*banho|wc|banheiro)\b/.test(extrasNorm)) {
        desiredBathrooms = 1;
      } else if (/\b(?:duas|dois)\s*(?:casas?\s*de\s*banho|wcs?|banheiros?)\b/.test(extrasNorm)) {
        desiredBathrooms = 2;
      } else if (/\b(?:tres)\s*(?:casas?\s*de\s*banho|wcs?|banheiros?)\b/.test(extrasNorm)) {
        desiredBathrooms = 3;
      } else if (/\b(?:quatro)\s*(?:casas?\s*de\s*banho|wcs?|banheiros?)\b/.test(extrasNorm)) {
        desiredBathrooms = 4;
      }
    }

    let wantCorridor: boolean | undefined = params.includeCorridor;
    if (wantCorridor === undefined && extrasNorm) {
      if (/\bsem\s+corredor\b/.test(extrasNorm)) wantCorridor = false;
      else if (/\b(?:com\s+)?corredor\b/.test(extrasNorm)) wantCorridor = true;
    }

    const wcDist: WcDistributionMode = params.wcDistribution ?? 'auto';
    const isSocialOnly = wcDist === 'social_only';
    const wantsExtraSuites = wcDist === 'all_suites';

    // Core house: left social wing (Sala + Cozinha + Marquise) | optional central corridor | right private wing (Quartos + WCs)
    const isCompact =
      wantCorridor === true
        ? innerW < 5.2
        : archetype === 'casa_compacta' || innerW < 7.2;

    if (isCompact) {
      const socialD = round2(availD * 0.48);
      const privD = round2(availD - socialD);
      const salaW = round2(innerW * 0.6);
      const cozW = round2(innerW - salaW);
      rooms.push(
        { id: 'sala', name: 'Sala Estar & Jantar', x: mx, z: curZ, width: salaW, depth: socialD, kind: 'living', floorColor: '#F3EEE4' },
        { id: 'cozinha', name: 'Cozinha Americana', x: round2(mx + salaW), z: curZ, width: cozW, depth: socialD, kind: 'kitchen', floorColor: '#E9E5DC' },
      );

      // Realistic bathroom sizing (width 1.35–1.85m, depth 1.65–2.35m) — never oversized!
      const wcW = round2(clamp(innerW * 0.24, 1.35, 1.85));
      const wcRealD = round2(clamp(privD * 0.54, 1.65, 2.35));
      const remD = round2(Math.max(0, privD - wcRealD));

      if (innerW < 6.0) {
        // True T0 / T1 narrow lot: 1 spacious bedroom + compact public WC Social + Hall/Closet (no crushed 1.6m sliver bedroom!)
        const q1W = round2(innerW - wcW);
        rooms.push(
          { id: 'quarto1', name: 'Quarto Principal', x: mx, z: round2(curZ + socialD), width: q1W, depth: privD, kind: 'bedroom', floorColor: '#EFE7D4' },
          { id: 'wc_social', name: 'WC Social', x: round2(mx + q1W), z: round2(curZ + socialD), width: wcW, depth: wcRealD, kind: 'bath', floorColor: '#D6E2E3' },
        );
        if (remD >= 0.9) {
          if ((desiredBathrooms ?? 1) >= 2 && !isSocialOnly) {
            rooms.push({
              id: 'wc_suite',
              name: 'WC Suíte',
              x: round2(mx + q1W),
              z: round2(curZ + socialD + wcRealD),
              width: wcW,
              depth: remD,
              kind: 'bath',
              floorColor: '#D6E2E3',
            });
          } else {
            rooms.push({
              id: 'hall_compacto',
              name: 'Hall / Closet',
              x: round2(mx + q1W),
              z: round2(curZ + socialD + wcRealD),
              width: wcW,
              depth: remD,
              kind: 'closet',
              floorColor: '#EFE9DD',
            });
          }
        }
      } else {
        // Compact 2-bedroom layout with realistic WC Social between rooms (or WC Social + WC Suíte touching Suíte Master)
        const q1W = round2((innerW - wcW) * 0.54);
        const q2W = round2(innerW - q1W - wcW);
        const wcCount = desiredBathrooms ?? (wantsExtraSuites ? 2 : 1);
        rooms.push(
          { id: 'quarto1', name: wcCount >= 2 && !isSocialOnly ? 'Suíte Casal' : 'Quarto Casal', x: mx, z: round2(curZ + socialD), width: q1W, depth: privD, kind: 'bedroom', floorColor: '#EFE7D4' },
          { id: 'wc_social', name: 'WC Social', x: round2(mx + q1W), z: round2(curZ + socialD), width: wcW, depth: wcRealD, kind: 'bath', floorColor: '#D6E2E3' },
        );
        if (remD >= 0.85) {
          if (wcCount >= 2 && !isSocialOnly) {
            rooms.push({
              id: 'wc_suite',
              name: 'WC Suíte',
              x: round2(mx + q1W),
              z: round2(curZ + socialD + wcRealD),
              width: wcW,
              depth: remD,
              kind: 'bath',
              floorColor: '#D6E2E3',
            });
          } else {
            rooms.push({
              id: 'hall_compacto',
              name: 'Circulação / Hall',
              x: round2(mx + q1W),
              z: round2(curZ + socialD + wcRealD),
              width: wcW,
              depth: remD,
              kind: 'corridor',
              floorColor: '#F7F5F0',
            });
          }
        }
        rooms.push(
          { id: 'quarto2', name: 'Quarto 2', x: round2(mx + q1W + wcW), z: round2(curZ + socialD), width: q2W, depth: privD, kind: 'bedroom', floorColor: '#EFE7D4' },
        );
      }
    } else {
      const hasCentralCorridor = wantCorridor !== false;
      const corrW = hasCentralCorridor ? round2(clamp(innerW * 0.13, 1.15, 1.5)) : 0;
      const leftW = round2((innerW - corrW) * 0.5);
      const rightW = round2(innerW - corrW - leftW);
      const rightX = round2(mx + leftW + corrW);

      // Left wing: Sala (top 54%), Cozinha (mid 30%), Marquise / Lavandaria (bottom 16%)
      const salaD = round2(availD * 0.53);
      const cozD = round2(availD * 0.31);
      const lavD = round2(availD - salaD - cozD);

      rooms.push(
        { id: 'sala', name: 'Sala de Estar & Jantar', x: mx, z: curZ, width: leftW, depth: salaD, kind: 'living', floorColor: '#F4F0E7' },
        { id: 'cozinha', name: 'Cozinha Americana', x: mx, z: round2(curZ + salaD), width: leftW, depth: cozD, kind: 'kitchen', floorColor: '#ECE8DF' },
        { id: 'lavandaria', name: 'Marquise / Lavandaria', x: mx, z: round2(curZ + salaD + cozD), width: leftW, depth: lavD, kind: 'terrace', floorColor: '#E5DFD3' },
      );

      // Center wing: WC Social (público — accessible to everyone from the hall/corridor!) + Corredor
      const targetWcs =
        desiredBathrooms ??
        (isSocialOnly ? 1 : wantsExtraSuites ? 4 : archetype === 'vivenda_t4' ? 3 : 2);
      const includeCenterWc = hasCentralCorridor && targetWcs >= 1;
      if (hasCentralCorridor) {
        if (includeCenterWc) {
          // Compact realistic WC Social (width = corrW 1.25–1.50m, depth = 1.65–2.25m => ~2.2–3.4 m²)
          const wcTopD = round2(clamp(availD * 0.18, 1.65, 2.25));
          rooms.push(
            { id: 'wc_social', name: 'WC Social', x: round2(mx + leftW), z: curZ, width: corrW, depth: wcTopD, kind: 'bath', floorColor: '#D6E2E3' },
            { id: 'corredor', name: 'Corredor', x: round2(mx + leftW), z: round2(curZ + wcTopD), width: corrW, depth: round2(availD - wcTopD), kind: 'corridor', floorColor: '#F7F5F0' },
          );
        } else {
          rooms.push(
            { id: 'corredor', name: 'Corredor', x: round2(mx + leftW), z: curZ, width: corrW, depth: availD, kind: 'corridor', floorColor: '#F7F5F0' },
          );
        }
      }

      // Remaining bathrooms to place in right private wing (ALWAYS respecting realistic size & Suite Master adjacency!)
      const rightWingWcsNeeded = Math.max(includeCenterWc ? 0 : 1, targetWcs - (includeCenterWc ? 1 : 0));
      // Realistic architectural bath dimensions: width 1.5–2.3m, depth 1.65–2.4m (approx 3.0–5.5 m² max!)
      const realisticWcD = round2(clamp(availD * 0.16, 1.65, 2.3));
      const realisticWcW = round2(clamp(rightW * 0.42, 1.5, 2.25));

      if (archetype === 'vivenda_t4') {
        // 3 clear rows: Row 1 (Quarto 1 + Quarto 2), Row 2 (Quarto 3 + optional WC Apoio/Suíte 2), Row 3 (Suíte Master with attached WC Suíte Master!)
        const row1D = round2(availD * 0.31);
        const row2D = round2(availD * 0.31);
        const suiteRowD = round2(availD - row1D - row2D);
        const halfW = round2(rightW / 2);

        rooms.push(
          { id: 'quarto1', name: 'Quarto 1', x: rightX, z: curZ, width: halfW, depth: row1D, kind: 'bedroom', floorColor: '#F0E9D8' },
          { id: 'quarto2', name: 'Quarto 2', x: round2(rightX + halfW), z: curZ, width: round2(rightW - halfW), depth: row1D, kind: 'bedroom', floorColor: '#F0E9D8' },
        );

        if (rightWingWcsNeeded === 0) {
          // 1 WC total (already placed as WC Social in center corridor)
          rooms.push(
            { id: 'quarto3', name: 'Quarto 3', x: rightX, z: round2(curZ + row1D), width: rightW, depth: row2D, kind: 'bedroom', floorColor: '#F0E9D8' },
            { id: 'suite', name: 'Quarto Casal', x: rightX, z: round2(curZ + row1D + row2D), width: rightW, depth: suiteRowD, kind: 'bedroom', floorColor: '#EFE4CC' },
          );
        } else if (rightWingWcsNeeded === 1) {
          // If no center WC -> place WC Social accessible from corridor; else place WC Suíte Master DIRECTLY ATTACHED to Suíte Master!
          if (!includeCenterWc || isSocialOnly) {
            const wcW = round2(clamp(rightW * 0.36, 1.5, 2.2));
            const wcD = round2(clamp(row2D * 0.72, 1.65, 2.3));
            rooms.push(
              { id: 'wc_social', name: 'WC Social', x: rightX, z: round2(curZ + row1D), width: wcW, depth: wcD, kind: 'bath', floorColor: '#D6E2E3' },
              { id: 'quarto3', name: 'Quarto 3', x: round2(rightX + wcW), z: round2(curZ + row1D), width: round2(rightW - wcW), depth: row2D, kind: 'bedroom', floorColor: '#F0E9D8' },
            );
            if (row2D - wcD >= 0.65) {
              rooms.push({ id: 'hall_q3', name: 'Acesso', x: rightX, z: round2(curZ + row1D + wcD), width: wcW, depth: round2(row2D - wcD), kind: 'corridor', floorColor: '#F7F5F0' });
            }
            rooms.push(
              { id: 'suite', name: 'Quarto Casal', x: rightX, z: round2(curZ + row1D + row2D), width: rightW, depth: suiteRowD, kind: 'bedroom', floorColor: '#EFE4CC' },
            );
          } else {
            // WC Social is in corridor -> WC Suíte Master is INSIDE/ATTACHED to Suíte Master (Row 3)!
            const suiteBedW = round2(rightW - realisticWcW);
            const suiteWcD = round2(clamp(suiteRowD * 0.62, 1.7, 2.35));
            rooms.push(
              { id: 'quarto3', name: 'Quarto 3', x: rightX, z: round2(curZ + row1D), width: rightW, depth: row2D, kind: 'bedroom', floorColor: '#F0E9D8' },
              { id: 'suite', name: 'Suíte Master', x: rightX, z: round2(curZ + row1D + row2D), width: suiteBedW, depth: suiteRowD, kind: 'bedroom', floorColor: '#EFE4CC' },
              { id: 'wc_suite', name: 'WC Suíte Master', x: round2(rightX + suiteBedW), z: round2(curZ + row1D + row2D), width: realisticWcW, depth: suiteWcD, kind: 'bath', floorColor: '#D6E2E3' },
            );
            if (suiteRowD - suiteWcD >= 0.7) {
              rooms.push({ id: 'closet', name: 'Closet Master', x: round2(rightX + suiteBedW), z: round2(curZ + row1D + row2D + suiteWcD), width: realisticWcW, depth: round2(suiteRowD - suiteWcD), kind: 'closet', floorColor: '#EFE9DD' });
            }
          }
        } else if (rightWingWcsNeeded === 2) {
          // 3 WCs total: WC Social (corridor) + WC Quarto 3 / Apoio (Row 2, compact!) + WC Suíte Master (attached to Suíte Master in Row 3!)
          const wc2W = round2(clamp(rightW * 0.36, 1.5, 2.15));
          const wc2D = round2(clamp(row2D * 0.72, 1.65, 2.25));
          const suiteBedW = round2(rightW - realisticWcW);
          const suiteWcD = round2(clamp(suiteRowD * 0.62, 1.7, 2.35));
          rooms.push(
            { id: 'quarto3', name: 'Quarto 3', x: rightX, z: round2(curZ + row1D), width: round2(rightW - wc2W), depth: row2D, kind: 'bedroom', floorColor: '#F0E9D8' },
            { id: 'wc_apoio', name: wantsExtraSuites ? 'WC Quarto 3' : 'WC Apoio', x: round2(rightX + rightW - wc2W), z: round2(curZ + row1D), width: wc2W, depth: wc2D, kind: 'bath', floorColor: '#D6E2E3' },
          );
          if (row2D - wc2D >= 0.65) {
            rooms.push({ id: 'closet_q3', name: 'Roupeiro', x: round2(rightX + rightW - wc2W), z: round2(curZ + row1D + wc2D), width: wc2W, depth: round2(row2D - wc2D), kind: 'closet', floorColor: '#EFE9DD' });
          }
          rooms.push(
            { id: 'suite', name: 'Suíte Master', x: rightX, z: round2(curZ + row1D + row2D), width: suiteBedW, depth: suiteRowD, kind: 'bedroom', floorColor: '#EFE4CC' },
            { id: 'wc_suite', name: 'WC Suíte Master', x: round2(rightX + suiteBedW), z: round2(curZ + row1D + row2D), width: realisticWcW, depth: suiteWcD, kind: 'bath', floorColor: '#D6E2E3' },
          );
          if (suiteRowD - suiteWcD >= 0.7) {
            rooms.push({ id: 'closet', name: 'Closet Master', x: round2(rightX + suiteBedW), z: round2(curZ + row1D + row2D + suiteWcD), width: realisticWcW, depth: round2(suiteRowD - suiteWcD), kind: 'closet', floorColor: '#EFE9DD' });
          }
        } else {
          // 4 WCs total: WC Social (corridor) + WC Quarto 2 (top-right compact) + WC Quarto 3 (mid-right compact) + WC Suíte Master (attached to Suíte Master!)
          const wc2W = round2(clamp(rightW * 0.36, 1.5, 2.1));
          const wcHalfD = round2(clamp(row2D / 2, 1.45, 2.0));
          const suiteBedW = round2(rightW - realisticWcW);
          const suiteWcD = round2(clamp(suiteRowD * 0.62, 1.7, 2.35));
          rooms.push(
            { id: 'quarto3', name: 'Suíte 3', x: rightX, z: round2(curZ + row1D), width: round2(rightW - wc2W), depth: row2D, kind: 'bedroom', floorColor: '#F0E9D8' },
            { id: 'wc_apoio', name: 'WC Suíte 2', x: round2(rightX + rightW - wc2W), z: round2(curZ + row1D), width: wc2W, depth: wcHalfD, kind: 'bath', floorColor: '#D6E2E3' },
            { id: 'wc_suite2', name: 'WC Suíte 3', x: round2(rightX + rightW - wc2W), z: round2(curZ + row1D + wcHalfD), width: wc2W, depth: round2(row2D - wcHalfD), kind: 'bath', floorColor: '#D6E2E3' },
            { id: 'suite', name: 'Suíte Master', x: rightX, z: round2(curZ + row1D + row2D), width: suiteBedW, depth: suiteRowD, kind: 'bedroom', floorColor: '#EFE4CC' },
            { id: 'wc_suite', name: 'WC Suíte Master', x: round2(rightX + suiteBedW), z: round2(curZ + row1D + row2D), width: realisticWcW, depth: suiteWcD, kind: 'bath', floorColor: '#D6E2E3' },
          );
          if (suiteRowD - suiteWcD >= 0.7) {
            rooms.push({ id: 'closet', name: 'Closet Master', x: round2(rightX + suiteBedW), z: round2(curZ + row1D + row2D + suiteWcD), width: realisticWcW, depth: round2(suiteRowD - suiteWcD), kind: 'closet', floorColor: '#EFE9DD' });
          }
        }
      } else if (archetype === 'vivenda_t3') {
        // Right wing T3: Quarto 1 -> Quarto 2 -> Compact service/bath band (capped at realistic 1.7–2.25m!) -> Suíte Master (touching WC Suíte Master!)
        const wcBandD = rightWingWcsNeeded === 0 ? 0 : realisticWcD;
        const usableBedD = round2(availD - wcBandD);
        const q1D = round2(usableBedD * 0.31);
        const q2D = round2(usableBedD * 0.31);
        const suiteD = round2(usableBedD - q1D - q2D);

        rooms.push(
          { id: 'quarto1', name: 'Quarto 1', x: rightX, z: curZ, width: rightW, depth: q1D, kind: 'bedroom', floorColor: '#F0E9D8' },
          { id: 'quarto2', name: 'Quarto 2', x: rightX, z: round2(curZ + q1D), width: rightW, depth: q2D, kind: 'bedroom', floorColor: '#F0E9D8' },
        );

        const bandZ = round2(curZ + q1D + q2D);
        if (rightWingWcsNeeded === 1) {
          // Single WC in right wing: if no center WC -> WC Social on corridor side; otherwise Closet + WC Suíte Master directly above Suíte Master!
          const wcW = realisticWcW;
          const closetW = round2(rightW - wcW);
          if (!includeCenterWc || isSocialOnly) {
            rooms.push(
              { id: 'wc_social', name: 'WC Social', x: rightX, z: bandZ, width: wcW, depth: wcBandD, kind: 'bath', floorColor: '#D6E2E3' },
              { id: 'closet', name: 'Closet / Roupeiro', x: round2(rightX + wcW), z: bandZ, width: closetW, depth: wcBandD, kind: 'closet', floorColor: '#EFE9DD' },
            );
          } else {
            rooms.push(
              { id: 'closet', name: 'Closet Master', x: rightX, z: bandZ, width: closetW, depth: wcBandD, kind: 'closet', floorColor: '#EFE9DD' },
              { id: 'wc_suite', name: 'WC Suíte Master', x: round2(rightX + closetW), z: bandZ, width: wcW, depth: wcBandD, kind: 'bath', floorColor: '#D6E2E3' },
            );
          }
        } else if (rightWingWcsNeeded === 2) {
          // 3 WCs total: WC Social (corridor) + WC Quarto 2/Apoio (left) + WC Suíte Master (right, directly touching Suíte Master!)
          const wc1W = round2(clamp(rightW * 0.45, 1.45, 2.15));
          const wc2W = round2(clamp(rightW * 0.45, 1.45, 2.15));
          const midClosetW = round2(Math.max(0, rightW - wc1W - wc2W));
          rooms.push(
            { id: 'wc_apoio', name: wantsExtraSuites ? 'WC Quarto 2' : 'WC Apoio', x: rightX, z: bandZ, width: wc1W, depth: wcBandD, kind: 'bath', floorColor: '#D6E2E3' },
          );
          if (midClosetW >= 0.9) {
            rooms.push(
              { id: 'closet', name: 'Closet', x: round2(rightX + wc1W), z: bandZ, width: midClosetW, depth: wcBandD, kind: 'closet', floorColor: '#EFE9DD' },
              { id: 'wc_suite', name: 'WC Suíte Master', x: round2(rightX + wc1W + midClosetW), z: bandZ, width: wc2W, depth: wcBandD, kind: 'bath', floorColor: '#D6E2E3' },
            );
          } else {
            rooms.push(
              { id: 'wc_suite', name: 'WC Suíte Master', x: round2(rightX + wc1W), z: bandZ, width: round2(rightW - wc1W), depth: wcBandD, kind: 'bath', floorColor: '#D6E2E3' },
            );
          }
        } else if (rightWingWcsNeeded >= 3) {
          // 4 WCs total: WC Social (corridor) + WC Quarto 1 + WC Quarto 2 + WC Suíte Master (all capped realistically!)
          const thirdW = round2(rightW / 3);
          rooms.push(
            { id: 'wc_apoio', name: 'WC Quarto 1', x: rightX, z: bandZ, width: thirdW, depth: wcBandD, kind: 'bath', floorColor: '#D6E2E3' },
            { id: 'wc_suite2', name: 'WC Quarto 2', x: round2(rightX + thirdW), z: bandZ, width: thirdW, depth: wcBandD, kind: 'bath', floorColor: '#D6E2E3' },
            { id: 'wc_suite', name: 'WC Suíte Master', x: round2(rightX + thirdW * 2), z: bandZ, width: round2(rightW - thirdW * 2), depth: wcBandD, kind: 'bath', floorColor: '#D6E2E3' },
          );
        }

        rooms.push(
          { id: 'suite', name: isSocialOnly ? 'Quarto Casal' : 'Suíte Master', x: rightX, z: round2(bandZ + wcBandD), width: rightW, depth: suiteD, kind: 'bedroom', floorColor: '#EFE4CC' },
        );
      } else {
        // Vivenda T2: Quarto 1 + Compact Realistic Bath/Closet Band + Suíte Master (WC Suíte ALWAYS touches Suíte Master, NEVER full-width ballroom!)
        const wcBandD = rightWingWcsNeeded === 0 ? 0 : realisticWcD;
        const extraBandD = rightWingWcsNeeded >= 2 ? round2(clamp(availD * 0.15, 1.55, 2.05)) : 0;
        const usableBedD = round2(availD - wcBandD - extraBandD);
        const q1D = round2(usableBedD * 0.46);
        const suiteD = round2(usableBedD - q1D);

        rooms.push(
          { id: 'quarto1', name: 'Quarto 1', x: rightX, z: curZ, width: rightW, depth: q1D, kind: 'bedroom', floorColor: '#F2ECE0' },
        );

        let bandZ = round2(curZ + q1D);
        if (rightWingWcsNeeded === 1) {
          // 2 WCs total (WC Social in corridor + WC Suíte Master beside Closet, directly touching Suíte Master!)
          const wcW = realisticWcW;
          const closetW = round2(rightW - wcW);
          if (!includeCenterWc || isSocialOnly) {
            rooms.push(
              { id: 'wc_social', name: 'WC Social', x: rightX, z: bandZ, width: wcW, depth: wcBandD, kind: 'bath', floorColor: '#DCE6E8' },
              { id: 'closet', name: 'Closet / Roupeiro', x: round2(rightX + wcW), z: bandZ, width: closetW, depth: wcBandD, kind: 'closet', floorColor: '#EFE9DD' },
            );
          } else {
            rooms.push(
              { id: 'closet', name: 'Closet Suíte Master', x: rightX, z: bandZ, width: closetW, depth: wcBandD, kind: 'closet', floorColor: '#EFE9DD' },
              { id: 'wc_suite', name: 'WC Suíte Master', x: round2(rightX + closetW), z: bandZ, width: wcW, depth: wcBandD, kind: 'bath', floorColor: '#DCE6E8' },
            );
          }
          bandZ = round2(bandZ + wcBandD);
        } else if (rightWingWcsNeeded === 2) {
          // 3 WCs total: WC Social (corridor) + WC Quarto 1 (compact, next to Quarto 1 + Roupeiro) + WC Suíte Master (next to Closet, touching Suíte Master!)
          const wcW = realisticWcW;
          const otherW = round2(rightW - wcW);
          rooms.push(
            { id: 'wc_apoio', name: wantsExtraSuites ? 'WC Quarto 1' : 'WC Apoio', x: rightX, z: bandZ, width: wcW, depth: extraBandD, kind: 'bath', floorColor: '#DCE6E8' },
            { id: 'roupeiro_q1', name: 'Roupeiro / Hall', x: round2(rightX + wcW), z: bandZ, width: otherW, depth: extraBandD, kind: 'closet', floorColor: '#EFE9DD' },
          );
          bandZ = round2(bandZ + extraBandD);
          rooms.push(
            { id: 'closet', name: 'Closet Suíte Master', x: rightX, z: bandZ, width: otherW, depth: wcBandD, kind: 'closet', floorColor: '#EFE9DD' },
            { id: 'wc_suite', name: 'WC Suíte Master', x: round2(rightX + otherW), z: bandZ, width: wcW, depth: wcBandD, kind: 'bath', floorColor: '#DCE6E8' },
          );
          bandZ = round2(bandZ + wcBandD);
        } else if (rightWingWcsNeeded >= 3) {
          // 4 WCs total: WC Social (corridor) + WC Apoio + WC Quarto 1 + WC Suíte Master (touching Suíte Master!)
          const halfW = round2(rightW / 2);
          const wcW = realisticWcW;
          const closetW = round2(rightW - wcW);
          rooms.push(
            { id: 'wc_apoio', name: 'WC Apoio', x: rightX, z: bandZ, width: halfW, depth: extraBandD, kind: 'bath', floorColor: '#DCE6E8' },
            { id: 'wc_suite2', name: 'WC Quarto 1', x: round2(rightX + halfW), z: bandZ, width: round2(rightW - halfW), depth: extraBandD, kind: 'bath', floorColor: '#DCE6E8' },
          );
          bandZ = round2(bandZ + extraBandD);
          rooms.push(
            { id: 'closet', name: 'Closet Suíte Master', x: rightX, z: bandZ, width: closetW, depth: wcBandD, kind: 'closet', floorColor: '#EFE9DD' },
            { id: 'wc_suite', name: 'WC Suíte Master', x: round2(rightX + closetW), z: bandZ, width: wcW, depth: wcBandD, kind: 'bath', floorColor: '#DCE6E8' },
          );
          bandZ = round2(bandZ + wcBandD);
        }

        rooms.push(
          { id: 'suite', name: isSocialOnly ? 'Quarto Casal' : 'Suíte Master', x: rightX, z: bandZ, width: rightW, depth: suiteD, kind: 'bedroom', floorColor: '#EFE4CC' },
        );
      }
    }
  }

  const normalizedModules = Array.from(modules);
  const moduleSummary =
    normalizedModules.length > 0
      ? ` + ${normalizedModules.map((m) => MODULE_LABELS[m]).join(', ')}`
      : '';

  const architecturalStyle: ArchitecturalStyle =
    params.architecturalStyle && params.architecturalStyle in ARCHITECTURAL_STYLE_LABELS
      ? params.architecturalStyle
      : 'livre';
  const styleSuffix =
    architecturalStyle !== 'livre' ? ` · ${ARCHITECTURAL_STYLE_LABELS[architecturalStyle]}` : '';

  if (architecturalStyle === 'dubai' && buildingType === 'casa') {
    for (const room of rooms) {
      if (room.kind === 'living' && /sala/i.test(room.name)) {
        room.name = 'Majlis / Sala';
        room.floorColor = '#F3EAD8';
      } else if (room.kind === 'bedroom') {
        room.floorColor = '#F4ECDE';
      } else if (room.kind === 'terrace') {
        room.floorColor = '#E7DAC2';
      }
    }
  }

  const spec: FloorPlanSpec = {
    id: `${archetype}-${w}x${d}-${stories}p`,
    title: params.title?.trim() || `${ARCHETYPE_LABELS[archetype]} ${w}×${d}m`,
    subtitle: `${getStoryLabel(stories)}${styleSuffix}${moduleSummary}`,
    buildingType,
    archetype,
    architecturalStyle,
    layoutStrategy: params.layoutStrategy?.trim() || undefined,
    customExtras: params.customExtras?.trim() || undefined,
    bathrooms: params.bathrooms,
    includeCorridor: params.includeCorridor,
    wcDistribution: params.wcDistribution,
    modules: normalizedModules,
    plotWidth: w,
    plotDepth: d,
    wallHeight: buildingType === 'igreja' ? 4.0 : buildingType === 'escritorio' ? 3.2 : 3.0,
    wallThicknessExt: WALL_EXT_DEFAULT,
    wallThicknessInt: WALL_INT_DEFAULT,
    stories,
    hasPool: modules.has('piscina'),
    hasPergola: buildingType === 'casa' || buildingType === 'restaurante',
    wallColor:
      buildingType === 'igreja'
        ? '#F3F0EA'
        : ARCHITECTURAL_STYLE_PALETTES[architecturalStyle].wallColor,
    roofColor:
      buildingType === 'igreja'
        ? '#3B2F2A'
        : ARCHITECTURAL_STYLE_PALETTES[architecturalStyle].roofColor,
    accentColor:
      buildingType === 'igreja'
        ? '#9A5A16'
        : ARCHITECTURAL_STYLE_PALETTES[architecturalStyle].accentColor,
    memorial: `Estudo preliminar arquitetônico para lote de ${w.toFixed(2)}m × ${d.toFixed(2)}m (${getStoryLabel(stories)})${styleSuffix}${moduleSummary}. Paredes externas 20 cm, internas 15 cm, pé-direito livre de ${(buildingType === 'igreja' ? 4.0 : 3.0).toFixed(2)} m.`,
    rooms,
  };

  spec.openings = generateDefaultOpenings(rooms, 0);
  spec.furniture = generateDefaultFurniture(rooms, 0);
  return spec;
}

/** Backwards-compatible wrapper */
export function generateCustomFloorPlan(params: {
  buildingType: BuildingType;
  plotWidth: number;
  plotDepth: number;
  stories: number;
  hasPool?: boolean;
  title?: string;
}): FloorPlanSpec {
  const map: Record<BuildingType, BuildingArchetype> = {
    casa: 'vivenda_t2',
    igreja: 'igreja',
    escritorio: 'escritorio',
    loja: 'casa_loja',
    restaurante: 'restaurante',
  };
  return generateModularFloorPlan({
    archetype: map[params.buildingType],
    buildingType: params.buildingType,
    plotWidth: params.plotWidth,
    plotDepth: params.plotDepth,
    stories: params.stories,
    hasPool: params.hasPool,
    title: params.title,
  });
}

const isHexColor = (val: unknown): val is string =>
  typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim());

export function normalizeFloorPlanSpec(
  raw: Partial<FloorPlanSpec> & { rooms?: Partial<RoomSpec>[] },
  fallback?: {
    title?: string;
    buildingType?: BuildingType;
    archetype?: BuildingArchetype;
    architecturalStyle?: ArchitecturalStyle;
    layoutStrategy?: string;
    customExtras?: string;
    modules?: ProjectModule[];
    plotWidth?: number;
    plotDepth?: number;
    stories?: number;
  },
): FloorPlanSpec {
  const plotWidth = clamp(
    round2(Number(raw.plotWidth ?? fallback?.plotWidth ?? 15) || 15),
    6,
    60,
  );
  const plotDepth = clamp(
    round2(Number(raw.plotDepth ?? fallback?.plotDepth ?? 20) || 20),
    8,
    80,
  );
  const rawStories = Number(raw.stories ?? fallback?.stories ?? 1) || 1;
  const stories = clamp(Math.round(rawStories), 1, 10);

  const buildingType: BuildingType =
    raw.buildingType && raw.buildingType in BUILDING_TYPE_LABELS
      ? raw.buildingType
      : fallback?.buildingType && fallback.buildingType in BUILDING_TYPE_LABELS
        ? fallback.buildingType
        : 'casa';

  const archetype = raw.archetype ?? fallback?.archetype;
  const modules = Array.isArray(raw.modules) ? raw.modules : fallback?.modules ?? [];
  const architecturalStyle: ArchitecturalStyle =
    raw.architecturalStyle && raw.architecturalStyle in ARCHITECTURAL_STYLE_LABELS
      ? raw.architecturalStyle
      : fallback?.architecturalStyle && fallback.architecturalStyle in ARCHITECTURAL_STYLE_LABELS
        ? fallback.architecturalStyle
        : 'livre';
  const layoutStrategy =
    typeof raw.layoutStrategy === 'string' && raw.layoutStrategy.trim()
      ? raw.layoutStrategy.trim().slice(0, 60)
      : fallback?.layoutStrategy?.trim().slice(0, 60) || undefined;
  const customExtras =
    typeof raw.customExtras === 'string' && raw.customExtras.trim()
      ? raw.customExtras.trim().slice(0, 280)
      : fallback?.customExtras?.trim().slice(0, 280) || undefined;
  const preferredTitle =
    fallback?.title?.trim() ||
    (typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : '');

  const sanitizedRooms: RoomSpec[] = Array.isArray(raw.rooms)
    ? raw.rooms
        .slice(0, 14)
        .map((r, idx): RoomSpec | null => {
          const rw = Number(r.width);
          const rd = Number(r.depth);
          const rx = Number(r.x);
          const rz = Number(r.z);
          if (!Number.isFinite(rw) || !Number.isFinite(rd) || rw <= 0.4 || rd <= 0.4) return null;
          const clampedW = round2(clamp(rw, 0.8, plotWidth - 0.8));
          const clampedD = round2(clamp(rd, 0.8, plotDepth - 0.8));
          const clampedX = round2(
            clamp(Number.isFinite(rx) ? rx : 0.8, 0.3, Math.max(0.3, plotWidth - clampedW - 0.3)),
          );
          const clampedZ = round2(
            clamp(Number.isFinite(rz) ? rz : 0.8, 0.3, Math.max(0.3, plotDepth - clampedD - 0.3)),
          );
          const kind: RoomKind = VALID_ROOM_KINDS.has(r.kind as RoomKind)
            ? (r.kind as RoomKind)
            : 'living';
          return {
            id:
              typeof r.id === 'string' && r.id.trim()
                ? r.id.trim().replaceAll(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40)
                : `room_${idx + 1}`,
            name:
              typeof r.name === 'string' && r.name.trim()
                ? r.name.trim().slice(0, 42)
                : `Ambiente ${idx + 1}`,
            x: clampedX,
            z: clampedZ,
            width: clampedW,
            depth: clampedD,
            kind,
            floorColor: isHexColor(r.floorColor) ? r.floorColor : '#F2ECE0',
          };
        })
        .filter((x): x is RoomSpec => x !== null)
    : [];

  if (sanitizedRooms.length < 2) {
    return generateModularFloorPlan({
      archetype,
      buildingType,
      architecturalStyle,
      layoutStrategy,
      customExtras,
      modules,
      plotWidth,
      plotDepth,
      stories,
      hasPool: Boolean(raw.hasPool),
      title: preferredTitle || undefined,
    });
  }

  const normalized: FloorPlanSpec = {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim().slice(0, 64)
        : `ai-${Date.now()}`,
    title: preferredTitle ? preferredTitle.slice(0, 90) : `Projeto ${plotWidth}×${plotDepth}m`,
    subtitle:
      typeof raw.subtitle === 'string' && raw.subtitle.trim()
        ? raw.subtitle.trim().slice(0, 120)
        : `${getStoryLabel(stories)}${architecturalStyle !== 'livre' ? ` · ${ARCHITECTURAL_STYLE_LABELS[architecturalStyle]}` : ''}`,
    buildingType,
    archetype,
    architecturalStyle,
    layoutStrategy,
    customExtras,
    savedProjectId:
      typeof raw.savedProjectId === 'number' && Number.isFinite(raw.savedProjectId)
        ? raw.savedProjectId
        : undefined,
    modules,
    plotWidth,
    plotDepth,
    wallHeight: clamp(Number(raw.wallHeight ?? 3.0) || 3.0, 2.5, 6.0),
    wallThicknessExt: WALL_EXT_DEFAULT,
    wallThicknessInt: WALL_INT_DEFAULT,
    stories,
    hasPool: Boolean(raw.hasPool) || modules.includes('piscina'),
    hasPergola: raw.hasPergola !== undefined ? Boolean(raw.hasPergola) : buildingType === 'casa',
    wallColor: isHexColor(raw.wallColor) ? raw.wallColor : '#F3F0EA',
    roofColor: isHexColor(raw.roofColor) ? raw.roofColor : '#2C333A',
    accentColor: isHexColor(raw.accentColor) ? raw.accentColor : '#165B68',
    memorial:
      typeof raw.memorial === 'string' && raw.memorial.trim()
        ? raw.memorial.trim().slice(0, 500)
        : `Planta gerada para terreno ${plotWidth}×${plotDepth}m (${getStoryLabel(stories)}).`,
    rooms: sanitizedRooms,
    openings:
      Array.isArray(raw.openings) && raw.openings.length > 0
        ? raw.openings
        : generateDefaultOpenings(sanitizedRooms, 0),
    furniture:
      Array.isArray(raw.furniture) && raw.furniture.length > 0
        ? raw.furniture
        : generateDefaultFurniture(sanitizedRooms, 0),
  };

  return normalized;
}

export const FLOORPLAN_PRESETS: Record<string, FloorPlanSpec> = {
  casa_terrea: generateModularFloorPlan({
    archetype: 'vivenda_t2',
    modules: ['varanda', 'garagem'],
    plotWidth: 15,
    plotDepth: 20,
    stories: 1,
    title: 'Vivenda Familiar T2',
  }),
  sobrado_moderno: generateModularFloorPlan({
    archetype: 'vivenda_t3',
    modules: ['varanda', 'garagem', 'piscina'],
    plotWidth: 15,
    plotDepth: 18,
    stories: 2,
    title: 'Vivenda T3 · 1º Andar',
  }),
  casa_compacta: generateModularFloorPlan({
    archetype: 'casa_compacta',
    modules: [],
    plotWidth: 8,
    plotDepth: 12,
    stories: 1,
    title: 'Casa Compacta 8×12m',
  }),
  casa_loja: generateModularFloorPlan({
    archetype: 'casa_loja',
    modules: ['loja_anexa'],
    plotWidth: 12,
    plotDepth: 18,
    stories: 1,
    title: 'Casa + Lojinha / Farmácia',
  }),
  casa_anexo: generateModularFloorPlan({
    archetype: 'casa_anexo',
    modules: ['anexo_alugar', 'garagem'],
    plotWidth: 12,
    plotDepth: 22,
    stories: 1,
    title: 'Casa + Anexo para Alugar',
  }),
  escritorio_corp: generateModularFloorPlan({
    archetype: 'escritorio',
    plotWidth: 16,
    plotDepth: 14,
    stories: 2,
    title: 'Escritório Corporativo',
  }),
  igreja_templo: generateModularFloorPlan({
    archetype: 'igreja',
    plotWidth: 18,
    plotDepth: 24,
    stories: 1,
    title: 'Igreja & Templo',
  }),
  restaurante_cafe: generateModularFloorPlan({
    archetype: 'restaurante',
    plotWidth: 14,
    plotDepth: 12,
    stories: 1,
    title: 'Restaurante & Café',
  }),
};

export function computeAreaBreakdown(spec: FloorPlanSpec, floorIndex = 0): AreaBreakdown {
  const groundRooms = getFloorRooms(spec, floorIndex);
  const terrainArea = round2(Math.max(1, spec.plotWidth * spec.plotDepth));

  if (groundRooms.length === 0) {
    return {
      terrainArea,
      footprintWidth: 0,
      footprintDepth: 0,
      footprintArea: 0,
      usefulRoomsArea: 0,
      totalBuiltArea: 0,
      occupancyPercent: 0,
      groundRooms,
    };
  }

  const minX = Math.min(...groundRooms.map((r) => r.x));
  const maxX = Math.max(...groundRooms.map((r) => r.x + r.width));
  const minZ = Math.min(...groundRooms.map((r) => r.z));
  const maxZ = Math.max(...groundRooms.map((r) => r.z + r.depth));

  const footprintWidth = round2(Math.max(0, maxX - minX));
  const footprintDepth = round2(Math.max(0, maxZ - minZ));
  const usefulRoomsArea = round2(
    groundRooms.reduce((sum, r) => sum + Math.max(0, r.width) * Math.max(0, r.depth), 0),
  );
  const footprintArea = round2(footprintWidth * footprintDepth);
  const safeStories = clamp(Math.round(spec.stories), 1, 10);
  const totalBuiltArea = round2(
    usefulRoomsArea * (safeStories === 1 ? 1 : 1 + (safeStories - 1) * 0.72),
  );
  const occupancyPercent = round2(Math.min(100, (footprintArea / terrainArea) * 100));

  return {
    terrainArea,
    footprintWidth,
    footprintDepth,
    footprintArea,
    usefulRoomsArea,
    totalBuiltArea,
    occupancyPercent,
    groundRooms,
  };
}

export function calculateTotalArea(rooms: RoomSpec[], stories: number = 1): number {
  const groundArea = rooms.reduce((sum, r) => sum + Math.max(0, r.width) * Math.max(0, r.depth), 0);
  const safeStories = Math.max(1, Math.min(10, Math.round(stories)));
  const multiplier = safeStories === 1 ? 1 : 1 + (safeStories - 1) * 0.72;
  return Math.round(groundArea * multiplier * 10) / 10;
}

export function estimateConstructionCost(spec: FloorPlanSpec): {
  areaM2: number;
  minKz: number;
  maxKz: number;
} {
  const areaM2 = calculateTotalArea(spec.rooms, spec.stories);
  const poolAddon = spec.hasPool ? 6_500_000 : 0;
  const typeFactor =
    spec.buildingType === 'igreja'
      ? 0.92
      : spec.buildingType === 'escritorio'
        ? 1.12
        : spec.buildingType === 'loja'
          ? 1.05
          : 1.0;
  const minKz = Math.round(areaM2 * 480_000 * typeFactor + poolAddon);
  const maxKz = Math.round(areaM2 * 720_000 * typeFactor + poolAddon * 1.3);
  return { areaM2, minKz, maxKz };
}

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function getEffectiveOpenings(spec: FloorPlanSpec, floorIndex: number): OpeningSpec[] {
  const rooms = getFloorRooms(spec, floorIndex);
  const base =
    Array.isArray(spec.openings) && spec.openings.length > 0
      ? spec.openings.filter((o) => (o.floorIndex ?? 0) === floorIndex)
      : [];
  if (base.length > 0) return base;
  return generateDefaultOpenings(rooms, floorIndex);
}

function getEffectiveFurniture(spec: FloorPlanSpec, floorIndex: number): FurnitureSpec[] {
  const rooms = getFloorRooms(spec, floorIndex);
  const base =
    Array.isArray(spec.furniture) && spec.furniture.length > 0
      ? spec.furniture.filter((f) => (f.floorIndex ?? 0) === floorIndex)
      : [];
  if (base.length > 0) return base;
  return generateDefaultFurniture(rooms, floorIndex);
}

function renderOpeningSvg(
  op: OpeningSpec,
  room: RoomSpec,
  originX: number,
  originY: number,
  scale: number,
  opts: { accentColor: string; selected: boolean; interactive: boolean },
): string {
  const rx = originX + room.x * scale;
  const ry = originY + room.z * scale;
  const rw = room.width * scale;
  const rh = room.depth * scale;
  const ow = op.width * scale;
  const off = op.offset * scale;

  const isHoriz = op.wall === 'north' || op.wall === 'south';
  const x1 = isHoriz ? rx + off : op.wall === 'west' ? rx : rx + rw;
  const y1 = isHoriz ? (op.wall === 'north' ? ry : ry + rh) : ry + off;
  const x2 = isHoriz ? x1 + ow : x1;
  const y2 = isHoriz ? y1 : y1 + ow;

  const selAttrs = opts.interactive
    ? `data-opening-id="${escapeXml(op.id)}" data-element-kind="${op.kind}" style="cursor:pointer"`
    : '';
  const hitPad = opts.interactive
    ? `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="transparent" stroke-width="18" />`
    : '';

  if (op.kind === 'window') {
    const winStroke = opts.selected ? '#D97706' : op.style === 'vitrine' ? '#0E7490' : opts.accentColor;
    const dx = isHoriz ? 0 : 2.6;
    const dy = isHoriz ? 2.6 : 0;
    return `<g ${selAttrs}>
      ${hitPad}
      <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#FFFFFF" stroke-width="${opts.selected ? 9 : 6.5}" />
      <line x1="${(x1 - dx).toFixed(1)}" y1="${(y1 - dy).toFixed(1)}" x2="${(x2 - dx).toFixed(1)}" y2="${(y2 - dy).toFixed(1)}" stroke="${escapeXml(winStroke)}" stroke-width="${opts.selected ? 2.4 : 1.5}" />
      <line x1="${(x1 + dx).toFixed(1)}" y1="${(y1 + dy).toFixed(1)}" x2="${(x2 + dx).toFixed(1)}" y2="${(y2 + dy).toFixed(1)}" stroke="${escapeXml(winStroke)}" stroke-width="${opts.selected ? 2.4 : 1.5}" />
      ${opts.selected ? `<circle cx="${((x1 + x2) / 2).toFixed(1)}" cy="${((y1 + y2) / 2).toFixed(1)}" r="6" fill="#D97706" fill-opacity="0.25" stroke="#D97706" stroke-width="1.5" />` : ''}
    </g>`;
  }

  // Door rendering (clean gap + crisp swing arc clamped to prevent label collisions)
  const doorStroke = opts.selected ? '#D97706' : '#334155';
  const swingR = Math.min(ow, Math.min(rw, rh) * 0.42, 34);
  const flipDir = op.flip ? -1 : 1;

  let leafX = x1;
  let leafY = y1;
  let arcEndX = x1 + swingR;
  let arcEndY = y1;
  let sweep = 1;

  if (op.wall === 'north') {
    leafX = x1;
    leafY = y1 + swingR;
    arcEndX = x1 + swingR;
    arcEndY = y1;
    sweep = 0;
  } else if (op.wall === 'south') {
    leafX = x1;
    leafY = y1 - swingR;
    arcEndX = x1 + swingR;
    arcEndY = y1;
    sweep = 1;
  } else if (op.wall === 'west') {
    leafX = x1 + swingR;
    leafY = y1;
    arcEndX = x1;
    arcEndY = y1 + swingR;
    sweep = 1;
  } else {
    leafX = x1 - swingR;
    leafY = y1;
    arcEndX = x1;
    arcEndY = y1 + swingR;
    sweep = 0;
  }

  if (flipDir < 0) {
    sweep = sweep === 1 ? 0 : 1;
  }

  const arcSvg =
    op.style === 'correr'
      ? `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${escapeXml(doorStroke)}" stroke-width="3" stroke-dasharray="6 3" />`
      : op.style === 'dupla'
        ? `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${((x1 + leafX) / 2).toFixed(1)}" y2="${((y1 + leafY) / 2).toFixed(1)}" stroke="${escapeXml(doorStroke)}" stroke-width="2" />
           <path d="M ${((x1 + leafX) / 2).toFixed(1)} ${((y1 + leafY) / 2).toFixed(1)} A ${(swingR / 2).toFixed(1)} ${(swingR / 2).toFixed(1)} 0 0 ${sweep} ${((x1 + x2) / 2).toFixed(1)} ${((y1 + y2) / 2).toFixed(1)}" fill="none" stroke="${escapeXml(doorStroke)}" stroke-width="1" stroke-dasharray="3 2" />`
        : `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${leafX.toFixed(1)}" y2="${leafY.toFixed(1)}" stroke="${escapeXml(doorStroke)}" stroke-width="1.8" />
           <path d="M ${leafX.toFixed(1)} ${leafY.toFixed(1)} A ${swingR.toFixed(1)} ${swingR.toFixed(1)} 0 0 ${sweep} ${arcEndX.toFixed(1)} ${arcEndY.toFixed(1)}" fill="none" stroke="#64748B" stroke-width="1" stroke-dasharray="3 2" />`;

  return `<g ${selAttrs}>
    ${hitPad}
    <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#FFFFFF" stroke-width="${opts.selected ? 9 : 6.5}" />
    ${arcSvg}
    ${opts.selected ? `<circle cx="${((x1 + x2) / 2).toFixed(1)}" cy="${((y1 + y2) / 2).toFixed(1)}" r="6" fill="#D97706" fill-opacity="0.25" stroke="#D97706" stroke-width="1.5" />` : ''}
  </g>`;
}

function renderFurnitureItemSvg(
  item: FurnitureSpec,
  originX: number,
  originY: number,
  scale: number,
  selected: boolean,
  interactive: boolean,
): string {
  const cx = originX + item.x * scale;
  const cz = originY + item.z * scale;
  const w = item.width * scale;
  const d = item.depth * scale;
  const meta = FURNITURE_CATALOG[item.kind];
  const stroke = selected ? '#D97706' : meta.stroke;
  const strokeW = selected ? 2.4 : 1.1;

  const selAttrs = interactive
    ? `data-furniture-id="${escapeXml(item.id)}" data-element-kind="furniture" style="cursor:pointer"`
    : '';

  const innerDetail =
    item.kind === 'cama_casal' || item.kind === 'cama_solteiro'
      ? `<rect x="${(-w / 2 + 3).toFixed(1)}" y="${(-d / 2 + 3).toFixed(1)}" width="${(w - 6).toFixed(1)}" height="${(d * 0.24).toFixed(1)}" rx="2" fill="#FFFFFF" stroke="${escapeXml(stroke)}" stroke-width="0.7" />
         <line x1="${(-w / 2).toFixed(1)}" y1="${(-d / 2 + d * 0.34).toFixed(1)}" x2="${(w / 2).toFixed(1)}" y2="${(-d / 2 + d * 0.34).toFixed(1)}" stroke="${escapeXml(stroke)}" stroke-width="0.7" />`
      : item.kind === 'sofa'
        ? `<rect x="${(-w / 2).toFixed(1)}" y="${(-d / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${(d * 0.28).toFixed(1)}" rx="2" fill="#B5AE9F" stroke="${escapeXml(stroke)}" stroke-width="0.7" />`
        : '';

  return `<g ${selAttrs} transform="translate(${cx.toFixed(1)},${cz.toFixed(1)}) rotate(${item.rotation})">
    <rect x="${(-w / 2).toFixed(1)}" y="${(-d / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${d.toFixed(1)}" rx="3" fill="${escapeXml(meta.fill)}" fill-opacity="0.88" stroke="${escapeXml(stroke)}" stroke-width="${strokeW}" />
    ${innerDetail}
    ${selected ? `<rect x="${(-w / 2 - 4).toFixed(1)}" y="${(-d / 2 - 4).toFixed(1)}" width="${(w + 8).toFixed(1)}" height="${(d + 8).toFixed(1)}" rx="5" fill="none" stroke="#D97706" stroke-width="1.6" stroke-dasharray="4 3" />` : ''}
  </g>`;
}

export function buildEditableLayeredSvg(
  spec: FloorPlanSpec,
  floorIndex = 0,
  options?: {
    showFurniture?: boolean;
    selectedId?: string | null;
    interactive?: boolean;
  },
): string {
  const safeFloor = clamp(floorIndex, 0, spec.stories - 1);
  const showFurniture = options?.showFurniture ?? true;
  const selectedId = options?.selectedId ?? null;
  const interactive = options?.interactive ?? true;

  const breakdown = computeAreaBreakdown(spec, safeFloor);
  const rooms = breakdown.groundRooms;
  const roomMap = new Map(rooms.map((r) => [r.id, r]));

  const maxPlotDim = Math.max(spec.plotWidth, spec.plotDepth);
  const scale = Math.max(18, Math.min(44, Math.round(580 / maxPlotDim)));

  const padX = 56;
  const topPad = 88;
  const bottomPad = 48;
  const plotPxW = spec.plotWidth * scale;
  const plotPxH = spec.plotDepth * scale;
  const svgW = Math.round(plotPxW + padX * 2);
  const svgH = Math.round(plotPxH + topPad + bottomPad);

  const floorRects = rooms
    .map((room) => {
      const rx = padX + room.x * scale;
      const ry = topPad + room.z * scale;
      const rw = room.width * scale;
      const rh = room.depth * scale;
      const baseRect = `<rect data-room-floor="${escapeXml(room.id)}" x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" fill="${escapeXml(room.floorColor)}" stroke="#222A31" stroke-width="3.2" />`;
      if (room.kind !== 'garage') return baseRect;

      const alongZ = rh >= rw * 0.78 || room.width >= 5.4;
      const isTwoCar =
        (alongZ && room.width >= 5.4 && room.depth >= 3.6) ||
        (!alongZ && room.depth >= 5.4 && room.width >= 3.6);
      const slots = isTwoCar ? 2 : 1;
      const carsSvg: string[] = [];

      for (let i = 0; i < slots; i++) {
        const frac = slots === 2 ? (i === 0 ? -0.25 : 0.25) : 0;
        if (alongZ) {
          const slotW = rw / slots;
          const cx = rx + rw / 2 + frac * rw;
          const cy = ry + rh / 2;
          const cw = Math.min(slotW * 0.62, rh * 0.42);
          const ch = Math.min(rh * 0.74, cw * 2.15);
          carsSvg.push(
            `<rect x="${(cx - slotW * 0.42).toFixed(1)}" y="${(ry + 6).toFixed(1)}" width="${(slotW * 0.84).toFixed(1)}" height="${Math.max(10, rh - 12).toFixed(1)}" fill="none" stroke="#9AA4AE" stroke-width="1" stroke-dasharray="4 3" />`,
            `<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})" pointer-events="none" opacity="0.72">
              <rect x="${(-cw / 2).toFixed(1)}" y="${(-ch / 2).toFixed(1)}" width="${cw.toFixed(1)}" height="${ch.toFixed(1)}" rx="${(cw * 0.28).toFixed(1)}" fill="#CFD6DC" stroke="#475569" stroke-width="1.2" />
              <rect x="${(-cw * 0.38).toFixed(1)}" y="${(-ch * 0.24).toFixed(1)}" width="${(cw * 0.76).toFixed(1)}" height="${(ch * 0.44).toFixed(1)}" rx="3" fill="#E8EEF2" stroke="#64748B" stroke-width="0.9" />
              <line x1="${(-cw * 0.38).toFixed(1)}" y1="${(ch * 0.14).toFixed(1)}" x2="${(cw * 0.38).toFixed(1)}" y2="${(ch * 0.14).toFixed(1)}" stroke="#64748B" stroke-width="0.8" />
            </g>`,
          );
        } else {
          const slotH = rh / slots;
          const cx = rx + rw / 2;
          const cy = ry + rh / 2 + frac * rh;
          const ch = Math.min(slotH * 0.62, rw * 0.42);
          const cw = Math.min(rw * 0.74, ch * 2.15);
          carsSvg.push(
            `<rect x="${(rx + 6).toFixed(1)}" y="${(cy - slotH * 0.42).toFixed(1)}" width="${Math.max(10, rw - 12).toFixed(1)}" height="${(slotH * 0.84).toFixed(1)}" fill="none" stroke="#9AA4AE" stroke-width="1" stroke-dasharray="4 3" />`,
            `<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})" pointer-events="none" opacity="0.72">
              <rect x="${(-cw / 2).toFixed(1)}" y="${(-ch / 2).toFixed(1)}" width="${cw.toFixed(1)}" height="${ch.toFixed(1)}" rx="${(ch * 0.28).toFixed(1)}" fill="#CFD6DC" stroke="#475569" stroke-width="1.2" />
              <rect x="${(-cw * 0.24).toFixed(1)}" y="${(-ch * 0.38).toFixed(1)}" width="${(cw * 0.44).toFixed(1)}" height="${(ch * 0.76).toFixed(1)}" rx="3" fill="#E8EEF2" stroke="#64748B" stroke-width="0.9" />
            </g>`,
          );
        }
      }

      return `${baseRect}\n    ${carsSvg.join('\n    ')}`;
    })
    .join('\n    ');

  const openingsList = getEffectiveOpenings(spec, safeFloor);
  const openingsMarkup = openingsList
    .map((op) => {
      const room = roomMap.get(op.roomId);
      if (!room) return '';
      return renderOpeningSvg(op, room, padX, topPad, scale, {
        accentColor: spec.accentColor,
        selected: selectedId === op.id,
        interactive,
      });
    })
    .join('\n    ');

  const furnitureList = showFurniture ? getEffectiveFurniture(spec, safeFloor) : [];
  const furnitureMarkup = furnitureList
    .map((item) =>
      renderFurnitureItemSvg(item, padX, topPad, scale, selectedId === item.id, interactive),
    )
    .join('\n    ');

  const poolMarkup =
    spec.hasPool && safeFloor === 0
      ? (() => {
          const pw = Math.min(plotPxW * 0.22, 68);
          const ph = Math.min(plotPxH * 0.26, 90);
          const px = padX + plotPxW - pw - 10;
          const py = topPad + plotPxH - ph - 10;
          return `<rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" rx="5" fill="#4BA3B5" fill-opacity="0.72" stroke="#165B68" stroke-width="1.8" />
          <text x="${(px + pw / 2).toFixed(1)}" y="${(py + ph / 2 + 3).toFixed(1)}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="9" font-weight="700" fill="#0F3A44">PISCINA</text>`;
        })()
      : '';

  // Clean non-overlapping labels (auto-scale based on room width/depth)
  const labels = rooms
    .map((room) => {
      const rw = room.width * scale;
      const rh = room.depth * scale;
      const cx = padX + (room.x + room.width / 2) * scale;
      const cy = topPad + (room.z + room.depth / 2) * scale;
      const roomArea = (room.width * room.depth).toFixed(1);
      const dimsLine = `${room.width.toFixed(2)}×${room.depth.toFixed(2)}m`;
      const minSide = Math.min(rw, rh);
      const titleSize = clamp(minSide * 0.14, 7.5, 12.2);
      const subSize = clamp(titleSize * 0.78, 6.5, 9.5);
      const displayName =
        room.name.length > 18 && rw < 110 ? `${room.name.slice(0, 16)}…` : room.name;

      return `<g pointer-events="none">
        <rect x="${(cx - Math.min(rw * 0.44, 62)).toFixed(1)}" y="${(cy - titleSize - 2).toFixed(1)}" width="${Math.min(rw * 0.88, 124).toFixed(1)}" height="${(titleSize * 2.55).toFixed(1)}" rx="3" fill="#FFFFFF" fill-opacity="0.72" />
        <text data-editable-text="true" data-room-id="${escapeXml(room.id)}" x="${cx.toFixed(1)}" y="${(cy - 1).toFixed(1)}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="${titleSize.toFixed(1)}" font-weight="700" fill="#1D232A">${escapeXml(displayName)}</text>
        <text x="${cx.toFixed(1)}" y="${(cy + subSize + 1).toFixed(1)}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="${subSize.toFixed(1)}" fill="#4A5560">${dimsLine}</text>
        <text x="${cx.toFixed(1)}" y="${(cy + subSize * 2.25).toFixed(1)}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="${subSize.toFixed(1)}" font-weight="600" fill="#165B68">${roomArea} m²</text>
      </g>`;
    })
    .join('\n    ');

  const dimLineY = topPad - 22;
  const floorBadge = `${getFloorName(safeFloor)} · ${getStoryLabel(spec.stories)}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} ${svgH}" width="100%" height="100%" data-habita-svg="true">
  <defs>
    <pattern id="arch-grid" width="${scale}" height="${scale}" patternUnits="userSpaceOnUse">
      <path d="M ${scale} 0 L 0 0 0 ${scale}" fill="none" stroke="#E5E0D5" stroke-width="0.65" />
    </pattern>
  </defs>
  <g id="layer-terreno" data-layer-name="Terreno &amp; Recuos">
    <rect x="0" y="0" width="${svgW}" height="${svgH}" fill="#FAF8F3" />
    <rect x="${padX}" y="${topPad}" width="${plotPxW}" height="${plotPxH}" fill="url(#arch-grid)" stroke="#9AA3AD" stroke-width="1.3" stroke-dasharray="6 4" />
    <text x="${(padX + plotPxW / 2).toFixed(1)}" y="${topPad - 6}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.5" fill="#64707C">FRENTE DO LOTE / RUA</text>
    <text x="${(padX + plotPxW / 2).toFixed(1)}" y="${topPad + plotPxH + 14}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.5" fill="#64707C">QUINTAL / FUNDO</text>
  </g>
  <g id="layer-estrutura" data-layer-name="Paredes &amp; Ambientes">
    ${floorRects}
  </g>
  <g id="layer-mobiliario" data-layer-name="Mobiliário">
    ${furnitureMarkup}
    ${poolMarkup}
  </g>
  <g id="layer-esquadrias" data-layer-name="Portas &amp; Janelas">
    ${openingsMarkup}
  </g>
  <g id="layer-anotacoes" data-layer-name="Cotas &amp; Rótulos">
    ${labels}
    <text data-editable-text="true" x="${padX}" y="30" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5" font-weight="700" fill="#1D232A">${escapeXml(spec.title)} — ${breakdown.totalBuiltArea.toFixed(1)} m²</text>
    <text x="${padX}" y="47" font-family="JetBrains Mono, monospace" font-size="9.5" fill="#5D6770">${escapeXml(floorBadge)} · ${showFurniture ? 'Com móveis' : 'Planta técnica limpa'}</text>
    <line x1="${padX}" y1="${dimLineY}" x2="${padX + plotPxW}" y2="${dimLineY}" stroke="#165B68" stroke-width="1.2" />
    <line x1="${padX}" y1="${dimLineY - 4}" x2="${padX}" y2="${dimLineY + 4}" stroke="#165B68" stroke-width="1.2" />
    <line x1="${padX + plotPxW}" y1="${dimLineY - 4}" x2="${padX + plotPxW}" y2="${dimLineY + 4}" stroke="#165B68" stroke-width="1.2" />
    <text x="${(padX + plotPxW / 2).toFixed(1)}" y="${dimLineY - 6}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="600" fill="#165B68">LOTE ${spec.plotWidth.toFixed(2)}m × ${spec.plotDepth.toFixed(2)}m (${breakdown.terrainArea.toFixed(1)} m²)</text>
    <text x="${padX}" y="${svgH - 12}" font-family="JetBrains Mono, monospace" font-size="8.5" fill="#5D6770">HABITA STUDIO · PAREDES EXT 20cm / INT 15cm · COTAS EM METROS</text>
  </g>
</svg>`;
}

/**
 * Generates an official A3 Landscape technical architectural sheet SVG (1680 x 1188 = 420 x 297 mm ratio).
 * ALWAYS CLEAN TECHNICAL — NEVER DRAWS FURNITURE.
 */
export function buildTechnicalA3Svg(
  spec: FloorPlanSpec,
  options?: {
    floorIndex?: number;
    clientName?: string;
    clientPhone?: string;
    dateLabel?: string;
    styleLabel?: string;
  },
): string {
  const safeFloor = clamp(options?.floorIndex ?? 0, 0, spec.stories - 1);
  const breakdown = computeAreaBreakdown(spec, safeFloor);
  const rooms = breakdown.groundRooms;
  const roomMap = new Map(rooms.map((r) => [r.id, r]));

  const sheetW = 1680;
  const sheetH = 1188;
  const margin = 28;
  const sidebarW = 420;
  const drawLeft = margin;
  const drawTop = 104;
  const drawW = sheetW - margin * 2 - sidebarW - 20;
  const drawH = sheetH - drawTop - margin;

  // Scale plot centered cleanly inside drawing viewport with room for exterior dimension lines
  const innerPadX = 110;
  const innerPadY = 96;
  const scale = Math.min(
    (drawW - innerPadX * 2) / spec.plotWidth,
    (drawH - innerPadY * 2) / spec.plotDepth,
  );
  const plotPxW = spec.plotWidth * scale;
  const plotPxH = spec.plotDepth * scale;
  const originX = drawLeft + (drawW - plotPxW) / 2;
  const originY = drawTop + (drawH - plotPxH) / 2;

  // Footprint bounds in meters for construction dimension ticks
  const minX = rooms.length > 0 ? Math.min(...rooms.map((r) => r.x)) : 0;
  const maxX = rooms.length > 0 ? Math.max(...rooms.map((r) => r.x + r.width)) : spec.plotWidth;
  const minZ = rooms.length > 0 ? Math.min(...rooms.map((r) => r.z)) : 0;
  const maxZ = rooms.length > 0 ? Math.max(...rooms.map((r) => r.z + r.depth)) : spec.plotDepth;

  const clientName = (options?.clientName ?? '').trim() || 'Cliente Habita Studio';
  const clientPhone = (options?.clientPhone ?? '').trim() || '—';
  const dateLabel =
    options?.dateLabel ??
    new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const stylePart =
    spec.architecturalStyle && spec.architecturalStyle !== 'livre'
      ? ` · ${ARCHITECTURAL_STYLE_LABELS[spec.architecturalStyle]}`
      : '';
  const styleLabel =
    options?.styleLabel ??
    `${spec.archetype ? ARCHETYPE_LABELS[spec.archetype] : BUILDING_TYPE_LABELS[spec.buildingType]}${stylePart} · ${getFloorName(safeFloor)}`;

  const extStroke = Math.max(4.5, (spec.wallThicknessExt ?? WALL_EXT_DEFAULT) * scale * 0.9);
  const intStroke = Math.max(2.6, (spec.wallThicknessInt ?? WALL_INT_DEFAULT) * scale * 0.72);

  // Room rectangles (pure technical white/soft tint, zero furniture)
  const roomsSvg = rooms
    .map((room) => {
      const rx = originX + room.x * scale;
      const ry = originY + room.z * scale;
      const rw = room.width * scale;
      const rh = room.depth * scale;
      const isWet = room.kind === 'bath';
      const isOutdoor = room.kind === 'terrace' || room.kind === 'garage';
      const fill = isWet ? '#EEF3F4' : isOutdoor ? '#F6F3EC' : '#FFFFFF';
      return `<rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" fill="${fill}" stroke="#1E252B" stroke-width="${intStroke.toFixed(1)}" />`;
    })
    .join('\n    ');

  // Thick exterior perimeter frame around footprint
  const extFrameSvg =
    rooms.length > 0
      ? `<rect x="${(originX + minX * scale).toFixed(1)}" y="${(originY + minZ * scale).toFixed(1)}" width="${((maxX - minX) * scale).toFixed(1)}" height="${((maxZ - minZ) * scale).toFixed(1)}" fill="none" stroke="#111820" stroke-width="${extStroke.toFixed(1)}" />`
      : '';

  // Clean technical openings (doors & windows) — NO furniture
  const openingsList = getEffectiveOpenings(spec, safeFloor);
  const openingsSvg = openingsList
    .map((op) => {
      const room = roomMap.get(op.roomId);
      if (!room) return '';
      return renderOpeningSvg(op, room, originX, originY, scale, {
        accentColor: '#165B68',
        selected: false,
        interactive: false,
      });
    })
    .join('\n    ');

  // Crisp non-overlapping technical labels centered inside each room
  const labelsSvg = rooms
    .map((room) => {
      const rw = room.width * scale;
      const rh = room.depth * scale;
      const cx = originX + (room.x + room.width / 2) * scale;
      const cy = originY + (room.z + room.depth / 2) * scale;
      const area = (room.width * room.depth).toFixed(1);
      const minSide = Math.min(rw, rh);
      const titlePx = clamp(minSide * 0.145, 8.5, 14);
      const dimPx = clamp(titlePx * 0.78, 7.2, 11);
      const boxW = Math.min(rw * 0.88, Math.max(66, room.name.length * titlePx * 0.62));
      const boxH = titlePx * 2.55;
      const displayName =
        room.name.length > 20 && rw < 120 ? `${room.name.slice(0, 18)}…` : room.name;

      return `<g>
        <rect x="${(cx - boxW / 2).toFixed(1)}" y="${(cy - boxH / 2).toFixed(1)}" width="${boxW.toFixed(1)}" height="${boxH.toFixed(1)}" rx="2" fill="#FFFFFF" fill-opacity="0.92" />
        <text x="${cx.toFixed(1)}" y="${(cy - dimPx * 0.35).toFixed(1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${titlePx.toFixed(1)}" font-weight="700" fill="#182026">${escapeXml(displayName)}</text>
        <text x="${cx.toFixed(1)}" y="${(cy + dimPx * 0.95).toFixed(1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${dimPx.toFixed(1)}" fill="#475569">${room.width.toFixed(2)}×${room.depth.toFixed(2)}m (${area} m²)</text>
      </g>`;
    })
    .join('\n    ');

  // Pool outline (technical, clean hatching)
  const poolSvg =
    spec.hasPool && safeFloor === 0
      ? (() => {
          const pw = Math.min(plotPxW * 0.18, 86);
          const ph = Math.min(plotPxH * 0.24, 128);
          const px = originX + plotPxW - pw - 12;
          const py = originY + plotPxH - ph - 12;
          return `<rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" fill="#E1F0F4" stroke="#165B68" stroke-width="2" />
            <text x="${(px + pw / 2).toFixed(1)}" y="${(py + ph / 2 + 4).toFixed(1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="10" font-weight="700" fill="#165B68">PISCINA</text>`;
        })()
      : '';

  // Dimension lines around lot & construction + Exterior Setbacks (Recuos) + Partial Chain Dimensions
  const dimTopY = originY - 38;
  const dimLeftX = originX - 46;
  const dimRightX = originX + plotPxW + 38;
  const dimBotY = originY + plotPxH + 42;

  const recuoFrontal = Math.max(0, round2(minZ));
  const recuoFundo = Math.max(0, round2(spec.plotDepth - maxZ));
  const recuoEsq = Math.max(0, round2(minX));
  const recuoDir = Math.max(0, round2(spec.plotWidth - maxX));

  const slabThickness = 0.18;
  const floorToFloorH = round2(spec.wallHeight + slabThickness);
  const floorLevelM = round2(safeFloor * floorToFloorH);
  const floorLevelLabel = safeFloor === 0 ? '±0.00 m' : `+${floorLevelM.toFixed(2)} m`;
  const totalHeightM = round2(spec.stories * floorToFloorH + 0.45);
  const stairSteps = Math.max(14, Math.round(floorToFloorH / 0.175));
  const riserCm = ((floorToFloorH / stairSteps) * 100).toFixed(1);

  // Partial outer chain dimensions along top (X splits) and left (Z splits) of footprint
  const uniqueSplits = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    const out: number[] = [];
    for (const v of sorted) {
      if (out.length === 0 || v - out[out.length - 1] > 0.35) out.push(v);
    }
    return out;
  };
  const xSplits = uniqueSplits(rooms.flatMap((r) => [r.x, r.x + r.width]));
  const zSplits = uniqueSplits(rooms.flatMap((r) => [r.z, r.z + r.depth]));

  const partialTopY = originY + minZ * scale - 14;
  const partialTopSvg =
    xSplits.length >= 2 && partialTopY > originY - 24
      ? xSplits
          .slice(0, -1)
          .map((x0, i) => {
            const x1 = xSplits[i + 1];
            const spanM = x1 - x0;
            const px0 = originX + x0 * scale;
            const px1 = originX + x1 * scale;
            const segPx = px1 - px0;
            if (segPx < 30) return '';
            return `<line x1="${px0.toFixed(1)}" y1="${partialTopY.toFixed(1)}" x2="${px1.toFixed(1)}" y2="${partialTopY.toFixed(1)}" stroke="#64748B" stroke-width="0.9" />
              <line x1="${px0.toFixed(1)}" y1="${(partialTopY - 4).toFixed(1)}" x2="${px0.toFixed(1)}" y2="${(partialTopY + 4).toFixed(1)}" stroke="#64748B" stroke-width="1" />
              <line x1="${px1.toFixed(1)}" y1="${(partialTopY - 4).toFixed(1)}" x2="${px1.toFixed(1)}" y2="${(partialTopY + 4).toFixed(1)}" stroke="#64748B" stroke-width="1" />
              <text x="${((px0 + px1) / 2).toFixed(1)}" y="${(partialTopY - 3).toFixed(1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#334155">${spanM.toFixed(2)}m</text>`;
          })
          .join('\n    ')
      : '';

  const partialLeftX = originX + minX * scale - 14;
  const partialLeftSvg =
    zSplits.length >= 2 && partialLeftX > originX - 24
      ? zSplits
          .slice(0, -1)
          .map((z0, i) => {
            const z1 = zSplits[i + 1];
            const spanM = z1 - z0;
            const py0 = originY + z0 * scale;
            const py1 = originY + z1 * scale;
            const segPx = py1 - py0;
            if (segPx < 30) return '';
            const midY = (py0 + py1) / 2;
            return `<line x1="${partialLeftX.toFixed(1)}" y1="${py0.toFixed(1)}" x2="${partialLeftX.toFixed(1)}" y2="${py1.toFixed(1)}" stroke="#64748B" stroke-width="0.9" />
              <line x1="${(partialLeftX - 4).toFixed(1)}" y1="${py0.toFixed(1)}" x2="${(partialLeftX + 4).toFixed(1)}" y2="${py0.toFixed(1)}" stroke="#64748B" stroke-width="1" />
              <line x1="${(partialLeftX - 4).toFixed(1)}" y1="${py1.toFixed(1)}" x2="${(partialLeftX + 4).toFixed(1)}" y2="${py1.toFixed(1)}" stroke="#64748B" stroke-width="1" />
              <text x="${(partialLeftX - 4).toFixed(1)}" y="${midY.toFixed(1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#334155" transform="rotate(-90 ${(partialLeftX - 4).toFixed(1)} ${midY.toFixed(1)})">${spanM.toFixed(2)}m</text>`;
          })
          .join('\n    ')
      : '';

  // Compact setbacks legend strip inside bottom-left of drawing area
  const setbacksSummary = `Recuos — Frente: ${recuoFrontal.toFixed(2)}m · Fundo: ${recuoFundo.toFixed(2)}m · Esq.: ${recuoEsq.toFixed(2)}m · Dir.: ${recuoDir.toFixed(2)}m`;

  const sideX = sheetW - margin - sidebarW;
  const maxTableRows = spec.stories > 1 ? 11 : 13;
  const rowStep = 25;
  const tableRowsSvg = rooms
    .slice(0, maxTableRows)
    .map((room, i) => {
      const y = 264 + i * rowStep;
      const area = (room.width * room.depth).toFixed(1);
      const rowBg = i % 2 === 0 ? '#FFFFFF' : '#F8F6F1';
      return `<rect x="${sideX + 14}" y="${y - 16}" width="${sidebarW - 28}" height="24" fill="${rowBg}" />
        <text x="${sideX + 20}" y="${y}" font-family="Helvetica, Arial, sans-serif" font-size="10.4" fill="#1D232A">${escapeXml(room.name.slice(0, 24))}</text>
        <text x="${sideX + sidebarW - 96}" y="${y}" text-anchor="end" font-family="Helvetica, Arial, sans-serif" font-size="10.2" fill="#475569">${room.width.toFixed(2)}×${room.depth.toFixed(2)}m</text>
        <text x="${sideX + sidebarW - 20}" y="${y}" text-anchor="end" font-family="Helvetica, Arial, sans-serif" font-size="10.4" font-weight="700" fill="#111820">${area} m²</text>`;
    })
    .join('\n    ');

  const stampY = sheetH - margin - 224;
  const specsStartY = Math.min(stampY - 238, Math.max(468, 282 + Math.min(rooms.length, maxTableRows) * rowStep));

  // Multi-floor schedule rows (for 2+ story houses so ground & upper floor measurements are explicit)
  const floorScheduleLines: string[] = [];
  if (spec.stories > 1) {
    const shownFloors = Math.min(spec.stories, 4);
    for (let f = 0; f < shownFloors; f++) {
      const fBreakdown = f === safeFloor ? breakdown : computeAreaBreakdown(spec, f);
      const lvl = f === 0 ? '±0.00m' : `+${(f * floorToFloorH).toFixed(2)}m`;
      const activeMarker = f === safeFloor ? ' ◀' : '';
      floorScheduleLines.push(
        `• ${getFloorName(f)} (Nível ${lvl}): ${fBreakdown.usefulRoomsArea.toFixed(1)} m² · PD ${spec.wallHeight.toFixed(2)}m${activeMarker}`,
      );
    }
  }

  const floorScheduleSvg = floorScheduleLines
    .map(
      (line, idx) =>
        `<text x="${sideX + 18}" y="${specsStartY + 132 + idx * 17}" font-family="Helvetica, Arial, sans-serif" font-size="10.2" font-weight="${line.includes('◀') ? '700' : '400'}" fill="${line.includes('◀') ? '#165B68' : '#334155'}">${escapeXml(line)}</text>`,
    )
    .join('\n  ');

  const sheetBadge =
    spec.stories > 1
      ? `PRANCHA ${String(safeFloor + 1).padStart(2, '0')} / ${String(spec.stories).padStart(2, '0')}`
      : 'FOLHA A3';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sheetW} ${sheetH}" width="1680" height="1188" data-habita-a3-svg="true" data-clean-technical="true">
  <defs>
    <pattern id="a3-grid" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#E8E4DB" stroke-width="0.7" />
    </pattern>
  </defs>

  <!-- Sheet Background & Double Architectural Border -->
  <rect x="0" y="0" width="${sheetW}" height="${sheetH}" fill="#FFFFFF" />
  <rect x="${margin}" y="${margin}" width="${sheetW - margin * 2}" height="${sheetH - margin * 2}" fill="none" stroke="#1E252B" stroke-width="2.5" />

  <!-- Top Header Band -->
  <line x1="${margin}" y1="${drawTop - 8}" x2="${sheetW - margin}" y2="${drawTop - 8}" stroke="#1E252B" stroke-width="1.5" />
  <text x="${margin + 18}" y="62" font-family="Helvetica, Arial, sans-serif" font-size="22" font-weight="700" fill="#111820">PLANTA BAIXA ARQUITETÔNICA COTADA — ${escapeXml(spec.title.toUpperCase())}</text>
  <text x="${margin + 18}" y="84" font-family="Helvetica, Arial, sans-serif" font-size="12.2" fill="#475569">Lote: ${spec.plotWidth.toFixed(2)}m × ${spec.plotDepth.toFixed(2)}m (${breakdown.terrainArea.toFixed(1)} m²)  |  Implantação: ${breakdown.footprintWidth.toFixed(2)}m × ${breakdown.footprintDepth.toFixed(2)}m  |  ${escapeXml(getFloorName(safeFloor))} (Nível ${floorLevelLabel} · Pé-direito ${spec.wallHeight.toFixed(2)}m)</text>

  <!-- North Arrow -->
  <g transform="translate(${sideX - 48}, 64)">
    <circle cx="0" cy="0" r="18" fill="none" stroke="#1E252B" stroke-width="1.5" />
    <polygon points="0,-16 -6,6 0,2 6,6" fill="#9A5A16" />
    <text x="0" y="-22" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#182026">N</text>
  </g>

  <!-- Main Technical Drawing Area -->
  <rect x="${drawLeft + 10}" y="${drawTop}" width="${drawW - 10}" height="${drawH - 12}" fill="url(#a3-grid)" />

  <!-- Plot Boundary (dashed setbacks) -->
  <rect x="${originX.toFixed(1)}" y="${originY.toFixed(1)}" width="${plotPxW.toFixed(1)}" height="${plotPxH.toFixed(1)}" fill="none" stroke="#64748B" stroke-width="1.5" stroke-dasharray="8 5" />
  <text x="${(originX + plotPxW / 2).toFixed(1)}" y="${(originY - 12).toFixed(1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#334155">FRENTE DO LOTE / ACESSO PRINCIPAL (RUA)</text>
  <text x="${(originX + plotPxW / 2).toFixed(1)}" y="${(originY + plotPxH + 18).toFixed(1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#334155">QUINTAL / FUNDO DO LOTE</text>

  <!-- Dimension Lines: Lote Top -->
  <line x1="${originX.toFixed(1)}" y1="${dimTopY.toFixed(1)}" x2="${(originX + plotPxW).toFixed(1)}" y2="${dimTopY.toFixed(1)}" stroke="#165B68" stroke-width="1.4" />
  <line x1="${(originX - 5).toFixed(1)}" y1="${(dimTopY + 5).toFixed(1)}" x2="${(originX + 5).toFixed(1)}" y2="${(dimTopY - 5).toFixed(1)}" stroke="#165B68" stroke-width="1.6" />
  <line x1="${(originX + plotPxW - 5).toFixed(1)}" y1="${(dimTopY + 5).toFixed(1)}" x2="${(originX + plotPxW + 5).toFixed(1)}" y2="${(dimTopY - 5).toFixed(1)}" stroke="#165B68" stroke-width="1.6" />
  <text x="${(originX + plotPxW / 2).toFixed(1)}" y="${(dimTopY - 7).toFixed(1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#165B68">LOTE: ${spec.plotWidth.toFixed(2)} m</text>

  <!-- Dimension Lines: Lote Left -->
  <line x1="${dimLeftX.toFixed(1)}" y1="${originY.toFixed(1)}" x2="${dimLeftX.toFixed(1)}" y2="${(originY + plotPxH).toFixed(1)}" stroke="#165B68" stroke-width="1.4" />
  <text x="${(dimLeftX - 10).toFixed(1)}" y="${(originY + plotPxH / 2).toFixed(1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#165B68" transform="rotate(-90 ${(dimLeftX - 10).toFixed(1)} ${(originY + plotPxH / 2).toFixed(1)})">LOTE: ${spec.plotDepth.toFixed(2)} m</text>

  <!-- Dimension Lines: Construction Width Bottom -->
  <line x1="${(originX + minX * scale).toFixed(1)}" y1="${dimBotY.toFixed(1)}" x2="${(originX + maxX * scale).toFixed(1)}" y2="${dimBotY.toFixed(1)}" stroke="#9A5A16" stroke-width="1.4" />
  <text x="${(originX + ((minX + maxX) / 2) * scale).toFixed(1)}" y="${(dimBotY + 15).toFixed(1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#9A5A16">CONSTRUÇÃO: ${breakdown.footprintWidth.toFixed(2)} m</text>

  <!-- Dimension Lines: Construction Depth Right -->
  <line x1="${dimRightX.toFixed(1)}" y1="${(originY + minZ * scale).toFixed(1)}" x2="${dimRightX.toFixed(1)}" y2="${(originY + maxZ * scale).toFixed(1)}" stroke="#9A5A16" stroke-width="1.4" />
  <text x="${(dimRightX + 14).toFixed(1)}" y="${(originY + ((minZ + maxZ) / 2) * scale).toFixed(1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#9A5A16" transform="rotate(90 ${(dimRightX + 14).toFixed(1)} ${(originY + ((minZ + maxZ) / 2) * scale).toFixed(1)})">CONSTRUÇÃO: ${breakdown.footprintDepth.toFixed(2)} m</text>

  <!-- Partial Perimeter Chain Dimensions & Setbacks Strip -->
  ${partialTopSvg}
  ${partialLeftSvg}
  <rect x="${drawLeft + 22}" y="${sheetH - margin - 38}" width="540" height="24" rx="4" fill="#FFFFFF" fill-opacity="0.94" stroke="#CBD5E1" stroke-width="1" />
  <text x="${drawLeft + 34}" y="${sheetH - margin - 22}" font-family="Helvetica, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#1E252B">${escapeXml(setbacksSummary)}  |  Nível: ${floorLevelLabel}</text>

  <!-- Architectural Walls, Openings & Clean Labels (NO furniture) -->
  <g id="a3-technical-plan">
    ${roomsSvg}
    ${extFrameSvg}
    ${poolSvg}
    ${openingsSvg}
    ${labelsSvg}
  </g>

  <!-- Right Sidebar Divider -->
  <line x1="${sideX}" y1="${drawTop - 8}" x2="${sideX}" y2="${sheetH - margin}" stroke="#1E252B" stroke-width="1.5" />

  <!-- Quadro de Áreas -->
  <text x="${sideX + 18}" y="128" font-family="Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#111820">QUADRO DE ÁREAS (m²) — ${escapeXml(getFloorName(safeFloor).toUpperCase())}</text>
  <line x1="${sideX + 14}" y1="136" x2="${sideX + sidebarW - 14}" y2="136" stroke="#1E252B" stroke-width="1.2" />

  <text x="${sideX + 18}" y="158" font-family="Helvetica, Arial, sans-serif" font-size="11.2" fill="#475569">Área Total do Terreno</text>
  <text x="${sideX + sidebarW - 18}" y="158" text-anchor="end" font-family="Helvetica, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#111820">${breakdown.terrainArea.toFixed(1)} m²</text>

  <text x="${sideX + 18}" y="178" font-family="Helvetica, Arial, sans-serif" font-size="11.2" fill="#475569">Área de Implantação (${breakdown.footprintWidth.toFixed(2)}×${breakdown.footprintDepth.toFixed(2)}m)</text>
  <text x="${sideX + sidebarW - 18}" y="178" text-anchor="end" font-family="Helvetica, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#111820">${breakdown.footprintArea.toFixed(1)} m²</text>

  <text x="${sideX + 18}" y="198" font-family="Helvetica, Arial, sans-serif" font-size="11.2" fill="#475569">Área Útil (${escapeXml(getFloorName(safeFloor))} · ${floorLevelLabel})</text>
  <text x="${sideX + sidebarW - 18}" y="198" text-anchor="end" font-family="Helvetica, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#111820">${breakdown.usefulRoomsArea.toFixed(1)} m²</text>

  <text x="${sideX + 18}" y="218" font-family="Helvetica, Arial, sans-serif" font-size="11.2" fill="#475569">Taxa de Ocupação · Total Construído</text>
  <text x="${sideX + sidebarW - 18}" y="218" text-anchor="end" font-family="Helvetica, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#165B68">${breakdown.occupancyPercent.toFixed(1)}% · ${breakdown.totalBuiltArea.toFixed(1)} m²</text>

  <rect x="${sideX + 14}" y="229" width="${sidebarW - 28}" height="24" fill="#EFECE5" />
  <text x="${sideX + 20}" y="245" font-family="Helvetica, Arial, sans-serif" font-size="9.8" font-weight="700" fill="#334155">COMPARTIMENTO</text>
  <text x="${sideX + sidebarW - 96}" y="245" text-anchor="end" font-family="Helvetica, Arial, sans-serif" font-size="9.8" font-weight="700" fill="#334155">MEDIDAS</text>
  <text x="${sideX + sidebarW - 20}" y="245" text-anchor="end" font-family="Helvetica, Arial, sans-serif" font-size="9.8" font-weight="700" fill="#334155">ÁREA</text>
  ${tableRowsSvg}

  <!-- Especificações Técnicas & Cotas por Pavimento -->
  <text x="${sideX + 18}" y="${specsStartY}" font-family="Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#111820">ESPECIFICAÇÕES TÉCNICAS &amp; PISOS</text>
  <line x1="${sideX + 14}" y1="${specsStartY + 7}" x2="${sideX + sidebarW - 14}" y2="${specsStartY + 7}" stroke="#CBD5E1" stroke-width="1" />
  <text x="${sideX + 18}" y="${specsStartY + 25}" font-family="Helvetica, Arial, sans-serif" font-size="10.4" fill="#334155">• Alvenaria: Ext. ${Math.round((spec.wallThicknessExt ?? WALL_EXT_DEFAULT) * 100)} cm · Int. ${Math.round((spec.wallThicknessInt ?? WALL_INT_DEFAULT) * 100)} cm · Laje: 18 cm</text>
  <text x="${sideX + 18}" y="${specsStartY + 42}" font-family="Helvetica, Arial, sans-serif" font-size="10.4" fill="#334155">• Pé-direito: ${spec.wallHeight.toFixed(2)} m · Nível do Piso: ${floorLevelLabel} · Altura est.: ${totalHeightM.toFixed(2)} m</text>
  <text x="${sideX + 18}" y="${specsStartY + 59}" font-family="Helvetica, Arial, sans-serif" font-size="10.4" fill="#334155">• Recuos: Frente ${recuoFrontal.toFixed(2)}m · Fundo ${recuoFundo.toFixed(2)}m · Lat. ${recuoEsq.toFixed(2)}m / ${recuoDir.toFixed(2)}m</text>
  ${
    spec.stories > 1
      ? `<text x="${sideX + 18}" y="${specsStartY + 76}" font-family="Helvetica, Arial, sans-serif" font-size="10.4" fill="#334155">• Escada est.: ${stairSteps} degraus (espelho ${riserCm} cm × piso 28 cm)</text>
  <text x="${sideX + 18}" y="${specsStartY + 95}" font-family="Helvetica, Arial, sans-serif" font-size="10.2" font-weight="700" fill="#111820">RESUMO POR PAVIMENTO (${spec.stories} PISOS):</text>
  <line x1="${sideX + 14}" y1="${specsStartY + 101}" x2="${sideX + sidebarW - 14}" y2="${specsStartY + 101}" stroke="#E2E8F0" stroke-width="0.9" />
  <text x="${sideX + 18}" y="${specsStartY + 115}" font-family="Helvetica, Arial, sans-serif" font-size="9.8" fill="#64748B">Todas as plantas dos pisos acompanham este PDF A3:</text>
  ${floorScheduleSvg}`
      : `<text x="${sideX + 18}" y="${specsStartY + 78}" font-family="Helvetica, Arial, sans-serif" font-size="10.2" fill="#64748B">Estudo preliminar personalizado. Validar fundações e</text>
  <text x="${sideX + 18}" y="${specsStartY + 93}" font-family="Helvetica, Arial, sans-serif" font-size="10.2" fill="#64748B">estrutura com engenheiro civil responsável.</text>`
  }

  <!-- Official Title Block (Carimbo) -->
  <rect x="${sideX + 14}" y="${stampY}" width="${sidebarW - 28}" height="214" fill="#FAF8F3" stroke="#1E252B" stroke-width="1.5" />
  <rect x="${sideX + 14}" y="${stampY}" width="${sidebarW - 28}" height="32" fill="#9A5A16" />
  <text x="${sideX + 26}" y="${stampY + 21}" font-family="Helvetica, Arial, sans-serif" font-size="12.5" font-weight="700" fill="#FFFFFF">HABITA STUDIO</text>
  <text x="${sideX + sidebarW - 26}" y="${stampY + 21}" text-anchor="end" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">${sheetBadge}</text>

  <text x="${sideX + 26}" y="${stampY + 58}" font-family="Helvetica, Arial, sans-serif" font-size="10" font-weight="700" fill="#64748B">PROJETO:</text>
  <text x="${sideX + 128}" y="${stampY + 58}" font-family="Helvetica, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#111820">${escapeXml(spec.title.slice(0, 30))}</text>

  <line x1="${sideX + 14}" y1="${stampY + 70}" x2="${sideX + sidebarW - 14}" y2="${stampY + 70}" stroke="#E2DCD0" stroke-width="1" />
  <text x="${sideX + 26}" y="${stampY + 90}" font-family="Helvetica, Arial, sans-serif" font-size="10" font-weight="700" fill="#64748B">TIPOLOGIA:</text>
  <text x="${sideX + 128}" y="${stampY + 90}" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#111820">${escapeXml(styleLabel.slice(0, 32))}</text>

  <line x1="${sideX + 14}" y1="${stampY + 102}" x2="${sideX + sidebarW - 14}" y2="${stampY + 102}" stroke="#E2DCD0" stroke-width="1" />
  <text x="${sideX + 26}" y="${stampY + 122}" font-family="Helvetica, Arial, sans-serif" font-size="10" font-weight="700" fill="#64748B">CLIENTE:</text>
  <text x="${sideX + 128}" y="${stampY + 122}" font-family="Helvetica, Arial, sans-serif" font-size="11.8" font-weight="700" fill="#111820">${escapeXml(clientName.slice(0, 30))}</text>
  <text x="${sideX + 128}" y="${stampY + 138}" font-family="Helvetica, Arial, sans-serif" font-size="10.8" fill="#165B68">Tel / WhatsApp: ${escapeXml(clientPhone.slice(0, 24))}</text>

  <line x1="${sideX + 14}" y1="${stampY + 150}" x2="${sideX + sidebarW - 14}" y2="${stampY + 150}" stroke="#E2DCD0" stroke-width="1" />
  <text x="${sideX + 26}" y="${stampY + 170}" font-family="Helvetica, Arial, sans-serif" font-size="10" font-weight="700" fill="#64748B">DATA / PISO:</text>
  <text x="${sideX + 128}" y="${stampY + 170}" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#111820">${escapeXml(dateLabel)}  |  ${escapeXml(getFloorName(safeFloor))} (${floorLevelLabel})</text>

  <line x1="${sideX + 14}" y1="${stampY + 182}" x2="${sideX + sidebarW - 14}" y2="${stampY + 182}" stroke="#E2DCD0" stroke-width="1" />
  <text x="${sideX + 26}" y="${stampY + 202}" font-family="Helvetica, Arial, sans-serif" font-size="10" font-weight="700" fill="#64748B">ESTADO:</text>
  <text x="${sideX + 128}" y="${stampY + 202}" font-family="Helvetica, Arial, sans-serif" font-size="10.8" font-weight="700" fill="#14533C">PLANTA TÉCNICA OFICIAL LIMPA</text>
</svg>`;
}
