// Catálogo completo: leitura dos blocos de dados/catalogo/ (os rótulos de ameaça vêm de lib/selos.ts).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { EspecieCatalogo } from './tipos';

export { nomeCategoriaAmeaca, textoAmeaca } from './selos';

/** Blocos numerados (0.json, 1.json, …) em ordem numérica; ignora indice.json. */
export function arquivosDeBlocos(nomes: string[]): string[] {
  return nomes
    .filter((n) => /^\d+\.json$/.test(n))
    .sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
}

/** Lê todos os blocos de uma pasta, um de cada vez (o chamador consome o gerador). */
export function* lerCatalogo(pasta: string = join(process.cwd(), 'dados', 'catalogo')): Generator<EspecieCatalogo> {
  for (const arquivo of arquivosDeBlocos(readdirSync(pasta))) {
    yield* JSON.parse(readFileSync(join(pasta, arquivo), 'utf-8')) as EspecieCatalogo[];
  }
}
