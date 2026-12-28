// Camadas (filtros) dos resultados. Regra de ouro: "sem dados" (null) nunca passa.
// A calçada não reimplementa a regra dos manuais: usa só o que o exportador pré-calculou com
// nativas/ficha.py::passa_calcada (calcada_fio_ok e calcada_largura_min).
import { LARGURAS, PORTE_MEDIO_M, PORTE_PEQUENO_M, passaCalcada, type Calcada } from './calcada';
import type { PlantaResumo } from './tipos';

export { LARGURA_MIN_CALCADA_M, LARGURAS, passaCalcada, type Calcada } from './calcada';

export type Porte = 'pequeno' | 'medio' | 'grande';

export type Camadas = {
  /** arvore, arbusto, palmeira, trepadeira, erva ou cacto_suculenta. */
  tipo?: string;
  porte?: Porte;
  luz?: string;
  /** true = vai em vaso (vaso ou ambos); false = vai no chão (chão ou ambos). */
  vaso?: boolean;
  frutifera?: boolean;
  abelhas?: boolean;
  /** Beija-flor visita a flor; as outras aves vêm pela flor, pela fruta ou pela semente. */
  beija_flor?: boolean;
  outras_aves?: boolean;
  /** Mês (1–12) em que há flor. */
  flor?: number;
  /** Sem relatos de toxicidade para pets nas fontes consultadas. */
  pets?: boolean;
  rapido?: boolean;
  /** Só existe no Brasil. */
  endemica?: boolean;
  ameacada?: boolean;
  calcada?: Calcada;
};

/** Limites do porte (PORTE_PEQUENO_M, PORTE_MEDIO_M) vêm de calcada.ts, conferidos contra ficha.py. */

export const TIPOS: readonly string[] = ['arvore', 'arbusto', 'palmeira', 'trepadeira', 'erva', 'cacto_suculenta'];
export const PORTES: readonly Porte[] = ['pequeno', 'medio', 'grande'];
export const LUZES: readonly string[] = ['sol_pleno', 'meia_sombra', 'sombra'];

function passaPorte(porte: number | null, faixa: Porte): boolean {
  if (porte === null) return false;
  if (faixa === 'pequeno') return porte <= PORTE_PEQUENO_M;
  if (faixa === 'medio') return porte > PORTE_PEQUENO_M && porte <= PORTE_MEDIO_M;
  return porte > PORTE_MEDIO_M;
}

function passa(p: PlantaResumo, c: Camadas): boolean {
  if (c.tipo && p.tipo !== c.tipo) return false;
  if (c.flor && !(p.flor?.includes(c.flor) ?? false)) return false;
  if (c.porte && !passaPorte(p.porte_m, c.porte)) return false;
  if (c.luz && !(p.luz?.includes(c.luz) ?? false)) return false;
  if (c.vaso !== undefined) {
    const aceita = c.vaso ? ['vaso', 'ambos'] : ['chao', 'ambos'];
    if (p.vaso_ou_chao === null || !aceita.includes(p.vaso_ou_chao)) return false;
  }
  if (c.frutifera && p.frutifera !== true) return false;
  if (c.abelhas && !p.abelhas) return false;
  if (c.beija_flor && !p.beija_flor) return false;
  if (c.outras_aves && !p.outras_aves) return false;
  if (c.pets && !p.pets_sem_relatos) return false;
  if (c.rapido && !p.cresce_rapido) return false;
  if (c.endemica && !p.endemica) return false;
  if (c.ameacada && p.ameacada === null) return false;
  if (c.calcada && !passaCalcada(p, c.calcada)) return false;
  return true;
}

/** Plantas que passam em todas as camadas ligadas (E), na ordem da entrada. */
export function filtrar<T extends PlantaResumo>(plantas: readonly T[], camadas: Camadas): T[] {
  return plantas.filter((p) => passa(p, camadas));
}

/** Quantas passariam ao somar `mais` às camadas atuais (contador ao vivo de cada opção). */
export function contar(plantas: readonly PlantaResumo[], camadas: Camadas, mais: Camadas): number {
  const c = { ...camadas, ...mais };
  let n = 0;
  for (const p of plantas) if (passa(p, c)) n++;
  return n;
}

/** Quantas camadas filtram de fato (booleanas false não contam; vaso false conta: é "no chão"). */
export function camadasLigadas(c: Camadas): number {
  return [
    c.tipo,
    c.flor,
    c.porte,
    c.luz,
    c.vaso !== undefined ? true : undefined,
    c.frutifera || undefined,
    c.abelhas || undefined,
    c.beija_flor || undefined,
    c.outras_aves || undefined,
    c.pets || undefined,
    c.rapido || undefined,
    c.endemica || undefined,
    c.ameacada || undefined,
    c.calcada,
  ].filter((x) => x !== undefined).length;
}

/* ---------- estado na URL: ?f=porte-pequeno,abelhas,fio-nao,largura-3 ---------- */

/** Camadas + as respostas da calçada, que podem estar pela metade (aí não filtram). */
export type EstadoFiltro = { camadas: Camadas; fio?: boolean; largura?: number };

export const BOOLEANAS = ['frutifera', 'abelhas', 'beija_flor', 'outras_aves', 'pets', 'rapido', 'endemica', 'ameacada'] as const;

export function escreverFiltro(e: EstadoFiltro): string {
  const c = e.camadas;
  const fio = c.calcada?.temFio ?? e.fio;
  const largura = c.calcada?.largura ?? e.largura;
  const t: string[] = [];
  if (c.tipo) t.push(`tipo-${c.tipo}`);
  if (c.flor) t.push(`flor-${c.flor}`);
  if (c.porte) t.push(`porte-${c.porte}`);
  if (c.luz) t.push(`luz-${c.luz}`);
  if (c.vaso !== undefined) t.push(c.vaso ? 'vaso' : 'chao');
  for (const k of BOOLEANAS) if (c[k]) t.push(k);
  if (fio !== undefined) t.push(fio ? 'fio-sim' : 'fio-nao');
  if (largura !== undefined) t.push(`largura-${largura}`);
  return t.join(',');
}

export function lerFiltro(f: string | null | undefined): Required<Pick<EstadoFiltro, 'camadas'>> & EstadoFiltro {
  const camadas: Camadas = {};
  let fio: boolean | undefined;
  let largura: number | undefined;
  for (const t of (f ?? '').split(',')) {
    if (t.startsWith('tipo-')) {
      const v = t.slice(5);
      if (TIPOS.includes(v)) camadas.tipo = v;
    } else if (t.startsWith('flor-')) {
      const v = Number(t.slice(5));
      if (Number.isInteger(v) && v >= 1 && v <= 12) camadas.flor = v;
    } else if (t.startsWith('porte-')) {
      const v = t.slice(6) as Porte;
      if (PORTES.includes(v)) camadas.porte = v;
    } else if (t.startsWith('luz-')) {
      const v = t.slice(4);
      if (LUZES.includes(v)) camadas.luz = v;
    } else if (t === 'vaso' || t === 'chao') {
      camadas.vaso = t === 'vaso';
    } else if ((BOOLEANAS as readonly string[]).includes(t)) {
      camadas[t as (typeof BOOLEANAS)[number]] = true;
    } else if (t === 'fio-sim' || t === 'fio-nao') {
      fio = t === 'fio-sim';
    } else if (t.startsWith('largura-')) {
      const v = Number(t.slice(8));
      if (LARGURAS.includes(v)) largura = v;
    }
  }
  if (fio !== undefined && largura !== undefined) camadas.calcada = { temFio: fio, largura };
  return { camadas, fio, largura };
}
