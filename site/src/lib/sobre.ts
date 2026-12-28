// Regras do site explicadas na página Sobre, frase a frase, com as fontes de cada uma (ids de
// curadoria/fontes.yaml; as que nenhuma ficha cita vêm de dados/fontes-regras.json). Os números da
// calçada vêm de lib/calcada.ts (textoRegraCalcada); os locais, de curadoria/pesquisa/calcada.md.
// As citações dos manuais (BH, Rio) são escritas literalmente: não derivam das constantes do site.
// "p. X do PDF (Y impressa)": a página do arquivo e a impressa no documento, quando diferem.
import { textoRegraCalcada } from './calcada';
import type { Fonte } from './tipos';

export type CitacaoId = { id: string; local: string };
export type Frase = { texto: string; citacoes: CitacaoId[] };

export const REGRA_CURADA: Frase[] = [
  {
    texto:
      'Para ganhar ficha, a planta precisa de pelo menos uma foto com licença aberta (CC0, CC BY ou CC BY-SA), de bioma e estados conferidos na Flora e Funga do Brasil e dos dados mínimos de cultivo do tipo dela, cada um com fonte:',
    citacoes: [
      { id: 'flora-brasil', local: 'bioma, estados e forma de vida de cada espécie' },
      { id: 'inaturalist', local: 'fotos, só com licença CC0, CC BY ou CC BY-SA' },
    ],
  },
];

/** Dados mínimos por tipo de planta (nativas/ficha.py OBRIGATORIOS_POR_TIPO). */
export const MINIMOS_POR_TIPO: readonly { tipo: string; minimo: string }[] = [
  { tipo: 'Árvore, arbusto ou palmeira', minimo: 'luz e porte' },
  { tipo: 'Trepadeira', minimo: 'luz e se precisa de suporte' },
  { tipo: 'Cacto, suculenta ou erva', minimo: 'luz e rega' },
];

export const REGRA_PETS: Frase[] = [
  {
    texto:
      'A ficha só diz “não aparece nas listas de plantas tóxicas consultadas” quando nem a espécie nem o gênero dela aparecem como tóxicos em nenhuma das duas listas completas, a da ASPCA e a do Manual Veterinário MSD. Quando uma lista traz a planta entre as não tóxicas, a ficha diz isso, com a fonte.',
    citacoes: [
      { id: 'aspca-plantas', local: 'lista completa de plantas tóxicas e não tóxicas para cães, gatos e cavalos' },
      { id: 'msd-vet-plantas', local: 'lista de plantas domésticas e ornamentais tóxicas para animais' },
    ],
  },
];

const CURITIBA_TAB31 = 'Tab. 31, p. 154 do PDF (152 impressa)';

/** A regra da calçada (textos de lib/calcada.ts), cada frase com os manuais que a sustentam. */
export function regraCalcada(): Frase[] {
  const [estreita, pequeno, medio, grande] = textoRegraCalcada();
  return [
    {
      texto: estreita,
      citacoes: [
        { id: 'sp-arborizacao', local: 'Tab. 01, p. 23–24 do PDF (25–26 impressas): calçada mínima de 1,90 m' },
        { id: 'rio-fpj-norma-plantio', local: 'art. 17, § 2º, p. 6' },
        { id: 'rio-fpj-norma-plantio-anexos', local: 'Quadro 1 (golas), p. 25' },
      ],
    },
    {
      texto: pequeno,
      citacoes: [
        { id: 'bh-dn-comam-69-2010', local: 'art. 2º, p. 1: pequeno porte até 5 m' },
        { id: 'rio-fpj-norma-plantio', local: 'art. 14, p. 5: pequeno porte até 5 m' },
        { id: 'curitiba-pmau-2026', local: `${CURITIBA_TAB31}: com fiação, só pequeno porte (médio e grande não são admitidos); sem fiação, médio só a partir de 3,0 m` },
        { id: 'pr-manual-pmau', local: 'p. 12: sob a rede, só pequeno porte (até 6 m), fora do alinhamento' },
        { id: 'neoenergia-guia-arborizacao', local: 'p. 4 e p. 6–7: evitar plantar sob a rede; se não for possível, só pequeno porte' },
        { id: 'cpfl-guia-arborizacao', local: 'p. 13 e p. 17: de preferência não plantar sob a rede; se plantar, porte baixo, de até 3 m' },
        { id: 'cemig-arborizacao-2011', local: 'p. 44 do PDF (43 impressa): onde há rede, priorizar espécies de menor porte' },
        {
          id: 'cemig-arborizacao-2022',
          local: 'Quadro 10, p. 147–148 do PDF (148–149 impressas): porte pela largura da calçada; Quadro 11, p. 148 (149 impressa): rede de baixa tensão a 7,20 m',
        },
      ],
    },
    {
      texto: medio,
      citacoes: [
        { id: 'curitiba-pmau-2026', local: `${CURITIBA_TAB31}: sem fiação, médio porte a partir de 3,0 m` },
        { id: 'cemig-arborizacao-2022', local: 'Quadro 10, p. 147–148 do PDF (148–149 impressas)' },
        { id: 'bh-dn-comam-69-2010', local: 'art. 2º, p. 1: médio porte de 5 a 10 m' },
        { id: 'rio-fpj-norma-plantio', local: 'art. 14, p. 5: médio porte de mais de 5 até 10 m' },
      ],
    },
    {
      texto: grande,
      citacoes: [{ id: 'curitiba-pmau-2026', local: `${CURITIBA_TAB31}: sem fiação, grande porte a partir de 5,0 m` }],
    },
  ];
}

