// Símbolo do site: uma folha dividida pelas nervuras em seis partes, uma por bioma.
// Fonte única para o cabeçalho, os ícones (scripts/gerar_icones.mjs) e a imagem de prévia.
export const FOLHA =
  'M24 2.5C36 11 41.5 21 39 31.5C37 40 30.5 45 24 45.5C17.5 45 11 40 9 31.5C6.5 21 12 11 24 2.5Z';
export const NERVURAS = 'M24 0V48M0 8L24 17L48 8M0 22L24 31L48 22';
/** Parte da folha de cada bioma, de cima para baixo. As partes sobram da folha: recorte com FOLHA. */
export const PARTES = [
  { bioma: 'amazonia', cor: '#00952b', d: 'M24 0V17L0 8V0Z' },
  { bioma: 'caatinga', cor: '#d84b00', d: 'M24 0V17L48 8V0Z' },
  { bioma: 'cerrado', cor: '#b96c00', d: 'M24 17V31L0 22V8Z' },
  { bioma: 'mata-atlantica', cor: '#009389', d: 'M24 17V31L48 22V8Z' },
  { bioma: 'pantanal', cor: '#0084df', d: 'M24 31V48H0V22Z' },
  { bioma: 'pampa', cor: '#7d8b00', d: 'M24 31V48H48V22Z' },
];
/** Recorte justo do desenho, com o contorno. */
export const VIEWBOX = '7 1 34 46';

/** O símbolo em SVG solto, para arquivo ou imagem. */
export function svgMarca({ viewBox = VIEWBOX, fundo = '' } = {}) {
  const partes = PARTES.map((p) => `<path d="${p.d}" fill="${p.cor}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${fundo}<clipPath id="f"><path d="${FOLHA}"/></clipPath><g clip-path="url(#f)">${partes}<path d="${NERVURAS}" fill="none" stroke="#f1f5f7" stroke-width="2.4"/></g><path d="${FOLHA}" fill="none" stroke="#14191f" stroke-width="2"/></svg>`;
}
