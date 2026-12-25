import {
  ARCHITECTURAL_STYLE_PALETTES,
  MODULE_LABELS,
  POOL_POSITIONS,
  generateModularFloorPlan,
  type ArchitecturalStyle,
  type BuildingArchetype,
  type FloorPlanSpec,
  type PoolPosition,
  type ProjectModule,
} from './floorplan.ts';

export type TemplateCategoryId =
  | 'all'
  | 'compacta_t0_t1'
  | 'vivenda_t2'
  | 'vivenda_t3'
  | 'vivenda_t4'
  | 'mansao'
  | 'anexo_renda'
  | 'casa_loja'
  | 'escritorio'
  | 'igreja'
  | 'restaurante';

export interface TemplateCategoryMeta {
  id: TemplateCategoryId;
  label: string;
}

export const TEMPLATE_CATEGORIES: TemplateCategoryMeta[] = [
  { id: 'all', label: 'Todos' },
  { id: 'compacta_t0_t1', label: 'T0 / T1' },
  { id: 'vivenda_t2', label: 'T2' },
  { id: 'vivenda_t3', label: 'T3' },
  { id: 'vivenda_t4', label: 'T4' },
  { id: 'mansao', label: 'Mansões' },
  { id: 'anexo_renda', label: 'Casa + Anexo' },
  { id: 'casa_loja', label: 'Casa + Loja' },
  { id: 'escritorio', label: 'Escritórios' },
  { id: 'restaurante', label: 'Restaurantes' },
  { id: 'igreja', label: 'Igrejas' },
];

export interface CatalogProjectTemplate {
  id: string;
  category: Exclude<TemplateCategoryId, 'all'>;
  archetype: BuildingArchetype;
  title: string;
  shortDesc: string;
  plotWidth: number;
  plotDepth: number;
  stories: number;
  architecturalStyle: ArchitecturalStyle;
  modules: ProjectModule[];
  typologyTag: string;
  poolPosition?: PoolPosition;
}

interface RecipeVariant {
  suffix: string;
  plotWidth: number;
  plotDepth: number;
  stories: number;
  style: ArchitecturalStyle;
  modules: ProjectModule[];
  desc: string;
  typologyTag: string;
  poolPosition?: PoolPosition;
}

function buildCategory(
  category: Exclude<TemplateCategoryId, 'all'>,
  archetype: BuildingArchetype,
  prefix: string,
  variants: RecipeVariant[],
): CatalogProjectTemplate[] {
  return variants.map((v, idx) => ({
    id: `cat-${category}-${idx + 1}`,
    category,
    archetype,
    title: `${prefix} ${v.suffix}`.trim(),
    shortDesc: v.desc,
    plotWidth: v.plotWidth,
    plotDepth: v.plotDepth,
    stories: v.stories,
    architecturalStyle: v.style,
    modules: v.modules,
    typologyTag: v.typologyTag,
    poolPosition: v.poolPosition ?? POOL_POSITIONS[idx % POOL_POSITIONS.length],
  }));
}

const COMPACT_T0_T1 = buildCategory('compacta_t0_t1', 'casa_compacta', '', [
  { suffix: 'Estúdio T0 Urbano', plotWidth: 6, plotDepth: 10, stories: 1, style: 'livre', modules: [], desc: 'Quarto/sala integrados, kitchenette e WC completo para lote estreito.', typologyTag: 'T0' },
  { suffix: 'Estúdio T0 Varanda', plotWidth: 6.5, plotDepth: 11, stories: 1, style: 'tropical', modules: ['varanda'], desc: 'Ventilação cruzada com varanda coberta frontal e área social leve.', typologyTag: 'T0' },
  { suffix: 'Estúdio T0 Zen Japonês', plotWidth: 7, plotDepth: 11, stories: 1, style: 'japones', modules: ['patio_interno'], desc: 'Jardim de luz interno e circulação zero-desperdício.', typologyTag: 'T0' },
  { suffix: 'Estúdio T0 Jardim Chinês', plotWidth: 7, plotDepth: 12, stories: 1, style: 'chines', modules: ['patio_interno'], desc: 'Eixo equilibrado com pátio sereno e detalhes em madeira escura.', typologyTag: 'T0' },
  { suffix: 'Estúdio T0 Duplex', plotWidth: 6.5, plotDepth: 10, stories: 2, style: 'europeu', modules: ['terraco_lazer'], desc: 'Térreo social aberto e mezanino íntimo no 1º andar com terraço.', typologyTag: 'T0' },
  { suffix: 'Estúdio T0 Mediterrâneo', plotWidth: 7, plotDepth: 12, stories: 1, style: 'mediterraneo', modules: ['varanda'], desc: 'Paredes claras, frescor natural e sala ligada ao pátio.', typologyTag: 'T0' },
  { suffix: 'Casa T1 Essencial', plotWidth: 7, plotDepth: 12, stories: 1, style: 'livre', modules: ['varanda'], desc: 'Quarto privado, sala compacta, cozinha funcional e WC.', typologyTag: 'T1' },
  { suffix: 'Casa T1 com Garagem', plotWidth: 8, plotDepth: 14, stories: 1, style: 'americano', modules: ['garagem'], desc: 'Ideal para casal: vaga coberta, sala americana e suíte.', typologyTag: 'T1' },
  { suffix: 'Casa T1 Tropical', plotWidth: 8, plotDepth: 13, stories: 1, style: 'tropical', modules: ['varanda', 'lavandaria'], desc: 'Varanda fresca e lavandaria discreta nos fundos.', typologyTag: 'T1' },
  { suffix: 'Casa T1 Minimalista Japonesa', plotWidth: 8, plotDepth: 14, stories: 1, style: 'japones', modules: ['patio_interno'], desc: 'Entrada reservada, quarto calmo e pátio iluminado.', typologyTag: 'T1' },
  { suffix: 'Casa T1 Pátio Chinês', plotWidth: 8.5, plotDepth: 14, stories: 1, style: 'chines', modules: ['varanda', 'patio_interno'], desc: 'Beirais marcantes e ambiente acolhedor com simetria leve.', typologyTag: 'T1' },
  { suffix: 'Casa T1 Europeia', plotWidth: 7.5, plotDepth: 13, stories: 1, style: 'europeu', modules: ['escritorio_casa'], desc: 'Cozinha integrada com cantinho reservado para trabalho.', typologyTag: 'T1' },
  { suffix: 'Casa T1 Mediterrânea', plotWidth: 8.5, plotDepth: 15, stories: 1, style: 'mediterraneo', modules: ['varanda', 'area_gourmet'], desc: 'Quintal ensolarado com espaço para refeições ao ar livre.', typologyTag: 'T1' },
  { suffix: 'Casa T1 Sobrado Compacto', plotWidth: 7, plotDepth: 11, stories: 2, style: 'livre', modules: ['varanda'], desc: 'Sobe para ganhar área sem precisar de terreno grande.', typologyTag: 'T1' },
  { suffix: 'Casa T1 com Escritório', plotWidth: 8, plotDepth: 15, stories: 1, style: 'europeu', modules: ['escritorio_casa', 'lavandaria'], desc: 'Perfeita para quem trabalha em casa com privacidade.', typologyTag: 'T1' },
  { suffix: 'Casa T1 + Terraço no Topo', plotWidth: 7.5, plotDepth: 12, stories: 2, style: 'tropical', modules: ['terraco_lazer'], desc: 'Laje aproveitada para lazer familiar ao entardecer.', typologyTag: 'T1' },
  { suffix: 'Casa T1 Americana', plotWidth: 9, plotDepth: 14, stories: 1, style: 'americano', modules: ['garagem', 'varanda'], desc: 'Sala integrada com cozinha em ilha e varanda frontal.', typologyTag: 'T1' },
  { suffix: 'Casa T1 + Piscina Compacta', plotWidth: 9, plotDepth: 15, stories: 1, style: 'mediterraneo', modules: ['piscina', 'varanda'], desc: 'Suíte ampla voltada para uma piscina compacta de lazer.', typologyTag: 'T1' },
]);

