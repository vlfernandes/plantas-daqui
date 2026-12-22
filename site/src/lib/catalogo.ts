// Catálogo completo: leitura dos blocos de dados/catalogo/ e rótulos da página de espécie.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { EspecieCatalogo } from './tipos';

const CATEGORIAS: Record<string, string> = {
  CR: 'Criticamente em perigo',
  EN: 'Em perigo',
  VU: 'Vulnerável',
};

/** Nome por extenso da categoria de ameaça (sigla da Portaria MMA); sigla desconhecida volta como veio. */
export function nomeCategoriaAmeaca(sigla: string): string {
  return CATEGORIAS[sigla] ?? sigla;
}

/** Frase da página: "Ameaçada de extinção — categoria EN (Em perigo)". */
export function textoAmeaca(sigla: string): string {
  const nome = CATEGORIAS[sigla];
  return `Ameaçada de extinção — categoria ${sigla}${nome ? ` (${nome})` : ''}`;
}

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
