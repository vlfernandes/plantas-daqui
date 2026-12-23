// Os quatro selos que se percebem de relance: ameaçada, espinhos, só no Brasil e cresce rápido. Só existe
// selo com dado de fonte; a falta dele não diz nada (nunca "não tem espinhos").
import type { PlantaResumo } from './tipos';

const CATEGORIAS: Record<string, string> = {
  CR: 'Criticamente em perigo',
  EN: 'Em perigo',
  VU: 'Vulnerável',
};

/** Nome por extenso da categoria de ameaça (sigla da Portaria MMA); sigla desconhecida volta como veio. */
export function nomeCategoriaAmeaca(sigla: string): string {
  return CATEGORIAS[sigla] ?? sigla;
}

/** Frase da página: "Ameaçada de extinção — categoria EN (Em perigo)". */
export function textoAmeaca(sigla: string): string {
  const nome = CATEGORIAS[sigla];
  return `Ameaçada de extinção — categoria ${sigla}${nome ? ` (${nome})` : ''}`;
}

/** Selo com texto: id do <symbol> (Selos.astro / SimbolosFicha.astro), texto curto e por extenso. */
export type SeloTexto = { simbolo: string; curto: string; completo: string };

export function seloAmeacada(sigla: string): SeloTexto {
  return {
    simbolo: 'selo-ameacada',
    curto: 'Ameaçada de extinção',
    completo: `Ameaçada de extinção no Brasil (${nomeCategoriaAmeaca(sigla).toLocaleLowerCase('pt-BR')})`,
  };
}
export const SELO_ESPINHOS: SeloTexto = { simbolo: 'selo-espinhos', curto: 'espinhos', completo: 'Espinhos: a ficha diz onde' };
export const SELO_BRASIL: SeloTexto = { simbolo: 'selo-brasil', curto: 'só existe no Brasil', completo: 'Só existe no Brasil' };
export const SELO_RAPIDO: SeloTexto = { simbolo: 'selo-rapido', curto: 'cresce rápido', completo: 'Cresce rápido' };

export type SeloDestaque = SeloTexto & { id: 'ameacada' | 'espinhos' | 'brasil' | 'rapido' };

/** Os que valem para a planta, em ordem de importância. */
export function selosDestaque(p: Pick<PlantaResumo, 'ameacada' | 'endemica' | 'espinhos' | 'cresce_rapido'>): SeloDestaque[] {
  const s: (SeloDestaque | false)[] = [
    p.ameacada !== null && { id: 'ameacada', ...seloAmeacada(p.ameacada) },
    p.espinhos && { id: 'espinhos', ...SELO_ESPINHOS },
    p.endemica && { id: 'brasil', ...SELO_BRASIL },
    p.cresce_rapido && { id: 'rapido', ...SELO_RAPIDO },
  ];
  return s.filter((x): x is SeloDestaque => Boolean(x));
}
