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
  /** Beija-flores (visitam a flor) separados das outras aves. */
  beija_flor: boolean;
  outras_aves: boolean;
  borboletas: boolean;
  /** true com 'sem_relatos' (ausente das listas) ou 'nao_toxica' (listada assim) nas fontes. */
  pets_sem_relatos: boolean;
  /** A quem a planta faz mal, por alerta citado. Vazio é "não sabemos", nunca "não faz mal". */
  cuidado: ('pessoas' | 'pets')[];
  /** Meses de flor (1–12); null = sem dados. */
  flor: number[] | null;
  /** passa_calcada(tem_fio=True, largura=1.90). */
  calcada_fio_ok: boolean;
  /** Menor largura sem fio que passa (1.90, 3.0, 5.0) ou null. */
  calcada_largura_min: number | null;
  fauna: number;
  /** Categoria da Portaria MMA 1.783/2026; null = não está na lista. */
  ameacada: 'VU' | 'EN' | 'CR' | null;
  /** Só existe no Brasil (Flora e Funga do Brasil). */
  endemica: boolean;
  /** true só com alerta citado; false é "sem dado", nunca "não tem espinhos". */
  espinhos: boolean;
  /** true só com crescimento "rápido" nas fontes; false é médio, lento ou sem dado. */
  cresce_rapido: boolean;
};

export type Municipio = { g: number; n: string; uf: string; b: Bioma[]; lat: number; lon: number };

/** Uma citação: `fonte` é o índice em dados/fontes.json; `local` a página ou seção. */
export type Citacao = { fonte: number; local: string };

export type Confianca = 'confirmado' | 'uma_fonte' | 'sem_dados';

export type Campo<T> = { valor: T | null; confianca: Confianca; citacoes: Citacao[] };

export type Alerta = { tipo: string; texto: string; para?: ('pessoas' | 'pets' | 'remedio')[] };

/** Variedade ou cultivar conhecida (só existe na planta quando a ficha tem). */
export type Variedade = { nome: string; nota: string | null; citacoes: Citacao[] };

export type PlantaCompleta = PlantaResumo & {
  nomes: string[];
  resumo: string;
  fotos: Foto[];
  campos: Record<string, Campo<unknown>>;
  alertas: Campo<Alerta[]>;
  /** As fontes dos nomes que a Flora não dá; os outros de `nomes` são da Flora. */
  nomes_citacoes?: { nome: string; citacoes: Citacao[] }[];
  variedades?: Variedade[];
};

/** Uma entrada de dados/fontes.json. */
export type Fonte = { id: string; titulo: string; autor: string; ano: number | null; url: string; licenca: string; /** mês em que a fonte foi lida, AAAA-MM */ lida: string | null };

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
  /** De onde vêm os nomes populares que a Flora não dá à espécie. */
  fontes_nomes?: { titulo: string; url: string }[];
  url_flora: string;
  curada: string | null;
  foto: Foto | null;
};

/** Um nome de busca exportado em site/dados/busca/ (o build remonta em lib/blocosBusca.ts): t = texto normalizado, id da espécie,
 *  s = slug da ficha (curada) ou do catálogo, c = 1 se curada, p = 1º nome popular, ci = científico. */
/** `v`: nome da variedade (como na ficha) quando `t` é só apelido dela, ex.: "caju brs 189" → "BRS 189". */
export type EntradaBusca = { t: string; id: number; s: string; c: 0 | 1; p: string; ci: string; n?: string; v?: string };