const VIVENDA_T2 = buildCategory('vivenda_t2', 'vivenda_t2', 'Vivenda T2', [
  { suffix: 'Clássica 12×18m', plotWidth: 12, plotDepth: 18, stories: 1, style: 'livre', modules: ['garagem', 'varanda'], desc: 'Sala, cozinha, suíte master, quarto, WC, varanda e garagem.', typologyTag: 'T2' },
  { suffix: 'Moderna Compacta', plotWidth: 10, plotDepth: 15, stories: 1, style: 'livre', modules: ['varanda'], desc: 'Ótima para lotes urbanos menores sem perder conforto.', typologyTag: 'T2' },
  { suffix: 'Europeia Luminosa', plotWidth: 12, plotDepth: 19, stories: 1, style: 'europeu', modules: ['garagem', 'varanda', 'lavandaria'], desc: 'Cozinha integrada, despensa discreta e zonas bem separadas.', typologyTag: 'T2' },
  { suffix: 'Americana Integrada', plotWidth: 13, plotDepth: 18, stories: 1, style: 'americano', modules: ['garagem', 'varanda'], desc: 'Estar/jantar amplos e suíte em ala privada.', typologyTag: 'T2' },
  { suffix: 'Tropical Ventilada', plotWidth: 12, plotDepth: 20, stories: 1, style: 'tropical', modules: ['varanda', 'area_gourmet'], desc: 'Beirais fundos de sombra e área gourmet nos fundos.', typologyTag: 'T2' },
  { suffix: 'Mediterrânea com Pátio', plotWidth: 13, plotDepth: 20, stories: 1, style: 'mediterraneo', modules: ['patio_interno', 'varanda'], desc: 'Quartos voltados para jardim central ensolarado.', typologyTag: 'T2' },
  { suffix: 'Minimalista Japonesa', plotWidth: 11, plotDepth: 17, stories: 1, style: 'japones', modules: ['patio_interno', 'garagem'], desc: 'Linhas calmas, ripado de madeira e pátio de luz interno.', typologyTag: 'T2' },
  { suffix: 'Neo-Chinesa Simétrica', plotWidth: 12, plotDepth: 19, stories: 1, style: 'chines', modules: ['patio_interno', 'varanda'], desc: 'Telhado marcante curvado, pátio sereno e detalhes nobres.', typologyTag: 'T2' },
  { suffix: 'com Piscina', plotWidth: 13, plotDepth: 22, stories: 1, style: 'tropical', modules: ['piscina', 'varanda', 'area_gourmet'], desc: 'Varanda gourmet voltada diretamente para a piscina.', typologyTag: 'T2' },
  { suffix: '2 Pisos Duplex', plotWidth: 10, plotDepth: 16, stories: 2, style: 'europeu', modules: ['garagem', 'varanda'], desc: 'Social no térreo e dois quartos tranquilos no piso superior.', typologyTag: 'T2' },
  { suffix: 'com Escritório Home', plotWidth: 12, plotDepth: 20, stories: 1, style: 'livre', modules: ['escritorio_casa', 'garagem', 'lavandaria'], desc: 'Inclui sala reservada para estudos ou home office.', typologyTag: 'T2' },
  { suffix: '2 Pisos + Terraço', plotWidth: 11, plotDepth: 17, stories: 2, style: 'americano', modules: ['garagem', 'terraco_lazer'], desc: 'Área de lazer no topo com vista panorâmica.', typologyTag: 'T2' },
  { suffix: 'Europeia + Piscina', plotWidth: 14, plotDepth: 22, stories: 1, style: 'europeu', modules: ['garagem', 'piscina', 'area_gourmet'], desc: 'Acabamento limpo com piscina e cozinha externa.', typologyTag: 'T2' },
  { suffix: 'Chinesa 2 Pisos', plotWidth: 12, plotDepth: 20, stories: 2, style: 'chines', modules: ['varanda', 'patio_interno'], desc: 'Dois pavimentos equilibrados com beirais em dois níveis.', typologyTag: 'T2' },
  { suffix: 'Quintal Amplo', plotWidth: 15, plotDepth: 20, stories: 1, style: 'mediterraneo', modules: ['garagem', 'varanda', 'area_gourmet', 'lavandaria'], desc: 'Sobram jardins na frente e área gourmet confortável atrás.', typologyTag: 'T2' },
  { suffix: 'Japonesa 2 Pisos', plotWidth: 10, plotDepth: 18, stories: 2, style: 'japones', modules: ['garagem', 'patio_interno'], desc: 'Ideal para lotes urbanos estreitos buscando silêncio e luz.', typologyTag: 'T2' },
  { suffix: 'Tropical + Piscina', plotWidth: 14, plotDepth: 24, stories: 1, style: 'tropical', modules: ['garagem', 'piscina', 'varanda', 'area_gourmet'], desc: 'Casa fresca de veraneio para receber toda a família.', typologyTag: 'T2' },
  { suffix: '3 Pisos Urbana', plotWidth: 9, plotDepth: 16, stories: 3, style: 'livre', modules: ['garagem', 'terraco_lazer'], desc: 'Aproveita lote estreito em 3 níveis com cobertura gourmet.', typologyTag: 'T2' },
  { suffix: 'Dubai Moderna', plotWidth: 13, plotDepth: 20, stories: 1, style: 'dubai', modules: ['garagem', 'varanda', 'piscina'], desc: 'Fachada branca com detalhes dourados, Majlis de recepção e pátio em travertino.', typologyTag: 'T2' },
  { suffix: 'Europeia 15×15m', plotWidth: 15, plotDepth: 15, stories: 1, style: 'europeu', modules: ['garagem', 'varanda', 'lavandaria'], desc: 'Lote quadrado 15×15m em estilo europeu luminoso com suíte, garagem e varanda.', typologyTag: 'T2' },
  { suffix: 'África do Sul 15×15m', plotWidth: 15, plotDepth: 15, stories: 1, style: 'africa_sul', modules: ['garagem', 'varanda', 'area_gourmet'], desc: 'Estilo sul-africano em lote 15×15m com pedra natural, stoep/braai e 2 quartos confortáveis.', typologyTag: 'T2' },
  { suffix: 'Brasil Moderna 15×15m', plotWidth: 15, plotDepth: 15, stories: 1, style: 'brasil', modules: ['garagem', 'varanda', 'area_gourmet'], desc: 'Casa contemporânea brasileira em lote 15×15m com ripado cumaru e área gourmet.', typologyTag: 'T2' },
  { suffix: 'Piscina à Esquerda 14×22m', plotWidth: 14, plotDepth: 22, stories: 1, style: 'mediterraneo', modules: ['garagem', 'piscina', 'varanda'], desc: 'Piscina posicionada à esquerda com deck solar e sala aberta para o jardim.', typologyTag: 'T2', poolPosition: 'rear_left' },
  { suffix: 'Piscina Central 16×24m', plotWidth: 16, plotDepth: 24, stories: 1, style: 'tropical', modules: ['garagem', 'piscina', 'area_gourmet'], desc: 'Piscina centralizada nos fundos ladeada por jardim e varanda gourmet.', typologyTag: 'T2', poolPosition: 'rear_center' },
  { suffix: 'Piscina Lateral 16×22m', plotWidth: 16, plotDepth: 22, stories: 1, style: 'americano', modules: ['garagem', 'piscina', 'varanda'], desc: 'Corredor lateral amplo com piscina à esquerda e circulação livre.', typologyTag: 'T2', poolPosition: 'side_left' },
]);

