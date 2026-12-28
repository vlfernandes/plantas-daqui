// A busca é por nome de planta. Quem digita outra coisa ("mudas", "trepadeira", "cachorro") recebe, antes dos
// resultados, o caminho da página ou do filtro que responde.
import { TIPOS } from './filtros';
import { textoTipo } from './rotulos';

export type Atalho = { texto: string; caminho: string };

const FILTROS: [RegExp, string, string][] = [
  [/^(vasos?|varanda|apartamento)$/, 'vaso', 'que vão em vaso'],
  [/^(cachorros?|cao|caes|gatos?|pets?)$/, 'pets', 'sem relatos de toxicidade para pets'],
  [/^(frutas?|frutiferas?)$/, 'frutifera', 'frutíferas'],
  [/^(abelhas?|polinizadores?)$/, 'abelhas', 'que atraem abelhas'],
  [/^(beija-?flor(es)?|beijaflor(es)?)$/, 'beija_flor', 'que atraem beija-flores'],
  [/^(passaros?|passarinhos?|aves?)$/, 'outras_aves', 'que atraem aves'],
];
const PLURAL: Record<string, string> = { arvore: 'árvores', arbusto: 'arbustos', palmeira: 'palmeiras', trepadeira: 'trepadeiras', erva: 'ervas' };

const simples = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** `cidade`: a escolhida nesta visita; sem ela, os filtros levam a escolher o lugar. */
export function atalhoDaBusca(texto: string, cidade: { g: number; n: string } | null): Atalho | null {
  const palavras = simples(texto).split(/\s+/).filter(Boolean);
  if (palavras.length === 0) return null;
  if (palavras.some((p) => /^(mudas?|viveiros?|sementes?)$/.test(p))) return { texto: 'Onde conseguir mudas e sementes', caminho: 'mudas/' };
  if (palavras.some((p) => /^(podas?|podar)$/.test(p))) return { texto: 'Poda de árvore: quem pode e onde cortar', caminho: 'poda/' };
  if (palavras.some((p) => /^calcadas?$/.test(p))) return { texto: 'Árvore para a minha calçada', caminho: 'arvore-na-calcada/' };
  const comFiltro = (nome: string, f: string): Atalho =>
    cidade
      ? { texto: `Plantas de ${cidade.n} ${nome}`, caminho: `onde/?m=${cidade.g}&f=${f}` }
      : { texto: `Escolha sua cidade para ver as plantas ${nome}`, caminho: '' };
  for (const p of palavras) {
    const tipo = TIPOS.find((t) => p === t || p === `${t}s`) ?? (/^cipos?$/.test(p) && palavras.length === 1 ? 'trepadeira' : undefined);
    // "erva" e "cacto" também são começo de nome de planta: só valem sozinhos
    if (tipo && PLURAL[tipo] && (palavras.length === 1 || tipo === 'trepadeira'))
      return cidade
        ? { texto: `Ver as ${PLURAL[tipo]} de ${cidade.n}`, caminho: `onde/?m=${cidade.g}&f=tipo-${tipo}` }
        : { texto: `Escolha sua cidade para ver as ${PLURAL[tipo] ?? textoTipo(tipo)}`, caminho: '' };
    const filtro = FILTROS.find(([r]) => r.test(p));
    if (filtro) return comFiltro(filtro[2], filtro[1]);
  }
  return null;
}
