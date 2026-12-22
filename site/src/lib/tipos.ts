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
  foto: string | null;
};
