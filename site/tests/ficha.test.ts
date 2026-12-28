import { describe, expect, it } from 'vitest';
import {
  criarNotas,
  explicarCalcada,
  formatarCampo,
  rotuloAlerta,
  textoMeses,
  textoSemFonte,
  tituloFicha,
  variedadesDaFicha,
} from '../src/lib/ficha';
import type { Campo, PlantaCompleta } from '../src/lib/tipos';

const vazio: Campo<unknown> = { valor: null, confianca: 'sem_dados', citacoes: [] };
const campo = (valor: unknown, fontes: number[] = [1], confianca: Campo<unknown>['confianca'] = 'uma_fonte'): Campo<unknown> => ({
  valor,
  confianca,
  citacoes: fontes.map((f) => ({ fonte: f, local: `p. ${f}` })),
});

describe('formatarCampo', () => {
  it('sem_dados vira "sem dados", sem notas', () => {
    for (const nome of ['luz', 'rega', 'porte_m', 'pets', 'abelhas', 'floracao_meses', 'calcada']) {
      const r = formatarCampo(nome, vazio);
      expect(r.texto).toBe('sem dados');
      expect(r.semDados).toBe(true);
      expect(r.notas).toEqual([]);
    }
  });

  it('lista vazia também é "sem dados"', () => {
    expect(formatarCampo('solo', campo([])).semDados).toBe(true);
  });

  it('luz por extenso, unida por "ou"', () => {
    const r = formatarCampo('luz', campo(['sol_pleno', 'meia_sombra']));
    expect(r.texto).toBe('sol pleno ou meia-sombra');
    expect(r.semDados).toBe(false);
    expect(formatarCampo('luz', campo(['sombra'])).texto).toBe('sombra');
  });

  it('pets: tóxica com nota; sem relatos nunca diz "segura"', () => {
    const t = formatarCampo('pets', campo('toxica', [7]));
    expect(t.texto).toBe('tóxica para pets');
    expect(t.notas).toEqual([1]);
    const s = formatarCampo('pets', campo('sem_relatos', [3, 4], 'confirmado'));
    expect(s.texto).toBe('não aparece nas listas de plantas tóxicas consultadas');
    expect(s.confirmado).toBe(false); // estar fora das listas não é confirmação
    const n = formatarCampo('pets', campo('nao_toxica', [3, 4], 'confirmado'));
    expect([n.texto, n.confirmado]).toEqual(['listada como não tóxica para pets', true]);
    expect(s.texto).not.toMatch(/segur/i);
    expect(s.notas).toEqual([1, 2]);
  });

  it('textos dos demais campos', () => {
    expect(formatarCampo('rega', campo('media')).texto).toBe('média, depois que a planta pega');
    // Planta aquática ou de brejo: água sempre, não só até pegar.
    expect(formatarCampo('rega', campo('muita')).texto).toBe('muita, sempre');
    expect(formatarCampo('porte_m', campo(12)).texto).toBe('até 12 m');
    expect(formatarCampo('porte_m', campo(0.5)).texto).toBe('até 0,5 m');
    expect(formatarCampo('crescimento', campo('rapido')).texto).toBe('rápido');
    expect(formatarCampo('vaso_ou_chao', campo('ambos')).texto).toBe('vaso ou chão');
    expect(formatarCampo('vaso_ou_chao', campo('chao')).texto).toBe('chão');
    expect(formatarCampo('poda', campo('drastica')).texto).toBe('tolera poda drástica');
    expect(formatarCampo('poda', campo('leve')).texto).toBe('só poda leve');
    expect(formatarCampo('propagacao', campo(['semente', 'estaquia', 'divisao'])).texto).toBe(
      'semente, estaquia ou divisão',
    );
    expect(formatarCampo('propagacao', campo(['rebrota', 'alporquia'])).texto).toBe('rebrota ou alporquia');
    expect(formatarCampo('propagacao', campo(['divisao_de_touceira'])).texto).toBe('divisão de touceira');
    expect(formatarCampo('solo', campo(['arenoso', 'bem drenado'])).texto).toBe('arenoso, bem drenado');
    expect(formatarCampo('suporte', campo(true)).texto).toBe('precisa de suporte para subir');
    expect(formatarCampo('sob_fiacao', campo(false)).texto).toBe('não plantar sob a rede elétrica');
    expect(formatarCampo('frutifera', campo(true)).texto).toBe('fruto comestível');
    expect(formatarCampo('floracao_meses', campo([8, 9, 10, 11, 12])).texto).toBe('agosto a dezembro');
  });

  it('listas de fauna trazem os itens', () => {
    const r = formatarCampo('aves', campo(['Turdus rufiventris (sabiá-laranjeira)', 'Thraupis sayaca']));
    expect(r.itens).toEqual(['Turdus rufiventris (sabiá-laranjeira)', 'Thraupis sayaca']);
    expect(r.texto).toBe('2 espécies registradas');
    expect(formatarCampo('abelhas', campo(['Apis mellifera'])).texto).toBe('1 espécie registrada');
  });

  it('confirmado só com 2+ fontes independentes (confiança "confirmado")', () => {
    expect(formatarCampo('luz', campo(['sol_pleno'], [1, 2], 'confirmado')).confirmado).toBe(true);
    expect(formatarCampo('luz', campo(['sol_pleno'], [1], 'uma_fonte')).confirmado).toBe(false);
    expect(formatarCampo('luz', vazio).confirmado).toBe(false);
  });
});

