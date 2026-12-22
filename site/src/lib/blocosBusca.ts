// No build: os blocos de busca que o site publica (dados/busca/<chave>.json). Bloco grande demais
// para baixar enquanto a pessoa digita vira sub-blocos de 3 caracteres, e o bloco de 2 letras passa a
// ser só a lista do topo (o ranking pronto do bloco inteiro para o termo de 2 letras).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dividirBloco, ranquear } from './busca';
import type { EntradaBusca, PlantaResumo } from './tipos';

export const LIMITE_BLOCO_BYTES = 150_000;

export type BlocosPublicados = {
  /** chave → entradas (o arquivo dados/busca/<chave>.json). */
  arquivos: Map<string, EntradaBusca[]>;
  /** prefixo dividido → chaves dos sub-blocos (o manifesto que a página de busca leva). */
  divididos: Record<string, string[]>;
};

const bytes = (v: unknown) => Buffer.byteLength(JSON.stringify(v), 'utf-8');

export function publicarBlocos(blocos: Iterable<[string, EntradaBusca[]]>, limite = LIMITE_BLOCO_BYTES): BlocosPublicados {
  const arquivos = new Map<string, EntradaBusca[]>();
  const divididos: Record<string, string[]> = {};
  for (const [chave, bloco] of blocos) {
    if (bytes(bloco) <= limite) {
      arquivos.set(chave, bloco);
      continue;
    }
    const sub = dividirBloco(bloco);
    divididos[chave] = Object.keys(sub).sort();
    for (const [k, v] of Object.entries(sub)) arquivos.set(k, v);
    arquivos.set(chave, ranquear(bloco, chave)); // blocos grandes têm chave de letras
  }
  return { arquivos, divididos };
}

/** Curadas mostram o nome popular da ficha (o do catálogo pode faltar ou ser outro). */
export function nomeDaFicha(entradas: EntradaBusca[], popular: ReadonlyMap<string, string>): EntradaBusca[] {
  return entradas.map((e) => (e.c && popular.has(e.s) ? { ...e, p: popular.get(e.s)! } : e));
}

let cache: BlocosPublicados | undefined;

/** Lê dados/busca/*.json uma vez por build. */
export function blocosPublicados(pasta: string = join(process.cwd(), 'dados', 'busca')): BlocosPublicados {
  if (!cache) {
    const curadas = JSON.parse(readFileSync(join(pasta, '..', 'curadas.json'), 'utf-8')) as PlantaResumo[];
    const popular = new Map(curadas.map((p) => [p.slug, p.popular]));
    const nomes = readdirSync(pasta).filter((n) => n.endsWith('.json')).sort();
    cache = publicarBlocos(
      nomes.map((n) => [
        n.slice(0, -5),
        nomeDaFicha(JSON.parse(readFileSync(join(pasta, n), 'utf-8')) as EntradaBusca[], popular),
      ]),
    );
  }
  return cache;
}
