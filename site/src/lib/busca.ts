// Busca por nome popular, científico ou família nas ~35 mil espécies, no aparelho. As curadas vêm num
// arquivo só (dados/busca/curadas.json), com resposta na hora, e os nomes científicos antigos delas noutro
// (dados/busca/sinonimos.json), que vem na primeira busca. O resto do catálogo, em blocos pelo começo
// de cada palavra dos nomes (dados/busca/<chave>.json) e por família (dados/familia/<nome>.json).
// Os arquivos saem de lib/blocosBusca.ts, no build.

import ofensivos from '../../dados/nomes-ofensivos.json';

export const MIN_TERMO = 2;

/* ---------- texto ---------- */

// Espaços de str.split() do Python (str.isspace), para "colar" palavras igual ao exportador.
const PONTOS_ESPACO = [
  0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x1c, 0x1d, 0x1e, 0x1f, 0x20, 0x85, 0xa0, 0x1680,
  0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008, 0x2009, 0x200a,
  0x2028, 0x2029, 0x202f, 0x205f, 0x3000,
];
const ESPACOS = new RegExp(`[${String.fromCharCode(...PONTOS_ESPACO)}]+`);

/**
 * Igual a nativas/catalogo.py::normalizar: NFKD, sem marcas combinantes, minúsculas, hífen vira
 * espaço, espaços colapsados. Conferido contra a saída do Python em tests/fixtures/normalizar.json.
 */
export function normalizar(texto: string): string {
  const semMarcas = (texto ?? '').normalize('NFKD').replace(/\p{Mn}/gu, '');
  return semMarcas.toLowerCase().replaceAll('-', ' ').split(ESPACOS).filter(Boolean).join(' ');
}

/** Palavras de um texto normalizado; apóstrofos e outros sinais separam ("d'água" → d, agua). */
export const palavras = (t: string): string[] => t.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

const LIGACAO = new Set(['de', 'da', 'do', 'das', 'dos', 'd', 'e']);
/** Sem "de", "do"…; se só houver isso, fica como está. */
export function semLigacao(ps: string[]): string[] {
  const r = ps.filter((p) => !LIGACAO.has(p));
  return r.length ? r : ps;
}

const DOBRAS: Record<string, string> = { y: 'i', e: 'i', o: 'u', w: 'v', k: 'c', q: 'c', z: 's', h: '' };
/**
 * Grafias do mesmo som na mesma chave (pequi/piqui, jaboticaba/jabuticaba, Myrt-/mirt-). Letra a letra e
 * sem letra repetida, para o começo digitado cair sempre no começo da palavra inteira.
 */
export function dobrar(p: string): string {
  let r = '';
  for (const c of p) {
    const d = DOBRAS[c] ?? c;
    if (d && d !== r[r.length - 1]) r += d;
  }
  return r;
}

/** Formas no singular de uma palavra que parece plural. */
export function singular(p: string): string[] {
  if (p.length < 4 || !p.endsWith('s')) return [];
  const r = [p.slice(0, -1)];
  if (/[rz]es$/.test(p)) r.push(p.slice(0, -2));
  if (/(oe|ae)s$/.test(p)) r.push(`${p.slice(0, -3)}ao`);
  if (p.endsWith('ns')) r.push(`${p.slice(0, -2)}m`);
  if (/[aeou]is$/.test(p)) r.push(`${p.slice(0, -2)}l`);
  return r;
}

/** A fruta pela árvore e a árvore pela fruta: guabiroba ↔ guabirobeira, pitanga ↔ pitangueira, cajá ↔ cajazeira. */
export function frutaOuArvore(p: string): string[] {
  const m = /^(.{3,}?)(z?)eir[ao]$/.exec(p);
  if (m) return m[2] ? [m[1]] : ['a', 'o', 'e'].map((v) => m[1].replace(/gu$/, 'g').replace(/qu$/, 'c') + v);
  if (p.length < 4 || !/[aeiou]$/.test(p)) return [];
  const tronco = p.slice(0, -1).replace(/g$/, 'gu').replace(/c$/, 'qu');
  return [`${tronco}eira`, `${tronco}eiro`, `${p}zeira`, `${p}zeiro`];
}

