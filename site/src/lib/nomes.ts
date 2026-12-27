// Página de um nome popular que várias espécies dividem (dados/nomes.json, de nativas/nomes_divididos.py).
import { maiuscula } from './ficha';
import { BIOMAS } from './biomas';
import { textoPorte } from './rotulos';
import { listaE } from './seo';
import type { Bioma, Foto } from './tipos';

export type FonteNome = { titulo: string; url: string; local?: string };
export type EspecieDoNome = {
  id: number;
  slug: string;
  cientifico: string;
  familia: string;
  biomas: Bioma[];
  estados: string[];
  curada: string | null;
  formas: string[];
  popular: string | null;
  foto: Foto | null;
  porte_m: number | null;
  fontes: FonteNome[];
  /** O nome da página é o principal desta espécie. */
  principal: boolean;
};
export type NomeDividido = { slug: string; nome: string; especies: EspecieDoNome[] };

/** A família por uma planta que todo mundo conhece; as que não estão aqui saem só em latim. */
const FAMILIAS: Record<string, string> = {
  Anacardiaceae: 'do caju',
  Annonaceae: 'da graviola',
  Araceae: 'dos antúrios',
  Arecaceae: 'das palmeiras',
  Asteraceae: 'das margaridas',
  Bignoniaceae: 'dos ipês',
  Bromeliaceae: 'das bromélias',
  Cactaceae: 'dos cactos',
  Convolvulaceae: 'da batata-doce',
  Euphorbiaceae: 'da mandioca',
  Fabaceae: 'do feijão',
  Heliconiaceae: 'das helicônias',
  Lamiaceae: 'da hortelã',
  Lauraceae: 'do abacate',
  Lecythidaceae: 'da castanha-do-pará',
  Malpighiaceae: 'da acerola',
  Malvaceae: 'do hibisco',
  Melastomataceae: 'das quaresmeiras',
  Moraceae: 'do figo',
  Myrtaceae: 'da goiaba',
  Orchidaceae: 'das orquídeas',
  Passifloraceae: 'do maracujá',
  Piperaceae: 'da pimenta-do-reino',
  Poaceae: 'dos capins',
  Rosaceae: 'das rosas',
  Rubiaceae: 'do café',
  Rutaceae: 'da laranja',
  Sapindaceae: 'do guaraná',
  Solanaceae: 'do tomate',
  Vitaceae: 'da uva',
};
export const nomeFamilia = (f: string) => `Família ${FAMILIAS[f] ?? f}`;
export const temNomeComum = (f: string) => f in FAMILIAS;

const genero = (e: Pick<EspecieDoNome, 'cientifico'>) => e.cientifico.split(' ')[0];

/**
 * Na frente, a família de quem tem este como nome principal e ficha; depois, da maior para a menor. Três ou mais
 * famílias de uma espécie só vão juntas no fim (`familia: null`), cada linha com a sua.
 */
export function porFamilia(especies: readonly EspecieDoNome[]): { familia: string | null; especies: EspecieDoNome[] }[] {
  const mapa = new Map<string, EspecieDoNome[]>();
  for (const e of especies) mapa.set(e.familia, [...(mapa.get(e.familia) ?? []), e]);
  const daVez = (l: EspecieDoNome[]) => Number(l.some((e) => e.principal && e.curada));
  const grupos = [...mapa].map(([familia, lista]) => ({ familia: familia as string | null, especies: lista }));
  grupos.sort((a, b) => daVez(b.especies) - daVez(a.especies) || b.especies.length - a.especies.length);
  const sozinhas = grupos.filter((g) => g.especies.length === 1 && !daVez(g.especies));
  if (sozinhas.length < 3 || sozinhas.length === grupos.length) return grupos;
  return [...grupos.filter((g) => !sozinhas.includes(g)), { familia: null, especies: sozinhas.flatMap((g) => g.especies) }];
}

const palavrasDe = (n: NomeDividido) => n.slug.split('-');
/** Os nomes que contêm este ou estão contidos nele: ipê e ipê-amarelo. */
export function parecidos(n: NomeDividido, todos: readonly NomeDividido[]): NomeDividido[] {
  const contem = (a: string[], b: string[]) => b.every((p) => a.includes(p));
  return todos.filter((o) => o !== n && (contem(palavrasDe(o), palavrasDe(n)) || contem(palavrasDe(n), palavrasDe(o))));
}

