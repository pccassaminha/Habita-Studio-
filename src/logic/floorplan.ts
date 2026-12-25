import type { ElectricalPlanData } from './electrical.ts';

export type BuildingType = 'casa' | 'igreja' | 'escritorio' | 'loja' | 'restaurante';
export type WcDistributionMode = 'auto' | 'social_only' | 'master_suite' | 'all_suites';

export type BuildingArchetype =
  | 'vivenda_t2'
  | 'vivenda_t3'
  | 'vivenda_t4'
  | 'mansao'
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
  | 'lavandaria'
  | 'jacuzzi'
  | 'cinema'
  | 'academia'
  | 'spa_sauna'
  | 'adega'
  | 'brinquedoteca'
  | 'elevador';

export type ArchitecturalStyle =
  | 'livre'
  | 'europeu'
  | 'americano'
  | 'africa_sul'
  | 'brasil'
  | 'dubai'
  | 'tropical'
  | 'mediterraneo'
  | 'japones'
  | 'chines';

export type WallSide = 'north' | 'south' | 'east' | 'west';
export type OpeningKind = 'door' | 'window';
export type DoorStyle = 'simples' | 'dupla' | 'correr';
export type WindowStyle = 'correr' | 'basculante' | 'vitrine';
export type OpeningStyle = DoorStyle | WindowStyle;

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
  | 'guarda_roupa'
  | 'jacuzzi'
  | 'cinema_tela'
  | 'esteira_gym'
  | 'piano'
  | 'mesa_bilhar';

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
  mansao: 'Mansão de Alto Padrão',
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
  mansao: 'Porte-cochère, garagem dupla, living duplo, cinema, ginásio, spa/sauna, adega e suítes com closet e jacuzzi.',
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
  mansao: 'casa',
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
  jacuzzi: 'Jacuzzi na Suíte',
  cinema: 'Cinema Privativo',
  academia: 'Ginásio / Academia',
  spa_sauna: 'Spa / Sauna',
  adega: 'Adega & Bar',
  brinquedoteca: 'Sala de Jogos',
  elevador: 'Elevador',
};

export const ARCHITECTURAL_STYLE_LABELS: Record<ArchitecturalStyle, string> = {
  livre: 'Livre',
  europeu: 'Europeu',
  americano: 'Americano',
  africa_sul: 'África do Sul',
  brasil: 'Brasil',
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
  | 'sa_butterfly'
  | 'br_cantilever'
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
  africa_sul: {
    shortLabel: 'África do Sul',
    roofType: 'sa_butterfly',
    wallColor: '#E8E0D2',
    roofColor: '#2B3036',
    accentColor: '#B56B3E',
    trimColor: '#3A3E44',
    shutterColor: '#445348',
    woodColor: '#7E502E',
  },
  brasil: {
    shortLabel: 'Brasil',
    roofType: 'br_cantilever',
    wallColor: '#EFE8DC',
    roofColor: '#394047',
    accentColor: '#1B6E64',
    trimColor: '#3D322B',
    shutterColor: '#574234',
    woodColor: '#A96B3A',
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
  africa_sul: 'Estilo contemporâneo sul-africano (Sandton / Bushveld): pedra natural, aço escuro, varanda stoep com braai e integração com piscina.',
  brasil: 'Arquitetura contemporânea brasileira: grandes balanços, ripado em madeira cumaru, varanda gourmet integrada à sala e piscina.',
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
  africa_sul:
    'Inspiração Contemporâneo Sul-Africano (Sandton / Bushveld Estate): grandes vãos de vidro abrindo para stoep coberto com área de braai, pedra natural quente combinada com aço grafite escuro, telhado borboleta/inclinado em chapa escura e suítes voltadas para o jardim e piscina.',
  brasil:
    'Inspiração Contemporâneo Brasileiro: lajes em balanço generoso, forros e brises em madeira cumaru, integração total entre sala de estar, cozinha americana e varanda gourmet com churrasqueira voltada para a piscina, muita luz natural e ventilação cruzada.',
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
  jacuzzi: { label: 'Jacuzzi', width: 1.55, depth: 1.2, fill: '#CBEBF2', stroke: '#165B68' },
  cinema_tela: { label: 'Home Theater / Tela', width: 2.6, depth: 0.45, fill: '#2D3640', stroke: '#1D232A' },
  esteira_gym: { label: 'Estação Ginásio', width: 1.2, depth: 1.85, fill: '#CFD6DC', stroke: '#3B444E' },
  piano: { label: 'Piano de Cauda', width: 1.65, depth: 1.45, fill: '#2A2D34', stroke: '#111418' },
  mesa_bilhar: { label: 'Mesa de Bilhar', width: 2.2, depth: 1.25, fill: '#2C7A5B', stroke: '#5B4028' },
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
  /** Preferred pool placement inside real free yard (varied across models & layout flips) */
  poolPosition?: PoolPosition;
  hasPergola: boolean;
  wallColor: string;
  roofColor: string;
  accentColor: string;
  memorial: string;
  /** Honest architectural notes when a tight lot omits backyard/extras or adapts stories */
  fitNotes?: string[];
  rooms: RoomSpec[];
  openings?: OpeningSpec[];
  furniture?: FurnitureSpec[];
  electrical?: ElectricalPlanData;
}

export type PoolPosition = 'rear_right' | 'rear_left' | 'rear_center' | 'side_right' | 'side_left';

export const POOL_POSITIONS: readonly PoolPosition[] = [
  'rear_right',
  'rear_left',
  'rear_center',
  'side_right',
  'side_left',
] as const;

export interface PoolRect {
  x: number;
  z: number;
  width: number;
  depth: number;
  placement: PoolPosition;
}

/**
 * Single source of truth for swimming pool placement in REAL meters across
 * interactive 2D SVG, A3 technical PDF SVG, and the 3D maquette.
 * Never overlaps rooms and returns null if real unoccupied yard is too small.
 */
export function computePoolRect(
  spec: Pick<FloorPlanSpec, 'plotWidth' | 'plotDepth' | 'hasPool' | 'poolPosition'>,
  rooms: RoomSpec[],
): PoolRect | null {
  if (!spec.hasPool) return null;
  const maxZ = rooms.length > 0 ? Math.max(...rooms.map((r) => r.z + r.depth)) : 0;
  const maxX = rooms.length > 0 ? Math.max(...rooms.map((r) => r.x + r.width)) : 0;
  const minX = rooms.length > 0 ? Math.min(...rooms.map((r) => r.x)) : 0;
  const rearYard = round2(Math.max(0, spec.plotDepth - maxZ));
  const leftYard = round2(Math.max(0, minX));
  const rightYard = round2(Math.max(0, spec.plotWidth - maxX));

  const canRear = rearYard >= 1.9;
  const canLeft = leftYard >= 2.1;
  const canRight = rightYard >= 2.1;
  if (!canRear && !canLeft && !canRight) return null;

  const pref: PoolPosition = spec.poolPosition ?? 'rear_right';

  const makeRear = (align: 'rear_right' | 'rear_left' | 'rear_center'): PoolRect => {
    const width = round2(clamp(spec.plotWidth * 0.42, 2.6, 6.0));
    const depth = round2(clamp(rearYard - 0.65, 1.35, 3.4));
    const pad = 0.45;
    const x =
      align === 'rear_left'
        ? pad
        : align === 'rear_center'
          ? round2((spec.plotWidth - width) / 2)
          : round2(spec.plotWidth - width - pad);
    const z = round2(maxZ + (rearYard - depth) / 2);
    return { x: clamp(x, 0.25, Math.max(0.25, spec.plotWidth - width - 0.25)), z, width, depth, placement: align };
  };

  const makeSide = (side: 'side_left' | 'side_right'): PoolRect => {
    const yard = side === 'side_left' ? leftYard : rightYard;
    const width = round2(clamp(yard - 0.6, 1.5, 3.0));
    const depth = round2(clamp(spec.plotDepth * 0.28, 3.0, 6.0));
    const x =
      side === 'side_left'
        ? round2((leftYard - width) / 2)
        : round2(maxX + (rightYard - width) / 2);
    const z = round2(clamp(spec.plotDepth - depth - 0.6, 0.6, Math.max(0.6, spec.plotDepth - depth - 0.35)));
    return { x, z, width, depth, placement: side };
  };

  if (pref === 'side_left') {
    if (canLeft) return makeSide('side_left');
    if (canRear) return makeRear('rear_left');
    return makeSide('side_right');
  }
  if (pref === 'side_right') {
    if (canRight) return makeSide('side_right');
    if (canRear) return makeRear('rear_right');
    return makeSide('side_left');
  }
  if (pref === 'rear_left') {
    if (canRear) return makeRear('rear_left');
    if (canLeft) return makeSide('side_left');
    return makeSide('side_right');
  }
  if (pref === 'rear_center') {
    if (canRear) return makeRear('rear_center');
    if (canRight) return makeSide('side_right');
    return makeSide('side_left');
  }
  if (canRear) return makeRear('rear_right');
  if (canRight) return makeSide('side_right');
  return makeSide('side_left');
}

function parsePtNumberToken(token: string): number | null {
  const clean = token.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/^\d+$/.test(clean)) return Number.parseInt(clean, 10);
  const words: Record<string, number> = {
    um: 1,
    uma: 1,
    dois: 2,
    duas: 2,
    tres: 3,
    quatro: 4,
    cinco: 5,
    seis: 6,
    sete: 7,
    oito: 8,
    nove: 9,
    dez: 10,
  };
  return words[clean] ?? null;
}

function extractRequestedCount(text: string, nounRegex: RegExp): number | null {
  const normalized = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const match = normalized.match(nounRegex);
  if (!match) return null;
  return parsePtNumberToken(match[1]);
}

function auditRealisticRequestsAndStories(params: {
  archetype: BuildingArchetype;
  buildingType: BuildingType;
  w: number;
  d: number;
  requestedStories: number;
  customExtras?: string;
  modules: Set<ProjectModule>;
}): { stories: number; notes: string[]; maxJacuzzis: number } {
  const notes: string[] = [];
  const area = params.w * params.d;
  let stories = params.requestedStories;
  const extrasText = params.customExtras?.trim() ?? '';
  let maxJacuzzis = params.modules.has('jacuzzi')
    ? params.archetype === 'mansao'
      ? 2
      : 1
    : 0;

  // 1. Audit unrealistic counts & detect luxury keywords in free-text customExtras
  if (extrasText) {
    const normExtras = extrasText
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    if (/\b(?:cinema|home\s*theater|sala\s*de\s*cinema)\b/.test(normExtras)) {
      params.modules.add('cinema');
    }
    if (/\b(?:academia|ginasio|gym|fitness|musculacao)\b/.test(normExtras)) {
      params.modules.add('academia');
    }
    if (/\b(?:sauna|spa|vapor|wellness)\b/.test(normExtras)) {
      params.modules.add('spa_sauna');
    }
    if (/\b(?:adega|bar\s*lounge|wine|garrafeira)\b/.test(normExtras)) {
      params.modules.add('adega');
    }
    if (/\b(?:bilhar|sinuca|sala\s*de\s*jogos|brinquedoteca|games)\b/.test(normExtras)) {
      params.modules.add('brinquedoteca');
    }
    if (/\b(?:elevador|ascensor)\b/.test(normExtras)) {
      params.modules.add('elevador');
    }

    const reqGarages = extractRequestedCount(
      extrasText,
      /\b(\d+|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez)\s*(?:garagens|garagem|vagas|carro|carros)\b/,
    );
    if (reqGarages !== null) {
      const maxGarages =
        params.archetype === 'mansao'
          ? area < 260
            ? 2
            : area < 500
              ? 3
              : area < 850
                ? 4
                : 6
          : area < 140
            ? 1
            : area < 280
              ? 2
              : area < 480
                ? 3
                : 4;
      if (reqGarages > maxGarages) {
        notes.push(
          `Pedido de ${reqGarages} garagens/vagas é inviável no lote real de ${params.w}×${params.d}m (${area.toFixed(0)} m²): ajustado para no máximo ${maxGarages} vaga(s) real(is).`,
        );
      }
    }

    const reqPools = extractRequestedCount(
      extrasText,
      /\b(\d+|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez)\s*(?:piscinas|piscina)\b/,
    );
    if (reqPools !== null) {
      const maxPools = area >= 520 ? 2 : 1;
      if (reqPools > maxPools) {
        notes.push(
          `Pedido de ${reqPools} piscinas não cabe realisticamente em ${params.w}×${params.d}m (${area.toFixed(0)} m²): mantida no máximo ${maxPools} piscina real (quando há quintal livre).`,
        );
      }
    }

    const mentionsJacuzzi = /\b(?:jacuzzi|jacuzzis|jacuse|jacuses|hidromassagem|banheira\s*de\s*hidro)\b/i.test(
      extrasText,
    );
    const reqJacuzzis = extractRequestedCount(
      extrasText,
      /\b(\d+|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez)\s*(?:jacuzzis|jacuzzi|jacuses|jacuse|hidromassagens|hidromassagem)\b/,
    );
    if (mentionsJacuzzi || reqJacuzzis !== null) {
      params.modules.add('jacuzzi');
      const allowedMax =
        params.archetype === 'mansao'
          ? 3
          : params.archetype === 'vivenda_t4' || params.archetype === 'vivenda_t3'
            ? 2
            : params.buildingType === 'casa'
              ? 1
              : 0;
      const wanted = Math.max(1, reqJacuzzis ?? (params.archetype === 'mansao' ? 2 : 1));
      maxJacuzzis = Math.min(wanted, allowedMax);
      if (reqJacuzzis !== null && reqJacuzzis > allowedMax) {
        notes.push(
          allowedMax === 0
            ? `Jacuzzi não aplicável neste tipo de edificação comercial/institucional.`
            : `Pedido de ${reqJacuzzis} jacuzzis foi limitado a no máximo ${allowedMax} unidade(s) nas suítes com espaço real suficiente.`,
        );
      }
    }

    const reqKitchens = extractRequestedCount(
      extrasText,
      /\b(\d+|um|uma|dois|duas|tres|quatro|cinco|seis)\s*(?:cozinhas|cozinha)\b/,
    );
    if (reqKitchens !== null && reqKitchens > 2 && params.buildingType === 'casa') {
      notes.push(
        `Pedido de ${reqKitchens} cozinhas em lote residencial de ${params.w}×${params.d}m foi limitado para preservar dimensões habitáveis reais.`,
      );
    }

    const reqBedrooms = extractRequestedCount(
      extrasText,
      /\b(\d+|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito)\s*(?:quartos|quarto|suites|suite)\b/,
    );
    const tMatch = extrasText.toLowerCase().match(/\bt([3-8])\b/);
    const bedroomCount = Math.max(reqBedrooms ?? 0, tMatch ? Number.parseInt(tMatch[1], 10) : 0);
    if (bedroomCount >= 4 && params.buildingType === 'casa' && stories === 1) {
      const minSingleFloorArea = bedroomCount * 38;
      if (area < minSingleFloorArea) {
        const neededStories = area < minSingleFloorArea * 0.62 ? 3 : 2;
        stories = Math.max(stories, neededStories);
        notes.push(
          `Terreno compacto (${params.w}×${params.d}m) para ${bedroomCount} quartos no térreo: adaptado automaticamente para ${getStoryLabel(stories)} para manter conforto e medidas reais.`,
        );
      }
    }
  }

  // 2. Smart multi-story auto-adaptation when a small lot cannot comfortably hold the archetype on 1 floor
  if (params.buildingType === 'casa' && stories === 1) {
    const needsMulti =
      (params.archetype === 'mansao' && area < 340) ||
      (params.archetype === 'vivenda_t4' && area < 165) ||
      (params.archetype === 'vivenda_t3' && area < 125) ||
      (params.archetype === 'vivenda_t2' && area < 88);
    if (needsMulti) {
      stories =
        params.archetype === 'mansao'
          ? area < 170
            ? 3
            : 2
          : area < 82 && params.archetype === 'vivenda_t4'
            ? 3
            : 2;
      notes.push(
        `Terreno compacto (${params.w}×${params.d}m) para ${ARCHETYPE_LABELS[params.archetype]} em 1 piso: adaptado automaticamente para ${getStoryLabel(stories)} (R/C + pisos superiores) para preservar dimensões reais.`,
      );
    }
  }

  // 3. Tiny lot garage realism note
  if (params.modules.has('garagem') && (params.w < 7.0 || area < 84) && params.buildingType === 'casa') {
    notes.push(
      `Lote estreito (${params.w}×${params.d}m): a garagem foi dimensionada de forma compacta para não sufocar a sala e os quartos.`,
    );
  }

  return { stories, notes, maxJacuzzis };
}

