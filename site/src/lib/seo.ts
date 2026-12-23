// Metadados de busca e de prévia de link: títulos, descrições, imagem do Open Graph e a escolha
// do que entra no sitemap. Só diz o que a página mostra; pets: nunca "segura", o termo é
// "sem relatos de toxicidade nas fontes".
import medidasJson from '../../dados/fotos-previa.json';
import { BIOMAS, doBioma } from './biomas';
import { nomeCategoriaAmeaca } from './catalogo';
import { maiuscula } from './ficha';
import { creditoFoto, fotoNoTamanho, textoLuz, textoPorte } from './rotulos';
import { url } from './rotas';
import type { Bioma, EspecieCatalogo, Foto, PlantaCompleta } from './tipos';

export const NOME_SITE = 'Plantas Daqui';

/** URL completa de um caminho do site (com a base); undefined quando o build não tem SITE_URL. */
export function absoluta(
  caminho: string,
  site: string | URL | undefined = import.meta.env.SITE,
  base?: string,
): string | undefined {
  return site ? new URL(url(caminho, base), site).href : undefined;
}

/** "a, b e c" */
export function listaE(itens: readonly string[]): string {
  if (itens.length <= 1) return itens.join('');
  return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
}

function dosBiomas(biomas: readonly Bioma[]): string {
  if (biomas.length === BIOMAS.length) return 'de todos os biomas do Brasil';
  return biomas.length ? listaE(biomas.map(doBioma)) : 'do Brasil';
}

/* ---------- ficha ---------- */

const TIPO_NATIVO: Record<string, string> = {
  arvore: 'árvore nativa',
  arbusto: 'arbusto nativo',
  erva: 'erva nativa',
  palmeira: 'palmeira nativa',
  trepadeira: 'trepadeira nativa',
  cacto_suculenta: 'cacto ou suculenta nativa',
};

/** Tamanho a partir do qual uma frase opcional fica de fora (os buscadores cortam perto daqui). */
const MAX_DESCRICAO = 165;

type DadosDescricao = Pick<
  PlantaCompleta,
  'popular' | 'cientifico' | 'tipo' | 'biomas' | 'porte_m' | 'luz' | 'frutifera' | 'abelhas' | 'aves' | 'borboletas' | 'pets_sem_relatos' | 'campos'
>;

/** Do mais ao menos importante; as frases que não cabem ficam de fora. */
export function descricaoFicha(p: DadosDescricao): string {
  const cultivo = [p.porte_m !== null && textoPorte(p.porte_m), p.luz?.length && textoLuz(p.luz)].filter(Boolean);
  const bichos = [p.abelhas && 'abelhas', p.aves && 'aves', p.borboletas && 'borboletas'].filter((x): x is string => Boolean(x));
  const oferece = listaE(
    [p.frutifera === true && 'dá fruto comestível', bichos.length > 0 && `atrai ${listaE(bichos)}`].filter(
      (x): x is string => Boolean(x),
    ),
  );
  const frases = [
    cultivo.length > 0 && `${maiuscula(cultivo.join(', '))}.`,
    oferece && `${maiuscula(oferece)}.`,
    p.pets_sem_relatos && 'Sem relatos de toxicidade para pets nas fontes.',
  ].filter((x): x is string => Boolean(x));
  let texto = `${maiuscula(p.popular)} (${p.cientifico}), ${TIPO_NATIVO[p.tipo] ?? 'planta nativa'} ${dosBiomas(p.biomas)}.`;
  if (p.campos.pets?.valor === 'toxica') texto += ' Tóxica para pets.'; // aviso nunca fica de fora
  for (const f of frases) if (texto.length + 1 + f.length <= MAX_DESCRICAO) texto += ` ${f}`;
  return texto;
}

/* ---------- catálogo ---------- */

/** "Cervejeira (Ampelozizyphus amazonicus)"; sem nome popular, a família: "Roupala obtusata (Proteaceae)". */
export function tituloEspecie(e: Pick<EspecieCatalogo, 'cientifico' | 'populares' | 'familia'>): string {
  const popular = e.populares[0];
  return popular ? `${maiuscula(popular)} (${e.cientifico})` : `${e.cientifico} (${e.familia})`;
}