/** Espécie → os nomes dela que têm página. */
export function nomesPorEspecie(todos: readonly NomeDividido[]): Map<number, NomeDividido[]> {
  const mapa = new Map<number, NomeDividido[]>();
  for (const n of todos) for (const e of n.especies) mapa.set(e.id, [...(mapa.get(e.id) ?? []), n]);
  return mapa;
}

/** O parentesco em uma frase. `genero` vem separado para a página pôr em itálico. */
export function parentesco(especies: readonly EspecieDoNome[]): { antes: string; genero?: string; depois?: string } {
  const familias = new Set(especies.map((e) => e.familia));
  if (familias.size > 1) return { antes: `Elas são de ${familias.size} famílias diferentes: ter o mesmo nome não quer dizer que são parentes.` };
  const conta = new Map<string, number>();
  for (const e of especies) conta.set(genero(e), (conta.get(genero(e)) ?? 0) + 1);
  const [nome, n] = [...conta].sort((a, b) => b[1] - a[1])[0];
  const familia = nomeFamilia(especies[0].familia).replace(/^F/, 'f');
  if (n === especies.length) return { antes: `São todas da ${familia} e do mesmo gênero, `, genero: nome, depois: '.' };
  if (n > especies.length / 2) return { antes: `São todas da ${familia}, e ${n} são do mesmo gênero, `, genero: nome, depois: '.' };
  return { antes: `São todas da ${familia}.` };
}

const FORMAS: Record<string, string> = { 'Liana/volúvel/trepadeira': 'trepadeira' };
/** "Arbusto ou árvore, até 7 m" */
export function textoForma(e: Pick<EspecieDoNome, 'formas' | 'porte_m'>): string {
  const formas = e.formas.map((f) => FORMAS[f] ?? f.toLocaleLowerCase('pt-BR'));
  const forma = formas.length > 1 ? `${formas.slice(0, -1).join(', ')} ou ${formas.at(-1)}` : (formas[0] ?? '');
  return maiuscula([forma, e.porte_m !== null && textoPorte(e.porte_m).replace(/ m$/, '\u00a0m')].filter(Boolean).join(', '));
}

/** Até 6 estados por sigla; acima disso, a conta (o filtro por estado responde o resto). */
export function textoLugar(e: Pick<EspecieDoNome, 'biomas' | 'estados'>): string {
  const biomas = e.biomas.length === BIOMAS.length ? 'Todos os biomas' : listaE(e.biomas);
  const ufs = [...e.estados].sort();
  const estados = ufs.length > 6 ? `${ufs.length} estados` : listaE(ufs);
  return [biomas, estados].filter(Boolean).join(' · ') || 'Onde ocorre: sem dados';
}

/** Quem dá o nome a quais espécies, da fonte com mais espécies à com menos. */
export function fontesDoNome(especies: readonly EspecieDoNome[]): { fonte: FonteNome; especies: string[] }[] {
  const mapa = new Map<string, { fonte: FonteNome; especies: string[] }>();
  for (const e of especies) {
    for (const f of e.fontes) {
      const chave = `${f.titulo}|${f.url}|${f.local ?? ''}`;
      const item = mapa.get(chave) ?? { fonte: f, especies: [] };
      item.especies.push(e.cientifico);
      mapa.set(chave, item);
    }
  }
  return [...mapa.values()].sort((a, b) => b.especies.length - a.especies.length);
}

export const tituloNome = (n: NomeDividido) => `${maiuscula(n.nome)}: ${n.especies.length} plantas nativas com esse nome`;

export function descricaoNome(n: NomeDividido): string {
  const exemplos = n.especies.slice(0, 3).map((e) => (e.popular && e.popular !== n.nome ? `${e.popular} (${e.cientifico})` : e.cientifico));
  return `${n.especies.length} plantas nativas do Brasil são chamadas de ${n.nome}, como ${listaE(exemplos)}. Veja onde cada uma ocorre.`;
}