const VIVENDA_T3 = buildCategory('vivenda_t3', 'vivenda_t3', 'Vivenda T3', [
  { suffix: 'Europeia 14×22m', plotWidth: 14, plotDepth: 22, stories: 1, style: 'europeu', modules: ['garagem', 'varanda', 'area_gourmet'], desc: 'Três quartos (1 suíte), sala ampla, cozinha e varanda gourmet.', typologyTag: 'T3' },
  { suffix: 'Simples Moderna', plotWidth: 12, plotDepth: 20, stories: 1, style: 'livre', modules: ['garagem', 'varanda'], desc: 'Layout prático, econômico na obra e fácil de ampliar.', typologyTag: 'T3' },
  { suffix: 'Americana Família', plotWidth: 15, plotDepth: 22, stories: 1, style: 'americano', modules: ['garagem', 'varanda', 'lavandaria'], desc: 'Cozinha aberta com ilha, garagem dupla e suíte reservada.', typologyTag: 'T3' },
  { suffix: 'Tropical com Piscina', plotWidth: 15, plotDepth: 25, stories: 1, style: 'tropical', modules: ['garagem', 'varanda', 'piscina', 'area_gourmet'], desc: 'Lazer completo com piscina e ventilação natural.', typologyTag: 'T3' },
  { suffix: 'Mediterrânea L-Pátio', plotWidth: 15, plotDepth: 24, stories: 1, style: 'mediterraneo', modules: ['patio_interno', 'varanda', 'piscina'], desc: 'Planta voltada para pátio ensolarado com muita privacidade.', typologyTag: 'T3' },
  { suffix: 'Minimalista Japonesa', plotWidth: 13, plotDepth: 21, stories: 1, style: 'japones', modules: ['patio_interno', 'garagem', 'escritorio_casa'], desc: 'Organização exemplar com jardim interno e escritório.', typologyTag: 'T3' },
  { suffix: 'Neo-Chinesa Jardim', plotWidth: 15, plotDepth: 24, stories: 1, style: 'chines', modules: ['patio_interno', 'varanda', 'area_gourmet'], desc: 'Elegância simétrica com pátio zen e telhado imperial.', typologyTag: 'T3' },
  { suffix: '2 Pisos Moderna', plotWidth: 12, plotDepth: 18, stories: 2, style: 'livre', modules: ['garagem', 'varanda'], desc: 'Libera quintal amplo mantendo 3 quartos confortáveis cima.', typologyTag: 'T3' },
  { suffix: '2 Pisos + Piscina', plotWidth: 14, plotDepth: 22, stories: 2, style: 'europeu', modules: ['garagem', 'piscina', 'area_gourmet'], desc: 'Sala pé-direito amplo, área gourmet e piscina privada.', typologyTag: 'T3' },
  { suffix: '2 Pisos Americana', plotWidth: 15, plotDepth: 22, stories: 2, style: 'americano', modules: ['garagem', 'varanda', 'escritorio_casa'], desc: 'Varanda acolhedora na fachada e escritório silencioso.', typologyTag: 'T3' },
  { suffix: '2 Pisos Chinesa', plotWidth: 14, plotDepth: 23, stories: 2, style: 'chines', modules: ['garagem', 'patio_interno', 'varanda'], desc: 'Dois andares com beirais em camadas e jardim frontal.', typologyTag: 'T3' },
  { suffix: '2 Pisos Tropical', plotWidth: 14, plotDepth: 24, stories: 2, style: 'tropical', modules: ['garagem', 'varanda', 'piscina', 'lavandaria'], desc: 'Grandes aberturas e sombra confortável em todo o piso.', typologyTag: 'T3' },
  { suffix: '2 Pisos Mediterrânea', plotWidth: 15, plotDepth: 25, stories: 2, style: 'mediterraneo', modules: ['garagem', 'piscina', 'terraco_lazer'], desc: 'Terraço superior e piscina integrada ao quintal.', typologyTag: 'T3' },
  { suffix: '2 Pisos Japonesa', plotWidth: 12, plotDepth: 20, stories: 2, style: 'japones', modules: ['garagem', 'patio_interno', 'terraco_lazer'], desc: 'Casa silenciosa e cheia de luz em terreno urbano.', typologyTag: 'T3' },
  { suffix: '3 Pisos com Terraço', plotWidth: 12, plotDepth: 19, stories: 3, style: 'livre', modules: ['garagem', 'terraco_lazer', 'escritorio_casa'], desc: 'Três pavimentos com home office e lounge na cobertura.', typologyTag: 'T3' },
  { suffix: 'Terreno Grande 18×28m', plotWidth: 18, plotDepth: 28, stories: 1, style: 'mediterraneo', modules: ['garagem', 'piscina', 'area_gourmet', 'escritorio_casa'], desc: 'Vivenda térrea espaçosa para condomínio ou quinta.', typologyTag: 'T3' },
  { suffix: 'Americana + Área Gourmet', plotWidth: 16, plotDepth: 24, stories: 1, style: 'americano', modules: ['garagem', 'area_gourmet', 'piscina'], desc: 'Integração total entre cozinha, piscina e churrasco.', typologyTag: 'T3' },
  { suffix: '3 Pisos Europeia', plotWidth: 13, plotDepth: 20, stories: 3, style: 'europeu', modules: ['garagem', 'varanda', 'terraco_lazer'], desc: 'Fachada europeia imponente com cobertura panorâmica.', typologyTag: 'T3' },
  { suffix: 'Dubai Majlis 16×24m', plotWidth: 16, plotDepth: 24, stories: 1, style: 'dubai', modules: ['garagem', 'varanda', 'area_gourmet'], desc: 'Villa estilo Dubai com Majlis amplo, recepção independente, 3 quartos e pátio em pedra clara.', typologyTag: 'T3' },
  { suffix: 'Dubai Pátio & Piscina', plotWidth: 16, plotDepth: 26, stories: 1, style: 'dubai', modules: ['garagem', 'piscina', 'patio_interno', 'varanda'], desc: 'Arquitetura contemporânea do Golfo com piscina, deck em madeira e pátio privativo.', typologyTag: 'T3' },
  { suffix: 'Villa Deck & Piscina', plotWidth: 15, plotDepth: 24, stories: 1, style: 'livre', modules: ['garagem', 'piscina', 'area_gourmet', 'patio_interno'], desc: 'Garagem dupla na frente, piscina lateral com deck em madeira e jardim interno.', typologyTag: 'T3' },
  { suffix: 'Jardim & Carport Duplo', plotWidth: 14, plotDepth: 24, stories: 1, style: 'europeu', modules: ['garagem', 'varanda', 'area_gourmet'], desc: 'Pérgola para 2 carros, cozinha em península, caminho em pedras e deck de lazer.', typologyTag: 'T3' },
  { suffix: 'África do Sul 20×20m', plotWidth: 20, plotDepth: 20, stories: 1, style: 'africa_sul', modules: ['garagem', 'varanda', 'piscina', 'area_gourmet'], desc: 'Residência contemporânea sul-africana em lote 20×20m com stoep/braai, piscina e garagem.', typologyTag: 'T3' },
  { suffix: 'Brasil Gourmet 15×15m', plotWidth: 15, plotDepth: 15, stories: 2, style: 'brasil', modules: ['garagem', 'varanda', 'area_gourmet', 'piscina'], desc: 'Sobrado brasileiro em terreno 15×15m com laje em balanço, ripado cumaru e lazer completo.', typologyTag: 'T3' },
  { suffix: 'Americana 15×15m', plotWidth: 15, plotDepth: 15, stories: 2, style: 'americano', modules: ['garagem', 'varanda', 'escritorio_casa'], desc: 'Casa americana 2 pisos em lote 15×15m com sala aberta, varanda frontal e escritório.', typologyTag: 'T3' },
  { suffix: 'Piscina à Esquerda 15×24m', plotWidth: 15, plotDepth: 24, stories: 1, style: 'europeu', modules: ['garagem', 'piscina', 'varanda'], desc: 'Volumetria limpa com piscina posicionada à esquerda e área verde livre à direita.', typologyTag: 'T3', poolPosition: 'rear_left' },
  { suffix: 'Piscina Central 17×26m', plotWidth: 17, plotDepth: 26, stories: 1, style: 'dubai', modules: ['garagem', 'piscina', 'patio_interno'], desc: 'Villa contemporânea com piscina espelho centralizada e pátio privativo.', typologyTag: 'T3', poolPosition: 'rear_center' },
  { suffix: 'Piscina Lateral Direita 18×24m', plotWidth: 18, plotDepth: 24, stories: 1, style: 'brasil', modules: ['garagem', 'piscina', 'area_gourmet'], desc: 'Lazer na lateral direita com piscina alongada e varanda gourmet integrada.', typologyTag: 'T3', poolPosition: 'side_right' },
  { suffix: '2 Pisos Piscina Esquerda', plotWidth: 14, plotDepth: 23, stories: 2, style: 'africa_sul', modules: ['garagem', 'piscina', 'area_gourmet'], desc: 'Sobrado sul-africano com piscina à esquerda, stoep coberto e 3 quartos cima.', typologyTag: 'T3', poolPosition: 'rear_left' },
  { suffix: 'Suíte Jacuzzi Dubai 17×26m', plotWidth: 17, plotDepth: 26, stories: 1, style: 'dubai', modules: ['garagem', 'piscina', 'varanda', 'jacuzzi'], desc: 'Suíte master espaçosa com jacuzzi privativo, Majlis e piscina central.', typologyTag: 'T3', poolPosition: 'rear_center' },
  { suffix: 'Spa Jacuzzi Mediterrânea', plotWidth: 16, plotDepth: 25, stories: 1, style: 'mediterraneo', modules: ['garagem', 'piscina', 'area_gourmet', 'jacuzzi'], desc: 'Conforto de resort com jacuzzi na suíte master e varanda gourmet.', typologyTag: 'T3', poolPosition: 'side_right' },
]);

