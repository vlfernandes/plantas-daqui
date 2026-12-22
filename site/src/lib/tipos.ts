// Tipos compartilhados entre o exportador (nativas/exportar.py) e o site.
// Demais tipos do contrato entram aqui junto com as telas que os usam.

export type Bioma = 'Amazônia' | 'Caatinga' | 'Cerrado' | 'Mata Atlântica' | 'Pampa' | 'Pantanal';

export type Foto = { url: string; autor: string; licenca: 'cc0' | 'cc-by' | 'cc-by-sa'; origem: string };

export type PlantaResumo = {
  id: number;
  slug: string;
  popular: string;
  cientifico: string;
  tipo: string;
  foto: Foto | null;
  estados: string[];
  biomas: Bioma[];
  luz: string[] | null;
  porte_m: number | null;
  vaso_ou_chao: string | null;
  frutifera: boolean | null;
  abelhas: boolean;
  aves: boolean;
  borboletas: boolean;
  /** true só com valor 'sem_relatos' nas fontes. */
  pets_sem_relatos: boolean;
  /** passa_calcada(tem_fio=True, largura=1.90). */
  calcada_fio_ok: boolean;
  /** Menor largura sem fio que passa (1.90, 3.0, 5.0) ou null. */
  calcada_largura_min: number | null;
  fauna: number;
};

export type Municipio = { g: number; n: string; uf: string; b: Bioma[]; lat: number; lon: number };

/** Resumo enxuto servido em /dados/plantas-inicio.json para a legenda do início. */
export type PlantaInicio = Pick<PlantaResumo, 'slug' | 'popular' | 'cientifico' | 'estados' | 'biomas'> & {
  /** Com autor e licença: a legenda mostra o crédito de cada miniatura. */
  foto: Foto | null;
};

/** Uma citação: `fonte` é o índice em dados/fontes.json; `local` a página ou seção. */
export type Citacao = { fonte: number; local: string };

export type Confianca = 'confirmado' | 'uma_fonte' | 'sem_dados';

export type Campo<T> = { valor: T | null; confianca: Confianca; citacoes: Citacao[] };

export type Alerta = { tipo: string; texto: string };

/** Variedade ou cultivar conhecida (só existe na planta quando a ficha tem). */
export type Variedade = { nome: string; nota: string | null; citacoes: Citacao[] };

export type PlantaCompleta = PlantaResumo & {
  nomes: string[];
  resumo: string;
  fotos: Foto[];
  campos: Record<string, Campo<unknown>>;
  alertas: Campo<Alerta[]>;
  variedades?: Variedade[];
};

/** Uma entrada de dados/fontes.json. */
export type Fonte = { id: string; titulo: string; autor: string; ano: number | null; url: string; licenca: string };

/** Espécie do catálogo completo (dados/catalogo/<n>.json); `curada` é o slug da ficha, se houver. */
export type EspecieCatalogo = {
  id: number;
  slug: string;
  cientifico: string;
  familia: string;
  populares: string[];
  biomas: Bioma[];
  estados: string[];
  endemica: boolean;
  ameacada: string | null;
  url_flora: string;
  curada: string | null;
  foto: Foto | null;
};

/** Entrada do índice de busca (dados/busca/<prefixo>.json): t = texto normalizado, id da espécie,
 *  s = slug da ficha (curada) ou do catálogo, c = 1 se curada, p = 1º nome popular, ci = científico. */
/** `v`: nome da variedade (como na ficha) quando `t` é só apelido dela, ex.: "caju brs 189" → "BRS 189". */
export type EntradaBusca = { t: string; id: number; s: string; c: 0 | 1; p: string; ci: string; n?: string; v?: string };
/** Resultado de busca: `mesmoNome` é o nome (com acentos) que também é de outra espécie acima dele, ou null. */
export type ResultadoBusca = EntradaBusca & { mesmoNome: string | null };