/** p = palavra digitada, s = no singular, a = fruta ou árvore de mesmo nome, d = dobrada. */
type Palavra = { p: string; s: string[]; a: string[]; d: string };
export type Consulta = { t: string; junto: string; ps: Palavra[] };

/** O termo digitado, pronto para comparar. */
export function preparar(texto: string): Consulta {
  const todas = palavras(normalizar(texto));
  return {
    t: todas.join(' '),
    junto: todas.join(''),
    ps: semLigacao(todas).map((p) => ({ p, s: singular(p), a: [p, ...singular(p)].flatMap((x) => (APELIDOS[x] ? [] : frutaOuArvore(x))), d: dobrar(p) })),
  };
}

/* ---------- famílias ---------- */

/** Nomes comuns (e os antigos) que são a família inteira. */
const APELIDOS: Record<string, string> = {
  orquidea: 'Orchidaceae',
  bromelia: 'Bromeliaceae',
  palmeira: 'Arecaceae',
  palmae: 'Arecaceae',
  cacto: 'Cactaceae',
  leguminosa: 'Fabaceae',
  leguminosae: 'Fabaceae',
  graminea: 'Poaceae',
  gramineae: 'Poaceae',
  compositae: 'Asteraceae',
  labiatae: 'Lamiaceae',
  guttiferae: 'Clusiaceae',
};

// "myrtaceae", "mirtáceas", "myrtac" → "mirtaci", "mirtaci", "mirtac"; "orquidáceas" casa com "orchidaceae"
const radical = (p: string) => dobrar(p.replaceAll('qui', 'chi')).replace(/aci[ais]*$/, 'aci');

export function familiaDe(q: Consulta, familias: readonly string[]): string | null {
  const ps = q.ps.length === 2 && q.ps[0].p === 'familia' ? q.ps.slice(1) : q.ps;
  if (ps.length !== 1) return null;
  const { p, s } = ps[0];
  const apelido = [p, ...s].map((x) => APELIDOS[x]).find(Boolean);
  if (apelido && familias.includes(apelido)) return apelido;
  const r = radical(p);
  if (r.length < 5 || !/ac(i)?$/.test(r)) return null;
  return familias.find((f) => radical(f.toLowerCase()).startsWith(r)) ?? null;
}

/* ---------- erro de digitação ---------- */

const som = (p: string) =>
  dobrar(p.replaceAll('ch', 'x').replaceAll('ph', 'f').replace(/c(?=[eiy])/g, 's').replace(/qu(?=[eiy])/g, 'c').replace(/g(?=[eiy])/g, 'j'));

/** Distância de edição com troca de vizinhas (OSA); acima de `max` devolve max + 1. */
function distancia(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let anterior: number[] = [];
  let atual = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const nova = [i];
    let menor = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(atual[j] + 1, nova[j - 1] + 1, atual[j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, anterior[j - 2] + 1);
      nova.push(v);
      if (v < menor) menor = v;
    }
    if (menor > max) return max + 1;
    anterior = atual;
    atual = nova;
  }
  return atual[b.length];
}

/** Duas grafias da mesma palavra: pequi/piqui, jenipapo/genipapo. */
const mesmoSom = (p: string, dp: string, w: string, dw: string) =>
  p.length >= 4 && dp.length >= 3 && (dp === dw || (Math.abs(p.length - w.length) < 3 && p.at(-1) === w.at(-1) && somDe(p) === somDe(w)));

const sons = new Map<string, string>();
const somDe = (p: string) => {
  let s = sons.get(p);
  if (s === undefined) sons.set(p, (s = som(p)));
  return s;
};

/**
 * A palavra conhecida mais próxima: nenhum erro com menos de 4 letras, 1 até 8, 2 em palavras longas.
 * Também aceita o começo de uma palavra (a pessoa ainda está digitando). Empate fica com quem vem antes.
 */