const VIVENDA_T4 = buildCategory('vivenda_t4', 'vivenda_t4', 'Vivenda T4', [
  { suffix: 'Americana 2 Pisos', plotWidth: 16, plotDepth: 25, stories: 2, style: 'americano', modules: ['garagem', 'varanda', 'piscina'], desc: 'Quatro quartos para família grande, garagem, varanda e piscina.', typologyTag: 'T4' },
  { suffix: 'Térrea Moderna', plotWidth: 16, plotDepth: 26, stories: 1, style: 'livre', modules: ['garagem', 'varanda', 'area_gourmet'], desc: 'Tudo em um único piso sem escadas com área social generosa.', typologyTag: 'T4' },
  { suffix: 'Europeia 2 Pisos', plotWidth: 15, plotDepth: 24, stories: 2, style: 'europeu', modules: ['garagem', 'escritorio_casa', 'lavandaria'], desc: 'Linhas sofisticadas, 4 quartos e escritório privativo.', typologyTag: 'T4' },
  { suffix: 'Tropical Resort', plotWidth: 18, plotDepth: 28, stories: 2, style: 'tropical', modules: ['garagem', 'piscina', 'area_gourmet', 'varanda'], desc: 'Clima de refúgio tropical com varandas fundas e piscina.', typologyTag: 'T4' },
  { suffix: 'Mediterrânea Villa', plotWidth: 18, plotDepth: 30, stories: 2, style: 'mediterraneo', modules: ['garagem', 'piscina', 'patio_interno', 'area_gourmet'], desc: 'Villa mediterrânea em torno de pátio e piscina central.', typologyTag: 'T4' },
  { suffix: 'Neo-Chinesa Mansão', plotWidth: 18, plotDepth: 28, stories: 2, style: 'chines', modules: ['garagem', 'patio_interno', 'varanda', 'piscina'], desc: 'Arquitetura imperial neo-chinesa com jardim interno e lago/piscina.', typologyTag: 'T4' },
  { suffix: 'Japonesa Contemporânea', plotWidth: 15, plotDepth: 25, stories: 2, style: 'japones', modules: ['garagem', 'patio_interno', 'escritorio_casa'], desc: 'Minimalismo elegante para 4 quartos com máxima calma.', typologyTag: 'T4' },
  { suffix: '3 Pisos com Terraço', plotWidth: 14, plotDepth: 22, stories: 3, style: 'livre', modules: ['garagem', 'terraco_lazer', 'piscina'], desc: 'Família grande em lote médio aproveitando 3 pavimentos.', typologyTag: 'T4' },
  { suffix: 'Quinta Térrea 22×32m', plotWidth: 22, plotDepth: 32, stories: 1, style: 'tropical', modules: ['garagem', 'piscina', 'area_gourmet', 'varanda', 'lavandaria'], desc: 'Residência de alto padrão térrea com jardim perimetral.', typologyTag: 'T4' },
  { suffix: '3 Pisos Europeia', plotWidth: 15, plotDepth: 23, stories: 3, style: 'europeu', modules: ['garagem', 'varanda', 'terraco_lazer', 'escritorio_casa'], desc: 'Cobertura social com vista e alas íntimas bem divididas.', typologyTag: 'T4' },
  { suffix: 'Dubai Villa 2 Pisos', plotWidth: 18, plotDepth: 28, stories: 2, style: 'dubai', modules: ['garagem', 'piscina', 'varanda', 'terraco_lazer'], desc: 'Mansão moderna de Dubai com Majlis, 4 suítes, piscina com deck e terraço panorâmico.', typologyTag: 'T4' },
  { suffix: 'Dubai Luxo 3 Pisos', plotWidth: 16, plotDepth: 25, stories: 3, style: 'dubai', modules: ['garagem', 'piscina', 'terraco_lazer', 'escritorio_casa'], desc: 'Três pavimentos em branco e dourado-champanhe com escritório e cobertura de lazer.', typologyTag: 'T4' },
  { suffix: 'Americana + Área Gourmet', plotWidth: 17, plotDepth: 26, stories: 2, style: 'americano', modules: ['garagem', 'area_gourmet', 'piscina', 'lavandaria'], desc: 'Garagem frontal ampla, sala aberta e lazer nos fundos.', typologyTag: 'T4' },
  { suffix: 'Chinesa 3 Pisos', plotWidth: 16, plotDepth: 25, stories: 3, style: 'chines', modules: ['garagem', 'terraco_lazer', 'patio_interno'], desc: 'Beirais escalonados em 3 níveis com pátio interior sereno.', typologyTag: 'T4' },
  { suffix: 'Dubai Villa 20×20m', plotWidth: 20, plotDepth: 20, stories: 2, style: 'dubai', modules: ['garagem', 'piscina', 'varanda', 'terraco_lazer'], desc: 'Villa estilo Dubai em lote quadrado 20×20m com Majlis, piscina e terraço panorâmico.', typologyTag: 'T4' },
  { suffix: 'Brasil Resort 20×20m', plotWidth: 20, plotDepth: 20, stories: 2, style: 'brasil', modules: ['garagem', 'piscina', 'area_gourmet', 'varanda'], desc: 'Mansão brasileira em lote 20×20m com área gourmet integrada, piscina e deck em madeira.', typologyTag: 'T4' },
  { suffix: 'África do Sul Estate 20×20m', plotWidth: 20, plotDepth: 20, stories: 2, style: 'africa_sul', modules: ['garagem', 'piscina', 'area_gourmet', 'escritorio_casa'], desc: 'Estate sul-africano 2 pisos em lote 20×20m com stoep/braai, escritório e piscina.', typologyTag: 'T4', poolPosition: 'rear_left' },
  { suffix: 'Piscina Central 20×30m', plotWidth: 20, plotDepth: 30, stories: 2, style: 'mediterraneo', modules: ['garagem', 'piscina', 'area_gourmet', 'varanda'], desc: 'Mansão com piscina simétrica centralizada no quintal e varanda de lazer.', typologyTag: 'T4', poolPosition: 'rear_center' },
  { suffix: 'Piscina Lateral 22×28m', plotWidth: 22, plotDepth: 28, stories: 1, style: 'tropical', modules: ['garagem', 'piscina', 'area_gourmet', 'lavandaria'], desc: 'Residência ampla térrea com piscina lateral esquerda e jardins livres.', typologyTag: 'T4', poolPosition: 'side_left' },
  { suffix: 'Compacta Vertical 11×18m', plotWidth: 11, plotDepth: 18, stories: 3, style: 'livre', modules: ['garagem', 'terraco_lazer', 'escritorio_casa'], desc: 'Solução inteligente de 3 pisos para 4 quartos em terreno urbano compacto.', typologyTag: 'T4', poolPosition: 'rear_center' },
  { suffix: 'Brasil Suíte Jacuzzi 20×26m', plotWidth: 20, plotDepth: 26, stories: 2, style: 'brasil', modules: ['garagem', 'piscina', 'area_gourmet', 'jacuzzi'], desc: 'Alto padrão brasileiro com jacuzzi na suíte master, piscina à esquerda e área gourmet.', typologyTag: 'T4', poolPosition: 'rear_left' },
  { suffix: 'África do Sul Spa 22×28m', plotWidth: 22, plotDepth: 28, stories: 1, style: 'africa_sul', modules: ['garagem', 'piscina', 'area_gourmet', 'jacuzzi'], desc: 'Estate térreo amplo com jacuzzi na suíte master, stoep/braai e piscina lateral.', typologyTag: 'T4', poolPosition: 'side_left' },
]);

