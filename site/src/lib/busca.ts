// Busca por nome popular ou científico nas ~35 mil espécies, no aparelho, por blocos de prefixo
// (dados/busca/<prefixo>.json, gerados por nativas/exportar.py). Só casa começo de nome: exato
// antes de prefixo, com ficha antes de sem ficha, nome de verdade antes de apelido de variedade,
// nome mais curto antes.
import type { EntradaBusca, ResultadoBusca } from './tipos';

export const MIN_TERMO = 2;
export const LIMITE_PADRAO = 30;

// Espaços de str.split() do Python (str.isspace), para "colar" palavras igual ao exportador.
const PONTOS_ESPACO = [
  0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x1c, 0x1d, 0x1e, 0x1f, 0x20, 0x85, 0xa0, 0x1680,
  0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008, 0x2009, 0x200a,
  0x2028, 0x2029, 0x202f, 0x205f, 0x3000,
];
const ESPACOS = new RegExp(`[${String.fromCharCode(...PONTOS_ESPACO)}]+`);

/**
 * Igual a nativas/catalogo.py::normalizar: NFKD, sem marcas combinantes, minúsculas, hífen vira
 * espaço, espaços colapsados. Apóstrofos e outros sinais ficam (o índice foi gerado assim).
 * Conferido contra a saída do Python em tests/fixtures/normalizar.json.
 */
export function normalizar(texto: string): string {
  const semMarcas = (texto ?? '').normalize('NFKD').replace(/\p{Mn}/gu, '');
  return semMarcas.toLowerCase().replaceAll('-', ' ').split(ESPACOS).filter(Boolean).join(' ');
}

/** Igual a nativas/exportar.py::chave_prefixo: primeiros caracteres, fora de a-z0-9 vira "_". */
export function chavePrefixo(t: string, tamanho = 2): string {
  return t.slice(0, tamanho).replace(/[^a-z0-9]/g, '_');
}

/** Chave do sub-bloco de 3 caracteres; nomes de 2 letras (ex.: "ca") vão para "<prefixo>_". */
function chaveSubBloco(t: string): string {
  return t.length < 3 ? `${chavePrefixo(t)}_` : chavePrefixo(t, 3);
}

/**
 * Arquivo de onde sai um termo já normalizado (≥ 2 caracteres). Prefixo dividido: termo de 2 letras
 * lê a lista do topo (o ranking já pronto do bloco inteiro), termo maior lê o sub-bloco de 3.
 */
export function caminhoBloco(t: string, divididos: ReadonlySet<string>): string {
  const p = chavePrefixo(t);
  if (!divididos.has(p) || t.length < 3) return `dados/busca/${p}.json`;
  return `dados/busca/${chaveSubBloco(t)}.json`;
}

/** Divide um bloco grande em sub-blocos de 3 caracteres (ordem original mantida em cada um). */
export function dividirBloco(bloco: readonly EntradaBusca[]): Record<string, EntradaBusca[]> {
  const sub: Record<string, EntradaBusca[]> = {};
  for (const e of bloco) (sub[chaveSubBloco(e.t)] ??= []).push(e);
  return sub;
}

export type OpcoesBusca = { limite?: number; filtro?: (e: EntradaBusca) => boolean };

/** Ordena as entradas que começam com `t` e deixa uma por espécie (o melhor nome dela). */
export function ranquear(entradas: readonly EntradaBusca[], t: string, opcoes: OpcoesBusca = {}): EntradaBusca[] {
  const { limite = LIMITE_PADRAO, filtro } = opcoes;
  const candidatas: { e: EntradaBusca; exato: number }[] = [];
  for (const e of entradas) {
    if (!e.t.startsWith(t)) continue;
    if (filtro && !filtro(e)) continue;
    candidatas.push({ e, exato: e.t === t ? 0 : 1 });
  }
  candidatas.sort(
    (a, b) =>
      a.exato - b.exato ||
      b.e.c - a.e.c ||
      Number(!!a.e.v) - Number(!!b.e.v) ||
      a.e.t.length - b.e.t.length ||
      (a.e.t < b.e.t ? -1 : a.e.t > b.e.t ? 1 : 0) ||
      a.e.id - b.e.id,
  );
  const vistos = new Set<number>();
  const saida: EntradaBusca[] = [];
  for (const { e } of candidatas) {
    if (vistos.has(e.id)) continue;
    vistos.add(e.id);
    saida.push(e);
    if (saida.length >= limite) break;
  }
  return saida;
}

/** Carrega as entradas candidatas para um termo já normalizado. */
export type CarregarBloco = (t: string) => Promise<readonly EntradaBusca[]>;

/** Busca um termo (≥ 2 caracteres depois de normalizado; senão, nada e nenhum download). */
export async function buscar(termo: string, carregarBloco: CarregarBloco, opcoes: OpcoesBusca = {}): Promise<ResultadoBusca[]> {
  const t = normalizar(termo);
  if (t.length < MIN_TERMO) return [];
  return marcarMesmoNome(ranquear(await carregarBloco(t), t, opcoes));
}

/** Nome como mostrado ao leitor: o da fonte (com acentos) quando o índice o guardou, senão o normalizado. */
export const nomeExibido = (e: Pick<EntradaBusca, 't' | 'n'>): string => e.n ?? e.t;

/**
 * Resultado cujo nome casado já é de outra espécie, mais acima na lista, leva esse nome em `mesmoNome`
 * (ex.: "pitanga" é a pitangueira e também um cipó). O primeiro a ter o nome não é marcado.
 */
export function marcarMesmoNome(resultados: readonly EntradaBusca[]): ResultadoBusca[] {
  const dono = new Map<string, number>();
  return resultados.map((e) => {
    const primeiro = dono.get(e.t);
    if (primeiro === undefined) dono.set(e.t, e.id);
    return { ...e, mesmoNome: primeiro !== undefined && primeiro !== e.id ? nomeExibido(e) : null };
  });
}

/**
 * O que a linha diz quando o resultado casou por outro nome: o nome que já é de outra espécie acima,
 * a variedade, ou o outro nome (sinônimo, outro popular). Null quando casou pelo próprio título.
 */
export function rotuloTambem(e: ResultadoBusca): string | null {
  if (e.mesmoNome) return `outra espécie chamada ${e.mesmoNome}`;
  if (e.v) return `variedade “${e.v}”`;
  if (e.t !== normalizar(e.p) && e.t !== normalizar(e.ci)) return `também conhecida como ${nomeExibido(e)}`;
  return null;
}

/** Rota de um resultado: ficha (curada) ou página do catálogo. */
export function rotaEntrada(e: Pick<EntradaBusca, 'c' | 's'>): string {
  return e.c ? `planta/${e.s}/` : `especie/${e.s}/`;
}

/** Ids em ordem crescente ↔ diferenças (lista de ids de um bioma, enxuta para baixar). */
export function codificarIds(ids: readonly number[]): number[] {
  const ord = [...ids].sort((a, b) => a - b);
  return ord.map((id, i) => (i === 0 ? id : id - ord[i - 1]));
}
export function decodificarIds(deltas: readonly number[]): Set<number> {
  const s = new Set<number>();
  let atual = 0;
  for (const d of deltas) s.add((atual += d));
  return s;
}
