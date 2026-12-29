// No build: os arquivos da busca (dados/busca/*.json e dados/familia/*.json), a partir dos nomes que
// nativas/exportar.py grava em dados/busca/ e do catálogo. Ver lib/busca.ts.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BIOMAS } from './biomas';
import {
  abrirArquivo, arquivoFamilia, chaveDe, dobrar, MIN_TERMO, normalizar, ordenar, palavras, preparar, semLigacao, slugDe,
  type ArquivoBusca, type ArquivoCuradas, type ArquivoSinonimos, type LinhaBusca,
} from './busca';
import { lerCatalogo } from './catalogo';
import type { EntradaBusca, PlantaResumo } from './tipos';

/** Bloco maior que isto (JSON sem compressão) é dividido pela letra seguinte. */
const LIMITE_BLOCO_BYTES = 70_000;
/** Quantas espécies um bloco dividido guarda para cada começo de 2 ou mais letras, no total e por bioma. */
const TOPO = 30;

type Base = { ci: string; p: string; f: string; b: number; s: string; pops: string[]; sins: string[]; vars: [string, string][] };

function lerEspecies(pasta: string): { curadas: Base[]; catalogo: Base[] } {
  const popular = new Map(
    (JSON.parse(readFileSync(join(pasta, 'curadas.json'), 'utf-8')) as PlantaResumo[]).map((p) => [p.slug, p.popular]),
  );
  const entradas = new Map<number, EntradaBusca[]>();
  for (const n of readdirSync(join(pasta, 'busca')).filter((n) => n.endsWith('.json')).sort())
    for (const e of JSON.parse(readFileSync(join(pasta, 'busca', n), 'utf-8')) as EntradaBusca[])
      (entradas.get(e.id) ?? entradas.set(e.id, []).get(e.id)!).push(e);

  const curadas: Base[] = [];
  const catalogo: Base[] = [];
  for (const c of lerCatalogo(join(pasta, 'catalogo'))) {
    const p = (c.curada && popular.get(c.curada)) || c.populares[0] || '';
    const b = BIOMAS.reduce((m, x, i) => (c.biomas.includes(x.nome) ? m | (1 << i) : m), 0);
    const base: Base = { ci: c.cientifico, p, f: c.familia, b, s: c.curada ?? c.slug, pops: [], sins: [], vars: [] };
    const populares = new Map(c.populares.map((n) => [normalizar(n), n.toLowerCase()]));
    for (const e of entradas.get(c.id) ?? []) {
      if (e.t === normalizar(p) || e.t === normalizar(c.cientifico)) continue;
      if (e.v) base.vars.push([e.n ?? e.t, e.v]);
      else if (populares.has(e.t)) base.pops.push(populares.get(e.t)!);
      else base.sins.push(e.n ?? e.t);
    }
    (c.curada ? curadas : catalogo).push(base);
  }
  return { curadas, catalogo };
}

function arquivo(especies: Base[], serve: (nome: string) => boolean = () => true): ArquivoBusca {
  const f = [...new Set(especies.map((e) => e.f))].sort();
  const indice = new Map(f.map((x, i) => [x, i]));
  return {
    f,
    e: especies.map((e) => {
      const linha: LinhaBusca = [
        e.ci, e.p, indice.get(e.f)!, e.b, e.s === slugDe(e.ci) ? 0 : e.s,
        e.pops.filter(serve), e.sins.filter(serve), e.vars.filter(([n]) => serve(n)),
      ];
      while (Array.isArray(linha.at(-1)) && !(linha.at(-1) as unknown[]).length) linha.pop();
      return linha;
    }),
  };
}

/** Os começos digitáveis (≥ 2 letras) que caem numa chave: "ca", "cha" e "caa" caem em "ca". */
function comecos(ps: Iterable<string>, chave: string): Set<string> {
  const r = new Set<string>();
  for (const p of ps)
    for (let i = MIN_TERMO; i <= p.length; i++) {
      const d = dobrar(p.slice(0, i));
      if (d === chave) r.add(p.slice(0, i));
      else if (d.length > chave.length) break;
    }
  return r;
}