const MANSOES = buildCategory('mansao', 'mansao', 'Mansão', [
  { suffix: 'Dubai Palm 24×34m', plotWidth: 24, plotDepth: 34, stories: 2, style: 'dubai', modules: ['garagem', 'piscina', 'jacuzzi', 'cinema', 'spa_sauna', 'adega', 'elevador', 'varanda', 'terraco_lazer'], desc: 'Palacete contemporâneo de Dubai com porte-cochère, cinema VIP, spa, elevador, piscina central e terraço panorâmico.', typologyTag: 'Mansão', poolPosition: 'rear_center' },
  { suffix: 'Dubai Sky Palace 22×32m', plotWidth: 22, plotDepth: 32, stories: 3, style: 'dubai', modules: ['garagem', 'piscina', 'jacuzzi', 'cinema', 'academia', 'adega', 'brinquedoteca', 'elevador', 'terraco_lazer'], desc: 'Três pavimentos em mármore e dourado com sky lounge, elevador, sala de jogos, ginásio e rooftop panorâmico.', typologyTag: 'Mansão', poolPosition: 'rear_right' },
  { suffix: 'Europeia Chateau 24×36m', plotWidth: 24, plotDepth: 36, stories: 2, style: 'europeu', modules: ['garagem', 'piscina', 'jacuzzi', 'adega', 'escritorio_casa', 'cinema', 'varanda'], desc: 'Arquitetura clássica europeia com galeria central, living duplo, adega climatizada, cinema e piscina à esquerda.', typologyTag: 'Mansão', poolPosition: 'rear_left' },
  { suffix: 'Americana Hamptons 22×32m', plotWidth: 22, plotDepth: 32, stories: 2, style: 'americano', modules: ['garagem', 'piscina', 'area_gourmet', 'brinquedoteca', 'academia', 'escritorio_casa', 'varanda'], desc: 'Clássica mansão americana com cozinha em ilha, sala de jogos com bilhar, ginásio e piscina lateral direita.', typologyTag: 'Mansão', poolPosition: 'side_right' },
  { suffix: 'Brasil Alphaville 22×34m', plotWidth: 22, plotDepth: 34, stories: 2, style: 'brasil', modules: ['garagem', 'piscina', 'jacuzzi', 'area_gourmet', 'cinema', 'academia', 'adega', 'varanda'], desc: 'Alto padrão brasileiro com ripado cumaru, adega lounge, home theater, área gourmet e piscina lateral esquerda.', typologyTag: 'Mansão', poolPosition: 'side_left' },
  { suffix: 'Brasil Resort Térrea 26×38m', plotWidth: 26, plotDepth: 38, stories: 1, style: 'brasil', modules: ['garagem', 'piscina', 'jacuzzi', 'area_gourmet', 'spa_sauna', 'academia', 'adega', 'patio_interno'], desc: 'Mansão térrea estilo resort sem escadas com spa completo, piscina central e jardins integrados.', typologyTag: 'Mansão', poolPosition: 'rear_center' },
  { suffix: 'África do Sul Sandton 24×34m', plotWidth: 24, plotDepth: 34, stories: 2, style: 'africa_sul', modules: ['garagem', 'piscina', 'jacuzzi', 'area_gourmet', 'cinema', 'adega', 'escritorio_casa', 'elevador'], desc: 'Estate sul-africano imponente em pedra natural com stoep/braai, adega, elevador e piscina à esquerda.', typologyTag: 'Mansão', poolPosition: 'rear_left' },
  { suffix: 'Mediterrânea Villa Sol 25×36m', plotWidth: 25, plotDepth: 36, stories: 2, style: 'mediterraneo', modules: ['garagem', 'piscina', 'jacuzzi', 'patio_interno', 'spa_sauna', 'adega', 'varanda', 'area_gourmet'], desc: 'Villa mediterrânea com pátio ensolarado, spa e sauna, adega gourmet e piscina espelho central.', typologyTag: 'Mansão', poolPosition: 'rear_center' },
  { suffix: 'Moderna Minimalista 20×30m', plotWidth: 20, plotDepth: 30, stories: 2, style: 'livre', modules: ['garagem', 'piscina', 'jacuzzi', 'cinema', 'academia', 'elevador', 'terraco_lazer'], desc: 'Linhas puras contemporâneas, living duplo com piano, elevador panorâmico e piscina à direita.', typologyTag: 'Mansão', poolPosition: 'rear_right' },
  { suffix: 'Tropical Resort 26×38m', plotWidth: 26, plotDepth: 38, stories: 2, style: 'tropical', modules: ['garagem', 'piscina', 'jacuzzi', 'area_gourmet', 'spa_sauna', 'brinquedoteca', 'varanda', 'lavandaria'], desc: 'Refúgio tropical amplo com varandas sombreadas, spa zen, sala de jogos e piscina lateral esquerda.', typologyTag: 'Mansão', poolPosition: 'side_left' },
  { suffix: 'Neo-Chinesa Imperial 24×36m', plotWidth: 24, plotDepth: 36, stories: 2, style: 'chines', modules: ['garagem', 'piscina', 'jacuzzi', 'patio_interno', 'adega', 'spa_sauna', 'varanda'], desc: 'Simetria imperial com pátio interno zen, galeria nobre, spa reservado e piscina lateral direita.', typologyTag: 'Mansão', poolPosition: 'side_right' },
  { suffix: 'Japonesa Zen Estate 22×32m', plotWidth: 22, plotDepth: 32, stories: 2, style: 'japones', modules: ['garagem', 'piscina', 'jacuzzi', 'patio_interno', 'spa_sauna', 'academia', 'escritorio_casa'], desc: 'Elegância silenciosa em madeira natural com pátio de luz, spa termal, estúdio e piscina à esquerda.', typologyTag: 'Mansão', poolPosition: 'rear_left' },
  { suffix: 'Contemporânea Compacta 16×24m', plotWidth: 16, plotDepth: 24, stories: 3, style: 'livre', modules: ['garagem', 'piscina', 'jacuzzi', 'cinema', 'academia', 'elevador', 'terraco_lazer'], desc: 'Mansão vertical inteligente em 3 pisos com elevador, cinema privativo, ginásio e rooftop lounge.', typologyTag: 'Mansão', poolPosition: 'rear_right' },
  { suffix: 'Presidencial 30×45m', plotWidth: 30, plotDepth: 45, stories: 3, style: 'dubai', modules: ['garagem', 'piscina', 'jacuzzi', 'cinema', 'academia', 'spa_sauna', 'adega', 'brinquedoteca', 'elevador', 'escritorio_casa', 'area_gourmet', 'patio_interno', 'varanda', 'terraco_lazer', 'lavandaria'], desc: 'Edição definitiva com todos os luxos: elevador, cinema VIP, ginásio, spa/sauna, adega, jogos, sky lounge e piscina central.', typologyTag: 'Mansão', poolPosition: 'rear_center' },
]);

