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
};
export type NomeDividido = { slug: string; nome: string; especies: EspecieDoNome[] };

/** Só as famílias que têm um nome conhecido do público; as outras saem em latim. */
const FAMILIAS: Record<string, string> = {
  Fabaceae: 'Família do feijão',
  Cactaceae: 'Família dos cactos',
};
export const nomeFamilia = (f: string) => FAMILIAS[f] ?? `Família ${f}`;

const genero = (e: Pick<EspecieDoNome, 'cientifico'>) => e.cientifico.split(' ')[0];

/** Famílias na ordem da primeira espécie de cada uma (as com ficha já vêm na frente). */
export function porFamilia(especies: readonly EspecieDoNome[]): { familia: string; especies: EspecieDoNome[] }[] {
  const grupos = new Map<string, EspecieDoNome[]>();
  for (const e of especies) grupos.set(e.familia, [...(grupos.get(e.familia) ?? []), e]);
  return [...grupos].map(([familia, lista]) => ({ familia, especies: lista }));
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
  const comNome = n.especies.filter((e) => e.popular).slice(0, 3).map((e) => `${e.popular} (${e.cientifico})`);
  return `${n.especies.length} plantas nativas do Brasil são chamadas de ${n.nome}, como ${listaE(comNome)}. Veja fotos e onde cada uma ocorre.`;
}
