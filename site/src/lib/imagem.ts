// Textos das imagens para mandar no WhatsApp (planta e cidade). O desenho é feito no aparelho, por
// scripts/imagem.ts; aqui ficam só as decisões, para testar sem tela.
import { maiuscula } from './ficha';
import { creditoFoto, soCientifico, textoLuz, textoPorte, textoTipo } from './rotulos';
import { seloCuidado } from './selos';
import type { Foto, PlantaResumo } from './tipos';

export type CartaoPlanta = {
  slug: string;
  nome: string;
  cientifico: string;
  dados: string;
  onde: string;
  cuidado: string;
  foto: Foto | null;
  credito: string;
};

type Planta = Pick<PlantaResumo, 'slug' | 'popular' | 'cientifico' | 'tipo' | 'porte_m' | 'luz' | 'biomas' | 'cuidado' | 'foto'>;

/** Só entra o que a ficha sabe: numa imagem que roda sozinha, "sem dados" não ajuda ninguém. */
export function cartaoPlanta(p: Planta): CartaoPlanta {
  const cuidado = p.cuidado.length === 2 ? 'pessoas e pets' : p.cuidado[0];
  return {
    slug: p.slug,
    nome: maiuscula(p.popular),
    cientifico: soCientifico(p.popular, p.cientifico) ? '' : p.cientifico,
    dados: [maiuscula(textoTipo(p.tipo)), p.porte_m !== null && textoPorte(p.porte_m), p.luz?.length && textoLuz(p.luz)].filter(Boolean).join(' · '),
    onde: `Nativa em: ${p.biomas.join(', ')}`,
    cuidado: cuidado ? `Cuidado: pode fazer mal a ${cuidado}` : '',
    foto: p.foto,
    credito: p.foto ? creditoFoto(p.foto) : '',
  };
}

export const PLANTAS_NA_IMAGEM = 6;

export type ItemCidade = { slug: string; nome: string; linha: string; foto: Foto; credito: string };

/** As primeiras da lista que a pessoa está vendo, com foto. O cuidado, quando há, toma o lugar do porte. */
export function itensCidade(lista: readonly Planta[]): ItemCidade[] {
  return lista
    .filter((p): p is Planta & { foto: Foto } => p.foto !== null)
    .slice(0, PLANTAS_NA_IMAGEM)
    .map((p) => ({
      slug: p.slug,
      nome: maiuscula(p.popular),
      linha: maiuscula(seloCuidado(p.cuidado)?.curto ?? [textoTipo(p.tipo), p.porte_m !== null && textoPorte(p.porte_m)].filter(Boolean).join(' · ')),
      foto: p.foto,
      credito: creditoFoto(p.foto),
    }));
}

/** Quebra em linhas que cabem em `largura`; palavra maior que a linha fica sozinha. */
export function quebrar(texto: string, largura: number, medir: (s: string) => number): string[] {
  const linhas: string[] = [];
  let atual = '';
  for (const palavra of texto.split(/\s+/).filter(Boolean)) {
    const junto = atual ? `${atual} ${palavra}` : palavra;
    if (atual && medir(junto) > largura) {
      linhas.push(atual);
      atual = palavra;
    } else atual = junto;
  }
  if (atual) linhas.push(atual);
  return linhas;
}

/** Recorte central da foto (sx, sy, sw, sh) que preenche um quadro sem esticar. */
export function recorte(fw: number, fh: number, w: number, h: number): [number, number, number, number] {
  const escala = Math.max(w / fw, h / fh);
  const sw = w / escala;
  const sh = h / escala;
  return [(fw - sw) / 2, (fh - sh) / 2, sw, sh];
}