export function corrigir(p: string, conhecidas: Iterable<string>): { palavra: string; d: number } | null {
  if (p.length < 4) return null;
  const alvo = som(p);
  if (alvo.length < 3) return null; // "qqqq"
  const max = p.length >= 9 ? 2 : 1;
  let melhor: { palavra: string; d: number } | null = null;
  for (const c of conhecidas) {
    if (c.length < 4 || c.length < p.length - 3) continue;
    const s = somDe(c);
    const teto = melhor ? melhor.d : max;
    const mesmaInicial = s[0] === alvo[0];
    if (!mesmaInicial && p.length < 6) continue;
    let d = distancia(alvo, s, mesmaInicial ? teto : Math.min(1, teto));
    if (d > (mesmaInicial ? max : 1)) {
      if (!mesmaInicial || p.length < 7 || s.length <= alvo.length) continue;
      d = Math.min(...[-1, 0, 1].map((x) => distancia(alvo, s.slice(0, alvo.length + x), 1))) + 0.5;
      if (d > 1.5) continue;
    }
    if (distancia(p, c.slice(0, d % 1 ? p.length : undefined), 4) > max + 2) continue; // o som é igual, a escrita não
    if (!melhor || d < melhor.d) melhor = { palavra: c, d };
    if (d === 0) break;
  }
  return melhor;
}

/* ---------- espécies e nomes ---------- */

/** 0: nome da linha (popular ou científico aceito); 1: outro popular; 2: sinônimo; 3: só da variedade. */
export type TipoNome = 0 | 1 | 2 | 3;
export type Nome = { n: string; tipo: TipoNome; v?: string };
type NomePronto = Nome & { t: string; junto: string; ps: string[]; ds: string[] };

/** s = slug, c = tem ficha, p = popular, ci = científico, f = família, b = bits dos biomas (ordem de BIOMAS). */
export type Especie = { s: string; c: 0 | 1; p: string; ci: string; f: string; b: number };
type EspeciePronta = Especie & { nomes: NomePronto[] };

/** Como vai no arquivo: [científico, popular, família (índice), biomas, slug ou 0, populares, sinônimos, variedades]. */
export type LinhaBusca = [string, string, number, number, string | 0, string[]?, string[]?, [string, string][]?];
export type ArquivoBusca = { f: string[]; e: LinhaBusca[] };
/** `chaves`: arquivos de bloco que existem; `divididas`: os que só têm os primeiros (há outros mais fundos). */
export type ArquivoCuradas = ArquivoBusca & { familias: string[]; chaves: string[]; divididas: string[] };
/** Nome científico → sinônimos. Pelo nome, porque o navegador pode ter guardado arquivos de publicações diferentes. */
export type ArquivoSinonimos = Record<string, string[]>;

export const slugDe = (ci: string) => normalizar(ci).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function aprontar(nome: Nome): NomePronto {
  const todas = palavras(normalizar(nome.n));
  const ps = semLigacao(todas);
  return { ...nome, t: todas.join(' '), junto: todas.join(''), ps, ds: ps.map(dobrar) };
}

export function abrirArquivo(a: ArquivoBusca, c: 0 | 1): EspeciePronta[] {
  return a.e.map(([ci, p, f, b, s, pops = [], sins = [], vars = []]) => ({
    s: s || slugDe(ci),
    c,
    p,
    ci,
    f: a.f[f],
    b,
    nomes: [
      ...(p ? [{ n: p, tipo: 0 as const }] : []),
      { n: ci, tipo: 0 as const },
      ...pops.map((n) => ({ n, tipo: 1 as const })),
      ...sins.map((n) => ({ n, tipo: 2 as const })),
      ...vars.map(([n, v]) => ({ n, tipo: 3 as const, v })),
    ].map(aprontar),
  }));
}

/* ---------- pontuação (menor é melhor) ---------- */

const EXATO = 2;
const OUTRA_GRAFIA = 4; // o nome inteiro, escrito de outro jeito: piqui/pequi
const FAMILIA = 32;
const TRECHO = 40;
const CUSTO_TIPO = [0, 2, 5, 9];