export function descricaoEspecie(
  e: Pick<EspecieCatalogo, 'cientifico' | 'populares' | 'familia' | 'biomas' | 'estados' | 'endemica' | 'ameacada'>,
): string {
  const [popular, ...outros] = e.populares;
  const nome = popular ? `${maiuscula(popular)} (${e.cientifico})` : e.cientifico;
  const biomas = BIOMAS.map((b) => b.nome).filter((b) => e.biomas.includes(b));
  const estados = [...e.estados].sort((a, b) => a.localeCompare(b));
  const frases = [
    estados.length > 0 && estados.length <= 8 && `Ocorre em ${listaE(estados)}.`,
    e.ameacada && `Ameaçada de extinção: ${nomeCategoriaAmeaca(e.ameacada).toLocaleLowerCase('pt-BR')}.`,
    e.endemica && 'Só existe no Brasil.',
    outros.length > 0 && `Também chamada de ${listaE(outros.slice(0, 3))}.`,
  ].filter((x): x is string => Boolean(x));
  let texto = `${nome}, planta nativa ${dosBiomas(biomas)}, da família ${e.familia}.`;
  for (const f of frases) if (texto.length + 1 + f.length <= MAX_DESCRICAO) texto += ` ${f}`;
  return texto;
}

/**
 * O que do catálogo entra no sitemap: espécie sem ficha (a que tem aponta para a ficha), com foto
 * ou com nome popular e lugar de ocorrência. As outras páginas só têm nome científico, família e estados: existem
 * para quem chega pela busca do site, mas não são o que se quer mostrar primeiro a um buscador.
 */
export const noSitemap = (e: Pick<EspecieCatalogo, 'curada' | 'populares' | 'biomas' | 'estados' | 'foto'>): boolean =>
  !e.curada && (e.foto !== null || (e.populares.length > 0 && (e.biomas.length > 0 || e.estados.length > 0)));

/* ---------- imagem da prévia ---------- */

/** Mínimo do WhatsApp; o mesmo de scripts/medir_fotos.mjs. */
const LARGURA_MIN_PREVIA = 300;

export type ImagemPrevia = { url: string; alt: string; largura?: number; altura?: number };

const medidas = medidasJson as unknown as Record<string, ['large' | 'medium', number, number]>;

/**
 * A foto da planta para o og:image, direto do iNaturalist, no tamanho medido por
 * scripts/medir_fotos.mjs (o "large" muitas vezes passa dos 600 KB que o WhatsApp aceita).
 * Foto ainda não medida: "medium", sem declarar dimensões. O alt leva o crédito.
 */
export function imagemDaFoto(foto: Foto, nome: string, tabela = medidas): ImagemPrevia {
  const alt = `${nome}. ${creditoFoto(foto)}`;
  const medida = tabela[/\/photos\/(\d+)\//.exec(foto.url)?.[1] ?? ''];
  if (!medida) return { url: foto.url, alt };
  return { url: fotoNoTamanho(foto.url, medida[0]), alt, largura: medida[1], altura: medida[2] };
}

/**
 * A foto da ficha que vai para a prévia: a principal, ou, se ela for estreita demais para o WhatsApp,
 * a primeira das outras que serve (scripts/medir_fotos.mjs mede as candidatas nesse caso).
 */
export function fotoDaPrevia(fotos: readonly Foto[], tabela = medidas): Foto | undefined {
  const largura = (f: Foto) => tabela[/\/photos\/(\d+)\//.exec(f.url)?.[1] ?? '']?.[1];
  const [principal, ...outras] = fotos;
  if (!principal || (largura(principal) ?? LARGURA_MIN_PREVIA) >= LARGURA_MIN_PREVIA) return principal;
  return outras.find((f) => (largura(f) ?? 0) >= LARGURA_MIN_PREVIA) ?? principal;
}

/** site/public/previa.png, desenhada por scripts/gerar_imagem_previa.mjs. Sem SITE_URL não há URL completa. */
export function imagemPadrao(): ImagemPrevia | undefined {
  const u = absoluta('previa.png');
  return u ? { url: u, alt: 'Plantas Daqui: mapa dos biomas do Brasil', largura: 1200, altura: 630 } : undefined;
}