const ANEXO_RENDA = buildCategory('anexo_renda', 'casa_anexo', 'Casa + Anexo', [
  { suffix: 'T0/T1 Tropical', plotWidth: 12, plotDepth: 24, stories: 1, style: 'tropical', modules: ['anexo_alugar', 'varanda'], desc: 'Casa principal na frente e anexo independente no fundo para renda.', typologyTag: 'Renda' },
  { suffix: 'T1 Moderna 12×22m', plotWidth: 12, plotDepth: 22, stories: 1, style: 'livre', modules: ['anexo_alugar', 'garagem'], desc: 'Entradas separadas garantindo privacidade para quem aluga.', typologyTag: 'Renda' },
  { suffix: 'Anexo Duplo 14×26m', plotWidth: 14, plotDepth: 26, stories: 1, style: 'europeu', modules: ['anexo_alugar', 'garagem', 'lavandaria'], desc: 'Ótima rentabilidade com anexo espaçoso e área de serviço.', typologyTag: 'Renda' },
  { suffix: 'Compacto 10×20m', plotWidth: 10, plotDepth: 20, stories: 1, style: 'livre', modules: ['anexo_alugar'], desc: 'Aproveita terrenos compridos para morar e arrendar.', typologyTag: 'Renda' },
  { suffix: '2 Pisos Renda', plotWidth: 12, plotDepth: 22, stories: 2, style: 'americano', modules: ['anexo_alugar', 'garagem', 'varanda'], desc: 'Moradia confortável e unidade independente para arrendamento.', typologyTag: 'Renda' },
  { suffix: 'Mediterrâneo', plotWidth: 14, plotDepth: 25, stories: 1, style: 'mediterraneo', modules: ['anexo_alugar', 'patio_interno'], desc: 'Pátio agradável separando suavemente casa principal e anexo.', typologyTag: 'Renda' },
  { suffix: 'Japonês Compacto', plotWidth: 11, plotDepth: 22, stories: 1, style: 'japones', modules: ['anexo_alugar', 'patio_interno'], desc: 'Privacidade acústica e jardim interno compartilhado.', typologyTag: 'Renda' },
  { suffix: 'Neo-Chinês', plotWidth: 13, plotDepth: 25, stories: 1, style: 'chines', modules: ['anexo_alugar', 'varanda'], desc: 'Arquitetura equilibrada com acesso lateral ao anexo.', typologyTag: 'Renda' },
  { suffix: 'com Área Gourmet', plotWidth: 15, plotDepth: 26, stories: 1, style: 'tropical', modules: ['anexo_alugar', 'area_gourmet', 'garagem'], desc: 'Inclui espaço gourmet para receber amigos e família.', typologyTag: 'Renda' },
  { suffix: '2 Pisos + Terraço', plotWidth: 12, plotDepth: 24, stories: 2, style: 'livre', modules: ['anexo_alugar', 'terraco_lazer'], desc: 'Duas fontes de renda ou casa ampliada com terraço.', typologyTag: 'Renda' },
  { suffix: 'Familiar + Piscina', plotWidth: 16, plotDepth: 30, stories: 1, style: 'mediterraneo', modules: ['anexo_alugar', 'piscina', 'garagem'], desc: 'Ideal como casa de hóspedes ou suíte independente de piscina.', typologyTag: 'Renda' },
  { suffix: 'Europeu 2 Pisos', plotWidth: 13, plotDepth: 24, stories: 2, style: 'europeu', modules: ['anexo_alugar', 'garagem', 'escritorio_casa'], desc: 'Combina residência, renda extra e escritório tranquilo.', typologyTag: 'Renda' },
]);

const CASA_LOJA = buildCategory('casa_loja', 'casa_loja', 'Casa +', [
  { suffix: 'Lojinha / Farmácia', plotWidth: 10, plotDepth: 20, stories: 1, style: 'mediterraneo', modules: ['loja_anexa', 'varanda'], desc: 'Comércio virado para a rua e residência privada na parte de trás.', typologyTag: 'Comercial' },
  { suffix: 'Minimercado 12×22m', plotWidth: 12, plotDepth: 22, stories: 1, style: 'livre', modules: ['loja_anexa', 'garagem'], desc: 'Frente comercial ampla com acesso independente para moradia.', typologyTag: 'Comercial' },
  { suffix: 'Salão de Beleza', plotWidth: 9, plotDepth: 18, stories: 1, style: 'europeu', modules: ['loja_anexa'], desc: 'Espaço de atendimento elegante + casa acolhedora atrás.', typologyTag: 'Comercial' },
  { suffix: 'Barbearia & T2', plotWidth: 10, plotDepth: 22, stories: 1, style: 'americano', modules: ['loja_anexa', 'varanda'], desc: 'Negócio próprio no portão sem abrir mão do lar.', typologyTag: 'Comercial' },
  { suffix: 'Loja embaixo + Casa cima', plotWidth: 10, plotDepth: 18, stories: 2, style: 'livre', modules: ['loja_anexa'], desc: 'Térreo 100% comercial e residência completa no 1º andar.', typologyTag: 'Comercial' },
  { suffix: 'Farmácia 2 Pisos', plotWidth: 12, plotDepth: 20, stories: 2, style: 'europeu', modules: ['loja_anexa', 'varanda'], desc: 'Atendimento amplo com vitrine frontal e moradia silenciosa acima.', typologyTag: 'Comercial' },
  { suffix: 'Boutique Tropical', plotWidth: 11, plotDepth: 22, stories: 1, style: 'tropical', modules: ['loja_anexa', 'varanda'], desc: 'Fachada fresca e sombreada para atrair clientes.', typologyTag: 'Comercial' },
  { suffix: 'Loja Zen Japonesa', plotWidth: 10, plotDepth: 20, stories: 1, style: 'japones', modules: ['loja_anexa', 'patio_interno'], desc: 'Vitrine minimalista e jardim de transição para a casa.', typologyTag: 'Comercial' },
  { suffix: 'Comércio Estilo Chinês', plotWidth: 12, plotDepth: 22, stories: 2, style: 'chines', modules: ['loja_anexa', 'varanda'], desc: 'Identidade forte na fachada com loja embaixo e lar em cima.', typologyTag: 'Comercial' },
  { suffix: 'Padaria / Café & Lar', plotWidth: 13, plotDepth: 24, stories: 1, style: 'mediterraneo', modules: ['loja_anexa', 'area_gourmet'], desc: 'Esplanada acolhedora na frente e residência protegida atrás.', typologyTag: 'Comercial' },
  { suffix: 'Loja + Casa + Anexo', plotWidth: 14, plotDepth: 26, stories: 1, style: 'livre', modules: ['loja_anexa', 'anexo_alugar'], desc: 'Renda tripla: comércio na frente, moradia e anexo no fundo.', typologyTag: 'Comercial' },
  { suffix: 'Prédio Misto 3 Pisos', plotWidth: 12, plotDepth: 22, stories: 3, style: 'europeu', modules: ['loja_anexa', 'terraco_lazer'], desc: 'Loja térrea e dois pisos residenciais com terraço.', typologyTag: 'Comercial' },
]);