/** caminho dentro de dados/ (sem ".json") → conteúdo. */
export function publicarBusca(pasta: string = join(process.cwd(), 'dados')): Map<string, unknown> {
  const { curadas, catalogo } = lerEspecies(pasta);
  const saida = new Map<string, unknown>();
  const memo = new Map<string, string[]>();
  const palavrasDe = (n: string) => {
    let r = memo.get(n);
    if (!r) memo.set(n, (r = semLigacao(palavras(normalizar(n)))));
    return r;
  };

  // palavra → espécies do catálogo que a têm em algum nome
  const porPalavra = new Map<string, Set<Base>>();
  for (const e of catalogo)
    for (const n of [e.p, e.ci, ...e.pops, ...e.sins, ...e.vars.map((v) => v[0])])
      for (const p of palavrasDe(n)) (porPalavra.get(p) ?? porPalavra.set(p, new Set()).get(p)!).add(e);

  const chaves: string[] = [];
  const divididas: string[] = [];
  function dividir(ps: string[], n: number) {
    const grupos = new Map<string, string[]>();
    for (const p of ps) {
      const k = chaveDe(dobrar(p), n);
      (grupos.get(k) ?? grupos.set(k, []).get(k)!).push(p);
    }
    for (const [chave, doGrupo] of [...grupos].sort(([a], [b]) => (a < b ? -1 : 1))) {
      const especies = [...new Set(doGrupo.flatMap((p) => [...porPalavra.get(p)!]))];
      const conjunto = new Set(doGrupo);
      const inteiro = arquivo(especies, (nome) => palavrasDe(nome).some((p) => conjunto.has(p)));
      const pequeno = JSON.stringify(inteiro).length <= LIMITE_BLOCO_BYTES;
      if (chave.endsWith('_') || (n > 1 && pequeno)) {
        chaves.push(chave);
        saida.set(`busca/${chave}`, inteiro);
        continue;
      }
      divididas.push(chave);
      const prontas = abrirArquivo(inteiro, 0);
      const escolhidas = new Set<string>();
      for (const c of comecos(doGrupo, chave))
        for (const bioma of [-1, ...BIOMAS.keys()]) {
          const possiveis = bioma < 0 ? prontas : prontas.filter((e) => e.b & (1 << bioma));
          for (const e of ordenar(preparar(c), possiveis).slice(0, TOPO)) escolhidas.add(e.s);
        }
      saida.set(`busca/${chave}`, { f: inteiro.f, e: inteiro.e.filter((_, i) => escolhidas.has(prontas[i].s)) });
      dividir(doGrupo, n + 1);
    }
  }
  dividir([...porPalavra.keys()].sort(), 1);

  // Palavras para corrigir erros: gêneros e nomes populares do catálogo (sem os epítetos, que são muitos)
  const nomes = new Set<string>();
  for (const e of catalogo) for (const p of [palavrasDe(e.ci)[0], ...[e.p, ...e.pops].flatMap(palavrasDe)]) if (p?.length >= 4) nomes.add(p);
  saida.set('busca/nomes', [...nomes].sort().join(' '));

  const familias = [...new Set([...curadas, ...catalogo].map((e) => e.f))].sort();
  for (const f of familias) saida.set(arquivoFamilia(f), arquivo(catalogo.filter((e) => e.f === f), () => false));
  saida.set('busca/sinonimos', Object.fromEntries(curadas.filter((e) => e.sins.length).map((e) => [e.ci, e.sins])) satisfies ArquivoSinonimos);
  saida.set('busca/curadas', { ...arquivo(curadas.map((e) => ({ ...e, sins: [] }))), familias, chaves, divididas } satisfies ArquivoCuradas);
  return saida;
}

let cache: Map<string, unknown> | undefined;
/** publicarBusca, uma vez por build. */
const arquivosBusca = () => (cache ??= publicarBusca());

/** getStaticPaths dos arquivos de uma pasta ("busca/" ou "familia/"). */
export const rotasBusca = (pasta: string) =>
  [...arquivosBusca()]
    .filter(([caminho]) => caminho.startsWith(pasta))
    .map(([caminho, conteudo]) => ({ params: { chave: caminho.slice(pasta.length) }, props: { conteudo } }));
