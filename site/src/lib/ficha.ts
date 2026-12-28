// Textos da ficha da planta e notas de fonte numeradas, como as notas de uma carta.
// Cada dado leva as notas das suas citações; "sem dados" sempre escrito; nunca "segura" para pets.
import { PORTE_PEQUENO_M, textoSeloCalcada } from './calcada';
import { soCientifico, textoLuz, textoPorte } from './rotulos';
import type { Campo, Citacao, PlantaCompleta } from './tipos';

export const SEM_DADOS = 'sem dados';

export const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

/* ---------- notas ---------- */

export type Nota = { n: number; fonte: number; locais: string[] };
/** `notas`: números das fontes citadas; `primeiras`: as que esta citação numerou (levam a âncora de volta). */
export type Referencias = { notas: number[]; primeiras: number[] };

/** Registro das notas de uma página: o número sai na ordem da primeira citação e a fonte o mantém. */
export function criarNotas() {
  const porFonte = new Map<number, Nota>();
  return {
    citar(citacoes: readonly Citacao[]): Referencias {
      const notas: number[] = [];
      const primeiras: number[] = [];
      for (const c of citacoes) {
        let nota = porFonte.get(c.fonte);
        if (!nota) {
          nota = { n: porFonte.size + 1, fonte: c.fonte, locais: [] };
          porFonte.set(c.fonte, nota);
          primeiras.push(nota.n);
        }
        const local = c.local.trim();
        if (local && !nota.locais.includes(local)) nota.locais.push(local);
        if (!notas.includes(nota.n)) notas.push(nota.n);
      }
      // em ordem crescente na chamada ("1,3,10"), como nas notas de uma carta
      return { notas: notas.sort((a, b) => a - b), primeiras };
    },
    lista(): Nota[] {
      return [...porFonte.values()].sort((a, b) => a.n - b.n).map((x) => ({ ...x, locais: [...x.locais] }));
    },
  };
}
export type Notas = ReturnType<typeof criarNotas>;

/* ---------- campos ---------- */

export type CampoFormatado = Referencias & {
  texto: string;
  semDados: boolean;
  /** 2+ fontes independentes concordam. */
  confirmado: boolean;
  /** Campos de lista (espécies da fauna, solo…): os itens como vieram das fontes. */
  itens?: string[];
};

const TEXTOS: Record<string, Record<string, string>> = {
  rega: {
    pouca: 'pouca, depois que a planta pega',
    media: 'média, depois que a planta pega',
    muita: 'muita, sempre',
  },
  raiz: {
    agressiva: 'pode quebrar calçada, muro ou cano',
    precisa_de_espaco: 'precisa de espaço',
    comportada: 'costuma dar pouco problema',
  },
  crescimento: { lento: 'lento', medio: 'médio', rapido: 'rápido' },
  vaso_ou_chao: { vaso: 'vaso', chao: 'chão', ambos: 'vaso ou chão' },
  poda: { leve: 'só poda leve', drastica: 'tolera poda drástica', evitar: 'evitar podar' },
  pets: {
    toxica: 'tóxica para pets',
    sem_relatos: 'não aparece nas listas de plantas tóxicas consultadas',
    nao_toxica: 'listada como não tóxica para pets',
  },
  suporte: { true: 'precisa de suporte para subir', false: 'não precisa de suporte' },
  sob_fiacao: { true: 'pode ficar sob a rede elétrica', false: 'não plantar sob a rede elétrica' },
  frutifera: { true: 'fruto comestível', false: 'fruto não comestível' },
};
// Valores de propagação nos dados: semente, estaquia, alporquia, rebrota, divisao.
const PROPAGACAO: Record<string, string> = {
  semente: 'semente',
  estaquia: 'estaquia',
  alporquia: 'alporquia',
  rebrota: 'rebrota',
  divisao: 'divisão',
};
const textoPropagacao = (v: string) => PROPAGACAO[v] ?? v.replace(/_/g, ' ').replace(/\bdivisao\b/g, 'divisão');
const FAUNA = new Set(['abelhas', 'aves', 'borboletas']);

/** "a, b ou c" */
function listaOu(itens: readonly string[]): string {
  if (itens.length <= 1) return itens.join('');
  return `${itens.slice(0, -1).join(', ')} ou ${itens[itens.length - 1]}`;
}