const ESCRITORIO = buildCategory('escritorio', 'escritorio', 'Escritório', [
  { suffix: 'Corporativo 2 Pisos', plotWidth: 15, plotDepth: 22, stories: 2, style: 'livre', modules: ['garagem'], desc: 'Recepção, open space, sala de reuniões, diretoria e copa.', typologyTag: 'Escritório' },
  { suffix: 'Compacto Térreo', plotWidth: 12, plotDepth: 16, stories: 1, style: 'europeu', modules: [], desc: 'Perfeito para advocacia, contabilidade ou consultório.', typologyTag: 'Escritório' },
  { suffix: 'Clínica / Consultórios', plotWidth: 14, plotDepth: 20, stories: 1, style: 'mediterraneo', modules: ['patio_interno'], desc: 'Espera agradável com jardim central e salas reservadas.', typologyTag: 'Escritório' },
  { suffix: 'Sede Moderna 3 Pisos', plotWidth: 18, plotDepth: 24, stories: 3, style: 'livre', modules: ['garagem', 'terraco_lazer'], desc: 'Três pavimentos de equipas, reuniões e área de convívio.', typologyTag: 'Escritório' },
  { suffix: 'Estúdio Criativo Japonês', plotWidth: 14, plotDepth: 20, stories: 2, style: 'japones', modules: ['patio_interno'], desc: 'Luz suave e silêncio para arquitetos e equipas de design.', typologyTag: 'Escritório' },
  { suffix: 'Edifício Comercial 5 Pisos', plotWidth: 20, plotDepth: 28, stories: 5, style: 'europeu', modules: ['garagem'], desc: 'Estrutura vertical pronta para múltiplos andares de empresa.', typologyTag: 'Escritório' },
]);

const IGREJA = buildCategory('igreja', 'igreja', 'Igreja / Templo', [
  { suffix: 'Comunitária 18×28m', plotWidth: 18, plotDepth: 28, stories: 1, style: 'europeu', modules: ['varanda'], desc: 'Nave principal, altar elevado, sacristia, salas de apoio e WC.', typologyTag: 'Igreja' },
  { suffix: 'Compacta de Bairro', plotWidth: 14, plotDepth: 22, stories: 1, style: 'livre', modules: [], desc: 'Ideal para congregações em crescimento em lote urbano.', typologyTag: 'Igreja' },
  { suffix: 'Auditório Moderno', plotWidth: 22, plotDepth: 34, stories: 1, style: 'livre', modules: ['varanda'], desc: 'Grande capacidade de assentos, palco amplo e apoio técnico.', typologyTag: 'Igreja' },
  { suffix: 'Templo com Galeria', plotWidth: 20, plotDepth: 32, stories: 2, style: 'europeu', modules: ['varanda'], desc: 'Nave principal + andar superior para coro ou sala de crianças.', typologyTag: 'Igreja' },
  { suffix: 'Sede Tropical Ventilada', plotWidth: 20, plotDepth: 30, stories: 1, style: 'tropical', modules: ['varanda'], desc: 'Aberturas amplas laterais e alpendre acolhedor na entrada.', typologyTag: 'Igreja' },
  { suffix: 'Grande Templo 26×40m', plotWidth: 26, plotDepth: 40, stories: 2, style: 'mediterraneo', modules: ['garagem', 'varanda'], desc: 'Projeto completo para grandes encontros e eventos.', typologyTag: 'Igreja' },
]);

const RESTAURANTE = buildCategory('restaurante', 'restaurante', 'Restaurante', [
  { suffix: '/ Café Tropical', plotWidth: 14, plotDepth: 20, stories: 1, style: 'tropical', modules: ['area_gourmet', 'varanda'], desc: 'Salão de mesas, balcão bar, cozinha, despensa e área gourmet.', typologyTag: 'Restaurante' },
  { suffix: 'Bistrô Compacto', plotWidth: 10, plotDepth: 16, stories: 1, style: 'europeu', modules: ['varanda'], desc: 'Ambiente íntimo para almoços, pastelaria ou café.', typologyTag: 'Restaurante' },
  { suffix: 'Churrasqueira & Esplanada', plotWidth: 16, plotDepth: 22, stories: 1, style: 'mediterraneo', modules: ['area_gourmet', 'varanda'], desc: 'Área aberta acolhedora com cozinha de apoio ágil.', typologyTag: 'Restaurante' },
  { suffix: 'Casa de Chá Japonesa', plotWidth: 12, plotDepth: 18, stories: 1, style: 'japones', modules: ['patio_interno'], desc: 'Espaço gastronômico sereno integrado a jardim interno.', typologyTag: 'Restaurante' },
  { suffix: 'Restaurante Oriental Chinês', plotWidth: 15, plotDepth: 22, stories: 2, style: 'chines', modules: ['varanda', 'patio_interno'], desc: 'Fachada icônica em dois pisos para salão e eventos privados.', typologyTag: 'Restaurante' },
  { suffix: 'Lounge Bar 2 Pisos', plotWidth: 16, plotDepth: 24, stories: 2, style: 'livre', modules: ['terraco_lazer', 'area_gourmet'], desc: 'Salão térreo e cobertura panorâmica para fim de tarde.', typologyTag: 'Restaurante' },
]);

const STYLE_PRIORITY: Record<ArchitecturalStyle, number> = {
  europeu: 0,
  livre: 1, // Urbano / Moderno
  americano: 2,
  africa_sul: 3,
  brasil: 4,
  dubai: 5, // Dubai / Árabe Contemporâneo
  mediterraneo: 6,
  tropical: 7,
  japones: 8,
  chines: 9,
};

const RAW_PROJECT_TEMPLATES: CatalogProjectTemplate[] = [
  ...COMPACT_T0_T1,
  ...VIVENDA_T2,
  ...VIVENDA_T3,
  ...VIVENDA_T4,
  ...MANSOES,
  ...ANEXO_RENDA,
  ...CASA_LOJA,
  ...ESCRITORIO,
  ...RESTAURANTE,
  ...IGREJA,
];

function isAsianStyle(style: ArchitecturalStyle): boolean {
  return style === 'japones' || style === 'chines';
}

export const DEFAULT_PROJECT_TEMPLATES: CatalogProjectTemplate[] = [...RAW_PROJECT_TEMPLATES].sort(
  (a, b) => {
    // 1. Push Japanese and Chinese models to the very end
    const aAsian = isAsianStyle(a.architecturalStyle) ? 1 : 0;
    const bAsian = isAsianStyle(b.architecturalStyle) ? 1 : 0;
    if (aAsian !== bAsian) return aAsian - bAsian;

    // 2. Keep Igreja models after regular residential/commercial models
    const aChurch = a.category === 'igreja' ? 1 : 0;
    const bChurch = b.category === 'igreja' ? 1 : 0;
    if (aChurch !== bChurch) return aChurch - bChurch;

    // 3. Prioritize European, Urban/Modern (livre), and American models at the top
    const aStyle = STYLE_PRIORITY[a.architecturalStyle] ?? 99;
    const bStyle = STYLE_PRIORITY[b.architecturalStyle] ?? 99;
    if (aStyle !== bStyle) return aStyle - bStyle;

    return 0;
  },
);

export type TemplateFeatureFilter =
  | 'all'
  | 'piscina'
  | 'jacuzzi'
  | 'cinema'
  | 'academia'
  | 'spa_sauna'
  | 'garagem'
  | 'area_gourmet'
  | 'escritorio_casa'
  | 'terraco_lazer'
  | 'varanda'
  | 'multi_piso'
  | 'europeu'
  | 'urbano'
  | 'americano'
  | 'africa_sul'
  | 'brasil'
  | 'dubai';

