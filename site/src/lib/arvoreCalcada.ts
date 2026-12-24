// Página "Árvore para a minha calçada": cidade + fio + largura → árvores que cabem.
// A regra de fio e largura é a de lib/calcada.ts (passaCalcada); a de lugar, a de lib/regiao.ts.
import { LARGURA_GRANDE_M, LARGURA_MEDIO_M, LARGURA_MIN_CALCADA_M, LARGURAS, metros, passaCalcada, PORTE_MEDIO_M, PORTE_PEQUENO_M, type Calcada } from './calcada';
import type { Frase } from './sobre';
import type { Bioma, Campo, Fonte, Municipio, PlantaResumo } from './tipos';

/** Guias de arborização feitos pela própria prefeitura (id da fonte → geocódigo da cidade). */
export const CIDADE_DO_GUIA: Readonly<Record<string, number>> = {
  'jundiai-manual-arborizacao': 3525904,
  'rio-fpj-norma-plantio-anexos': 3304557,
  'limeira-cartilha-arborizacao': 3526902,
  'recife-arborizacao-2013-copia': 2611606,
  'curitiba-pmau-2026': 4106902,
  'curitiba-caderno-encargos': 4106902,
  'joinville-pma-anexos': 4209102,
  'sp-arborizacao': 3550308,
  'salvador-manual-arborizacao-2018': 2927408,
  'palmas-plano-arborizacao': 1721000,
  'cubatao-plano-arborizacao': 3513504,
  'embu-das-artes-manual-arborizacao-2021': 3515004,
  'suzano-diretrizes-compensacao': 3552502,
  'suzano-cartilha-arborizacao-2019': 3552502,
  'campo-grande-manual-arborizacao-2025': 5002704,
  'campo-bom-plano-arborizacao': 4303905,
  'cuiaba-decreto-5144-2012': 5103403,
  'santarem-arborizacao-2023': 1506807,
  'joao-pessoa-cartilha-arborizacao': 2507507,
  'clevelandia-pmau-anexo3': 4105706,
  'sao-vicente-manual-arborizacao': 3551009,
  'maraba-especies-arborizacao-2025': 1504208,
  'caraguatatuba-cartilha-arborizacao': 3510500,
  'santa-maria-rs-cartilhas-arborizacao': 4316907,
  'porto-ferreira-manual-arborizacao': 3540705,
  'fortaleza-manual-arborizacao-2020': 2304400,
};

/** O manual de São Paulo separa uma lista de espécies "potenciais": não é indicação. */
const SO_POTENCIAL = /potenci/i;

/** Geocódigo da cidade → fichas que o guia dela indica para calçada (calculado no build). */
export function guiasPorCidade(
  plantas: readonly { slug: string; campos: Record<string, Campo<unknown>> }[],
  fontes: readonly Pick<Fonte, 'id'>[],
): Record<number, string[]> {
  const r: Record<number, string[]> = {};
  for (const p of plantas) {
    const c = p.campos.calcada;
    if (c?.valor !== 'apta') continue;
    const cidades = new Set<number>();
    for (const x of c.citacoes) {
      const g = CIDADE_DO_GUIA[fontes[x.fonte]?.id];
      if (g && !SO_POTENCIAL.test(x.local)) cidades.add(g);
    }
    for (const g of cidades) (r[g] ??= []).push(p.slug);
  }
  return r;
}

export type ParaCidade = {
  /** Citadas no guia de arborização da própria cidade. */
  guia: PlantaResumo[];
  /** Todo bioma da planta neste estado é também da cidade. */
  confirmadas: PlantaResumo[];
  /** No estado, a planta também é de um bioma que a cidade não tem. */
  outras: PlantaResumo[];
};

/** As que cabem na calçada e são nativas do estado e de algum bioma da cidade; mantém a ordem da entrada. */
export function separarParaCidade(
  plantas: readonly PlantaResumo[],
  m: Pick<Municipio, 'uf' | 'b'>,
  calcada: Calcada,
  slugsGuia: readonly string[],
  biomasDaUf: readonly Bioma[] | undefined,
): ParaCidade {
  const r: ParaCidade = { guia: [], confirmadas: [], outras: [] };
  const doGuia = new Set(slugsGuia);
  for (const p of plantas) {
    if (!passaCalcada(p, calcada) || !p.estados.includes(m.uf) || !p.biomas.some((b) => m.b.includes(b))) continue;
    if (doGuia.has(p.slug)) r.guia.push(p);
    else if (biomasDaUf && p.biomas.every((b) => m.b.includes(b) || !biomasDaUf.includes(b))) r.confirmadas.push(p);
    else r.outras.push(p);
  }
  return r;
}