function texto(nome: string, valor: unknown): string {
  if (nome === 'luz') return textoLuz(valor as string[]);
  if (nome === 'porte_m') return textoPorte(valor as number);
  if (nome === 'floracao_meses' || nome === 'frutificacao_meses') return textoMeses(valor as number[]);
  if (nome === 'propagacao') return listaOu((valor as string[]).map(textoPropagacao));
  if (FAUNA.has(nome)) {
    const n = (valor as unknown[]).length;
    return n === 1 ? '1 espécie registrada' : `${n} espécies registradas`;
  }
  if (Array.isArray(valor)) return valor.join(', ');
  const t = TEXTOS[nome]?.[String(valor)];
  return t ?? String(valor).replace(/_/g, ' ');
}

/** Texto de um campo da ficha, com as notas das suas citações (registradas em `notas`). */
export function formatarCampo(nome: string, campo: Campo<unknown>, notas: Notas = criarNotas()): CampoFormatado {
  const v = campo.valor;
  if (v === null || v === undefined || campo.confianca === 'sem_dados' || (Array.isArray(v) && v.length === 0)) {
    return { texto: SEM_DADOS, semDados: true, confirmado: false, notas: [], primeiras: [] };
  }
  return {
    texto: texto(nome, v),
    semDados: false,
    // não estar nas listas não é confirmação de nada
    confirmado: campo.confianca === 'confirmado' && v !== 'sem_relatos',
    ...(Array.isArray(v) ? { itens: v.map(String) } : {}),
    ...notas.citar(campo.citacoes),
  };
}

const MESES_CURTOS = ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
/** "2026-12" → "dez. 2026" (como se cita a data de acesso). */
export const mesCurto = (anoMes: string): string => `${MESES_CURTOS[Number(anoMes.slice(5, 7)) - 1]} ${anoMes.slice(0, 4)}`;

/** Meses (1–12) em faixas contínuas, virando o ano: [8..12, 1..5] → "agosto a maio". */
export function textoMeses(meses: readonly number[]): string {
  const tem = new Set(meses.filter((m) => m >= 1 && m <= 12));
  if (tem.size === 0) return SEM_DADOS;
  if (tem.size === 12) return 'o ano todo';
  // começa a contar depois de um mês vazio, para a faixa que vira o ano ficar inteira
  let inicio = 1;
  while (tem.has(inicio)) inicio = (inicio % 12) + 1;
  const corridas: number[][] = [];
  let corrida: number[] = [];
  for (let i = 0; i <= 12; i++) {
    const m = ((inicio - 1 + i) % 12) + 1;
    if (tem.has(m) && i < 12) {
      corrida.push(m);
    } else if (corrida.length) {
      corridas.push(corrida);
      corrida = [];
    }
  }
  // na ordem do calendário, pelo mês em que cada faixa começa
  const faixas = corridas
    .sort((x, y) => x[0] - y[0])
    .map((c) => (c.length === 1 ? MESES[c[0] - 1] : `${MESES[c[0] - 1]} a ${MESES[c[c.length - 1] - 1]}`));
  return faixas.length <= 1 ? faixas.join('') : `${faixas.slice(0, -1).join(', ')} e ${faixas[faixas.length - 1]}`;
}

/* ---------- calçada ---------- */

export type Frase = Referencias & { texto: string };

const vazio: Campo<unknown> = { valor: null, confianca: 'sem_dados', citacoes: [] };
const juntar = (a: Referencias, b: Referencias): Referencias => ({
  notas: [...a.notas, ...b.notas.filter((n) => !a.notas.includes(n))].sort((x, y) => x - y),
  primeiras: [...a.primeiras, ...b.primeiras],
});

/**
 * Calçada em palavras: a condição do selo (lib/calcada.ts, regra pré-calculada pelo exportador)
 * e a fiação. As notas da primeira frase: a fonte de arborização e a do porte, que decide a largura.
 */