export const TEMPLATE_FEATURE_FILTERS: Array<{ id: TemplateFeatureFilter; label: string }> = [
  { id: 'all', label: 'Todos os extras' },
  { id: 'piscina', label: 'Com Piscina' },
  { id: 'jacuzzi', label: 'Com Jacuzzi' },
  { id: 'cinema', label: 'Com Cinema' },
  { id: 'academia', label: 'Com Ginásio' },
  { id: 'spa_sauna', label: 'Spa / Sauna' },
  { id: 'garagem', label: 'Com Garagem' },
  { id: 'area_gourmet', label: 'Área Gourmet' },
  { id: 'varanda', label: 'Varanda' },
  { id: 'terraco_lazer', label: 'Terraço' },
  { id: 'escritorio_casa', label: 'Escritório' },
  { id: 'multi_piso', label: '2+ Pisos' },
  { id: 'europeu', label: 'Europeu' },
  { id: 'urbano', label: 'Urbano / Moderno' },
  { id: 'americano', label: 'Americano' },
  { id: 'africa_sul', label: 'África do Sul' },
  { id: 'brasil', label: 'Brasil' },
  { id: 'dubai', label: 'Dubai / Árabe' },
];

function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function matchesTemplateFeature(
  tpl: CatalogProjectTemplate,
  feature: TemplateFeatureFilter,
): boolean {
  if (feature === 'all') return true;
  if (feature === 'multi_piso') return tpl.stories >= 2;
  if (feature === 'europeu') return tpl.architecturalStyle === 'europeu';
  if (feature === 'urbano') return tpl.architecturalStyle === 'livre';
  if (feature === 'americano') return tpl.architecturalStyle === 'americano';
  if (feature === 'africa_sul') return tpl.architecturalStyle === 'africa_sul';
  if (feature === 'brasil') return tpl.architecturalStyle === 'brasil';
  if (feature === 'dubai') return tpl.architecturalStyle === 'dubai';
  return tpl.modules.includes(feature);
}

/** Curated 3 balanced Home Page highlights: África do Sul, Brasil, and Dubai spanning 15×15m and 20×20m plots. */
export function getFeaturedHomeTemplates(): CatalogProjectTemplate[] {
  const wanted: Array<{ style: ArchitecturalStyle; width?: number; depth?: number; category?: string }> = [
    { style: 'africa_sul', width: 20, depth: 20, category: 'vivenda_t3' },
    { style: 'brasil', width: 15, depth: 15, category: 'vivenda_t3' },
    { style: 'dubai', width: 20, depth: 20, category: 'vivenda_t4' },
  ];

  const picked: CatalogProjectTemplate[] = [];
  const usedIds = new Set<string>();
  for (const rule of wanted) {
    const exact = DEFAULT_PROJECT_TEMPLATES.find(
      (t) =>
        !usedIds.has(t.id) &&
        t.architecturalStyle === rule.style &&
        (rule.width === undefined || t.plotWidth === rule.width) &&
        (rule.depth === undefined || t.plotDepth === rule.depth) &&
        (rule.category === undefined || t.category === rule.category),
    );
    const fallback =
      exact ??
      DEFAULT_PROJECT_TEMPLATES.find((t) => !usedIds.has(t.id) && t.architecturalStyle === rule.style);
    if (fallback) {
      usedIds.add(fallback.id);
      picked.push(fallback);
    }
  }
  return picked;
}

export function filterProjectTemplates(
  templates: CatalogProjectTemplate[],
  options: {
    category: TemplateCategoryId;
    feature?: TemplateFeatureFilter;
    query: string;
  },
): CatalogProjectTemplate[] {
  const tokens = normalizeSearchText(options.query)
    .split(/\s+/)
    .filter(Boolean);
  const feature = options.feature ?? 'all';

  return templates.filter((tpl) => {
    if (options.category !== 'all' && tpl.category !== options.category) return false;
    if (!matchesTemplateFeature(tpl, feature)) return false;
    if (tokens.length === 0) return true;

    const stylePalette = ARCHITECTURAL_STYLE_PALETTES[tpl.architecturalStyle];
    const moduleText = tpl.modules
      .map((m) => `${m} ${MODULE_LABELS[m] ?? ''}`)
      .join(' ');
    const styleAliases =
      tpl.architecturalStyle === 'livre'
        ? 'urbano moderno contemporaneo minimalista'
        : tpl.architecturalStyle === 'europeu'
          ? 'europeu europeia classico urbano'
          : tpl.architecturalStyle === 'americano'
            ? 'americano americana familia ilha'
            : tpl.architecturalStyle === 'africa_sul'
              ? 'africa do sul sul africano sul-africano sandton bushveld braai stoep'
              : tpl.architecturalStyle === 'brasil'
                ? 'brasil brasileiro brasileira cumaru gourmet sobrado alphaville'
                : tpl.architecturalStyle === 'dubai'
                  ? 'dubai arabe golfo emirados majlis villa luxo travertino'
                  : tpl.architecturalStyle === 'mediterraneo'
                    ? 'mediterraneo mediterranea terracota patio'
                    : tpl.architecturalStyle === 'tropical'
                      ? 'tropical fresca ventilada sombra'
                      : tpl.architecturalStyle === 'japones'
                        ? 'japones japonesa zen oriental'
                        : 'chines chinesa oriental pagoda';
    const storyAliases =
      tpl.stories === 1
        ? '1 piso terrea terreo single'
        : tpl.stories === 2
          ? '2 pisos 2 andares duplex sobrado dois pisos'
          : `${tpl.stories} pisos ${tpl.stories} andares sobrado multi`;

    const categoryAliases =
      tpl.category === 'mansao'
        ? 'mansao mansoes massao massoes palacio luxo alto padrao presidencial estate cinema academia ginasio sauna spa adega bilhar jogos elevador'
        : '';

    const haystack = normalizeSearchText(
      [
        tpl.title,
        tpl.shortDesc,
        tpl.typologyTag,
        tpl.category,
        categoryAliases,
        stylePalette.shortLabel,
        styleAliases,
        moduleText,
        storyAliases,
        `${tpl.plotWidth}x${tpl.plotDepth}`,
        `${tpl.plotWidth}×${tpl.plotDepth}`,
        `${tpl.plotWidth}m`,
        `${tpl.plotDepth}m`,
      ].join(' '),
    );

    return tokens.every((tok) => {
      if (tok === 'carro' || tok === 'carros' || tok === 'estacionamento' || tok === 'vaga') {
        return haystack.includes('garagem');
      }
      if (tok === 'pool' || tok === 'lazer') {
        return haystack.includes('piscina') || haystack.includes('gourmet') || haystack.includes('lazer');
      }
      if (tok === 'jacuse' || tok === 'hidromassagem' || tok === 'banheira') {
        return haystack.includes('jacuzzi');
      }
      if (tok === 'spa' || tok === 'sauna') {
        return haystack.includes('spa') || haystack.includes('sauna') || haystack.includes('jacuzzi');
      }
      if (tok === 'ginasio' || tok === 'gym' || tok === 'fitness') {
        return haystack.includes('academia') || haystack.includes('ginasio');
      }
      if (tok === 'massao' || tok === 'massoes' || tok === 'mansoes' || tok === 'palacio' || tok === 'luxo') {
        return haystack.includes('mansao') || haystack.includes('luxo');
      }
      if (tok === 'bilhar' || tok === 'snooker' || tok === 'jogos') {
        return haystack.includes('jogos') || haystack.includes('brinquedoteca') || haystack.includes('bilhar');
      }
      if (tok === 'theater' || tok === 'teatro') {
        return haystack.includes('cinema');
      }
      return haystack.includes(tok);
    });
  });
}

export function instantiateProjectTemplate(template: CatalogProjectTemplate): FloorPlanSpec {
  const spec = generateModularFloorPlan({
    archetype: template.archetype,
    architecturalStyle: template.architecturalStyle,
    modules: [...template.modules],
    plotWidth: template.plotWidth,
    plotDepth: template.plotDepth,
    stories: template.stories,
    poolPosition: template.poolPosition,
    title: template.title,
  });
  spec.savedProjectId = undefined;
  return spec;
}