describe('notas de fonte', () => {
  it('numeradas na ordem da primeira citação; a mesma fonte reutiliza o número', () => {
    const notas = criarNotas();
    const a = formatarCampo('luz', campo(['sol_pleno'], [99, 244]), notas);
    const b = formatarCampo('rega', campo('media', [484, 99]), notas);
    const c = formatarCampo('pets', campo('sem_relatos', [244]), notas);
    expect(a.notas).toEqual([1, 2]);
    expect(a.primeiras).toEqual([1, 2]);
    expect(b.notas).toEqual([1, 3]); // crescente na chamada
    expect(b.primeiras).toEqual([3]);
    expect(c.notas).toEqual([2]);
    expect(c.primeiras).toEqual([]);
    expect(notas.lista().map((n) => [n.n, n.fonte])).toEqual([
      [1, 99],
      [2, 244],
      [3, 484],
    ]);
  });

  it('os locais de uma mesma fonte ficam juntos sob o número, sem repetir', () => {
    const notas = criarNotas();
    notas.citar([{ fonte: 5, local: 'p. 10' }]);
    notas.citar([
      { fonte: 5, local: 'p. 12' },
      { fonte: 5, local: 'p. 10' },
    ]);
    expect(notas.lista()).toEqual([{ n: 1, fonte: 5, locais: ['p. 10', 'p. 12'] }]);
  });

  it('a mesma fonte duas vezes num campo vira uma nota só', () => {
    const notas = criarNotas();
    const r = notas.citar([
      { fonte: 8, local: 'p. 1' },
      { fonte: 8, local: 'p. 2' },
    ]);
    expect(r.notas).toEqual([1]);
  });
});

describe('meses', () => {
  it('faixas contínuas, inclusive virando o ano', () => {
    expect(textoMeses([8, 9, 10, 11, 12, 1, 2, 3, 4, 5])).toBe('agosto a maio');
    expect(textoMeses([3])).toBe('março');
    expect(textoMeses([1, 2, 6, 7])).toBe('janeiro a fevereiro e junho a julho');
    expect(textoMeses([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])).toBe('o ano todo');
    expect(textoMeses([11, 1])).toBe('janeiro e novembro');
  });
});

const base: PlantaCompleta = {
  id: 1,
  slug: 'x',
  popular: 'pitangueira',
  cientifico: 'Eugenia uniflora',
  tipo: 'arbusto',
  foto: null,
  estados: [],
  biomas: ['Mata Atlântica'],
  luz: null,
  porte_m: 12,
  vaso_ou_chao: null,
  frutifera: null,
  abelhas: false,
  aves: false,
  beija_flor: false,
  outras_aves: false,
  cuidado: [],
  flor: null,
  borboletas: false,
  pets_sem_relatos: false,
  calcada_fio_ok: false,
  calcada_largura_min: 5,
  fauna: 0,
  ameacada: null,
  endemica: false,
  espinhos: false,
  cresce_rapido: false,
  nomes: [],
  resumo: '',
  fotos: [],
  campos: {},
  alertas: { valor: null, confianca: 'sem_dados', citacoes: [] },
};