/** Quanto o nome casa com o termo, ou null: exato, começo, palavras em qualquer ordem, trecho. */
function pontuarNome(q: Consulta, n: NomePronto): number | null {
  if (n.t === q.t) return 0;
  let pior = 0;
  let naOrdem = true;
  let usadas = 0;
  let casou = q.ps.length <= n.ps.length;
  for (let i = 0; casou && i < q.ps.length; i++) {
    const { p, s, a, d } = q.ps[i];
    let grau = 9;
    let onde = -1;
    for (let j = 0; j < n.ps.length; j++) {
      if (usadas & (1 << j)) continue;
      const w = n.ps[j];
      const g =
        w === p || s.includes(w) ? 0
        : mesmoSom(p, d, w, n.ds[j]) ? 1
        : w.startsWith(p) ? 2
        : a.includes(w) ? 3
        : d.length >= 5 && p.length >= 6 && n.ds[j].startsWith(d) ? 4
        : 9;
      if (g < grau || (g === grau && j === i)) [grau, onde] = [g, j];
    }
    if (grau === 9) casou = false;
    usadas |= 1 << onde;
    if (onde !== i) naOrdem = false;
    pior = Math.max(pior, grau);
  }
  if (casou) {
    const todas = q.ps.length === n.ps.length;
    if (pior >= 2) return (naOrdem ? [14, 16, 17] : [24, 26, 28])[pior - 2];
    return pior * 2 + (todas ? (naOrdem ? EXATO : 8) : naOrdem ? 10 : 18);
  }
  if (q.junto.length >= 6) {
    if (n.junto === q.junto) return 6;
    if (n.junto.startsWith(q.junto)) return 26;
  }
  return q.ps.length === 1 && q.t.length >= 5 && n.t.includes(q.t) ? TRECHO : null;
}

export type Achado = Especie & { nome: Nome | null };
/** `titular`: o termo casa também com o nome principal ("guabiroba" e guabirobeira). */
type Pontuado = { e: EspeciePronta; q: number; pontos: number; nome: NomePronto | null; titular: boolean };

function pontuar(q: Consulta, e: EspeciePronta, familia: string | null): Pontuado | null {
  let melhor: Pontuado | null = null;
  const t = pontuarNome(q, e.nomes[0]);
  const titular = t !== null && t < TRECHO;
  for (const nome of e.nomes) {
    const x = pontuarNome(q, nome);
    if (x === null) continue;
    const noTitulo = nome.tipo < 3 && titular; // "ipê": o ipê-amarelo antes da craibeira
    const pontos = x + (noTitulo ? 0 : CUSTO_TIPO[nome.tipo]);
    if (!melhor || pontos < melhor.pontos) melhor = { e, q: x, pontos, nome, titular };
  }
  if (familia && e.f === familia && (!melhor || melhor.pontos > FAMILIA)) return { e, q: FAMILIA, pontos: FAMILIA, nome: null, titular };
  return melhor;
}

/** Nome do catálogo digitado inteiro passa à frente das curadas só se for de poucas espécies. */
const MAX_NA_FRENTE = 3;

/**
 * Curadas primeiro e, dentro de cada grupo, a melhor correspondência. Duas exceções, para não enterrar
 * o que a pessoa digitou: o nome científico aceito, inteiro, é sempre o primeiro; e o nome popular
 * inteiro de até 3 espécies do catálogo vem antes quando nenhuma curada tem esse nome, nem com outra
 * grafia ("piqui" não passa à frente, porque o pequizeiro é o pequi). Se a curada o tem só como outro nome,
 * passa quem se chama assim: "mandacaru" é o mandacaru, antes da tuna, que também é chamada de mandacaru.
 * Trecho no meio de uma palavra fica depois de tudo.
 */
