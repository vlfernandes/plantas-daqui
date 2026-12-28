// Textos curtos da linha de planta (porte, luz, crédito da foto). "Sem dados" sempre escrito.
import type { Foto } from './tipos';

const LUZ: Record<string, string> = { sol_pleno: 'sol pleno', meia_sombra: 'meia-sombra', sombra: 'sombra' };
const LICENCA: Record<Foto['licenca'], string> = { cc0: 'CC0', 'cc-by': 'CC BY', 'cc-by-sa': 'CC BY-SA' };

const TIPO: Record<string, string> = { cacto_suculenta: 'cacto ou suculenta', arvore: 'árvore' };
/** arvore → "árvore"; cacto_suculenta → "cacto ou suculenta". */
export const textoTipo = (tipo: string): string => TIPO[tipo] ?? tipo.replace(/_/g, ' ');

export function textoPorte(m: number | null): string {
  if (m === null) return 'porte: sem dados';
  return `até ${m.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m`;
}

export function textoLuz(luz: readonly string[] | null): string {
  if (!luz || luz.length === 0) return 'luz: sem dados';
  return luz.map((l) => LUZ[l] ?? l.replace(/_/g, ' ')).join(' ou ');
}

/** Botão do cartão da cidade (início): quantas plantas a lista da região tem. */
export function textoVerPlantas(n: number): string {
  if (n === 0) return 'Ver a região';
  return n === 1 ? 'Ver a planta' : `Ver as ${n} plantas`;
}

/** Quem fotografou (ou enviou), a partir do texto de atribuição do iNaturalist; '' se não disser. */
export function nomeFotografo(foto: Foto): string {
  const partes = foto.autor.replace(/^\(c\)\s*/i, '').split(',').map((x) => x.trim());
  const nome = partes[0] ?? '';
  if (!/rights reserved/i.test(nome)) return nome;
  // "no rights reserved, uploaded by Fulana": o nome que existe é o de quem enviou
  const enviou = partes.find((x) => /^uploaded by /i.test(x));
  return enviou ? enviou.replace(/^uploaded by /i, '') : '';
}

/** "Foto: Nome · CC BY" a partir do texto de atribuição do iNaturalist. */
export function creditoFoto(foto: Foto): string {
  return `Foto: ${nomeFotografo(foto) || 'autoria no iNaturalist'} · ${LICENCA[foto.licenca]}`;
}

/** Versão pequena (240 px) das fotos do iNaturalist, para miniaturas. */
export function fotoPequena(u: string): string {
  return u.replace(/\/medium\.(jpe?g|png)$/i, '/small.$1');
}

const TAMANHO_INAT = /\/medium\.(jpe?g|png)$/i;

/** Outro tamanho da mesma foto do iNaturalist (large ≈ 1024 px, original ≈ 2048 px no lado maior). */
export function fotoNoTamanho(u: string, tamanho: 'small' | 'medium' | 'large' | 'original'): string {
  return u.replace(TAMANHO_INAT, `/${tamanho}.$1`);
}

/**
 * srcset das fotos do iNaturalist para quadros com object-fit: cover. A largura declarada é o
 * LADO MENOR de cada tamanho (medium 500 → 375, large 1024 → 768, original 2048 → 1536, supondo
 * 4:3): assim uma foto em pé num quadro deitado (ou deitada num quadro em pé) nunca é ampliada
 * além da fonte. Fora do padrão do iNaturalist: undefined (só o src).
 */
export function srcsetFoto(u: string): string | undefined {
  if (!TAMANHO_INAT.test(u)) return undefined;
  return `${u} 375w, ${fotoNoTamanho(u, 'large')} 768w, ${fotoNoTamanho(u, 'original')} 1536w`;
}

/** Sem nome popular com fonte, a ficha usa o científico como nome: aí ele aparece uma vez só. */
export const soCientifico = (nome: string, cientifico: string) =>
  nome.toLocaleLowerCase('pt-BR') === cientifico.toLocaleLowerCase('pt-BR');