/** Por que a regra é a mais cautelosa dos manuais (divergências registradas em calcada.md). */
export const CALCADA_RESSALVAS: Frase[] = [
  {
    texto:
      'Os manuais divergem no limite do pequeno porte: 5 m em Belo Horizonte e no Rio, 8 m em Curitiba e na CPFL. Ficamos com 5 m, que mantém a copa abaixo da rede de baixa tensão.',
    citacoes: [
      { id: 'bh-dn-comam-69-2010', local: 'art. 2º, p. 1' },
      { id: 'rio-fpj-norma-plantio', local: 'art. 14, p. 5' },
      { id: 'curitiba-pmau-2026', local: 'p. 141 do PDF (139 impressa): pequeno porte até 8 m' },
      { id: 'cpfl-guia-arborizacao', local: 'p. 17: pequeno e médio porte até 8 m' },
      { id: 'cemig-arborizacao-2022', local: 'Quadro 11, p. 148 (149 impressa): rede de baixa tensão a 7,20 m' },
    ],
  },
  {
    texto:
      'São Paulo e a Cemig aceitam árvore grande sob a fiação só se um técnico fizer a poda de condução desde a muda. Quem planta em casa não tem como garantir isso, então fica fora da regra.',
    citacoes: [
      { id: 'sp-arborizacao', local: 'Tab. 02, p. 25 do PDF (27 impressa)' },
      { id: 'cemig-arborizacao-2022', local: 'p. 150 do PDF (151 impressa)' },
    ],
  },
];

/** Todas as fontes da página: as de fontes.json mais as das regras que nenhuma ficha cita, sem repetir. */
export function juntarFontes(fichas: readonly Fonte[], regras: readonly Fonte[]): Fonte[] {
  const vistas = new Set(fichas.map((f) => f.id));
  return [...fichas, ...regras.filter((f) => !vistas.has(f.id))];
}

/** Letra do índice: primeira letra do título, sem acento, aspas ou pontuação. */
export function letraIndice(titulo: string): string {
  const l = titulo
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .charAt(0)
    .toUpperCase();
  return /[A-Z]/.test(l) ? l : '#';
}

/** Fontes em ordem alfabética do título, agrupadas pela letra do índice. */
export function agruparFontes(fontes: readonly Fonte[]): { letra: string; fontes: Fonte[] }[] {
  const chave = (t: string) => t.replace(/^[^\p{L}\p{N}]+/u, '');
  const ordem = [...fontes].sort((a, b) => chave(a.titulo).localeCompare(chave(b.titulo), 'pt-BR', { sensitivity: 'base' }));
  const grupos = new Map<string, Fonte[]>();
  for (const f of ordem) {
    const l = letraIndice(f.titulo);
    if (!grupos.has(l)) grupos.set(l, []);
    grupos.get(l)!.push(f);
  }
  return [...grupos].map(([letra, fontes]) => ({ letra, fontes })).sort((a, b) => (a.letra === '#' ? 1 : b.letra === '#' ? -1 : a.letra.localeCompare(b.letra)));
}

export type TipoData = 'baixada' | 'edicao' | 'consultada' | 'revisada' | 'atualizada';
export type Versao = { id: string; nome: string; tipo: TipoData; data: string; detalhe?: string; url: string };

const MESES = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];

/** "2026-12-22" -> "dez. 2026" (sem fuso: lê só o texto). */
export function mesAno(iso: string): string {
  const [ano, mes] = iso.split('-');
  return `${MESES[Number(mes) - 1]} ${ano}`;
}

// Primeira pessoa do plural: serve para qualquer linha, sem concordar com o nome da base.
const ROTULO_DATA: Record<TipoData, string> = {
  baixada: 'baixamos em',
  edicao: 'edição de',
  consultada: 'consultamos em',
  revisada: 'revisamos em',
  atualizada: 'atualizamos em',
};

/** "baixamos em dez. 2026", "edição de out. 2019"... */
export function rotuloData(tipo: TipoData, iso: string): string {
  return `${ROTULO_DATA[tipo]} ${mesAno(iso)}`;
}