export function ordenar(q: Consulta, especies: Iterable<EspeciePronta>, familia: string | null = null): Achado[] {
  const vistos = new Set<string>();
  const ps: Pontuado[] = [];
  for (const e of especies) {
    const x = pontuar(q, e, familia);
    if (!x || vistos.has(e.s)) continue;
    vistos.add(e.s);
    ps.push(x);
  }
  // o nome principal começa com o termo, mesmo com outra grafia: "piqui" e pequizeiro
  const comeco = dobrar(q.junto).slice(0, -1);
  const titular = (x: Pontuado) => x.titular || dobrar(x.e.nomes[0].junto).startsWith(comeco);
  const curadas = ps.filter((x) => x.e.c && x.q <= OUTRA_GRAFIA);
  const donas = ps.filter((x) => x.q <= EXATO && (!curadas.length || (!x.e.c && x.nome === x.e.nomes[0])));
  const naFrente = new Set(!familia && !curadas.some(titular) && donas.length <= MAX_NA_FRENTE ? donas : []);
  const grupo = (x: Pontuado) => {
    if (x.q === 0 && x.nome!.n === x.e.ci) return 0;
    if (naFrente.has(x)) return 1;
    return (x.q >= TRECHO ? 4 : 2) + (x.e.c ? 0 : 1);
  };
  const titulo = (x: Pontuado) => normalizar(x.e.p || x.e.ci);
  const chaves = new Map(ps.map((x) => [x, { g: grupo(x), t: titulo(x), n: x.nome?.t.length ?? (x.e.p ? 0 : 1) }]));
  const comeca = (t: string) => Number(!t.startsWith(q.t));
  return ps
    .sort((a, b) => {
      const [ka, kb] = [chaves.get(a)!, chaves.get(b)!];
      return (
        ka.g - kb.g ||
        a.pontos - b.pontos ||
        (a.nome?.tipo ?? 0) - (b.nome?.tipo ?? 0) || // "caju": nome da ficha antes de nome que só a busca conhece
        ka.n - kb.n ||
        comeca(ka.t) - comeca(kb.t) ||
        (ka.t < kb.t ? -1 : ka.t > kb.t ? 1 : a.e.s < b.e.s ? -1 : 1)
      );
    })
    .map(({ e, nome }) => ({ s: e.s, c: e.c, p: e.p, ci: e.ci, f: e.f, b: e.b, nome: nome && { n: nome.n, tipo: nome.tipo, v: nome.v } }));
}

/* ---------- motor ---------- */

/** `mesmoNome`: o nome digitado também é de outra espécie, acima na lista. */
export type Resultado = Achado & { mesmoNome: string | null };
export type Resposta = {
  itens: Resultado[];
  /** O termo corrigido que deu estes resultados, ou null se foi o digitado. */
  aproximado: string | null;
  familia: string | null;
  /** false: há mais no catálogo do que o que veio (termo curto). */
  completa: boolean;
  /** O catálogo não carregou; só as curadas estão aqui. */
  falhou: boolean;
};

const VAZIA: Resposta = { itens: [], aproximado: null, familia: null, completa: true, falhou: false };

function marcarMesmoNome(itens: Achado[]): Resultado[] {
  const donos = new Set<string>();
  return itens.map((e) => {
    const t = e.nome && e.nome.tipo < 2 ? normalizar(e.nome.n) : null;
    const repetido = t !== null && donos.has(t);
    if (t) donos.add(t);
    return { ...e, mesmoNome: repetido ? e.nome!.n : null };
  });
}

/** Chave do bloco: letras fora de a-z0-9 viram "_"; palavra curta num bloco dividido leva "_" no fim. */
export const chaveDe = (dobrada: string, tamanho: number) => dobrada.slice(0, tamanho).replace(/[^a-z0-9]/g, '_').padEnd(tamanho, '_');

export const arquivoFamilia = (f: string) => `familia/${f.toLowerCase()}`;

