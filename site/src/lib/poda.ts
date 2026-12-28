// Textos e fontes de /poda/. A pesquisa completa, com o que ficou sem confirmar, está em
// curadoria/pesquisa/poda.md. Regra de cidade só entra com página oficial lida; telefone e canal mudam.
import type { Fonte } from './tipos';

export const PODA_CONFERIDO_EM = '2026-12-28';

const f = (id: string, titulo: string, autor: string, ano: number | null, url: string): Fonte => ({ id, titulo, autor, ano, url, licenca: '', lida: PODA_CONFERIDO_EM.slice(0, 7) });

export const FONTES_PODA: Fonte[] = [
  f('lei-9605', 'Lei 9.605/1998 (Lei de Crimes Ambientais)', 'Presidência da República', 1998, 'https://www.planalto.gov.br/ccivil_03/leis/l9605.htm'),
  f('lei-15299', 'Lei 15.299/2025', 'Presidência da República', 2025, 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/L15299.htm'),
  f('codigo-civil', 'Código Civil (Lei 10.406/2002)', 'Presidência da República', 2002, 'https://www.planalto.gov.br/ccivil_03/leis/2002/l10406compilada.htm'),
  f('cemig', 'Manual de Arborização', 'Cemig / Fundação Biodiversitas', 2011, 'https://biodiversitas.org.br/wp-content/uploads/2023/02/Manual-de-Arborizacao_2011-Cemig.pdf'),
  f('cemig-tempestade', 'Cemig alerta para riscos e orienta em caso de quedas de árvores', 'Agência Minas', 2025, 'https://www.agenciaminas.mg.gov.br/noticia/cemig-alerta-para-riscos-e-orienta-como-proceder-em-caso-de-quedas-de-arvores-durante-tempestades/'),
  f('edp', 'Guia de Arborização Viária e Áreas Verdes Públicas', 'EDP Brasil', 2024, 'https://www.edp.com.br/media/fchjolat/edp_guia-de-arborizac-a-o_2024.pdf'),
  f('enel', 'Guia de podas de árvores urbanas', 'Enel São Paulo', null, 'https://www.enel.com.br/content/dam/enel-br/megamenu/quem-somos/meio-ambiente/manejo-e-poda-de-arvores/guia-de-podas-de-arvores-urbanas.pdf'),
  f('neoenergia', 'Guia de Arborização Urbana', 'Neoenergia', null, 'https://www.neoenergia.com/documents/d/guest/guia-arborizacao-neoenergia-bx'),
  f('cpfl', 'Arborização Urbana Viária', 'CPFL Energia', null, 'https://www.grupocpfl.com.br/sites/default/files/GUIA_ARBORIZACAO_DIGITAL_FINAL%20(1)%20(2).pdf'),
  f('sp-manual', 'Manual Técnico de Arborização Urbana', 'Prefeitura de São Paulo', 2015, 'https://drive.prefeitura.sp.gov.br/cidade/secretarias/upload/meio_ambiente/MANUALARBORURBrev.pdf'),
  f('sp-lei', 'Lei 17.794/2022', 'Câmara Municipal de São Paulo', 2022, 'https://www.saopaulo.sp.leg.br/iah/fulltext/leis/L17794.pdf'),
  f('sp-decreto', 'Decreto 61.859/2022', 'Câmara Municipal de São Paulo', 2022, 'https://www.saopaulo.sp.leg.br/iah/fulltext/decretos/D61859.pdf'),
  f('rio-cartilha', 'Arborização na cidade do Rio de Janeiro', 'Fundação Parques e Jardins', 2026, 'https://parquesejardins.prefeitura.rio/wp-content/uploads/sites/76/2026/04/Cartilha-Arborizacao-na-cidade-do-Rio-de-Janeiro.pdf'),
  f('rio-privada', 'Remoção e poda de árvores em áreas privadas', 'Prefeitura do Rio de Janeiro', 2025, 'https://carioca.rio/servicos/remocao-de-arvores-em-areas-privadas/'),
  f('curitiba-carta', 'Poda e corte de árvores: orientações', 'Prefeitura de Curitiba', 2025, 'https://mid.curitiba.pr.gov.br/2025/00462151.pdf'),
  f('curitiba-plano', 'Plano Municipal de Arborização Urbana', 'Prefeitura de Curitiba', 2026, 'https://mid.curitiba.pr.gov.br/2026/00464172.pdf'),
  f('recife-rua', 'Poda de árvore em área pública', 'Prefeitura do Recife', null, 'https://conecta.recife.pe.gov.br/servico/227'),
  f('recife-quintal', 'Autorização para poda em área particular', 'Prefeitura do Recife', null, 'https://conecta.recife.pe.gov.br/servico/156'),
  f('recife-manual', 'Manual de Arborização', 'Prefeitura do Recife', 2013, 'https://web.archive.org/web/2019id_/http://www2.recife.pe.gov.br/wp-content/uploads/Manual_Arborizacao.pdf'),
  f('goiania', 'Lei Complementar 374/2024 (Plano Diretor de Arborização Urbana)', 'Prefeitura de Goiânia', 2024, 'https://www.goiania.go.gov.br/html/gabinete_civil/sileg/dados/legis/2024/lc_20240124_000000374.pdf'),
  f('poa-rua', 'Poda, remoção e transplante', 'Prefeitura de Porto Alegre', null, 'https://prefeitura.poa.br/smamus/poda-remocao-e-transplante'),
  f('poa-quintal', 'Manejo de vegetação em área particular', 'Prefeitura de Porto Alegre', null, 'https://prefeitura.poa.br/carta-de-servicos/manejo-de-vegetacao-em-area-particular-poda-remocao-e-transplante'),
  f('poa-pdau', 'Resolução COMAM 5/2006 (Plano Diretor de Arborização Urbana)', 'Prefeitura de Porto Alegre', 2006, 'https://legislacao.portoalegre.rs.gov.br/media/sapl/public/normajuridica/2006/3057/re-5_06.pdf'),
  f('manaus', 'Resolução COMDEMA 087/2016 (Plano Diretor de Arborização)', 'Prefeitura de Manaus', 2016, 'https://www.manaus.am.gov.br/semulsp/wp-content/uploads/sites/23/2025/06/14-Resolucao-n-087-2016-COMDEMA-Plano-Diretor-de-Arborizacao.pdf'),
  f('salvador', 'Serviço de poda de árvores: como solicitar', 'Prefeitura de Salvador', 2025, 'https://comunicacao.salvador.ba.gov.br/servico-de-poda-de-arvores-minimiza-riscos-de-acidentes-em-salvador-saiba-como-solicitar/'),
  f('anatel', 'Serviços de utilidade pública e de emergência', 'Anatel', 2026, 'https://www.gov.br/anatel/pt-br/regulado/numeracao/codigos-nacionais/servicos-de-utilidade-publica-e-de-emergencia'),
  f('bh', 'Prefeitura monitora árvores e orienta sobre podas e supressões', 'Prefeitura de Belo Horizonte', 2026, 'https://prefeitura.pbh.gov.br/noticias/pbh-realiza-monitoramento-de-arvores-e-orienta-populacao-sobre-podas-e-supressoes-0'),
  f('bh-fiscal', 'Fiscalização: poda drástica conta como corte irregular', 'Prefeitura de Belo Horizonte', null, 'https://sufis.pbh.gov.br/ginfi/bhdtickets/public/componenteLei/2947'),
  f('brasilia', 'Áreas verdes', 'Novacap / Agência Brasília', 2026, 'https://www.agenciabrasilia.df.gov.br/web/companhia-urbanizadora-da-nova-capital/areas-verdes'),
];

/** Citação de uma fonte da página: [id, lugar na fonte]. */
export type Cita = readonly [string, string];

export const citar = (citas: readonly Cita[]) =>
  citas.map(([id, local]) => {
    const fonte = FONTES_PODA.findIndex((x) => x.id === id);
    if (fonte < 0) throw new Error(`poda: fonte ${id} não existe`);
    return { fonte, local };
  });

export type CidadePoda = { nome: string; uf: string; calcada: string; quintal: string; citas: Cita[] };

export const CIDADES_PODA: CidadePoda[] = [
  {
    nome: 'Belo Horizonte', uf: 'MG',
    calcada: 'Quem poda é a prefeitura. Peça pelo PBH APP ou no Portal de Serviços.',
    quintal: 'O dono pode podar sem autorização. Tirar a copa toda conta como corte irregular e dá multa, e cortar a árvore precisa de autorização.',
    citas: [['bh', ''], ['bh-fiscal', '']],
  },
  {
    nome: 'Brasília', uf: 'DF',
    calcada: 'Quem poda é a Novacap. Peça pelo 156 ou na administração regional.',
    quintal: 'O dono pode podar. Se a árvore é protegida, ou o terreno fica em área de proteção, consulte antes o Ibram.',
    citas: [['brasilia', '']],
  },
  {
    nome: 'Curitiba', uf: 'PR',
    calcada: 'Quem poda é a prefeitura. Peça pelo 156.',
    quintal: 'Precisa de autorização para podar a copa. O pedido é feito no SIMA, o sistema da prefeitura.',
    citas: [['curitiba-carta', 'p. 1–2'], ['curitiba-plano', 'p. 223–224']],
  },
  {
    nome: 'Goiânia', uf: 'GO',
    calcada: 'O morador não pode podar. Dá para pedir vistoria ao órgão ambiental da prefeitura.',
    quintal: 'Não achamos na lei uma regra geral para o quintal. Pergunte à prefeitura antes.',
    citas: [['goiania', 'arts. 30 e 31, p. 11']],
  },
  {
    nome: 'Manaus', uf: 'AM',
    calcada: 'Precisa de autorização da Semmas.',
    quintal: 'Precisa de autorização da Semmas se o tronco tem mais de 10 cm de diâmetro.',
    citas: [['manaus', 'art. 30, p. 4–6']],
  },
  {
    nome: 'Porto Alegre', uf: 'RS',
    calcada: 'Quem poda é a prefeitura. Peça pelo 156.',
    quintal: 'Precisa de autorização da Smamus, com um responsável técnico.',
    citas: [['poa-rua', ''], ['poa-quintal', '']],
  },
  {
    nome: 'Recife', uf: 'PE',
    calcada: 'Quem poda é a Emlurb. Peça pelo 156 ou pelo Conecta Recife.',
    quintal: 'Precisa de autorização da prefeitura. Depois, o serviço é por conta do dono.',
    citas: [['recife-rua', ''], ['recife-quintal', '']],
  },
  {
    nome: 'Rio de Janeiro', uf: 'RJ',
    calcada: 'Quem poda é a Comlurb. Peça pelo 1746.',
    quintal: 'Precisa de autorização da Fundação Parques e Jardins, pedida no Carioca Digital.',
    citas: [['rio-cartilha', 'p. 8 e 16'], ['rio-privada', '']],
  },
  {
    nome: 'Salvador', uf: 'BA',
    calcada: 'Quem poda é a Seman. Peça pelo 156.',
    quintal: 'Precisa de autorização da Sedur.',
    citas: [['salvador', '']],
  },
  {
    nome: 'São Paulo', uf: 'SP',
    calcada: 'Quem poda é a prefeitura ou quem ela autoriza. Peça pelo 156.',
    quintal: 'O dono avisa a subprefeitura pelo 156 pelo menos 10 dias úteis antes, com laudo de agrônomo, engenheiro florestal ou biólogo.',
    citas: [['sp-lei', 'arts. 16, 18 e 19'], ['sp-decreto', 'arts. 2º e 5º']],
  },
];