describe('calçada explicada', () => {
  it('apta: a condição do selo e a fiação, com as notas', () => {
    const p: PlantaCompleta = {
      ...base,
      campos: {
        calcada: campo('apta', [454, 73], 'confirmado'),
        sob_fiacao: campo(false, [454]),
        porte_m: campo(12, [157]),
      },
    };
    const notas = criarNotas();
    const r = explicarCalcada(p, notas);
    expect(r.semDados).toBe(false);
    expect(r.frases.map((f) => f.texto)).toEqual([
      'Pode ir na calçada sem fio, se ela tiver 5 m ou mais de largura.',
      'Não plantar sob a rede elétrica.',
    ]);
    expect(r.frases[0].notas).toEqual([1, 2, 3]);
    expect(r.frases[1].notas).toEqual([1]);
  });

  it('com fio ok', () => {
    const p: PlantaCompleta = {
      ...base,
      calcada_fio_ok: true,
      calcada_largura_min: 1.9,
      campos: { calcada: campo('apta'), porte_m: campo(4), sob_fiacao: campo(true) },
    };
    expect(explicarCalcada(p, criarNotas()).frases.map((f) => f.texto)).toEqual([
      'Pode ir na calçada com fio, se ela tiver 1,90 m ou mais de largura.',
      'Pode ficar sob a rede elétrica.',
    ]);
  });

  it('manual aceita sob a rede, mas o porte passa do limite do site: não diz que pode', () => {
    const p: PlantaCompleta = {
      ...base,
      calcada_fio_ok: false,
      calcada_largura_min: 3,
      campos: { calcada: campo('apta'), porte_m: campo(8), sob_fiacao: campo(true) },
    };
    expect(explicarCalcada(p, criarNotas()).frases).toHaveLength(1);
  });

  it('não recomendada', () => {
    const p: PlantaCompleta = { ...base, calcada_largura_min: null, campos: { calcada: campo('nao_recomendada') } };
    expect(explicarCalcada(p, criarNotas()).frases[0].texto).toBe('Não recomendada para calçada.');
  });

  it('apta sem porte conhecido: não diz em que calçada cabe', () => {
    const p: PlantaCompleta = { ...base, calcada_largura_min: null, campos: { calcada: campo('apta') } };
    const r = explicarCalcada(p, criarNotas());
    expect(r.frases[0].texto).toMatch(/porte adulto está sem dados/);
  });

  it('sem dados', () => {
    const r = explicarCalcada({ ...base, calcada_largura_min: null, campos: { calcada: vazio } }, criarNotas());
    expect(r.semDados).toBe(true);
    expect(r.frases).toEqual([]);
  });

  it('sem a indicação dos manuais, a fiação com fonte ainda aparece', () => {
    const p = { ...base, calcada_largura_min: null, campos: { calcada: vazio, sob_fiacao: campo(false) } };
    const r = explicarCalcada(p, criarNotas());
    expect(r.semDados).toBe(true);
    expect(r.frases.map((f) => f.texto)).toEqual(['Não plantar sob a rede elétrica.']);
  });
});

describe('rótulos', () => {
  it('título da ficha e alertas', () => {
    expect(tituloFicha(base)).toBe('Pitangueira (Eugenia uniflora)');
    // Sem nome popular com fonte, o científico é o nome da ficha: aparece uma vez só.
    expect(tituloFicha({ popular: 'Monstera dubia', cientifico: 'Monstera dubia' })).toBe('Monstera dubia');
    expect(rotuloAlerta('invasora_fora_da_area')).toBe('Invasora fora da área natural');
    expect(rotuloAlerta('espinhos')).toBe('Espinhos');
    expect(rotuloAlerta('qualquer')).toBe('Atenção');
  });
});

describe('textoSemFonte', () => {
  it('junta as seções vazias numa frase só', () => {
    expect(textoSemFonte(['alertas', 'calçada', 'quem ela alimenta'])).toBe(
      'Ainda sem dados com fonte para: alertas, calçada e quem ela alimenta.',
    );
    expect(textoSemFonte(['calçada'])).toBe('Ainda sem dados com fonte para: calçada.');
  });
  it('sem seção vazia: null', () => {
    expect(textoSemFonte([])).toBeNull();
  });
});

describe('variedadesDaFicha', () => {
  const base = { slug: 'x' } as unknown as PlantaCompleta;

  it('sem variedades: lista vazia (a seção não aparece)', () => {
    expect(variedadesDaFicha(base, criarNotas())).toEqual([]);
    expect(variedadesDaFicha({ ...base, variedades: [] }, criarNotas())).toEqual([]);
  });

  it('cada variedade leva nome, nota e as chamadas de fonte, numeradas junto com o resto da ficha', () => {
    const notas = criarNotas();
    notas.citar([{ fonte: 7, local: 'p. 1' }]); // já citada antes na página: mantém o número 1
    const r = variedadesDaFicha(
      {
        ...base,
        variedades: [
          { nome: 'sabará', nota: 'fruta doce', citacoes: [{ fonte: 9, local: 'cap. 2' }, { fonte: 7, local: 'p. 5' }] },
          { nome: 'paulista', nota: null, citacoes: [{ fonte: 9, local: 'cap. 3' }] },
        ],
      },
      notas,
    );
    expect(r.map((v) => [v.nome, v.nota])).toEqual([['sabará', 'fruta doce'], ['paulista', null]]);
    expect(r[0].notas).toEqual([1, 2]);
    expect(r[0].primeiras).toEqual([2]);
    expect(r[1].notas).toEqual([2]);
    expect(notas.lista().find((n) => n.fonte === 9)?.locais).toEqual(['cap. 2', 'cap. 3']);
  });
});