/** `carregar` recebe o caminho dentro de dados/, sem ".json", e guarda o que já baixou. */
export async function criarBusca(carregar: <T>(caminho: string) => Promise<T>) {
  const inicial = await carregar<ArquivoCuradas>('busca/curadas');
  const curadas = abrirArquivo(inicial, 1);
  const chaves = new Set(inicial.chaves);
  const divididas = new Set(inicial.divididas);

  // Palavras das curadas para a correção: as dos nomes mostrados antes das dos sinônimos e variedades.
  const conhecidas = new Set<string>();
  let juntando: Promise<void> | null = null;
  /** Põe os sinônimos nas curadas, uma vez; se a rede falhar, a próxima busca tenta de novo. */
  const juntarSinonimos = () =>
    (juntando ??= carregar<ArquivoSinonimos>('busca/sinonimos').then(
      (lista) => {
        for (const e of curadas)
          e.nomes = [...e.nomes, ...(lista[e.ci] ?? []).map((n) => aprontar({ n, tipo: 2 }))].sort((a, b) => a.tipo - b.tipo);
        for (const tipo of [0, 1, 2, 3]) for (const e of curadas) for (const n of e.nomes) if (n.tipo === tipo) for (const p of n.ps) conhecidas.add(p);
      },
      (erro) => {
        juntando = null;
        throw erro;
      },
    ));
  const familias = inicial.familias.map((f) => f.toLowerCase());

  const abertos = new Map<string, EspeciePronta[]>();
  async function abrir(caminho: string): Promise<EspeciePronta[]> {
    let r = abertos.get(caminho);
    if (!r) abertos.set(caminho, (r = abrirArquivo(await carregar<ArquivoBusca>(caminho), 0)));
    return r;
  }

  /** O bloco de uma palavra e se ele tem tudo o que começa com ela; null se não há nada. */
  function blocoDe(d: string): { chave: string; inteiro: boolean } | null {
    for (let n = 1; ; n++) {
      const chave = chaveDe(d, n);
      if (divididas.has(chave)) {
        if (n < d.length) continue;
        return { chave, inteiro: false };
      }
      return chaves.has(chave) ? { chave, inteiro: true } : null;
    }
  }

  /** Do catálogo, o que pode casar com o termo: os blocos da palavra mais específica. */
  async function doCatalogo(q: Consulta): Promise<{ especies: EspeciePronta[]; inteiro: boolean }> {
    let melhor: { chaves: Set<string>; inteiro: boolean; n: number } | null = null;
    for (const { d, s } of q.ps) {
      const bs = [d, ...s.map(dobrar)].map(blocoDe).filter((b) => b !== null);
      if (!bs.length) return { especies: [], inteiro: true }; // nenhuma espécie tem esta palavra
      const x = { chaves: new Set(bs.map((b) => b.chave)), inteiro: bs.every((b) => b.inteiro), n: d.length };
      if (!melhor || (x.inteiro === melhor.inteiro ? x.n > melhor.n : x.inteiro)) melhor = x;
    }
    if (!melhor) return { especies: [], inteiro: true };
    const partes = await Promise.all([...melhor.chaves].map((k) => abrir(`busca/${k}`)));
    return { especies: partes.flat(), inteiro: melhor.inteiro };
  }

  const doBioma = (es: EspeciePronta[], bioma?: number) => (bioma === undefined ? es : es.filter((e) => e.b & (1 << bioma)));

  async function tentar(q: Consulta, bioma?: number, familia = familiaDe(q, inicial.familias)): Promise<Resposta> {
    const [cat, fam] = await Promise.all([doCatalogo(q), familia ? abrir(arquivoFamilia(familia)) : [], juntarSinonimos()]);
    const itens = ordenar(q, doBioma([...curadas, ...cat.especies, ...fam], bioma), familia);
    return { itens: marcarMesmoNome(itens), aproximado: null, familia, completa: cat.inteiro, falhou: false };
  }

  /** O termo só nas curadas, sem baixar nada (antes da primeira busca, sem os sinônimos). */
  function imediata(texto: string, bioma?: number): Resposta {
    const q = preparar(texto);
    if (q.junto.length < MIN_TERMO) return VAZIA;
    const familia = familiaDe(q, inicial.familias);
    return { ...VAZIA, familia, itens: marcarMesmoNome(ordenar(q, doBioma(curadas, bioma), familia)) };
  }

  /** Termos parecidos, do mais provável ao menos: todas as palavras corrigidas, depois uma de cada vez. */
  function parecidos(q: Consulta, nomes: string[]): string[] {
    const trocas = q.ps.map(({ p }) => {
      if (conhecidas.has(p)) return null;
      const perto = corrigir(p, conhecidas);
      if (perto && perto.d <= 1) return perto;
      const outros = [corrigir(p, familias), corrigir(p, nomes)].filter((x) => x !== null);
      return [perto, ...outros].reduce((a, b) => (b && (!a || b.d < a.d) ? b : a), null);
    });
    const com = (usar: (i: number) => boolean) => q.ps.map(({ p }, i) => (usar(i) && trocas[i] ? trocas[i].palavra : p)).join(' ');
    const lista = [com(() => true), ...(q.ps.length > 1 ? q.ps.map((_, i) => com((j) => j === i)) : [])];
    return [...new Set(lista)].filter((t) => t !== q.ps.map((x) => x.p).join(' '));
  }

  async function buscar(texto: string, bioma?: number): Promise<Resposta> {
    const q = preparar(texto);
    if (q.junto.length < MIN_TERMO) return VAZIA;
    try {
      const direta = await tentar(q, bioma);
      // Com o filtro de bioma, um nome certo que não ocorre ali não é erro de digitação.
      const existe = direta.itens.length > 0 || (bioma !== undefined && (await tentar(q)).itens.length > 0);
      if (existe || q.junto.length < 4) return direta;
      // "myrta": nenhum nome começa assim, mas uma família sim
      const comeco = q.ps.length === 1 && inicial.familias.find((f) => dobrar(f.toLowerCase()).startsWith(q.ps[0].d));
      if (comeco && q.ps[0].d.length >= 4) return await tentar(q, bioma, comeco);
      const nomes = (await carregar<string>('busca/nomes')).split(' ');
      if (q.ps.length === 1) {
        // No meio de uma palavra do catálogo ("caatinguei" em "…"): os blocos das palavras que o contêm.
        const dentro = nomes.filter((n) => n.includes(q.t)).slice(0, 6);
        const partes = await Promise.all(dentro.map(async (n) => (await doCatalogo(preparar(n))).especies));
        const itens = ordenar(q, doBioma(partes.flat(), bioma));
        if (itens.length) return { ...VAZIA, itens: marcarMesmoNome(itens) };
      }
      for (const t of parecidos(q, nomes)) {
        const r = await tentar(preparar(t), bioma);
        if (r.itens.length) return { ...r, aproximado: t };
      }
      // "paineira rosa": nenhuma planta tem as duas palavras; vale a primeira que achar algo
      for (const { p } of q.ps.length > 1 ? q.ps : []) {
        if (p.length < 3) continue;
        const r = await tentar(preparar(p), bioma);
        if (r.itens.length) return { ...r, aproximado: p };
      }
      return VAZIA;
    } catch {
      return { ...imediata(texto, bioma), completa: false, falhou: true };
    }
  }

  return { imediata, buscar };
}
export type Busca = Awaited<ReturnType<typeof criarBusca>>;