function pickDefaultPoolPosition(seed: string): PoolPosition {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return POOL_POSITIONS[hash % POOL_POSITIONS.length];
}

export interface AreaBreakdown {
  terrainArea: number;
  footprintWidth: number;
  footprintDepth: number;
  footprintArea: number;
  usefulRoomsArea: number;
  totalBuiltArea: number;
  occupancyPercent: number;
  frontSetback: number;
  rearYardDepth: number;
  rearYardArea: number;
  hasQuintal: boolean;
  sideLeftSetback: number;
  sideRightSetback: number;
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
  profissional: 3500,
  acessoCompleto: 3500,
} as const;

export function getFloorRooms(spec: FloorPlanSpec, floorIndex: number): RoomSpec[] {
  if (floorIndex <= 0) return spec.rooms;
  // Upper floors only rise over the main building footprint (never duplicate backyard annexes or open garden patios into upper floors)
  const upperCandidates = spec.rooms.filter(
    (r) =>
      r.kind !== 'annex' &&
      r.id !== 'anexo_wc' &&
      r.id !== 'area_gourmet' &&
      r.id !== 'patio_interno',
  );
  const sourceRooms = upperCandidates.length >= 2 ? upperCandidates : spec.rooms;
  let bedroomCounter = 1;
  let bathCounter = 1;
  return sourceRooms.map((room, idx) => {
    if (spec.archetype === 'mansao') {
      const isRooftop = floorIndex >= 2;
      const lowerName = room.name.toLowerCase();
      if (room.id === 'elevador') {
        return { ...room, name: `Elevador (${floorIndex}º)` };
      }
      if (room.kind === 'garage') {
        return {
          ...room,
          name: isRooftop ? `Solário Panorâmico (${floorIndex}º)` : `Terraço Panorâmico (${floorIndex}º)`,
          kind: 'terrace',
          floorColor: '#E8DFCF',
        };
      }
      if (room.kind === 'terrace') {
        return {
          ...room,
          name: isRooftop ? `Rooftop Lounge (${floorIndex}º)` : `Varanda Panorâmica (${floorIndex}º)`,
          kind: 'terrace',
          floorColor: '#E6D9C7',
        };
      }
      if (room.kind === 'corridor') {
        return { ...room, name: `Galeria Superior (${floorIndex}º)` };
      }
      if (room.kind === 'bath') {
        return { ...room, name: `${room.name} (${floorIndex}º)` };
      }
      if (room.kind === 'closet') {
        return { ...room, name: `Closet Master (${floorIndex}º)` };
      }
      if (room.id === 'sala' || room.kind === 'living') {
        return {
          ...room,
          name: isRooftop ? `Sky Lounge & Bar (${floorIndex}º)` : `Mezanino / Sala Íntima (${floorIndex}º)`,
          kind: 'living',
          floorColor: '#EDE4D4',
        };
      }
      if (room.id === 'jantar' || room.kind === 'dining') {
        return {
          ...room,
          name: isRooftop ? `Sala de Jogos Sky (${floorIndex}º)` : `Biblioteca / Home Office (${floorIndex}º)`,
          kind: isRooftop ? 'living' : 'office',
          floorColor: '#E6E2D8',
        };
      }
      if (room.id === 'cozinha' || room.kind === 'kitchen') {
        return {
          ...room,
          name: isRooftop ? `Copa Gourmet Sky (${floorIndex}º)` : `Sala de Estudo / Lounge (${floorIndex}º)`,
          kind: isRooftop ? 'kitchen' : 'office',
          floorColor: '#ECE7DC',
        };
      }
      if (room.id === 'adega' || lowerName.includes('adega')) {
        return {
          ...room,
          name: `Rouparia / Apoio (${floorIndex}º)`,
          kind: 'storage',
          floorColor: '#E9E6DE',
        };
      }
      if (room.id === 'cinema' || lowerName.includes('cinema')) {
        return {
          ...room,
          name: isRooftop ? `Mirante Lounge (${floorIndex}º)` : `Home Theater VIP (${floorIndex}º)`,
          kind: 'living',
          floorColor: '#DDE0E5',
        };
      }
      if (room.id === 'academia' || lowerName.includes('ginásio') || lowerName.includes('academia')) {
        return {
          ...room,
          name: isRooftop ? `Yoga & Wellness (${floorIndex}º)` : `Ginásio / Fitness (${floorIndex}º)`,
          kind: 'office',
          floorColor: '#E2E9EB',
        };
      }
      if (room.id === 'spa_sauna' || lowerName.includes('sauna') || lowerName.includes('spa')) {
        return {
          ...room,
          name: `Suíte Spa (${floorIndex}º)`,
          kind: 'bedroom',
          floorColor: '#E0ECEB',
        };
      }
      if (room.id === 'brinquedoteca' || lowerName.includes('jogos')) {
        return {
          ...room,
          name: `Sala de Jogos (${floorIndex}º)`,
          kind: 'living',
          floorColor: '#E8E3D9',
        };
      }
      if (room.kind === 'bedroom') {
        const label =
          lowerName.includes('master') || room.id === 'suite'
            ? isRooftop
              ? 'Suíte Presidencial Sky'
              : 'Suíte Master Presidencial'
            : `Suíte Júnior ${bedroomCounter++}`;
        return {
          ...room,
          name: `${label} (${floorIndex}º)`,
          kind: 'bedroom',
          floorColor: '#EFE4CC',
        };
      }
      return { ...room, name: `${room.name} (${floorIndex}º)` };
    }
    if (spec.buildingType === 'casa') {
      const isCompactDuplex = spec.archetype === 'casa_compacta';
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
      if (room.kind === 'living') {
        return {
          ...room,
          name: isCompactDuplex ? `Mezanino / Sala Íntima (${floorIndex}º)` : `Sala Íntima (${floorIndex}º)`,
          kind: 'living',
          floorColor: '#EDE4D4',
        };
      }
      if (room.kind === 'kitchen' || room.kind === 'dining') {
        const hasUpperTerrace =
          isCompactDuplex ||
          Boolean(spec.modules?.includes('terraco_lazer') || spec.modules?.includes('varanda'));
        if (hasUpperTerrace && isCompactDuplex) {
          return {
            ...room,
            name: `Terraço / Varanda (${floorIndex}º)`,
            kind: 'terrace',
            floorColor: '#E5DCCB',
          };
        }
        return {
          ...room,
          name: `Home Office / Estudo (${floorIndex}º)`,
          kind: 'office',
          floorColor: '#ECE7DC',
        };
      }
      if (room.kind === 'office') {
        if (isCompactDuplex) {
          const bedLabel = bedroomCounter === 1 ? 'Suíte Principal' : `Quarto ${String(bedroomCounter).padStart(2, '0')}`;
          bedroomCounter += 1;
          return {
            ...room,
            name: `${bedLabel} (${floorIndex}º)`,
            kind: 'bedroom',
            floorColor: '#EFE4CC',
          };
        }
        return { ...room, name: `Escritório (${floorIndex}º)`, kind: 'office' };
      }
      if (room.kind === 'storage') {
        if (isCompactDuplex && room.id === 'closet') {
          return {
            ...room,
            name: `Closet (${floorIndex}º)`,
            kind: 'closet',
            floorColor: '#EFE9DD',
          };
        }
        return {
          ...room,
          name: `Rouparia / Closet (${floorIndex}º)`,
          kind: 'closet',
          floorColor: '#EFE9DD',
        };
      }
      if (room.kind === 'retail') {
        const bedLabel = bedroomCounter === 1 ? 'Suíte / Estúdio' : `Quarto ${String(bedroomCounter).padStart(2, '0')}`;
        bedroomCounter += 1;
        return {
          ...room,
          name: `${bedLabel} (${floorIndex}º)`,
          kind: 'bedroom',
          floorColor: '#EFE4CC',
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

interface SharedWall {
  a: RoomSpec;
  b: RoomSpec;
  sideOnA: WallSide;
  sideOnB: WallSide;
  overlapStart: number;
  overlapEnd: number;
  length: number;
}

interface ExteriorWallSegment {
  room: RoomSpec;
  side: WallSide;
  start: number; // local offset along room wall (0..edgeLen)
  end: number;
  length: number;
}

function isPublicBathRoom(room: RoomSpec): boolean {
  if (room.kind !== 'bath') return false;
  const id = room.id.toLowerCase();
  const name = room.name.toLowerCase();
  if (id === 'wc_social' || id === 'wc_apoio' || id === 'wc' || id === 'anexo_wc') return true;
  if (/social|apoio|fi[eé]is|corporativo|clientes|andar|anexo/.test(name)) return true;
  if (/su[ií]te|suite|master|quarto/.test(name) || id.includes('suite')) return false;
  return true;
}

function isSuiteBathRoom(room: RoomSpec): boolean {
  return room.kind === 'bath' && !isPublicBathRoom(room);
}

function findSharedWalls(rooms: RoomSpec[]): SharedWall[] {
  const shared: SharedWall[] = [];
  const tol = 0.08;
  for (let i = 0; i < rooms.length; i++) {
    const a = rooms[i];
    for (let j = i + 1; j < rooms.length; j++) {
      const b = rooms[j];
      // Horizontal shared wall (north/south)
      if (Math.abs(a.z + a.depth - b.z) <= tol || Math.abs(b.z + b.depth - a.z) <= tol) {
        const start = Math.max(a.x, b.x);
        const end = Math.min(a.x + a.width, b.x + b.width);
        const length = round2(end - start);
        if (length >= 0.72) {
          const aIsNorth = a.z < b.z;
          shared.push({
            a,
            b,
            sideOnA: aIsNorth ? 'south' : 'north',
            sideOnB: aIsNorth ? 'north' : 'south',
            overlapStart: round2(start),
            overlapEnd: round2(end),
            length,
          });
        }
      }
      // Vertical shared wall (west/east)
      if (Math.abs(a.x + a.width - b.x) <= tol || Math.abs(b.x + b.width - a.x) <= tol) {
        const start = Math.max(a.z, b.z);
        const end = Math.min(a.z + a.depth, b.z + b.depth);
        const length = round2(end - start);
        if (length >= 0.72) {
          const aIsWest = a.x < b.x;
          shared.push({
            a,
            b,
            sideOnA: aIsWest ? 'east' : 'west',
            sideOnB: aIsWest ? 'west' : 'east',
            overlapStart: round2(start),
            overlapEnd: round2(end),
            length,
          });
        }
      }
    }
  }
  return shared;
}

function findExteriorWallSegments(room: RoomSpec, allRooms: RoomSpec[]): ExteriorWallSegment[] {
  const tol = 0.08;
  const sides: WallSide[] = ['north', 'south', 'west', 'east'];
  const result: ExteriorWallSegment[] = [];

  for (const side of sides) {
    const isHoriz = side === 'north' || side === 'south';
    const edgeLen = isHoriz ? room.width : room.depth;
    const baseCoord = isHoriz ? room.x : room.z;
    const wallCoord =
      side === 'north'
        ? room.z
        : side === 'south'
          ? room.z + room.depth
          : side === 'west'
            ? room.x
            : room.x + room.width;

    // Gather occluded intervals from any adjacent room touching this wall
    const blocked: Array<[number, number]> = [];
    for (const other of allRooms) {
      if (other.id === room.id) continue;
      const touches =
        side === 'north'
          ? Math.abs(other.z + other.depth - wallCoord) <= tol
          : side === 'south'
            ? Math.abs(other.z - wallCoord) <= tol
            : side === 'west'
              ? Math.abs(other.x + other.width - wallCoord) <= tol
              : Math.abs(other.x - wallCoord) <= tol;
      if (!touches) continue;
      const oStart = (isHoriz ? other.x : other.z) - baseCoord;
      const oEnd = (isHoriz ? other.x + other.width : other.z + other.depth) - baseCoord;
      const s = Math.max(0, oStart);
      const e = Math.min(edgeLen, oEnd);
      if (e - s > 0.04) blocked.push([s, e]);
    }

    blocked.sort((u, v) => u[0] - v[0]);
    let cursor = 0;
    for (const [bStart, bEnd] of blocked) {
      if (bStart - cursor >= 0.72) {
        result.push({
          room,
          side,
          start: round2(cursor),
          end: round2(bStart),
          length: round2(bStart - cursor),
        });
      }
      cursor = Math.max(cursor, bEnd);
    }
    if (edgeLen - cursor >= 0.72) {
      result.push({
        room,
        side,
        start: round2(cursor),
        end: round2(edgeLen),
        length: round2(edgeLen - cursor),
      });
    }
  }

  return result;
}

export function generateDefaultOpenings(rooms: RoomSpec[], floorIndex = 0): OpeningSpec[] {
  const openings: OpeningSpec[] = [];
  if (rooms.length === 0) return openings;

  const minZ = Math.min(...rooms.map((r) => r.z));
  const maxZ = Math.max(...rooms.map((r) => r.z + r.depth));
  const sharedWalls = findSharedWalls(rooms);
  const extByRoom = new Map<string, ExteriorWallSegment[]>(
    rooms.map((r) => [r.id, findExteriorWallSegments(r, rooms)]),
  );

  // Track occupied intervals per room+wall (in world coordinates along that wall) to prevent overlapping openings
  const occupiedOnWall = new Map<string, Array<[number, number]>>();
  const wallKey = (roomId: string, side: WallSide) => `${roomId}|${side}`;

  const canFitOnRoomWall = (room: RoomSpec, side: WallSide, localStart: number, width: number, pad = 0.14): boolean => {
    const isHoriz = side === 'north' || side === 'south';
    const edgeLen = isHoriz ? room.width : room.depth;
    if (localStart < 0.06 || localStart + width > edgeLen - 0.06) return false;
    const wStart = (isHoriz ? room.x : room.z) + localStart;
    const wEnd = wStart + width;
    const existing = occupiedOnWall.get(wallKey(room.id, side)) ?? [];
    return !existing.some(([es, ee]) => wStart < ee + pad && wEnd > es - pad);
  };

  const reserveOnRoomWall = (room: RoomSpec, side: WallSide, localStart: number, width: number) => {
    const isHoriz = side === 'north' || side === 'south';
    const wStart = (isHoriz ? room.x : room.z) + localStart;
    const wEnd = wStart + width;
    const key = wallKey(room.id, side);
    const list = occupiedOnWall.get(key) ?? [];
    list.push([wStart, wEnd]);
    occupiedOnWall.set(key, list);
  };

  let opCounter = 0;

  const placeExteriorOpening = (
    room: RoomSpec,
    seg: ExteriorWallSegment,
    kind: OpeningKind,
    style: OpeningStyle,
    preferredW: number,
    preferSide: 'start' | 'center' | 'end' = 'center',
  ): boolean => {
    const minW = kind === 'window' ? 0.55 : 0.7;
    const maxW = seg.length - 0.18;
    if (maxW < minW) return false;
    const width = round2(Math.min(preferredW, maxW));

    const candidates: number[] =
      preferSide === 'start'
        ? [seg.start + 0.16, seg.start + (seg.length - width) / 2, seg.end - width - 0.16]
        : preferSide === 'end'
          ? [seg.end - width - 0.16, seg.start + (seg.length - width) / 2, seg.start + 0.16]
          : [seg.start + (seg.length - width) / 2, seg.start + 0.16, seg.end - width - 0.16];

    for (const rawOff of candidates) {
      const off = round2(clamp(rawOff, seg.start + 0.08, seg.end - width - 0.08));
      if (canFitOnRoomWall(room, seg.side, off, width, 0.18)) {
        reserveOnRoomWall(room, seg.side, off, width);
        openings.push({
          id: `op-${kind === 'door' ? 'door' : 'win'}-${floorIndex}-${room.id}-${opCounter++}`,
          roomId: room.id,
          kind,
          style,
          wall: seg.side,
          offset: off,
          width,
          flip: false,
          floorIndex,
        });
        return true;
      }
    }
    return false;
  };

  // Interior door graph tracking
  const connectedPairs = new Set<string>();
  const adjacency = new Map<string, Set<string>>(rooms.map((r) => [r.id, new Set()]));
  const pairKey = (id1: string, id2: string) => (id1 < id2 ? `${id1}::${id2}` : `${id2}::${id1}`);

  const pickDoorOwner = (a: RoomSpec, b: RoomSpec): { owner: RoomSpec; other: RoomSpec } => {
    // Architectural convention: door swings INTO the destination/private room (bath, closet, bedroom, storage, office)
    const rank = (r: RoomSpec): number => {
      if (r.kind === 'bath') return 10;
      if (r.kind === 'closet') return 9;
      if (r.kind === 'bedroom') return 8;
      if (r.kind === 'storage') return 7;
      if (r.kind === 'office') return 6;
      if (r.kind === 'kitchen') return 5;
      if (r.kind === 'living' || r.kind === 'dining' || r.kind === 'nave') return 4;
      if (r.kind === 'corridor') return 2;
      if (r.kind === 'terrace') return 1;
      return 3;
    };
    return rank(a) >= rank(b) ? { owner: a, other: b } : { owner: b, other: a };
  };

  const placeInteriorDoor = (
    sw: SharedWall,
    preferredW?: number,
    style: OpeningStyle = 'simples',
  ): boolean => {
    const pk = pairKey(sw.a.id, sw.b.id);
    if (connectedPairs.has(pk)) return true;

    const { owner, other } = pickDoorOwner(sw.a, sw.b);
    const ownerSide = owner.id === sw.a.id ? sw.sideOnA : sw.sideOnB;
    const otherSide = owner.id === sw.a.id ? sw.sideOnB : sw.sideOnA;
    const isHoriz = ownerSide === 'north' || ownerSide === 'south';

    const defaultW =
      owner.kind === 'bath' || owner.kind === 'closet'
        ? 0.7
        : (owner.kind === 'corridor' && other.kind === 'corridor') ||
            (owner.kind === 'kitchen' && other.kind === 'living') ||
            (owner.kind === 'living' && other.kind === 'kitchen') ||
            (owner.kind === 'corridor' && other.kind === 'living') ||
            (owner.kind === 'living' && other.kind === 'corridor')
          ? 0.95
          : owner.kind === 'nave' || other.kind === 'nave'
            ? 1.15
            : 0.8;

    const targetW = preferredW ?? defaultW;
    const maxAvail = sw.length - 0.14;
    if (maxAvail < 0.62) return false;
    const width = round2(Math.min(targetW, maxAvail));

    const ownerBase = isHoriz ? owner.x : owner.z;
    const otherBase = isHoriz ? other.x : other.z;
    const segStartOwner = sw.overlapStart - ownerBase;
    const segEndOwner = sw.overlapEnd - ownerBase;

    const margin = Math.min(0.22, Math.max(0.08, (sw.length - width) / 2));
    const candidates = [
      segStartOwner + margin,
      segStartOwner + (sw.length - width) / 2,
      segEndOwner - width - margin,
    ];

    for (const rawOff of candidates) {
      const offOwner = round2(clamp(rawOff, segStartOwner + 0.06, segEndOwner - width - 0.06));
      const worldStart = ownerBase + offOwner;
      const offOther = round2(worldStart - otherBase);
      if (
        canFitOnRoomWall(owner, ownerSide, offOwner, width, 0.14) &&
        canFitOnRoomWall(other, otherSide, offOther, width, 0.14)
      ) {
        reserveOnRoomWall(owner, ownerSide, offOwner, width);
        reserveOnRoomWall(other, otherSide, offOther, width);
        connectedPairs.add(pk);
        adjacency.get(sw.a.id)?.add(sw.b.id);
        adjacency.get(sw.b.id)?.add(sw.a.id);
        openings.push({
          id: `op-door-${floorIndex}-${owner.id}-${opCounter++}`,
          roomId: owner.id,
          kind: 'door',
          style,
          wall: ownerSide,
          offset: offOwner,
          width,
          flip: false,
          floorIndex,
        });
        return true;
      }
    }
    return false;
  };

  // 1. Group rooms into connected footprint components (separating detached backyard annex / pavilion)
  const rawAdj = new Map<string, Set<string>>(rooms.map((r) => [r.id, new Set()]));
  for (const sw of sharedWalls) {
    // Do not merge independent street shop with house interior if it has a street entrance
    if (sw.a.kind === 'retail' || sw.b.kind === 'retail') continue;
    rawAdj.get(sw.a.id)?.add(sw.b.id);
    rawAdj.get(sw.b.id)?.add(sw.a.id);
  }

  const visitedComp = new Set<string>();
  const components: RoomSpec[][] = [];
  const roomById = new Map(rooms.map((r) => [r.id, r]));

  for (const r of rooms) {
    if (visitedComp.has(r.id)) continue;
    const comp: RoomSpec[] = [];
    const queue = [r.id];
    visitedComp.add(r.id);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      const roomObj = roomById.get(curr);
      if (roomObj) comp.push(roomObj);
      for (const nxt of rawAdj.get(curr) ?? []) {
        if (!visitedComp.has(nxt)) {
          visitedComp.add(nxt);
          queue.push(nxt);
        }
      }
    }
    components.push(comp);
  }

  // 2. Place Exterior Entrance Doors (STRICTLY on entry/service/garage/shop rooms — NEVER on bedrooms/baths/closets!)
  const pickPrimaryEntryRoom = (comp: RoomSpec[]): RoomSpec | null => {
    const scoreEntry = (r: RoomSpec): number => {
      const segs = extByRoom.get(r.id) ?? [];
      if (segs.length === 0) return -1000;
      const hasNorth = segs.some((s) => s.side === 'north' && Math.abs(r.z - minZ) <= 0.35);
      const isFrontTerrace = r.kind === 'terrace' && (hasNorth || /varanda|recep|átrio|acesso/i.test(r.name));
      if (r.kind === 'retail') return 120 + (hasNorth ? 20 : 0);
      if (isFrontTerrace) return 110 + (hasNorth ? 20 : 0);
      if (r.kind === 'living') return 100 + (hasNorth ? 25 : 0);
      if (r.kind === 'dining') return 95 + (hasNorth ? 20 : 0);
      if (r.kind === 'office' && /open|recep/i.test(r.name)) return 95 + (hasNorth ? 20 : 0);
      if (r.kind === 'nave') return 90 + (hasNorth ? 15 : 0);
      if (r.kind === 'annex') return 85;
      if (r.kind === 'terrace') return 70;
      if (r.kind === 'office') return 60;
      if (r.kind === 'corridor') return 50;
      if (r.kind === 'kitchen') return 30;
      return -100;
    };
    const sorted = [...comp].sort((a, b) => scoreEntry(b) - scoreEntry(a));
    return sorted[0] && scoreEntry(sorted[0]) > 0 ? sorted[0] : null;
  };

  const primaryEntries = new Map<RoomSpec[], RoomSpec>();
  for (const comp of components) {
    const entry = pickPrimaryEntryRoom(comp);
    if (entry) {
      primaryEntries.set(comp, entry);
      const segs = extByRoom.get(entry.id) ?? [];
      const sideOrder: WallSide[] =
        entry.kind === 'annex' || entry.id === 'area_gourmet'
          ? ['north', 'west', 'east', 'south']
          : ['north', 'west', 'east', 'south'];
      const bestSeg = [...segs].sort((a, b) => {
        const ai = sideOrder.indexOf(a.side);
        const bi = sideOrder.indexOf(b.side);
        if (ai !== bi) return ai - bi;
        return b.length - a.length;
      })[0];

      if (bestSeg) {
        const entryW =
          entry.kind === 'nave' || entry.id === 'recepcao'
            ? 1.3
            : entry.kind === 'retail' || entry.kind === 'dining' || entry.kind === 'office'
              ? 1.1
              : 0.9;
        const entryStyle: OpeningStyle =
          entry.kind === 'nave' || entry.id === 'recepcao' ? 'dupla' : 'simples';
        placeExteriorOpening(entry, bestSeg, 'door', entryStyle, entryW, entry.kind === 'living' ? 'start' : 'center');
      }
    }

    // Garage vehicle gates & rear laundry/marquise service doors
    for (const room of comp) {
      const segs = extByRoom.get(room.id) ?? [];
      if (room.kind === 'garage') {
        const gateSeg = segs.find((s) => s.side === 'north') ?? segs.sort((a, b) => b.length - a.length)[0];
        if (gateSeg) {
          const gateW = round2(Math.min(2.8, Math.max(2.0, gateSeg.length * 0.62)));
          placeExteriorOpening(room, gateSeg, 'door', 'correr', gateW, 'center');
        }
      } else if (
        room.id !== entry?.id &&
        ((room.kind === 'terrace' && Math.abs(room.z + room.depth - maxZ) <= 0.35) ||
          room.id === 'lavandaria' ||
          room.id === 'lavandaria_extra')
      ) {
        const backSeg = segs.find((s) => s.side === 'south') ?? segs.find((s) => s.side === 'west' || s.side === 'east');
        if (backSeg) {
          placeExteriorOpening(room, backSeg, 'door', 'simples', 0.8, 'start');
        }
      }
    }
  }

  // 3. Place Architecturally Priority Interior Doors
  const hasCorridorInPlan = rooms.some((r) => r.kind === 'corridor');
  const roomsWithSuiteDoor = new Set<string>();
  const garageHasInteriorDoor = new Set<string>();

  const pairMatchesKinds = (sw: SharedWall, k1: RoomKind, k2: RoomKind) =>
    (sw.a.kind === k1 && sw.b.kind === k2) || (sw.a.kind === k2 && sw.b.kind === k1);

  const suiteBathMatchesBedroom = (bath: RoomSpec, bed: RoomSpec): boolean => {
    const bn = bath.name.toLowerCase();
    const rn = bed.name.toLowerCase();
    if (bn.includes('master') || bath.id === 'wc_suite') {
      return rn.includes('master') || rn.includes('suíte') || rn.includes('suite') || bed.id === 'suite' || rn.includes('principal') || rn.includes('casal');
    }
    const numMatch = bn.match(/(\d+)/);
    if (numMatch) {
      return rn.includes(numMatch[1]) || bed.id.includes(numMatch[1]);
    }
    return true;
  };

  // Pass 3A: Spine & primary functional connections
  for (const sw of sharedWalls) {
    if (sw.a.kind === 'retail' || sw.b.kind === 'retail') continue;

    // Corridor <-> Corridor (e.g., central Corredor <-> Hall Íntimo)
    if (pairMatchesKinds(sw, 'corridor', 'corridor')) {
      placeInteriorDoor(sw, 0.95, 'correr');
      continue;
    }

    // Front Varanda / Átrio <-> Sala / Nave / Corredor
    if (
      pairMatchesKinds(sw, 'terrace', 'living') ||
      pairMatchesKinds(sw, 'terrace', 'corridor') ||
      pairMatchesKinds(sw, 'terrace', 'nave')
    ) {
      const terr = sw.a.kind === 'terrace' ? sw.a : sw.b;
      if (terr.id !== 'lavandaria') {
        placeInteriorDoor(sw, sw.a.kind === 'nave' || sw.b.kind === 'nave' ? 1.25 : 0.9, sw.a.kind === 'nave' || sw.b.kind === 'nave' ? 'dupla' : 'simples');
        continue;
      }
    }

    // Sala <-> Corredor (main living-to-hallway spine!)
    if (pairMatchesKinds(sw, 'living', 'corridor')) {
      placeInteriorDoor(sw, 0.95, 'simples');
      continue;
    }

    // Sala <-> Cozinha (open social-kitchen passage!)
    if (pairMatchesKinds(sw, 'living', 'kitchen')) {
      placeInteriorDoor(sw, 0.95, 'correr');
      continue;
    }

    // Corredor <-> Cozinha (direct kitchen circulation in multi-wing plans)
    if (pairMatchesKinds(sw, 'corridor', 'kitchen')) {
      placeInteriorDoor(sw, 0.85, 'simples');
      continue;
    }

    // Cozinha <-> Lavandaria / Marquise / Despensa
    if (pairMatchesKinds(sw, 'kitchen', 'terrace') || pairMatchesKinds(sw, 'kitchen', 'storage')) {
      placeInteriorDoor(sw, 0.8, 'simples');
      continue;
    }

    // Corredor <-> Bedroom (private bedroom doors ALWAYS open off the corridor!)
    if (pairMatchesKinds(sw, 'corridor', 'bedroom')) {
      placeInteriorDoor(sw, 0.8, 'simples');
      continue;
    }

    // Corredor <-> Public WC Social / WC Apoio (100% public access without entering any bedroom!)
    if (pairMatchesKinds(sw, 'corridor', 'bath')) {
      const bath = sw.a.kind === 'bath' ? sw.a : sw.b;
      if (isPublicBathRoom(bath)) {
        placeInteriorDoor(sw, 0.7, 'simples');
      }
      continue;
    }

    // Annex studio <-> WC Anexo
    if (pairMatchesKinds(sw, 'annex', 'bath')) {
      placeInteriorDoor(sw, 0.7, 'simples');
      continue;
    }

    // Non-residential direct connections
    if (
      pairMatchesKinds(sw, 'nave', 'altar') ||
      pairMatchesKinds(sw, 'nave', 'office') ||
      pairMatchesKinds(sw, 'nave', 'bath') ||
      pairMatchesKinds(sw, 'altar', 'office') ||
      pairMatchesKinds(sw, 'dining', 'terrace') ||
      pairMatchesKinds(sw, 'dining', 'kitchen') ||
      pairMatchesKinds(sw, 'terrace', 'bath') ||
      pairMatchesKinds(sw, 'office', 'office') ||
      pairMatchesKinds(sw, 'office', 'kitchen') ||
      pairMatchesKinds(sw, 'kitchen', 'bath')
    ) {
      // Avoid kitchen <-> bath in residential houses; allow corporate copa <-> WC Corporativo
      const isResidentialKitchenBath =
        pairMatchesKinds(sw, 'kitchen', 'bath') &&
        rooms.some((r) => r.kind === 'bedroom' || r.kind === 'living');
      if (!isResidentialKitchenBath) {
        const w = pairMatchesKinds(sw, 'nave', 'altar') || pairMatchesKinds(sw, 'dining', 'terrace') ? 1.15 : 0.85;
        placeInteriorDoor(sw, w, pairMatchesKinds(sw, 'nave', 'altar') ? 'dupla' : 'simples');
      }
    }
  }

  // Pass 3B: En-suite WCs and Closets connect ONLY to their matching Bedroom!
  for (const sw of sharedWalls) {
    if (pairMatchesKinds(sw, 'bedroom', 'bath')) {
      const bath = sw.a.kind === 'bath' ? sw.a : sw.b;
      const bed = sw.a.kind === 'bedroom' ? sw.a : sw.b;
      if (isSuiteBathRoom(bath) && suiteBathMatchesBedroom(bath, bed) && !roomsWithSuiteDoor.has(bath.id)) {
        if (placeInteriorDoor(sw, 0.7, 'simples')) {
          roomsWithSuiteDoor.add(bath.id);
        }
      }
    } else if (pairMatchesKinds(sw, 'bedroom', 'closet')) {
      const closet = sw.a.kind === 'closet' ? sw.a : sw.b;
      const bed = sw.a.kind === 'bedroom' ? sw.a : sw.b;
      const isMasterCloset = /master|su[ií]te/i.test(closet.name);
      const isMasterBed = /master|su[ií]te|casal|principal/i.test(bed.name) || bed.id === 'suite';
      if ((!isMasterCloset || isMasterBed) && !roomsWithSuiteDoor.has(closet.id)) {
        if (placeInteriorDoor(sw, 0.7, 'simples')) {
          roomsWithSuiteDoor.add(closet.id);
        }
      }
    }
  }

  // Pass 3C: Garage convenient interior door (into varanda, sala, or corridor — NEVER into a bedroom!)
  for (const sw of sharedWalls) {
    if (sw.a.kind !== 'garage' && sw.b.kind !== 'garage') continue;
    const garage = sw.a.kind === 'garage' ? sw.a : sw.b;
    const other = sw.a.kind === 'garage' ? sw.b : sw.a;
    if (garageHasInteriorDoor.has(garage.id)) continue;
    if (other.kind === 'terrace' || other.kind === 'living' || other.kind === 'corridor' || other.kind === 'kitchen') {
      if (placeInteriorDoor(sw, 0.8, 'simples')) {
        garageHasInteriorDoor.add(garage.id);
      }
    }
  }

  // Pass 3D: Open-concept plans (no corridor) — connect bedrooms & WC Social directly to Sala (or Cozinha as last resort for WC Social)
  if (!hasCorridorInPlan) {
    for (const sw of sharedWalls) {
      if (pairMatchesKinds(sw, 'living', 'bedroom')) {
        placeInteriorDoor(sw, 0.8, 'simples');
      } else if (pairMatchesKinds(sw, 'living', 'bath')) {
        const bath = sw.a.kind === 'bath' ? sw.a : sw.b;
        if (isPublicBathRoom(bath)) placeInteriorDoor(sw, 0.7, 'simples');
      }
    }
  }

  // 4. Guaranteed BFS Interior Reachability Repair (ZERO isolated rooms in any component!)
  const hubScore = (from: RoomSpec, to: RoomSpec): number => {
    if (from.kind === 'retail' || to.kind === 'retail') return -1000;
    // Public WC should strongly prefer corridor/living/hall/kitchen over bedroom!
    if (isPublicBathRoom(to)) {
      if (from.kind === 'corridor') return 120;
      if (from.kind === 'living') return 100;
      if (from.kind === 'terrace') return 85;
      if (from.kind === 'kitchen') return 70;
      if (from.kind === 'office' || from.kind === 'dining') return 80;
      if (from.kind === 'bedroom') return 10;
      return 5;
    }
    // Suite WC / Closet prefers its bedroom
    if (isSuiteBathRoom(to) || to.kind === 'closet') {
      if (from.kind === 'bedroom') return 110;
      if (from.kind === 'corridor') return 75;
      return 20;
    }
    // Bedrooms strongly prefer corridor > living > terrace > office > kitchen > another bedroom
    if (to.kind === 'bedroom') {
      if (from.kind === 'corridor') return 120;
      if (from.kind === 'living') return 95;
      if (from.kind === 'terrace') return 65;
      if (from.kind === 'kitchen') return 35;
      if (from.kind === 'bedroom') return 15;
      return 5;
    }
    if (from.kind === 'corridor') return 110;
    if (from.kind === 'living') return 100;
    if (from.kind === 'terrace') return 85;
    if (from.kind === 'kitchen') return 75;
    if (from.kind === 'office' || from.kind === 'dining' || from.kind === 'nave') return 85;
    if (from.kind === 'storage') return 45;
    if (from.kind === 'bedroom') return 25;
    if (from.kind === 'garage') return 20;
    return 5;
  };

  for (const comp of components) {
    if (comp.length <= 1) continue;
    const entry = primaryEntries.get(comp) ?? comp[0];
    if (!entry) continue;

    const getReachable = (): Set<string> => {
      const seen = new Set<string>([entry.id]);
      const q = [entry.id];
      while (q.length > 0) {
        const cur = q.shift()!;
        for (const nxt of adjacency.get(cur) ?? []) {
          if (!seen.has(nxt)) {
            seen.add(nxt);
            q.push(nxt);
          }
        }
      }
      return seen;
    };

    const compIds = new Set(comp.map((r) => r.id));
    for (let guard = 0; guard < comp.length * 2; guard++) {
      const reached = getReachable();
      const unreached = comp.filter((r) => !reached.has(r.id));
      if (unreached.length === 0) break;

      let bestEdge: { sw: SharedWall; score: number } | null = null;
      for (const sw of sharedWalls) {
        if (!compIds.has(sw.a.id) || !compIds.has(sw.b.id)) continue;
        const aReached = reached.has(sw.a.id);
        const bReached = reached.has(sw.b.id);
        if (aReached === bReached) continue;
        const from = aReached ? sw.a : sw.b;
        const to = aReached ? sw.b : sw.a;
        const sc = hubScore(from, to) + Math.min(10, sw.length);
        if (!bestEdge || sc > bestEdge.score) {
          bestEdge = { sw, score: sc };
        }
      }

      if (!bestEdge) break;
      const placed = placeInteriorDoor(bestEdge.sw);
      if (!placed) {
        // If wall was tight, relax margin slightly via fallback width 0.65
        if (!placeInteriorDoor(bestEdge.sw, 0.65)) break;
      }
    }
  }

  // 5. Place Exterior Windows strictly on TRUE exterior wall segments (zero interior-wall windows, zero door overlaps!)
  for (const room of rooms) {
    if (room.kind === 'garage' || room.kind === 'closet' || room.kind === 'terrace' || room.kind === 'corridor') {
      continue;
    }
    const segs = extByRoom.get(room.id) ?? [];
    if (segs.length === 0) continue;

    const sidePriority: WallSide[] =
      room.kind === 'living' || room.kind === 'retail' || room.kind === 'dining'
        ? ['north', 'west', 'east', 'south']
        : room.kind === 'bath'
          ? ['east', 'west', 'south', 'north']
          : ['west', 'east', 'south', 'north'];

    const sortedSegs = [...segs].sort((a, b) => {
      const ai = sidePriority.indexOf(a.side);
      const bi = sidePriority.indexOf(b.side);
      if (ai !== bi) return ai - bi;
      return b.length - a.length;
    });

    const maxWin = room.kind === 'retail' ? 2.4 : room.kind === 'bath' ? 0.75 : room.kind === 'kitchen' ? 1.3 : 1.5;
    const winStyle: OpeningStyle =
      room.kind === 'retail' ? 'vitrine' : room.kind === 'bath' ? 'basculante' : 'correr';

    let placedCount = 0;
    const maxWinsForRoom = room.kind === 'living' || room.kind === 'nave' || room.kind === 'dining' ? 2 : 1;
    const usedSides = new Set<WallSide>();

    for (const seg of sortedSegs) {
      if (placedCount >= maxWinsForRoom) break;
      if (usedSides.has(seg.side)) continue;
      if (placedCount === 1 && seg.length < 2.4) continue;
      const winW = round2(Math.min(maxWin, Math.max(0.6, seg.length * 0.42)));
      if (placeExteriorOpening(room, seg, 'window', winStyle, winW, 'end')) {
        placedCount += 1;
        usedSides.add(seg.side);
      }
    }
  }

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
    const rName = room.name.toLowerCase();
    const rId = room.id.toLowerCase();
    if (rId === 'elevador' || rName.includes('elevador')) {
      continue;
    }
    if (rId === 'cinema' || rName.includes('cinema') || rName.includes('home theater')) {
      pushFitted(room, 'tela', 'cinema_tela', 0.5, 0.2, 0, 0.95, 0.9);
      pushFitted(room, 'sofa', 'sofa', 0.5, 0.68, 0, 0.95, 0.9);
    } else if (rId === 'academia' || rName.includes('ginásio') || rName.includes('academia') || rName.includes('fitness')) {
      pushFitted(room, 'gym1', 'esteira_gym', 0.32, 0.48, 0, 0.88, 0.88);
      if (room.width >= 3.2) {
        pushFitted(room, 'gym2', 'esteira_gym', 0.72, 0.48, 0, 0.82, 0.82);
      }
    } else if (rId === 'brinquedoteca' || rName.includes('sala de jogos') || rName.includes('bilhar')) {
      pushFitted(room, 'bilhar', 'mesa_bilhar', 0.5, 0.52, 0, 0.92, 0.92);
    } else if (rId === 'spa_sauna' || rName.includes('sauna') || rName.includes('spa')) {
      pushFitted(room, 'spa_jcz', 'jacuzzi', 0.5, 0.48, 0, 0.92, 0.9);
    } else if (rId === 'adega' || rName.includes('adega')) {
      pushFitted(room, 'bar', 'balcao_loja', 0.5, 0.42, 0, 0.9, 0.85);
    } else if (room.kind === 'living') {
      pushFitted(room, 'sofa', 'sofa', 0.28, 0.36, 0, 0.9, 0.9);
      if (rName.includes('duplo') && room.width >= 5.2 && room.depth >= 4.2) {
        pushFitted(room, 'piano', 'piano', 0.76, 0.36, 0, 0.9, 0.9);
      } else {
        pushFitted(room, 'mesa', 'mesa_jantar', 0.72, 0.72, 0, 0.85, 0.85);
      }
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

function rectsOverlap(
  ax: number,
  az: number,
  aw: number,
  ad: number,
  bx: number,
  bz: number,
  bw: number,
  bd: number,
  gap = 0.08,
): boolean {
  return (
    Math.abs(ax - bx) < (aw + bw) / 2 + gap &&
    Math.abs(az - bz) < (ad + bd) / 2 + gap
  );
}

/**
 * Places a realistic jacuzzi inside spacious bedroom(s) / Suíte Master without
 * overlapping beds or wardrobes. If no bedroom is wide/deep enough (>= 3.0×3.0m),
 * omits it honestly and records a clear explanation in fitNotes.
 */
function applyBedroomJacuzzis(
  spec: FloorPlanSpec,
  wantJacuzzi: boolean,
  maxCount: number,
  fitNotes: string[],
): void {
  if (!wantJacuzzi || maxCount <= 0) return;
  const furniture = spec.furniture ?? [];
  const bedrooms = spec.rooms
    .filter((r) => r.kind === 'bedroom')
    .sort((a, b) => {
      const aSuite = /su[ií]te|master/i.test(a.name) ? 1 : 0;
      const bSuite = /su[ií]te|master/i.test(b.name) ? 1 : 0;
      if (aSuite !== bSuite) return bSuite - aSuite;
      return b.width * b.depth - a.width * a.depth;
    });

  const spacious = bedrooms.filter((r) => r.width >= 3.0 && r.depth >= 3.0);
  if (spacious.length === 0) {
    fitNotes.push(
      `Jacuzzi na suíte não incluído: os quartos deste lote (${spec.plotWidth}×${spec.plotDepth}m) são compactos demais (mín. 3,0×3,0m) para acomodar cama e hidromassagem com conforto.`,
    );
    return;
  }

  let placed = 0;
  for (const room of spacious) {
    if (placed >= maxCount) break;
    const roomItems = furniture.filter((f) => f.roomId === room.id && f.floorIndex === 0);

    // On generously wide suites, gently shift bed & wardrobe slightly left to open a clean right spa zone
    if (room.width >= 3.35) {
      for (const item of roomItems) {
        if (item.kind === 'cama_casal' || item.kind === 'guarda_roupa') {
          item.x = round2(
            clamp(room.x + item.width / 2 + 0.18, room.x + item.width / 2 + 0.15, room.x + room.width - item.width / 2 - 0.18),
          );
        }
      }
    }

    const candidateSizes: Array<[number, number]> = [
      [1.45, 1.15],
      [1.3, 1.05],
      [1.15, 0.95],
      [1.05, 0.88],
    ];
    let found: { x: number; z: number; w: number; d: number } | null = null;
    for (const [cw, cd] of candidateSizes) {
      if (cw > room.width - 0.36 || cd > room.depth - 0.36) continue;
      const rightX = round2(room.x + room.width - cw / 2 - 0.18);
      const leftX = round2(room.x + cw / 2 + 0.18);
      const botZ = round2(room.z + room.depth - cd / 2 - 0.18);
      const topZ = round2(room.z + cd / 2 + 0.18);
      const midZ = round2(room.z + room.depth * 0.55);
      const spots: Array<[number, number]> = [
        [rightX, botZ],
        [rightX, midZ],
        [rightX, topZ],
        [leftX, botZ],
        [leftX, topZ],
      ];
      for (const [sx, sz] of spots) {
        const collides = roomItems.some((f) => rectsOverlap(sx, sz, cw, cd, f.x, f.z, f.width, f.depth, 0.1));
        if (!collides) {
          found = { x: sx, z: sz, w: cw, d: cd };
          break;
        }
      }
      if (found) break;
    }

    if (found) {
      furniture.push({
        id: `furn-0-${room.id}-jacuzzi`,
        roomId: room.id,
        kind: 'jacuzzi',
        label: FURNITURE_CATALOG.jacuzzi.label,
        x: found.x,
        z: found.z,
        width: found.w,
        depth: found.d,
        rotation: 0,
        floorIndex: 0,
      });
      placed++;
    }
  }

  spec.furniture = furniture;
  if (placed === 0) {
    fitNotes.push(
      `Jacuzzi na suíte omitido para evitar sobreposição com cama e guarda-roupa neste tamanho de quarto.`,
    );
  } else if (maxCount > placed) {
    fitNotes.push(
      `Apenas ${placed} jacuzzi incluído: os demais quartos não possuem área livre suficiente para hidromassagem sem comprometer a circulação.`,
    );
  }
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
  poolPosition?: PoolPosition;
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
  const requestedStories = clamp(Math.round(params.stories || 1), 1, 10);

  const smartAudit = auditRealisticRequestsAndStories({
    archetype,
    buildingType,
    w,
    d,
    requestedStories,
    customExtras: params.customExtras,
    modules,
  });
  const stories = smartAudit.stories;
  const fitNotes: string[] = [...smartAudit.notes];
  const wantShop = (modules.has('loja_anexa') || archetype === 'casa_loja') && buildingType === 'casa';
  const wantAnnex = (modules.has('anexo_alugar') || archetype === 'casa_anexo') && buildingType === 'casa';
  const wantFrontBand =
    buildingType === 'casa' &&
    !wantShop &&
    (modules.has('varanda') ||
      modules.has('garagem') ||
      archetype === 'vivenda_t2' ||
      archetype === 'vivenda_t3' ||
      archetype === 'vivenda_t4' ||
      archetype === 'mansao');

  // Rigorous architectural footprint bounds (minimum habitable & maximum realistic proportions — NEVER fictitious!)
  const archBounds: Record<
    BuildingArchetype,
    { minW: number; minD: number; maxW: number; maxD: number }
  > = {
    casa_compacta: { minW: 5.0, minD: 7.4, maxW: 9.8, maxD: 12.6 },
    vivenda_t2: { minW: 7.8, minD: 9.0, maxW: 14.0, maxD: 15.6 },
    casa_loja: { minW: 7.8, minD: 8.8, maxW: 14.0, maxD: 15.0 },
    casa_anexo: { minW: 7.6, minD: 8.8, maxW: 14.0, maxD: 15.0 },
    vivenda_t3: { minW: 8.4, minD: 10.6, maxW: 16.0, maxD: 18.2 },
    vivenda_t4: { minW: 9.0, minD: 12.2, maxW: 18.0, maxD: 20.8 },
    mansao: { minW: 12.0, minD: 15.0, maxW: 30.0, maxD: 36.0 },
    escritorio: { minW: 8.0, minD: 9.0, maxW: 26.0, maxD: 26.0 },
    restaurante: { minW: 8.0, minD: 9.0, maxW: 24.0, maxD: 22.0 },
    igreja: { minW: 10.0, minD: 13.5, maxW: 34.0, maxD: 46.0 },
  };
  const bounds = archBounds[archetype];

  let extraMinD = 0;
  let extraMaxD = 0;
  if (wantShop) {
    extraMinD += 2.6;
    extraMaxD += 4.0;
  } else if (wantFrontBand) {
    extraMinD += 2.4;
    extraMaxD += 3.8;
  }
  if (wantAnnex) {
    extraMinD += 3.5;
    extraMaxD += 5.2;
  }
  if (modules.has('area_gourmet') && buildingType === 'casa') {
    extraMinD += 2.4;
    extraMaxD += 3.6;
  }
  if (modules.has('patio_interno') && buildingType === 'casa') {
    extraMinD += 1.8;
    extraMaxD += 2.8;
  }
  if ((modules.has('escritorio_casa') || modules.has('lavandaria')) && buildingType === 'casa') {
    extraMinD += 1.8;
    extraMaxD += 2.8;
  }

  const totalMinD = round2(bounds.minD + extraMinD);
  const totalMaxD = round2(bounds.maxD + extraMaxD);

  // Real lateral setbacks: preserve generous passages on spacious lots, build wall-to-wall (0m) when lot width is tight!
  let mx: number;
  if (w > bounds.maxW + 2.4) {
    mx = round2((w - bounds.maxW) / 2);
  } else if (w - bounds.minW >= 2.4) {
    mx = round2(clamp(w * 0.08, 0.9, 1.8));
  } else if (w - bounds.minW >= 1.0) {
    mx = round2(clamp((w - bounds.minW) / 2, 0.45, 0.8));
  } else {
    mx = 0;
  }

  // Real front setback & dynamic rear Quintal: ONLY create a backyard when the lot actually has surplus depth!
  const surplusD = round2(d - totalMinD);
  let mzTop: number;
  let mzBottom: number;

  if (d > totalMaxD + 3.0) {
    // Spacious lot: cap construction at realistic architectural size so surplus becomes a REAL measured Quintal!
    const freeD = round2(d - totalMaxD);
    mzTop = round2(clamp(freeD * 0.3, 1.8, 4.0));
    mzBottom = round2(Math.max(1.8, freeD - mzTop));
  } else if (surplusD >= 3.2) {
    // Comfortable lot: real front setback + real backyard Quintal
    mzTop = round2(clamp(surplusD * 0.34, 1.0, 2.5));
    const minRearForPool = modules.has('piscina') ? 2.6 : 1.6;
    const rawBot = round2(clamp(surplusD * 0.44, minRearForPool, 4.8));
    mzBottom = round2(Math.min(rawBot, Math.max(0, d - mzTop - totalMinD)));
    if (mzBottom < 0.6) mzBottom = 0;
  } else if (surplusD >= 1.8) {
    if (modules.has('piscina') && surplusD >= 2.5) {
      mzTop = round2(clamp(surplusD - 2.3, 0.2, 0.8));
      mzBottom = round2(surplusD - mzTop);
    } else {
      mzTop = round2(clamp(surplusD * 0.48, 0.8, 1.2));
      const remBot = round2(surplusD - mzTop);
      // Only keep rear setback if at least 0.8m; otherwise give the full space to the rooms (no fake tiny quintal!)
      mzBottom = remBot >= 0.8 ? remBot : 0;
    }
  } else if (surplusD >= 0.8) {
    mzTop = round2(clamp(surplusD, 0.6, 1.0));
    mzBottom = 0;
  } else {
    // Very tight lot for requested compartments: ZERO fake Quintal — use 100% of real lot depth honestly!
    mzTop = surplusD > 0.25 ? round2(surplusD) : 0;
    mzBottom = 0;
  }

  const innerW = round2(w - mx * 2);
  let availD = round2(d - mzTop - mzBottom);
  let curZ = mzTop;
  const rooms: RoomSpec[] = [];

  if (mzBottom < 1.5 && buildingType === 'casa') {
    fitNotes.push(
      mzBottom === 0
        ? `Terreno compacto (${w}×${d}m): construção aproveita o lote até ao fundo (sem quintal) para preservar medidas reais nos compartimentos.`
        : `Recuo de fundo reduzido (${mzBottom.toFixed(2)}m) devido às medidas reais do lote (${w}×${d}m) — sem quintal amplo.`,
    );
  }

  // Minimum core depth required to keep main rooms + front band habitable before allocating optional rear strips
  const frontReserveD = wantShop ? 2.5 : wantFrontBand ? 2.4 : 0;
  const minMainHouseD = round2(bounds.minD * 0.8 + frontReserveD);

  // Optional rear gourmet / leisure backyard zone — ONLY place if real remaining depth supports it!
  if (modules.has('area_gourmet') && buildingType === 'casa') {
    if (availD - 2.8 >= minMainHouseD) {
      const gourmetD = round2(clamp(availD * 0.19, 2.2, 3.4));
      const gourmetGap = availD - gourmetD - 0.6 >= minMainHouseD ? 0.6 : 0;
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
    } else {
      fitNotes.push(
        `Área Gourmet / Quintal omitida: o lote de ${w}×${d}m não comporta este extra sem comprometer as medidas mínimas da casa.`,
      );
    }
  }

  // Optional internal garden / patio lightwell band — ONLY place if real remaining depth supports it!
  if (modules.has('patio_interno') && buildingType === 'casa') {
    if (availD - 1.8 >= minMainHouseD) {
      const patioD = round2(clamp(availD * 0.15, 1.8, 2.6));
      const patioW = round2(clamp(innerW * 0.45, 2.4, innerW));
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
    } else {
      fitNotes.push(
        `Pátio interno omitido: comprimento do lote (${d}m) insuficiente após os compartimentos principais.`,
      );
    }
  }

  // Optional home office / laundry strip — ONLY place if real remaining depth supports it!
  if ((modules.has('escritorio_casa') || modules.has('lavandaria')) && buildingType === 'casa') {
    if (availD - 1.8 >= minMainHouseD) {
      const stripD = round2(clamp(availD * 0.15, 1.8, 2.6));
      const stripZ = round2(curZ + availD - stripD);
      if (modules.has('escritorio_casa') && modules.has('lavandaria') && innerW >= 5.2) {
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
    } else {
      fitNotes.push(
        `Extra de Escritório/Lavandaria omitido: sem profundidade real disponível neste lote (${w}×${d}m).`,
      );
    }
  }

  // Optional rear backyard rental annex — ONLY place if real remaining depth supports it!
  let annexDepth = 0;
  if (wantAnnex) {
    if (availD - 3.3 >= minMainHouseD || archetype === 'casa_anexo') {
      annexDepth = round2(clamp(availD * 0.24, 2.6, 4.0));
      const courtyardGap = availD - annexDepth >= minMainHouseD + 1.1 ? 1.1 : availD - annexDepth >= minMainHouseD + 0.6 ? 0.6 : 0;
      availD = round2(availD - annexDepth - courtyardGap);
      const annexZ = round2(curZ + availD + courtyardGap);
      const annexWcW = round2(clamp(innerW * 0.24, 1.25, 2.0));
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
    } else {
      fitNotes.push(
        `Anexo no fundo omitido: o lote (${w}×${d}m) não tem fundo suficiente para separar a casa principal e o anexo.`,
      );
    }
  }

  // Optional front street shop / pharmacy module (Varanda/Garagem on LEFT directly in front of Sala + Corredor; Lojinha independent on RIGHT!)
  if (wantShop) {
    const shopD = round2(clamp(availD * 0.24, 2.5, 3.8));
    const hallW = round2(clamp(innerW * 0.48, 2.4, innerW - 2.4));
    const shopW = round2(innerW - hallW);
    rooms.push(
      {
        id: modules.has('garagem') ? 'garagem' : 'varanda_acesso',
        name: modules.has('garagem') ? 'Garagem' : 'Varanda Acesso',
        x: mx,
        z: curZ,
        width: hallW,
        depth: shopD,
        kind: modules.has('garagem') ? 'garage' : 'terrace',
        floorColor: modules.has('garagem') ? '#E5E7E9' : '#E2D4C0',
      },
      {
        id: 'loja_frente',
        name: 'Lojinha / Farmácia',
        x: round2(mx + hallW),
        z: curZ,
        width: shopW,
        depth: shopD,
        kind: 'retail',
        floorColor: '#EAE1D2',
      },
    );
    curZ = round2(curZ + shopD);
    availD = round2(availD - shopD);
  }

  // Non-residential archetypes
  if (archetype === 'igreja') {
    const foyerD = round2(availD * 0.18);
    const naveD = round2(availD * 0.58);
    const altarD = round2(availD - foyerD - naveD);
    const sideW = round2(innerW * 0.24);
    const mainW = round2(innerW - sideW);
    rooms.push(
      { id: 'recepcao', name: 'Átrio & Recepção', x: mx, z: curZ, width: innerW, depth: foyerD, kind: 'terrace', floorColor: '#DED4C3' },
      { id: 'nave', name: 'Nave Principal', x: mx, z: round2(curZ + foyerD), width: mainW, depth: naveD, kind: 'nave', floorColor: '#EFEAE0' },
      { id: 'wc', name: 'WC Fiéis', x: round2(mx + mainW), z: round2(curZ + foyerD), width: sideW, depth: round2(naveD * 0.35), kind: 'bath', floorColor: '#D6E2E3' },
      { id: 'apoio', name: 'Salas de Apoio', x: round2(mx + mainW), z: round2(curZ + foyerD + naveD * 0.35), width: sideW, depth: round2(naveD * 0.65), kind: 'office', floorColor: '#E4DFD4' },
      { id: 'altar', name: 'Altar & Púlpito', x: mx, z: round2(curZ + foyerD + naveD), width: mainW, depth: altarD, kind: 'altar', floorColor: '#E8DFCF' },
      { id: 'sacristia', name: 'Sacristia', x: round2(mx + mainW), z: round2(curZ + foyerD + naveD), width: sideW, depth: altarD, kind: 'office', floorColor: '#E1DDD3' },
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
  } else if (archetype === 'mansao') {
    // Grand Mansion layout: Porte-Cochère + Double/Triple Garage | Social Wing | Grand Central Gallery (with optional Elevator + Lavabo) | Suites & Wellness Wing
    const hasGarageBand = availD >= 10.0;
    if (hasGarageBand) {
      const bandD = round2(clamp(availD * 0.21, 3.0, 4.8));
      const porteW = round2(innerW * 0.56);
      const garW = round2(innerW - porteW);
      const carLabel = innerW >= 20 ? 'Garagem Tripla' : 'Garagem Dupla';
      rooms.push(
        { id: 'varanda', name: 'Porte-Cochère / Hall', x: mx, z: curZ, width: porteW, depth: bandD, kind: 'terrace', floorColor: '#E8DDCC' },
        { id: 'garagem', name: carLabel, x: round2(mx + porteW), z: curZ, width: garW, depth: bandD, kind: 'garage', floorColor: '#E6E9EC' },
      );
      curZ = round2(curZ + bandD);
      availD = round2(availD - bandD);
    }

    const corrW = round2(clamp(innerW * 0.125, 1.45, 2.2));
    const leftW = round2((innerW - corrW) * 0.49);
    const rightW = round2(innerW - corrW - leftW);
    const corrX = round2(mx + leftW);
    const rightX = round2(corrX + corrW);

    // ── Left Wing (Social & Gastronomy): Living Duplo + Jantar Formal + Cozinha Gourmet + Rear Service/Lavabo/Elevador/Adega ──
    const livingD = round2(availD * 0.39);
    const diningD = round2(availD * 0.22);
    const kitchenD = round2(availD * 0.21);
    const rearLeftD = round2(availD - livingD - diningD - kitchenD);
    const rearLeftZ = round2(curZ + livingD + diningD + kitchenD);
    const wantAdega = modules.has('adega');
    const wantElevador = modules.has('elevador');
    const rearLeftLabel = wantAdega ? 'Adega & Bar Lounge' : 'Despensa & Lavandaria';
    const rearLeftId = wantAdega ? 'adega' : 'lavandaria';
    const rearLeftKind: RoomKind = wantAdega ? 'dining' : 'storage';
    const rearLeftColor = wantAdega ? '#E5D8C5' : '#E7E4DC';

    // Split rear-left row right against Galeria Central so both Lavabo Social and optional Elevador open straight into the gallery
    const lavaboW = round2(clamp(leftW * (wantElevador ? 0.26 : 0.3), 1.55, 2.35));
    const elevW = wantElevador ? round2(clamp(leftW * 0.24, 1.55, 2.1)) : 0;
    const rearMainW = round2(Math.max(1.8, leftW - lavaboW - elevW));

    rooms.push(
      { id: 'sala', name: 'Living Duplo & Estar', x: mx, z: curZ, width: leftW, depth: livingD, kind: 'living', floorColor: '#F5F1E7' },
      { id: 'jantar', name: 'Sala de Jantar Formal', x: mx, z: round2(curZ + livingD), width: leftW, depth: diningD, kind: 'dining', floorColor: '#EFE9DD' },
      { id: 'cozinha', name: 'Cozinha Gourmet & Ilha', x: mx, z: round2(curZ + livingD + diningD), width: leftW, depth: kitchenD, kind: 'kitchen', floorColor: '#EAE6DD' },
      { id: rearLeftId, name: rearLeftLabel, x: mx, z: rearLeftZ, width: rearMainW, depth: rearLeftD, kind: rearLeftKind, floorColor: rearLeftColor },
    );

    let rearSlotX = round2(mx + rearMainW);
    if (wantElevador && elevW > 0) {
      rooms.push({
        id: 'elevador',
        name: 'Elevador',
        x: rearSlotX,
        z: rearLeftZ,
        width: elevW,
        depth: rearLeftD,
        kind: 'storage',
        floorColor: '#D9DFE4',
      });
      rearSlotX = round2(rearSlotX + elevW);
    }
    rooms.push({
      id: 'wc_social',
      name: 'Lavabo Social',
      x: rearSlotX,
      z: rearLeftZ,
      width: round2(Math.max(1.3, mx + leftW - rearSlotX)),
      depth: rearLeftD,
      kind: 'bath',
      floorColor: '#D6E2E3',
    });

    // ── Central Spine: Full-depth Galeria Central connecting Porte-Cochère straight to every wing room ──
    rooms.push({
      id: 'corredor',
      name: 'Galeria Central',
      x: corrX,
      z: curZ,
      width: corrW,
      depth: availD,
      kind: 'corridor',
      floorColor: '#F8F6F1',
    });

    // ── Right Wing: Suíte Hóspedes + Wellness/Leisure (Cinema / Academia / Spa / Jogos) + Suíte Master Presidencial ──
    const row1D = round2(availD * 0.29);
    const row2D = round2(availD * 0.30);
    const masterRowD = round2(availD - row1D - row2D);
    const row2Z = round2(curZ + row1D);
    const masterZ = round2(row2Z + row2D);

    // Row 1: Suíte Hóspedes + WC Suíte Hóspedes
    const guestWcW = round2(clamp(rightW * 0.32, 1.65, 2.4));
    const guestBedW = round2(rightW - guestWcW);
    rooms.push(
      { id: 'quarto1', name: 'Suíte Hóspedes', x: rightX, z: curZ, width: guestBedW, depth: row1D, kind: 'bedroom', floorColor: '#F1E9D8' },
      { id: 'wc_hospedes', name: 'WC Hóspedes', x: round2(rightX + guestBedW), z: curZ, width: guestWcW, depth: row1D, kind: 'bath', floorColor: '#D6E2E3' },
    );

    // Row 2: Dynamic luxury entertainment & wellness rooms (up to 2 side-by-side when wide)
    const leisureSpecs: Array<{ id: string; name: string; kind: RoomKind; color: string }> = [];
    if (modules.has('cinema')) {
      leisureSpecs.push({ id: 'cinema', name: 'Cinema Privativo', kind: 'living', color: '#DCE0E6' });
    }
    if (modules.has('academia')) {
      leisureSpecs.push({ id: 'academia', name: 'Ginásio / Academia', kind: 'office', color: '#E1EAEC' });
    }
    if (modules.has('spa_sauna')) {
      leisureSpecs.push({ id: 'spa_sauna', name: 'Spa & Sauna', kind: 'bath', color: '#D7E8E6' });
    }
    if (modules.has('brinquedoteca')) {
      leisureSpecs.push({ id: 'brinquedoteca', name: 'Sala de Jogos', kind: 'living', color: '#EAE3D6' });
    }
    if (leisureSpecs.length === 0) {
      leisureSpecs.push(
        { id: 'biblioteca', name: 'Escritório / Biblioteca', kind: 'office', color: '#E8E4DA' },
        { id: 'quarto2', name: 'Suíte 02', kind: 'bedroom', color: '#F0E9D8' },
      );
    } else if (leisureSpecs.length === 1 && rightW >= 5.6) {
      leisureSpecs.push({ id: 'biblioteca', name: 'Escritório / Estudo', kind: 'office', color: '#E8E4DA' });
    }

    if (leisureSpecs.length >= 2 && rightW >= 5.2) {
      const wA = round2(rightW * 0.52);
      const wB = round2(rightW - wA);
      const a = leisureSpecs[0];
      const b = leisureSpecs[1];
      rooms.push(
        { id: a.id, name: a.name, x: rightX, z: row2Z, width: wA, depth: row2D, kind: a.kind, floorColor: a.color },
        { id: b.id, name: b.name, x: round2(rightX + wA), z: row2Z, width: wB, depth: row2D, kind: b.kind, floorColor: b.color },
      );
    } else {
      const a = leisureSpecs[0];
      rooms.push({
        id: a.id,
        name: a.name,
        x: rightX,
        z: row2Z,
        width: rightW,
        depth: row2D,
        kind: a.kind,
        floorColor: a.color,
      });
    }

    // Row 3: Suíte Master Presidencial + Closet Master + WC Spa Master
    const masterSideW = round2(clamp(rightW * 0.34, 1.8, 3.0));
    const masterBedW = round2(rightW - masterSideW);
    const masterWcD = round2(clamp(masterRowD * 0.56, 1.85, 2.8));
    const masterClosetD = round2(Math.max(0, masterRowD - masterWcD));
    rooms.push(
      { id: 'suite', name: 'Suíte Master Presidencial', x: rightX, z: masterZ, width: masterBedW, depth: masterRowD, kind: 'bedroom', floorColor: '#EFE4CC' },
      { id: 'wc_suite', name: 'WC Spa Master', x: round2(rightX + masterBedW), z: masterZ, width: masterSideW, depth: masterWcD, kind: 'bath', floorColor: '#D2E2E3' },
    );
    if (masterClosetD >= 0.8) {
      rooms.push({
        id: 'closet',
        name: 'Closet Master',
        x: round2(rightX + masterBedW),
        z: round2(masterZ + masterWcD),
        width: masterSideW,
        depth: masterClosetD,
        kind: 'closet',
        floorColor: '#EFE9DD',
      });
    }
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
      const useCompactCorridor = wantCorridor !== false && availD >= 6.4;
      const socialD = round2(availD * (useCompactCorridor ? 0.41 : 0.48));
      const corrD = useCompactCorridor ? round2(clamp(availD * 0.135, 1.0, 1.15)) : 0;
      const privD = round2(availD - socialD - corrD);
      const salaW = round2(innerW * 0.58);
      const cozW = round2(innerW - salaW);
      rooms.push(
        { id: 'sala', name: 'Sala Estar & Jantar', x: mx, z: curZ, width: salaW, depth: socialD, kind: 'living', floorColor: '#F3EEE4' },
        { id: 'cozinha', name: 'Cozinha Americana', x: round2(mx + salaW), z: curZ, width: cozW, depth: socialD, kind: 'kitchen', floorColor: '#E9E5DC' },
      );

      // Realistic bathroom sizing (width 1.35–1.85m, depth 1.65–2.25m) — never oversized!
      const wcW = round2(clamp(innerW * 0.27, 1.35, 1.85));

      if (innerW < 6.0) {
        // True T0 / T1 narrow lot (e.g. Estúdio T0 Duplex 6.5×10m):
        // Ground floor: Sala + Cozinha -> Corredor separating social wing from WC Social + Escritório/Escada (duplex) or Quarto Principal (single-story).
        // When stories >= 2 (Duplex), sleeping Suite & Closet live on the 1º Andar!
        const isDuplexStudio = archetype === 'casa_compacta' && stories >= 2;
        const q1W = round2(innerW - wcW);
        const totalRightD = round2(corrD + privD);
        const wcRealD = round2(clamp(totalRightD * 0.46, 1.75, 2.25));
        const remD = round2(Math.max(0, totalRightD - wcRealD));

        if (useCompactCorridor) {
          rooms.push({
            id: 'corredor',
            name: isDuplexStudio ? 'Corredor / Escada' : 'Corredor',
            x: mx,
            z: round2(curZ + socialD),
            width: q1W,
            depth: corrD,
            kind: 'corridor',
            floorColor: '#F7F5F0',
          });
        }

        rooms.push(
          isDuplexStudio
            ? {
                id: 'quarto1',
                name: 'Escritório / Escada',
                x: mx,
                z: round2(curZ + socialD + corrD),
                width: q1W,
                depth: privD,
                kind: 'office',
                floorColor: '#ECE7DC',
              }
            : {
                id: 'quarto1',
                name: 'Quarto Principal',
                x: mx,
                z: round2(curZ + socialD + corrD),
                width: q1W,
                depth: privD,
                kind: 'bedroom',
                floorColor: '#EFE7D4',
              },
          {
            id: 'wc_social',
            name: 'WC Social',
            x: round2(mx + q1W),
            z: round2(curZ + socialD),
            width: wcW,
            depth: wcRealD,
            kind: 'bath',
            floorColor: '#D6E2E3',
          },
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
              id: 'closet',
              name: isDuplexStudio ? 'Lavandaria / Apoio' : 'Closet',
              x: round2(mx + q1W),
              z: round2(curZ + socialD + wcRealD),
              width: wcW,
              depth: remD,
              kind: isDuplexStudio ? 'storage' : 'closet',
              floorColor: isDuplexStudio ? '#E6E4DD' : '#EFE9DD',
            });
          }
        }
      } else {
        // Compact 2-bedroom layout with full horizontal Corredor separating Social from Bedrooms + Public WC Social!
        const q1W = round2((innerW - wcW) * 0.53);
        const q2W = round2(innerW - q1W - wcW);
        const wcCount = desiredBathrooms ?? (wantsExtraSuites ? 2 : 1);
        const wcRealD = round2(clamp(privD * 0.56, 1.65, 2.25));
        const remD = round2(Math.max(0, privD - wcRealD));

        if (useCompactCorridor) {
          rooms.push({
            id: 'corredor',
            name: 'Corredor',
            x: mx,
            z: round2(curZ + socialD),
            width: innerW,
            depth: corrD,
            kind: 'corridor',
            floorColor: '#F7F5F0',
          });
        }

        const privZ = round2(curZ + socialD + corrD);
        rooms.push(
          { id: 'quarto1', name: wcCount >= 2 && !isSocialOnly ? 'Suíte Casal' : 'Quarto Casal', x: mx, z: privZ, width: q1W, depth: privD, kind: 'bedroom', floorColor: '#EFE7D4' },
          { id: 'wc_social', name: 'WC Social', x: round2(mx + q1W), z: privZ, width: wcW, depth: wcRealD, kind: 'bath', floorColor: '#D6E2E3' },
        );
        if (remD >= 0.85) {
          if (wcCount >= 2 && !isSocialOnly) {
            rooms.push({
              id: 'wc_suite',
              name: 'WC Suíte',
              x: round2(mx + q1W),
              z: round2(privZ + wcRealD),
              width: wcW,
              depth: remD,
              kind: 'bath',
              floorColor: '#D6E2E3',
            });
          } else {
            rooms.push({
              id: 'closet',
              name: 'Roupeiro',
              x: round2(mx + q1W),
              z: round2(privZ + wcRealD),
              width: wcW,
              depth: remD,
              kind: 'closet',
              floorColor: '#EFE9DD',
            });
          }
        }
        rooms.push(
          { id: 'quarto2', name: 'Quarto 2', x: round2(mx + q1W + wcW), z: privZ, width: q2W, depth: privD, kind: 'bedroom', floorColor: '#EFE7D4' },
        );
      }
    } else {
      const hasCentralCorridor = wantCorridor !== false;
      const corrW = hasCentralCorridor ? round2(clamp(innerW * 0.13, 1.15, 1.45)) : 0;
      const leftW = round2((innerW - corrW) * 0.5);
      const rightW = round2(innerW - corrW - leftW);
      const rightX = round2(mx + leftW + corrW);

      // Left wing: Sala (top 53%), Cozinha (mid 31%), Marquise / Lavandaria (bottom 16%)
      const salaD = round2(availD * 0.53);
      const cozD = round2(availD * 0.31);
      const lavD = round2(availD - salaD - cozD);

      rooms.push(
        { id: 'sala', name: 'Sala de Estar & Jantar', x: mx, z: curZ, width: leftW, depth: salaD, kind: 'living', floorColor: '#F4F0E7' },
        { id: 'cozinha', name: 'Cozinha Americana', x: mx, z: round2(curZ + salaD), width: leftW, depth: cozD, kind: 'kitchen', floorColor: '#ECE8DF' },
        { id: 'lavandaria', name: 'Marquise / Lavandaria', x: mx, z: round2(curZ + salaD + cozD), width: leftW, depth: lavD, kind: 'terrace', floorColor: '#E5DFD3' },
      );

      // Remaining bathrooms & realistic architectural dimensions (width 1.5–2.25m, depth 1.65–2.3m => ~3.0–5.2 m² max!)
      const targetWcs =
        desiredBathrooms ??
        (isSocialOnly ? 1 : wantsExtraSuites ? 4 : archetype === 'vivenda_t4' ? 3 : 2);
      const includeCenterWc = hasCentralCorridor && targetWcs >= 1;
      const rightWingWcsNeeded = Math.max(includeCenterWc ? 0 : 1, targetWcs - (includeCenterWc ? 1 : 0));
      const realisticWcD = round2(clamp(availD * 0.16, 1.65, 2.25));
      const realisticWcW = round2(clamp(rightW * 0.42, 1.5, 2.25));

      // Track bottom suite depth so central Corredor ALWAYS overlaps Suíte Master by >= 1.05m for its door!
      let bottomSuiteDepth = round2(availD * 0.34);

      if (archetype === 'vivenda_t4') {
        // 3 rows + horizontal Hall Íntimo (1.10m) between Row 1 (Quarto 1 + Quarto 2) and Row 2 so Quarto 2 has independent corridor access!
        const hallD = hasCentralCorridor ? round2(clamp(availD * 0.1, 1.0, 1.15)) : 0;
        const usableD = round2(availD - hallD);
        const row1D = round2(usableD * 0.31);
        const row2D = round2(usableD * 0.32);
        const suiteRowD = round2(usableD - row1D - row2D);
        bottomSuiteDepth = suiteRowD;
        const halfW = round2(rightW / 2);

        rooms.push(
          { id: 'quarto1', name: 'Quarto 1', x: rightX, z: curZ, width: halfW, depth: row1D, kind: 'bedroom', floorColor: '#F0E9D8' },
          { id: 'quarto2', name: 'Quarto 2', x: round2(rightX + halfW), z: curZ, width: round2(rightW - halfW), depth: row1D, kind: 'bedroom', floorColor: '#F0E9D8' },
        );

        if (hallD > 0) {
          rooms.push({
            id: 'hall_intimo',
            name: 'Hall Íntimo',
            x: rightX,
            z: round2(curZ + row1D),
            width: rightW,
            depth: hallD,
            kind: 'corridor',
            floorColor: '#F7F5F0',
          });
        }

        const row2Z = round2(curZ + row1D + hallD);
        const suiteZ = round2(row2Z + row2D);

        if (rightWingWcsNeeded === 0) {
          rooms.push(
            { id: 'quarto3', name: 'Quarto 3', x: rightX, z: row2Z, width: rightW, depth: row2D, kind: 'bedroom', floorColor: '#F0E9D8' },
            { id: 'suite', name: 'Quarto Casal', x: rightX, z: suiteZ, width: rightW, depth: suiteRowD, kind: 'bedroom', floorColor: '#EFE4CC' },
          );
        } else if (rightWingWcsNeeded === 1) {
          if (!includeCenterWc || isSocialOnly) {
            const wcW = round2(clamp(rightW * 0.36, 1.5, 2.2));
            const wcD = round2(clamp(row2D * 0.72, 1.65, 2.25));
            rooms.push(
              { id: 'wc_social', name: 'WC Social', x: rightX, z: row2Z, width: wcW, depth: wcD, kind: 'bath', floorColor: '#D6E2E3' },
              { id: 'quarto3', name: 'Quarto 3', x: round2(rightX + wcW), z: row2Z, width: round2(rightW - wcW), depth: row2D, kind: 'bedroom', floorColor: '#F0E9D8' },
            );
            if (row2D - wcD >= 0.65) {
              rooms.push({ id: 'closet_q3', name: 'Roupeiro', x: rightX, z: round2(row2Z + wcD), width: wcW, depth: round2(row2D - wcD), kind: 'closet', floorColor: '#EFE9DD' });
            }
            rooms.push(
              { id: 'suite', name: 'Quarto Casal', x: rightX, z: suiteZ, width: rightW, depth: suiteRowD, kind: 'bedroom', floorColor: '#EFE4CC' },
            );
          } else {
            const suiteBedW = round2(rightW - realisticWcW);
            const suiteWcD = round2(clamp(suiteRowD * 0.62, 1.7, 2.3));
            rooms.push(
              { id: 'quarto3', name: 'Quarto 3', x: rightX, z: row2Z, width: rightW, depth: row2D, kind: 'bedroom', floorColor: '#F0E9D8' },
              { id: 'suite', name: 'Suíte Master', x: rightX, z: suiteZ, width: suiteBedW, depth: suiteRowD, kind: 'bedroom', floorColor: '#EFE4CC' },
              { id: 'wc_suite', name: 'WC Suíte Master', x: round2(rightX + suiteBedW), z: suiteZ, width: realisticWcW, depth: suiteWcD, kind: 'bath', floorColor: '#D6E2E3' },
            );
            if (suiteRowD - suiteWcD >= 0.7) {
              rooms.push({ id: 'closet', name: 'Closet Master', x: round2(rightX + suiteBedW), z: round2(suiteZ + suiteWcD), width: realisticWcW, depth: round2(suiteRowD - suiteWcD), kind: 'closet', floorColor: '#EFE9DD' });
            }
          }
        } else if (rightWingWcsNeeded === 2) {
          const wc2W = round2(clamp(rightW * 0.36, 1.5, 2.15));
          const wc2D = round2(clamp(row2D * 0.72, 1.65, 2.25));
          const suiteBedW = round2(rightW - realisticWcW);
          const suiteWcD = round2(clamp(suiteRowD * 0.62, 1.7, 2.3));
          rooms.push(
            { id: 'quarto3', name: 'Quarto 3', x: rightX, z: row2Z, width: round2(rightW - wc2W), depth: row2D, kind: 'bedroom', floorColor: '#F0E9D8' },
            { id: 'wc_apoio', name: wantsExtraSuites ? 'WC Quarto 3' : 'WC Apoio', x: round2(rightX + rightW - wc2W), z: row2Z, width: wc2W, depth: wc2D, kind: 'bath', floorColor: '#D6E2E3' },
          );
          if (row2D - wc2D >= 0.65) {
            rooms.push({ id: 'closet_q3', name: 'Roupeiro', x: round2(rightX + rightW - wc2W), z: round2(row2Z + wc2D), width: wc2W, depth: round2(row2D - wc2D), kind: 'closet', floorColor: '#EFE9DD' });
          }
          rooms.push(
            { id: 'suite', name: 'Suíte Master', x: rightX, z: suiteZ, width: suiteBedW, depth: suiteRowD, kind: 'bedroom', floorColor: '#EFE4CC' },
            { id: 'wc_suite', name: 'WC Suíte Master', x: round2(rightX + suiteBedW), z: suiteZ, width: realisticWcW, depth: suiteWcD, kind: 'bath', floorColor: '#D6E2E3' },
          );
          if (suiteRowD - suiteWcD >= 0.7) {
            rooms.push({ id: 'closet', name: 'Closet Master', x: round2(rightX + suiteBedW), z: round2(suiteZ + suiteWcD), width: realisticWcW, depth: round2(suiteRowD - suiteWcD), kind: 'closet', floorColor: '#EFE9DD' });
          }
        } else {
          const wc2W = round2(clamp(rightW * 0.36, 1.5, 2.1));
          const wcHalfD = round2(clamp(row2D / 2, 1.45, 2.0));
          const suiteBedW = round2(rightW - realisticWcW);
          const suiteWcD = round2(clamp(suiteRowD * 0.62, 1.7, 2.3));
          rooms.push(
            { id: 'quarto3', name: 'Suíte 3', x: rightX, z: row2Z, width: round2(rightW - wc2W), depth: row2D, kind: 'bedroom', floorColor: '#F0E9D8' },
            { id: 'wc_apoio', name: 'WC Apoio', x: round2(rightX + rightW - wc2W), z: row2Z, width: wc2W, depth: wcHalfD, kind: 'bath', floorColor: '#D6E2E3' },
            { id: 'wc_suite2', name: 'WC Suíte 3', x: round2(rightX + rightW - wc2W), z: round2(row2Z + wcHalfD), width: wc2W, depth: round2(row2D - wcHalfD), kind: 'bath', floorColor: '#D6E2E3' },
            { id: 'suite', name: 'Suíte Master', x: rightX, z: suiteZ, width: suiteBedW, depth: suiteRowD, kind: 'bedroom', floorColor: '#EFE4CC' },
            { id: 'wc_suite', name: 'WC Suíte Master', x: round2(rightX + suiteBedW), z: suiteZ, width: realisticWcW, depth: suiteWcD, kind: 'bath', floorColor: '#D6E2E3' },
          );
          if (suiteRowD - suiteWcD >= 0.7) {
            rooms.push({ id: 'closet', name: 'Closet Master', x: round2(rightX + suiteBedW), z: round2(suiteZ + suiteWcD), width: realisticWcW, depth: round2(suiteRowD - suiteWcD), kind: 'closet', floorColor: '#EFE9DD' });
          }
        }
      } else if (archetype === 'vivenda_t3') {
        if (rightWingWcsNeeded >= 3) {
          // 4 WCs total: each bedroom has its own adjacent en-suite WC + public WC Social in central corridor!
          const q1D = round2(availD * 0.31);
          const q2D = round2(availD * 0.31);
          const suiteD = round2(availD - q1D - q2D);
          bottomSuiteDepth = suiteD;
          const bedW = round2(rightW - realisticWcW);
          const wc1D = round2(clamp(q1D * 0.68, 1.65, 2.2));
          const wc2D = round2(clamp(q2D * 0.68, 1.65, 2.2));
          const wc3D = round2(clamp(suiteD * 0.62, 1.7, 2.3));
          rooms.push(
            { id: 'quarto1', name: 'Suíte 1', x: rightX, z: curZ, width: bedW, depth: q1D, kind: 'bedroom', floorColor: '#F0E9D8' },
            { id: 'wc_apoio', name: 'WC Suíte 1', x: round2(rightX + bedW), z: curZ, width: realisticWcW, depth: wc1D, kind: 'bath', floorColor: '#D6E2E3' },
            { id: 'quarto2', name: 'Suíte 2', x: rightX, z: round2(curZ + q1D), width: bedW, depth: q2D, kind: 'bedroom', floorColor: '#F0E9D8' },
            { id: 'wc_suite2', name: 'WC Suíte 2', x: round2(rightX + bedW), z: round2(curZ + q1D), width: realisticWcW, depth: wc2D, kind: 'bath', floorColor: '#D6E2E3' },
            { id: 'suite', name: 'Suíte Master', x: rightX, z: round2(curZ + q1D + q2D), width: bedW, depth: suiteD, kind: 'bedroom', floorColor: '#EFE4CC' },
            { id: 'wc_suite', name: 'WC Suíte Master', x: round2(rightX + bedW), z: round2(curZ + q1D + q2D), width: realisticWcW, depth: wc3D, kind: 'bath', floorColor: '#D6E2E3' },
          );
          if (suiteD - wc3D >= 0.7) {
            rooms.push({ id: 'closet', name: 'Closet Master', x: round2(rightX + bedW), z: round2(curZ + q1D + q2D + wc3D), width: realisticWcW, depth: round2(suiteD - wc3D), kind: 'closet', floorColor: '#EFE9DD' });
          }
        } else {
          const wcBandD = rightWingWcsNeeded === 0 ? 0 : realisticWcD;
          const usableBedD = round2(availD - wcBandD);
          const q1D = round2(usableBedD * 0.31);
          const q2D = round2(usableBedD * 0.31);
          const suiteD = round2(usableBedD - q1D - q2D);
          bottomSuiteDepth = suiteD;

          rooms.push(
            { id: 'quarto1', name: 'Quarto 1', x: rightX, z: curZ, width: rightW, depth: q1D, kind: 'bedroom', floorColor: '#F0E9D8' },
            { id: 'quarto2', name: 'Quarto 2', x: rightX, z: round2(curZ + q1D), width: rightW, depth: q2D, kind: 'bedroom', floorColor: '#F0E9D8' },
          );

          const bandZ = round2(curZ + q1D + q2D);
          if (rightWingWcsNeeded === 1) {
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
          }

          rooms.push(
            { id: 'suite', name: isSocialOnly ? 'Quarto Casal' : 'Suíte Master', x: rightX, z: round2(bandZ + wcBandD), width: rightW, depth: suiteD, kind: 'bedroom', floorColor: '#EFE4CC' },
          );
        }
      } else {
        // Vivenda T2: Quarto 1 + Compact Realistic Bath/Closet Band + Suíte Master
        const wcBandD = rightWingWcsNeeded === 0 ? 0 : realisticWcD;
        const extraBandD = rightWingWcsNeeded >= 2 ? round2(clamp(availD * 0.15, 1.55, 2.05)) : 0;
        const usableBedD = round2(availD - wcBandD - extraBandD);
        const q1D = round2(usableBedD * 0.46);
        const suiteD = round2(usableBedD - q1D);
        bottomSuiteDepth = suiteD;

        rooms.push(
          { id: 'quarto1', name: 'Quarto 1', x: rightX, z: curZ, width: rightW, depth: q1D, kind: 'bedroom', floorColor: '#F2ECE0' },
        );

        let bandZ = round2(curZ + q1D);
        if (rightWingWcsNeeded === 1) {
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
          const wcW = realisticWcW;
          const otherW = round2(rightW - wcW);
          rooms.push(
            { id: 'wc_apoio', name: wantsExtraSuites ? 'WC Quarto 1' : 'WC Apoio', x: rightX, z: bandZ, width: wcW, depth: extraBandD, kind: 'bath', floorColor: '#DCE6E8' },
            { id: 'roupeiro_q1', name: 'Roupeiro', x: round2(rightX + wcW), z: bandZ, width: otherW, depth: extraBandD, kind: 'closet', floorColor: '#EFE9DD' },
          );
          bandZ = round2(bandZ + extraBandD);
          rooms.push(
            { id: 'closet', name: 'Closet Suíte Master', x: rightX, z: bandZ, width: otherW, depth: wcBandD, kind: 'closet', floorColor: '#EFE9DD' },
            { id: 'wc_suite', name: 'WC Suíte Master', x: round2(rightX + otherW), z: bandZ, width: wcW, depth: wcBandD, kind: 'bath', floorColor: '#DCE6E8' },
          );
          bandZ = round2(bandZ + wcBandD);
        } else if (rightWingWcsNeeded >= 3) {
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

      // Center wing: Corredor starts at TOP (touching Sala, Cozinha, Quarto 1, Quarto 2, Suíte Master!) + compact public WC Social at bottom!
      if (hasCentralCorridor) {
        if (includeCenterWc) {
          const maxSafeWcD = Math.max(1.5, round2(bottomSuiteDepth - 1.05));
          const wcBotD = round2(clamp(Math.min(availD * 0.17, maxSafeWcD), 1.5, 2.15));
          const corrD = round2(availD - wcBotD);
          rooms.push(
            { id: 'corredor', name: 'Corredor', x: round2(mx + leftW), z: curZ, width: corrW, depth: corrD, kind: 'corridor', floorColor: '#F7F5F0' },
            { id: 'wc_social', name: 'WC Social', x: round2(mx + leftW), z: round2(curZ + corrD), width: corrW, depth: wcBotD, kind: 'bath', floorColor: '#D6E2E3' },
          );
        } else {
          rooms.push(
            { id: 'corredor', name: 'Corredor', x: round2(mx + leftW), z: curZ, width: corrW, depth: availD, kind: 'corridor', floorColor: '#F7F5F0' },
          );
        }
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
  } else if (architecturalStyle === 'africa_sul' && buildingType === 'casa') {
    for (const room of rooms) {
      if (room.kind === 'terrace' && /gourmet|varanda/i.test(room.name)) {
        room.name = 'Stoep / Área Braai';
      }
    }
  }

  // Verify pool physically fits inside real unoccupied rear or lateral yard (NEVER fake a pool overlapping rooms!)
  const maxPlacedZ = rooms.length > 0 ? Math.max(...rooms.map((r) => r.z + r.depth)) : d;
  const maxPlacedX = rooms.length > 0 ? Math.max(...rooms.map((r) => r.x + r.width)) : w;
  const minPlacedX = rooms.length > 0 ? Math.min(...rooms.map((r) => r.x)) : 0;
  const realRearYardD = round2(Math.max(0, d - maxPlacedZ));
  const realSideYardW = round2(Math.max(minPlacedX, w - maxPlacedX));
  let realHasPool = modules.has('piscina');
  if (realHasPool && realRearYardD < 2.0 && realSideYardW < 2.2) {
    realHasPool = false;
    fitNotes.push(
      `Piscina não incluída: não há quintal livre suficiente (mín. 2,0m) neste lote de ${w}×${d}m após os compartimentos.`,
    );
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
    hasPool: realHasPool,
    poolPosition:
      params.poolPosition ??
      pickDefaultPoolPosition(`${archetype}-${params.architecturalStyle ?? 'livre'}-${w}x${d}-${params.title ?? ''}`),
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
    memorial: `Estudo preliminar arquitetônico para lote real de ${w.toFixed(2)}m × ${d.toFixed(2)}m (${getStoryLabel(stories)})${styleSuffix}${moduleSummary}. ${realRearYardD >= 1.5 ? `Quintal real livre de ${realRearYardD.toFixed(2)}m no fundo.` : 'Lote compacto sem quintal traseiro.'} Paredes externas 20 cm, internas 15 cm, pé-direito livre de ${(buildingType === 'igreja' ? 4.0 : 3.0).toFixed(2)} m.`,
    fitNotes: fitNotes.length > 0 ? fitNotes : undefined,
    rooms,
  };

  spec.openings = generateDefaultOpenings(rooms, 0);
  spec.furniture = generateDefaultFurniture(rooms, 0);
  applyBedroomJacuzzis(
    spec,
    modules.has('jacuzzi'),
    Math.max(modules.has('jacuzzi') ? 1 : 0, smartAudit.maxJacuzzis),
    fitNotes,
  );
  spec.fitNotes = fitNotes.length > 0 ? fitNotes : undefined;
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
        .slice(0, 28)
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
      frontSetback: 0,
      rearYardDepth: spec.plotDepth,
      rearYardArea: terrainArea,
      hasQuintal: spec.plotDepth >= 1.5,
      sideLeftSetback: 0,
      sideRightSetback: 0,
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

  // Exact real sum across ALL floors (zero fictitious multipliers!)
  let totalBuiltSum = 0;
  for (let f = 0; f < safeStories; f++) {
    const fRooms = f === floorIndex ? groundRooms : getFloorRooms(spec, f);
    totalBuiltSum += fRooms.reduce((sum, r) => sum + Math.max(0, r.width) * Math.max(0, r.depth), 0);
  }
  const totalBuiltArea = round2(totalBuiltSum);

  // Ground-floor real yard & setback measurements
  const baseRooms = floorIndex === 0 ? groundRooms : getFloorRooms(spec, 0);
  const baseMinX = baseRooms.length > 0 ? Math.min(...baseRooms.map((r) => r.x)) : 0;
  const baseMaxX = baseRooms.length > 0 ? Math.max(...baseRooms.map((r) => r.x + r.width)) : 0;
  const baseMinZ = baseRooms.length > 0 ? Math.min(...baseRooms.map((r) => r.z)) : 0;
  const baseMaxZ = baseRooms.length > 0 ? Math.max(...baseRooms.map((r) => r.z + r.depth)) : 0;
  const frontSetback = round2(Math.max(0, baseMinZ));
  const rearYardDepth = round2(Math.max(0, spec.plotDepth - baseMaxZ));
  const rearYardArea = round2(spec.plotWidth * rearYardDepth);
  const hasQuintal = rearYardDepth >= 1.5;
  const sideLeftSetback = round2(Math.max(0, baseMinX));
  const sideRightSetback = round2(Math.max(0, spec.plotWidth - baseMaxX));
  const occupancyPercent = round2(Math.min(100, (footprintArea / terrainArea) * 100));

  return {
    terrainArea,
    footprintWidth,
    footprintDepth,
    footprintArea,
    usefulRoomsArea,
    totalBuiltArea,
    occupancyPercent,
    frontSetback,
    rearYardDepth,
    rearYardArea,
    hasQuintal,
    sideLeftSetback,
    sideRightSetback,
    groundRooms,
  };
}

export function calculateTotalArea(rooms: RoomSpec[], stories: number = 1): number {
  const groundArea = rooms.reduce((sum, r) => sum + Math.max(0, r.width) * Math.max(0, r.depth), 0);
  const safeStories = Math.max(1, Math.min(10, Math.round(stories)));
  return Math.round(groundArea * safeStories * 10) / 10;
}

export function estimateConstructionCost(spec: FloorPlanSpec): {
  areaM2: number;
  minKz: number;
  maxKz: number;
} {
  const areaM2 = Math.round(computeAreaBreakdown(spec, 0).totalBuiltArea * 10) / 10;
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
        : item.kind === 'jacuzzi'
          ? `<rect x="${(-w / 2 + 3.2).toFixed(1)}" y="${(-d / 2 + 3.2).toFixed(1)}" width="${Math.max(4, w - 6.4).toFixed(1)}" height="${Math.max(4, d - 6.4).toFixed(1)}" rx="${Math.max(3, Math.min(w, d) * 0.28).toFixed(1)}" fill="#5EC4D4" fill-opacity="0.82" stroke="#165B68" stroke-width="0.8" />
             <circle cx="${(-w * 0.24).toFixed(1)}" cy="${(-d * 0.18).toFixed(1)}" r="1.4" fill="#FFFFFF" fill-opacity="0.85" />
             <circle cx="${(w * 0.22).toFixed(1)}" cy="${(d * 0.16).toFixed(1)}" r="1.2" fill="#FFFFFF" fill-opacity="0.85" />
             <circle cx="${(0).toFixed(1)}" cy="${(-d * 0.24).toFixed(1)}" r="1.1" fill="#C9A24E" />`
          : item.kind === 'mesa_bilhar'
            ? `<rect x="${(-w / 2 + 2.6).toFixed(1)}" y="${(-d / 2 + 2.6).toFixed(1)}" width="${Math.max(4, w - 5.2).toFixed(1)}" height="${Math.max(4, d - 5.2).toFixed(1)}" rx="2" fill="#237A57" stroke="#5B4028" stroke-width="0.8" />
               <circle cx="${(-w * 0.18).toFixed(1)}" cy="0" r="1.3" fill="#FFFFFF" />
               <circle cx="${(w * 0.18).toFixed(1)}" cy="${(-d * 0.08).toFixed(1)}" r="1.2" fill="#D97706" />
               <circle cx="${(w * 0.22).toFixed(1)}" cy="${(d * 0.1).toFixed(1)}" r="1.2" fill="#DC2626" />`
            : item.kind === 'piano'
              ? `<rect x="${(-w / 2 + 2).toFixed(1)}" y="${(d / 2 - Math.max(4, d * 0.26)).toFixed(1)}" width="${Math.max(6, w - 4).toFixed(1)}" height="${Math.max(3, d * 0.22).toFixed(1)}" rx="1" fill="#FFFFFF" stroke="#111418" stroke-width="0.6" />`
              : item.kind === 'esteira_gym'
                ? `<rect x="${(-w / 2 + 2.2).toFixed(1)}" y="${(-d / 2 + 3).toFixed(1)}" width="${Math.max(4, w - 4.4).toFixed(1)}" height="${Math.max(4, d * 0.65).toFixed(1)}" rx="2" fill="#46505A" stroke="#1D232A" stroke-width="0.7" />
                   <line x1="${(-w * 0.35).toFixed(1)}" y1="${(-d * 0.36).toFixed(1)}" x2="${(w * 0.35).toFixed(1)}" y2="${(-d * 0.36).toFixed(1)}" stroke="#165B68" stroke-width="1.3" />`
                : item.kind === 'cinema_tela'
                  ? `<line x1="${(-w / 2 + 2).toFixed(1)}" y1="0" x2="${(w / 2 - 2).toFixed(1)}" y2="0" stroke="#7CC8D8" stroke-width="2" />`
                  : '';

  return `<g ${selAttrs} transform="translate(${cx.toFixed(1)},${cz.toFixed(1)}) rotate(${item.rotation})">
    <rect x="${(-w / 2).toFixed(1)}" y="${(-d / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${d.toFixed(1)}" rx="3" fill="${escapeXml(meta.fill)}" fill-opacity="0.88" stroke="${escapeXml(stroke)}" stroke-width="${strokeW}" />
    ${innerDetail}
    ${selected ? `<rect x="${(-w / 2 - 4).toFixed(1)}" y="${(-d / 2 - 4).toFixed(1)}" width="${(w + 8).toFixed(1)}" height="${(d + 8).toFixed(1)}" rx="5" fill="none" stroke="#D97706" stroke-width="1.6" stroke-dasharray="4 3" />` : ''}
  </g>`;
}

function wrapRoomTitle(name: string, maxCharsPerLine: number): string[] {
  const clean = name.trim();
  if (clean.length <= maxCharsPerLine || maxCharsPerLine < 6) return [clean];
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return [clean];

  // Find the split index that balances line lengths best
  let bestIdx = 1;
  let bestMax = Infinity;
  for (let i = 1; i < words.length; i++) {
    const l1 = words.slice(0, i).join(' ');
    const l2 = words.slice(i).join(' ');
    const m = Math.max(l1.length, l2.length);
    if (m < bestMax) {
      bestMax = m;
      bestIdx = i;
    }
  }
  const line1 = words.slice(0, bestIdx).join(' ');
  const line2 = words.slice(bestIdx).join(' ');
  return line2 ? [line1, line2] : [line1];
}

/**
 * Renders a room name + dimensions + area strictly fitted inside its wall boundaries.
 * Automatically wraps long titles onto 2 lines, rotates narrow vertical corridors -90°,
 * and proportionally scales typography so NO character ever crosses a wall!
 */
function renderFittedRoomLabelSvg(
  room: RoomSpec,
  opts: { cx: number; cy: number; rw: number; rh: number; variant: 'editor' | 'a3' },
): string {
  const { cx, cy, rw, rh, variant } = opts;
  const isVerticalNarrow =
    (room.kind === 'corridor' || room.kind === 'bath' || room.kind === 'closet') &&
    rh > rw * 1.55 &&
    rw < (variant === 'a3' ? 88 : 74);

  const availW = Math.max(18, (isVerticalNarrow ? rh : rw) - 10);
  const availH = Math.max(14, (isVerticalNarrow ? rw : rh) - 8);

  const areaStr = `${(room.width * room.depth).toFixed(1)} m²`;
  const dimsStr = `${room.width.toFixed(2)}×${room.depth.toFixed(2)}m`;

  const maxTitleBase = variant === 'a3' ? 12.2 : 10.6;
  const maxSubBase = variant === 'a3' ? 9.6 : 8.4;
  const charW = 0.64;

  // Choose single-line vs 2-line wrap to maximize legibility inside availW × availH
  const rawName = room.name.trim();
  const singleLineFont = Math.min(maxTitleBase, availW / Math.max(1, rawName.length * charW));
  const wrapped = wrapRoomTitle(rawName, Math.max(8, Math.floor(availW / (maxTitleBase * charW))));
  const longestWrapped = Math.max(...wrapped.map((l) => l.length));
  const twoLineFont =
    wrapped.length === 2
      ? Math.min(maxTitleBase, availW / Math.max(1, longestWrapped * charW))
      : singleLineFont;

  const useTwoLines =
    wrapped.length === 2 &&
    availH >= 34 &&
    twoLineFont > singleLineFont * 1.16 &&
    singleLineFont < (variant === 'a3' ? 10.5 : 9.0);

  const titleLines = useTwoLines ? wrapped : [rawName];
  const longestTitleChars = Math.max(...titleLines.map((l) => l.length));

  // Decide which detail lines fit vertically without cramping
  const showDims = availH >= (useTwoLines ? 38 : 28) && availW >= 36;
  const showArea = availH >= (useTwoLines ? 48 : 36) && availW >= 30;
  const totalLines = titleLines.length + (showDims ? 1 : 0) + (showArea ? 1 : 0);

  // Strict width & height proportional fit
  const titleByW = availW / Math.max(1, longestTitleChars * charW);
  const titleByH = availH / (totalLines * 1.28 + 0.35);
  const titleSize = clamp(Math.min(maxTitleBase, titleByW, titleByH), 4.8, maxTitleBase);

  const subLongest = showDims ? dimsStr.length : areaStr.length;
  const subByW = availW / Math.max(1, subLongest * 0.6);
  const subSize = clamp(Math.min(maxSubBase, titleSize * 0.84, subByW), 4.4, maxSubBase);

  const lineStepTitle = titleSize * 1.18;
  const lineStepSub = subSize * 1.24;
  const blockH =
    titleLines.length * lineStepTitle +
    (showDims ? lineStepSub : 0) +
    (showArea ? lineStepSub : 0);

  const longestTextPx = Math.max(
    longestTitleChars * titleSize * charW,
    showDims ? dimsStr.length * subSize * 0.6 : 0,
    showArea ? areaStr.length * subSize * 0.6 : 0,
  );
  const pillW = Math.min(availW + 4, longestTextPx + 8);
  const pillH = Math.min(availH + 2, blockH + 5);

  const fontTitle = variant === 'a3' ? 'Helvetica, Arial, sans-serif' : 'Plus Jakarta Sans, sans-serif';
  const fontMono = variant === 'a3' ? 'Helvetica, Arial, sans-serif' : 'JetBrains Mono, monospace';

  let cursorY = -blockH / 2 + lineStepTitle * 0.78;
  const textEls: string[] = [];

  titleLines.forEach((line, idx) => {
    const editAttrs =
      variant === 'editor' && idx === 0
        ? `data-editable-text="true" data-room-id="${escapeXml(room.id)}" `
        : '';
    textEls.push(
      `<text ${editAttrs}x="0" y="${cursorY.toFixed(1)}" text-anchor="middle" font-family="${fontTitle}" font-size="${titleSize.toFixed(1)}" font-weight="700" fill="#182026">${escapeXml(line)}</text>`,
    );
    cursorY += lineStepTitle;
  });

  if (showDims) {
    textEls.push(
      `<text x="0" y="${(cursorY - (lineStepTitle - lineStepSub) * 0.35).toFixed(1)}" text-anchor="middle" font-family="${fontMono}" font-size="${subSize.toFixed(1)}" fill="${variant === 'a3' ? '#475569' : '#55606B'}">${dimsStr}</text>`,
    );
    cursorY += lineStepSub;
  }

  if (showArea) {
    textEls.push(
      `<text x="0" y="${(cursorY - (lineStepTitle - lineStepSub) * 0.35).toFixed(1)}" text-anchor="middle" font-family="${fontMono}" font-size="${subSize.toFixed(1)}" font-weight="700" fill="#165B68">${areaStr}</text>`,
    );
  }

  const transform = isVerticalNarrow
    ? `translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(-90)`
    : `translate(${cx.toFixed(1)},${cy.toFixed(1)})`;

  const pillBg =
    variant === 'a3'
      ? ''
      : `<rect x="${(-pillW / 2).toFixed(1)}" y="${(-pillH / 2).toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="3.5" fill="#FFFFFF" fill-opacity="0.80" pointer-events="none" />`;

  return `<g transform="${transform}" pointer-events="${variant === 'editor' ? 'auto' : 'none'}">
      ${pillBg}
      ${textEls.join('\n      ')}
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

  const maxRoomZ = rooms.length > 0 ? Math.max(...rooms.map((r) => r.z + r.depth)) : 0;
  const realRearYardM = round2(Math.max(0, spec.plotDepth - maxRoomZ));
  const poolRect = safeFloor === 0 ? computePoolRect(spec, rooms) : null;

  const poolMarkup = poolRect
    ? (() => {
        const px = padX + poolRect.x * scale;
        const py = topPad + poolRect.z * scale;
        const pw = poolRect.width * scale;
        const ph = poolRect.depth * scale;
        const isVertical = poolRect.placement === 'side_left' || poolRect.placement === 'side_right';
        const labelText = isVertical
          ? 'PISCINA'
          : `PISCINA ${poolRect.width.toFixed(1)}×${poolRect.depth.toFixed(1)}m`;
        const fs = isVertical ? clamp(pw * 0.2, 6, 8) : clamp(ph * 0.22, 6.5, 9);
        return `<rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" rx="5" fill="#4BA3B5" fill-opacity="0.72" stroke="#165B68" stroke-width="1.8" />
          <text x="${(px + pw / 2).toFixed(1)}" y="${(py + ph / 2 + 3).toFixed(1)}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="${fs.toFixed(1)}" font-weight="700" fill="#0F3A44">${labelText}</text>`;
      })()
    : '';

  const quintalLabelX =
    poolRect && poolRect.placement === 'rear_left'
      ? padX + plotPxW * 0.72
      : poolRect && poolRect.placement === 'rear_right'
        ? padX + plotPxW * 0.28
        : padX + plotPxW / 2;
  const quintalLabelY =
    poolRect && poolRect.placement === 'rear_center'
      ? topPad + (maxRoomZ + 0.28) * scale + 3
      : topPad + (maxRoomZ + realRearYardM / 2) * scale + 3;

  const rearYardBanner =
    realRearYardM >= 1.5 && safeFloor === 0
      ? `<text x="${quintalLabelX.toFixed(1)}" y="${quintalLabelY.toFixed(1)}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="${clamp(realRearYardM * scale * 0.22, 7.2, 9.2).toFixed(1)}" font-weight="600" fill="#4B6656">QUINTAL ${spec.plotWidth.toFixed(1)}×${realRearYardM.toFixed(1)}m (${(spec.plotWidth * realRearYardM).toFixed(1)} m²)</text>`
      : '';

  const rearBoundaryLabel =
    realRearYardM >= 1.5
      ? 'QUINTAL / LIMITE DO FUNDO'
      : realRearYardM >= 0.45
        ? `RECUO DE FUNDO (${realRearYardM.toFixed(2)}m · SEM QUINTAL)`
        : 'LIMITE DO FUNDO (SEM QUINTAL)';

  // Clean non-overlapping labels (auto-wrap + strict proportional fitting so text NEVER crosses walls!)
  const labels = rooms
    .map((room) =>
      renderFittedRoomLabelSvg(room, {
        cx: padX + (room.x + room.width / 2) * scale,
        cy: topPad + (room.z + room.depth / 2) * scale,
        rw: room.width * scale,
        rh: room.depth * scale,
        variant: 'editor',
      }),
    )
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
    ${rearYardBanner}
    <text x="${(padX + plotPxW / 2).toFixed(1)}" y="${topPad + plotPxH + 14}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.5" fill="#64707C">${rearBoundaryLabel}</text>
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

  // Crisp non-overlapping technical labels centered strictly inside each room
  const labelsSvg = rooms
    .map((room) =>
      renderFittedRoomLabelSvg(room, {
        cx: originX + (room.x + room.width / 2) * scale,
        cy: originY + (room.z + room.depth / 2) * scale,
        rw: room.width * scale,
        rh: room.depth * scale,
        variant: 'a3',
      }),
    )
    .join('\n    ');

  // Pool outline strictly inside REAL unoccupied yard (never overlaps rooms!)
  const recuoFrontal = Math.max(0, round2(minZ));
  const recuoFundo = Math.max(0, round2(spec.plotDepth - maxZ));
  const recuoEsq = Math.max(0, round2(minX));
  const recuoDir = Math.max(0, round2(spec.plotWidth - maxX));

  const a3PoolRect = safeFloor === 0 ? computePoolRect(spec, rooms) : null;
  const poolSvg = a3PoolRect
    ? (() => {
        const px = originX + a3PoolRect.x * scale;
        const py = originY + a3PoolRect.z * scale;
        const pw = a3PoolRect.width * scale;
        const ph = a3PoolRect.depth * scale;
        const isVertical = a3PoolRect.placement === 'side_left' || a3PoolRect.placement === 'side_right';
        const label = isVertical
          ? 'PISCINA'
          : `PISCINA ${a3PoolRect.width.toFixed(1)}×${a3PoolRect.depth.toFixed(1)}m`;
        return `<rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" fill="#E1F0F4" stroke="#165B68" stroke-width="2" />
          <text x="${(px + pw / 2).toFixed(1)}" y="${(py + ph / 2 + 4).toFixed(1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="10" font-weight="700" fill="#165B68">${label}</text>`;
      })()
    : '';

  // Dimension lines around lot & construction + Exterior Setbacks (Recuos) + Partial Chain Dimensions
  const dimTopY = originY - 38;
  const dimLeftX = originX - 46;
  const dimRightX = originX + plotPxW + 38;
  const dimBotY = originY + plotPxH + 42;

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
  <text x="${(originX + plotPxW / 2).toFixed(1)}" y="${(originY + plotPxH + 18).toFixed(1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#334155">${recuoFundo >= 1.5 ? `QUINTAL LIVRE (${spec.plotWidth.toFixed(1)}×${recuoFundo.toFixed(1)}m = ${(spec.plotWidth * recuoFundo).toFixed(1)} m²) / FUNDO DO LOTE` : recuoFundo >= 0.45 ? `RECUO DE FUNDO (${recuoFundo.toFixed(2)}m · SEM QUINTAL)` : 'LIMITE DO FUNDO DO LOTE (SEM QUINTAL)'}</text>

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
