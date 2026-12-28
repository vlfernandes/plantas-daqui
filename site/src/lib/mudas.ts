/** Programas públicos que doam, vendem ou trocam mudas e sementes (dados/mudas.json). */
import { NOME_UF } from './ufs';

export type AcaoMudas = 'doa' | 'vende' | 'troca';
export type ProgramaMudas = {
  nome: string;
  orgao: string;
  uf: string;
  municipio: string | null;
  acao: AcaoMudas[];
  quem: string | null;
  limite: string | null;
  como: string | null;
  documentos: string | null;
  onde: string | null;
  aviso: string | null;
  url: string;
  conferido_em: string;
};
export type EstadoMudas = { uf: string; nome: string; ancora: string; programas: ProgramaMudas[] };

const ROTULO_ACAO: Record<AcaoMudas, string> = { doa: 'Doa', vende: 'Vende', troca: 'Troca' };
const porNome = (a: string, b: string) => a.localeCompare(b, 'pt-BR');

/** "Doa e vende", "Doa, vende e troca". */
export function rotuloAcao(acoes: AcaoMudas[]): string {
  const nomes = acoes.map((a, i) => (i ? ROTULO_ACAO[a].toLowerCase() : ROTULO_ACAO[a]));
  return nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`;
}

/** As linhas da ficha do programa; o que a página oficial não diz aparece como "não informado". */
export function linhasPrograma(p: ProgramaMudas): { rotulo: string; texto: string; falta: boolean }[] {
  const linhas: [string, string | null][] = [
    ['Quem pode', p.quem],
    ['Quanto', p.limite],
    ['Como pedir', p.como],
    ['O que levar', p.documentos],
    ['Onde fica', p.onde],
  ];
  // quem só vende atende qualquer pessoa que pague: ali o que falta não vira linha
  const soVende = p.acao.every((a) => a === 'vende');
  return linhas
    .filter(([, t]) => t !== null || !soVende)
    .map(([rotulo, t]) => ({ rotulo, texto: t ?? 'Não informado', falta: t === null }));
}

/** Os estados com programa, em ordem alfabética, e o nome dos que ainda não têm nenhum. */
export function porEstado(programas: ProgramaMudas[]): { estados: EstadoMudas[]; sem: string[] } {
  const estados: EstadoMudas[] = [];
  const sem: string[] = [];
  for (const [uf, nome] of Object.entries(NOME_UF)) {
    const daqui = programas.filter((p) => p.uf === uf);
    if (daqui.length) estados.push({ uf, nome, ancora: uf.toLowerCase(), programas: daqui });
    else sem.push(nome);
  }
  return { estados: estados.sort((a, b) => porNome(a.nome, b.nome)), sem: sem.sort(porNome) };
}

/** "2026-12-23" → "23/12/2026" */
export const dataCurta = (iso: string) => iso.split('-').reverse().join('/');

/** A cidade da pessoa tem programa? `porUf`: os municípios com programa em cada estado (null = vale no estado todo). */
export function respostaDaCidade(
  cidade: { n: string; uf: string },
  porUf: Record<string, (string | null)[]>,
): { texto: string; link: string | null } {
  const daqui = porUf[cidade.uf] ?? [];
  const estado = NOME_UF[cidade.uf] ?? cidade.uf;
  if (daqui.includes(cidade.n)) return { texto: `Achamos muda em ${cidade.n}.`, link: `Ver ${estado}` };
  if (daqui.length === 0) return { texto: `Ainda não achamos programa de mudas em ${cidade.n} nem em outra cidade do estado (${estado}).`, link: null };
  const n = daqui.length === 1 ? '1 programa' : `${daqui.length} programas`;
  return { texto: `Ainda não achamos programa em ${cidade.n}. No estado há ${n}.`, link: `Ver ${estado}` };
}