/* ---------- linha do resultado ---------- */

/** Rota de um resultado: ficha (curada) ou página do catálogo. */
export const rotaResultado = (e: Pick<Especie, 'c' | 's'>): string => (e.c ? `planta/${e.s}/` : `especie/${e.s}/`);

/** Nomes ofensivos: acham a planta, mas não aparecem escritos. */
const NAO_MOSTRAR = new RegExp(ofensivos.padrao);

/** O nome por que a espécie casou, quando o título da linha não deixa isso claro. */
export function rotuloTambem(e: Resultado, q: Consulta): string | null {
  if (!e.nome || NAO_MOSTRAR.test(palavras(normalizar(e.nome.n)).join(' '))) return null;
  if (e.mesmoNome) return `outra espécie chamada ${e.mesmoNome}`;
  if (e.nome.v) return `variedade “${e.nome.v}”`;
  const noTitulo = [e.p, e.ci].some((n) => {
    const x = n ? pontuarNome(q, aprontar({ n, tipo: 0 })) : null;
    return x !== null && x < TRECHO;
  });
  return e.nome.tipo === 0 || noTitulo ? null : `também conhecida como ${e.nome.n}`;
}

/** O nome em pedaços, com `m` no que casou com o termo. */
export function trechos(nome: string, q: Consulta): { t: string; m: boolean }[] {
  const saida: { t: string; m: boolean }[] = [];
  const por = (t: string, m: boolean) => {
    const u = saida[saida.length - 1];
    if (!t) return;
    if (u && u.m === m) u.t += t;
    else saida.push({ t, m });
  };
  for (const parte of nome.normalize('NFC').split(/([\p{L}\p{N}]+)/u)) {
    const w = normalizar(parte);
    let [de, ate] = [0, 0];
    if (w && w.length === parte.length) {
      for (const { p, s, a, d } of q.ps) {
        const i = w.indexOf(p);
        if (i === 0 || (i > 0 && p.length >= 4)) [de, ate] = [i, i + p.length];
        else if (s.includes(w) || a.includes(w) || mesmoSom(p, d, w, dobrar(w))) [de, ate] = [0, w.length];
        else continue;
        break;
      }
    }
    por(parte.slice(0, de), false);
    por(parte.slice(de, ate), true);
    por(parte.slice(ate), false);
  }
  return saida;
}