export function explicarCalcada(p: PlantaCompleta, notas: Notas): { semDados: boolean; frases: Frase[] } {
  const calcada = p.campos.calcada ?? vazio;
  const semDados = calcada.valor === null || calcada.confianca === 'sem_dados';

  const frases: Frase[] = [];
  const refCalcada = semDados ? { notas: [], primeiras: [] } : notas.citar(calcada.citacoes);
  if (semDados) {
    // sem a indicação dos manuais, nada de largura; a fiação, se tiver fonte, ainda vale
  } else if (calcada.valor === 'apta') {
    const selo = textoSeloCalcada(p);
    const porte = p.campos.porte_m ?? vazio;
    if (selo) {
      const refPorte = porte.valor === null ? { notas: [], primeiras: [] } : notas.citar(porte.citacoes);
      frases.push({ texto: `${selo.completo}.`, ...juntar(refCalcada, refPorte) });
    } else {
      frases.push({
        texto:
          'Os manuais de arborização indicam para calçada, mas o porte adulto está sem dados, então não dá para dizer em que largura cabe.',
        ...refCalcada,
      });
    }
  } else {
    frases.push({ texto: 'Não recomendada para calçada.', ...refCalcada });
  }

  // Um manual pode aceitar sob a rede uma árvore que passa do limite do site: vale o mais cauteloso, sem se contradizer
  const sobFio = p.campos.sob_fiacao ?? vazio;
  const alta = Number(p.campos.porte_m?.valor ?? Infinity) > PORTE_PEQUENO_M;
  if (sobFio.valor !== null && !(sobFio.valor === true && alta)) {
    const fio = formatarCampo('sob_fiacao', sobFio, notas);
    frases.push({ texto: `${fio.texto[0].toUpperCase()}${fio.texto.slice(1)}.`, notas: fio.notas, primeiras: fio.primeiras });
  }
  return { semDados, frases };
}

/* ---------- variedades ---------- */

export type VariedadeFormatada = Referencias & { nome: string; nota: string | null };

/** As variedades da ficha com as chamadas de nota; vazio quando não há (a seção não aparece). */
export function variedadesDaFicha(p: PlantaCompleta, notas: Notas): VariedadeFormatada[] {
  return (p.variedades ?? []).map((v) => ({ nome: v.nome, nota: v.nota, ...notas.citar(v.citacoes) }));
}

export type NomeFormatado = Referencias & { nome: string };
/** Quantos nomes cabem no topo da ficha; com mais que isso, o resto fica no quadro. */
export const NOMES_NO_TOPO = 6;

/** Os nomes populares além do principal: primeiro os da Flora, depois os das outras fontes. */
export function outrosNomes(p: Pick<PlantaCompleta, 'popular' | 'nomes'>): string[] {
  const principal = p.popular.toLocaleLowerCase('pt-BR');
  return p.nomes.filter((n) => n.toLocaleLowerCase('pt-BR') !== principal);
}

/** Todos em ordem alfabética, cada um com a sua fonte. `flora` é o índice da Flora em fontes.json. */
export function nomesDaFicha(p: PlantaCompleta, notas: Notas, flora: number): NomeFormatado[] {
  const citados = new Map((p.nomes_citacoes ?? []).map((n) => [n.nome, n.citacoes]));
  return outrosNomes(p)
    .sort((a, b) => a.localeCompare(b, 'pt-BR'))
    .map((nome) => ({ nome, ...notas.citar(citados.get(nome) ?? [{ fonte: flora, local: 'nomes populares' }]) }));
}

/* ---------- rótulos ---------- */

const ALERTAS: Record<string, string> = {
  invasora_fora_da_area: 'Invasora fora da área natural',
  invasora_no_brasil: 'Invasora no Brasil',
  ameacada: 'Ameaçada',
  alergia: 'Alergia',
  espinhos: 'Espinhos',
  frutos_sujam: 'Frutos sujam',
  raiz_agressiva: 'Raiz agressiva',
};

export const rotuloAlerta = (tipo: string) => ALERTAS[tipo] ?? 'Atenção';

const maiuscula = (s: string) => (s ? s[0].toLocaleUpperCase('pt-BR') + s.slice(1) : s);

/** "Pitangueira (Eugenia uniflora)" — o título da página leva " · Plantas Daqui" no layout. */
export const tituloFicha = (p: Pick<PlantaCompleta, 'popular' | 'cientifico'>) =>
  soCientifico(p.popular, p.cientifico) ? p.cientifico : `${maiuscula(p.popular)} (${p.cientifico})`;
export { maiuscula };

/**
 * Seções da ficha que ficaram inteiras sem dado com fonte viram uma só linha honesta, em vez de
 * vários quadros dizendo "sem dados": "Ainda sem dados com fonte para: a, b e c." Nada → null.
 */
export function textoSemFonte(secoes: readonly string[]): string | null {
  if (secoes.length === 0) return null;
  const lista =
    secoes.length === 1 ? secoes[0] : `${secoes.slice(0, -1).join(', ')} e ${secoes[secoes.length - 1]}`;
  return `Ainda sem dados com fonte para: ${lista}.`;
}
