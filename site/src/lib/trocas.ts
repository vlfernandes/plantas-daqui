// Página "Troque esta por uma nativa": plantas de fora comuns em jardins e calçadas e as nativas que
// fazem o mesmo papel (dados/trocas.json, de curadoria/trocas/ por nativas/exportar.py).
import { normalizar } from './cidades';
import type { Citacao, Fonte } from './tipos';

export type Papel =
  | 'arvore_calcada' | 'arvore_jardim' | 'cerca_viva' | 'arbusto_florido' | 'trepadeira'
  | 'forracao' | 'gramado' | 'folhagem_sombra' | 'vaso_interno' | 'palmeira';
/** `fonte`: a fonte fala da troca. `papel`: cada planta tem fonte para o mesmo uso. */
export type TipoTroca = 'fonte' | 'papel';
type ComFonte<T> = T & { citacoes: Citacao[] };

export type Troca = {
  id: string;
  nome: string;
  outros_nomes: string[];
  cientifico: string;
  origem: ComFonte<{ texto: string }>;
  papel: ComFonte<{ valor: Papel[] }>;
  por_que: ComFonte<{ texto: string }> | null;
  nativas: ComFonte<{ slug: string; tipo: TipoTroca; texto: string }>[];
};
export type DadosTrocas = { trocas: Troca[]; fontes: Fonte[] };

export const PAPEIS: Readonly<Record<Papel, string>> = {
  arvore_calcada: 'árvore de calçada',
  arvore_jardim: 'árvore de jardim',
  cerca_viva: 'cerca-viva',
  arbusto_florido: 'arbusto de flor',
  trepadeira: 'trepadeira',
  forracao: 'forração',
  gramado: 'gramado',
  folhagem_sombra: 'folhagem para sombra',
  vaso_interno: 'vaso dentro de casa',
  palmeira: 'palmeira',
};

export const textoTroca = (t: TipoTroca) => (t === 'fonte' ? 'troca indicada pela fonte' : 'mesmo uso');

/** `motivoPets`: a troca é sugerida porque a planta de fora é tóxica para cães e gatos. */
export function avisoPets(valor: unknown, motivoPets: boolean): string | null {
  if (valor === 'toxica') return 'tóxica para pets';
  if (!motivoPets) return null;
  return valor === 'sem_relatos' ? 'sem relatos de toxicidade para pets nas fontes consultadas' : 'sem dados sobre pets';
}
export const falaDePets = (texto: string | undefined) => /\b(cães|gatos|pets)\b/i.test(texto ?? '');

/** O texto em que a busca procura: nomes e científico, sem acento. */
export const textoDeBusca = (t: Pick<Troca, 'nome' | 'outros_nomes' | 'cientifico'>) =>
  normalizar([t.nome, ...t.outros_nomes, t.cientifico].join(' | '));

export function achar<T extends Pick<Troca, 'nome' | 'outros_nomes' | 'cientifico'>>(lista: readonly T[], consulta: string): T[] {
  const q = normalizar(consulta).trim();
  return lista.filter((t) => textoDeBusca(t).includes(q));
}

export function daquiPrimeiro<T>(lista: readonly T[], daqui: (x: T) => boolean): T[] {
  return [...lista.filter(daqui), ...lista.filter((x) => !daqui(x))];
}
