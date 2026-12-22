// Textos curtos da linha de planta (porte, luz, crédito da foto). "Sem dados" sempre escrito.
import type { Foto } from './tipos';

const LUZ: Record<string, string> = { sol_pleno: 'sol pleno', meia_sombra: 'meia-sombra', sombra: 'sombra' };
const LICENCA: Record<Foto['licenca'], string> = { cc0: 'CC0', 'cc-by': 'CC BY', 'cc-by-sa': 'CC BY-SA' };

export function textoPorte(m: number | null): string {
  if (m === null) return 'porte: sem dados';
  return `até ${m.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m`;
}

export function textoLuz(luz: readonly string[] | null): string {
  if (!luz || luz.length === 0) return 'luz: sem dados';
  return luz.map((l) => LUZ[l] ?? l.replace(/_/g, ' ')).join(' ou ');
}

/** "Foto: Nome · CC BY" a partir do texto de atribuição do iNaturalist. */
export function creditoFoto(foto: Foto): string {
  const partes = foto.autor.replace(/^\(c\)\s*/i, '').split(',').map((x) => x.trim());
  let nome = partes[0] ?? '';
  if (/rights reserved/i.test(nome)) {
    // "no rights reserved, uploaded by Fulana": o nome que existe é o de quem enviou
    const enviou = partes.find((x) => /^uploaded by /i.test(x));
    nome = enviou ? enviou.replace(/^uploaded by /i, '') : '';
  }
  return `Foto: ${nome || 'autoria no iNaturalist'} · ${LICENCA[foto.licenca]}`;
}

/** Versão pequena (240 px) das fotos do iNaturalist, para miniaturas. */
export function fotoPequena(u: string): string {
  return u.replace(/\/medium\.(jpe?g|png)$/i, '/small.$1');
}