export const TITULO_OUTRAS = 'Também ocorrem no seu estado, mas a Flora não diz se é no seu bioma';

/** Maior árvore que a regra deixa plantar, em palavras. */
export function textoCabe(c: Calcada): string {
  if (c.largura < LARGURA_MIN_CALCADA_M) return 'Não cabe árvore';
  if (c.temFio || c.largura < LARGURA_MEDIO_M) return `Cabe árvore de até ${metros(PORTE_PEQUENO_M)} m de altura`;
  if (c.largura < LARGURA_GRANDE_M) return `Cabe árvore de até ${metros(PORTE_MEDIO_M)} m de altura`;
  return 'Cabe até árvore grande';
}

/* ---------- estado na URL: ?m=3550308&fio=sim&largura=3 ---------- */

export type Estado = { g?: number; fio?: boolean; largura?: number };

export function lerEstado(busca: string): Estado {
  const q = new URLSearchParams(busca);
  const e: Estado = {};
  const g = Number(q.get('m'));
  if (Number.isInteger(g) && g > 0) e.g = g;
  const fio = q.get('fio');
  if (fio === 'sim' || fio === 'nao') e.fio = fio === 'sim';
  const largura = Number(q.get('largura'));
  if (LARGURAS.includes(largura)) e.largura = largura;
  return e;
}

export function escreverEstado(e: Estado): string {
  const q = new URLSearchParams();
  if (e.g) q.set('m', String(e.g));
  if (e.fio !== undefined) q.set('fio', e.fio ? 'sim' : 'nao');
  if (e.largura !== undefined) q.set('largura', String(e.largura));
  const s = q.toString();
  return s ? `?${s}` : '';
}

/* ---------- lista completa (no HTML, sem JavaScript) ---------- */

export type Grupo<T> = { titulo: string; plantas: T[] };

/** Todas as plantas de calçada, cada uma no grupo da menor calçada em que cabe, em ordem alfabética. */
export function gruposDaRegra<T extends Pick<PlantaResumo, 'popular' | 'calcada_fio_ok' | 'calcada_largura_min'>>(plantas: readonly T[]): Grupo<T>[] {
  const grupos: Grupo<T>[] = [{ titulo: `Com ou sem fio, a partir de ${metros(LARGURA_MIN_CALCADA_M)} m`, plantas: [] }];
  const semFio = LARGURAS.slice(1).map((w) => ({ w, titulo: `Só sem fio, a partir de ${metros(w)} m`, plantas: [] as T[] }));
  for (const p of plantas) {
    if (p.calcada_fio_ok) grupos[0].plantas.push(p);
    else semFio.find((g) => passaCalcada(p, { temFio: false, largura: g.w }))?.plantas.push(p);
  }
  for (const g of semFio) grupos.push({ titulo: g.titulo, plantas: g.plantas });
  for (const g of grupos) g.plantas.sort((a, b) => a.popular.localeCompare(b.popular, 'pt-BR', { sensitivity: 'base' }));
  return grupos.filter((g) => g.plantas.length > 0);
}

/* ---------- antes de plantar ---------- */

export const ANTES_DE_PLANTAR: (Frase & { titulo: string })[] = [
  {
    titulo: 'Fale com a prefeitura',
    texto: 'A calçada é pública. No Rio e em Porto Alegre, por exemplo, quem quer plantar precisa pedir autorização. Pergunte na secretaria de meio ambiente como é na sua cidade.',
    citacoes: [
      { id: 'rio-cartilha-arborizacao', local: 'p. 12: autorização para plantio voluntário em área pública' },
      { id: 'poa-autorizacao-plantio-calcada', local: 'descrição e etapas do serviço' },
    ],
  },
  {
    titulo: 'Deixe espaço para quem anda',
    texto: 'Em São Paulo, a passagem livre tem de ter pelo menos 1,20 m. A árvore fica na faixa junto ao meio-fio, com terra em volta do tronco.',
    citacoes: [{ id: 'sp-arborizacao', local: 'p. 22–24 do PDF (24–26 impressas): faixa livre de 1,20 m, faixa de serviço de 0,70 m e canteiro permeável' }],
  },
  {
    titulo: 'Fique longe da esquina e do poste',
    texto: 'A distância muda de cidade para cidade. São Paulo pede 5 m da esquina e de 2 a 3 m do poste; Belo Horizonte, 7 m da esquina e 5 m do poste.',
    citacoes: [
      { id: 'sp-arborizacao', local: 'Tab. 03, p. 27 do PDF (29 impressa)' },
      { id: 'bh-dn-comam-69-2010', local: 'art. 5º, p. 2' },
    ],
  },
];
