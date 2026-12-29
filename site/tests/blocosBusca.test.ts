// A busca inteira com os dados reais, pelos mesmos arquivos que o site publica.
import { describe, expect, it, vi } from 'vitest';
import { gzipSync } from 'node:zlib';
import { publicarBusca } from '../src/lib/blocosBusca';
import { criarBusca, preparar, rotuloTambem, type Resposta } from '../src/lib/busca';
import { lerCatalogo } from '../src/lib/catalogo';
import { BIOMAS } from '../src/lib/biomas';

const pub = publicarBusca();
const json = new Map([...pub].map(([k, v]) => [k, JSON.stringify(v)]));
const gz = (k: string) => gzipSync(json.get(k)!).length;
const carregar = vi.fn(async (k: string) => {
  const t = json.get(k);
  if (!t) throw new Error(`404 ${k}`);
  return JSON.parse(t);
});
const motor = await criarBusca(carregar as <T>(k: string) => Promise<T>);
const buscar = (t: string, bioma?: number): Promise<Resposta> => motor.buscar(t, bioma);
const ci = (r: Resposta, n = 3) => r.itens.slice(0, n).map((x) => x.ci);

describe('o que o dono pediu', () => {
  it('"ipe": quem se chama ipê primeiro, depois as outras com ficha que também são ipê', async () => {
    const r = await buscar('ipe');
    expect(r.itens.slice(0, 8).every((x) => x.c === 1)).toBe(true);
    expect(r.itens.slice(0, 3).every((x) => x.p.startsWith('ipê'))).toBe(true);
    expect(ci(r, 12)).toEqual(expect.arrayContaining(['Handroanthus chrysotrichus', 'Handroanthus serratifolius']));
    expect(r.itens.some((x) => x.ci === 'Paubrasilia echinata')).toBe(false);
  });

  it.each(['ipê roxo', 'roxo ipe', 'IPE-ROXO', '  ipê   roxo ', 'ipes roxos'])('%j: ipê-roxo', async (t) => {
    const r = await buscar(t);
    expect(ci(r, 2).sort()).toEqual(['Handroanthus heptaphyllus', 'Handroanthus impetiginosus']);
    expect(r.aproximado).toBeNull();
  });

  it('"jabuticaba": a jabuticabeira', async () => expect((await buscar('jabuticaba')).itens[0].s).toBe('jabuticabeira'));

  it('"jaboticaba": a jabuticabeira com ficha antes de quem tem o nome escrito assim no catálogo', async () => {
    const r = await buscar('jaboticaba');
    expect(ci(r, 1)).toEqual(['Plinia peruviana']);
    expect(r.aproximado).toBeNull();
  });

  it('"jabutcaba": corrige e diz', async () => {
    const r = await buscar('jabutcaba');
    expect(r.aproximado).toBe('jabuticaba');
    expect(r.itens[0].s).toBe('jabuticabeira');
  });

  it('"pitanga": a pitangueira; o cipó de mesmo nome é marcado', async () => {
    const r = await buscar('pitanga');
    expect(r.itens[0].s).toBe('pitangueira');
    const cipo = r.itens.find((x) => x.s === 'smilax-lutescens')!;
    expect(rotuloTambem(cipo, preparar('pitanga'))).toBe('outra espécie chamada pitanga');
  });

  it('"pequi" e "piqui": o pequizeiro com ficha primeiro', async () => {
    expect(ci(await buscar('pequi'), 1)).toEqual(['Caryocar brasiliense']);
    expect(ci(await buscar('piqui'), 1)).toEqual(['Caryocar brasiliense']);
  });

  it.each(['ora pro nobis', 'ora-pro-nóbis', 'orapronobis', 'ora pro nobs', 'nobis ora pro'])('%j: Pereskia aculeata', async (t) =>
    expect(ci(await buscar(t), 1)).toEqual(['Pereskia aculeata']));

  it('"paineira rosa": é a paineira', async () => {
    const r = await buscar('paineira rosa');
    expect(r.aproximado).toBeNull();
    expect(r.itens[0].c).toBe(1);
    expect(r.itens[0].p).toMatch(/paineira/i);
    expect((await buscar('zzzz qqqq')).itens).toEqual([]);
  });

  it('"mandacaru": o mandacaru do catálogo não fica atrás dos parecidos com ficha', async () => {
    const r = await buscar('mandacaru');
    expect(r.itens[0].ci).toBe('Cereus jamacaru');
    expect(r.itens.slice(1, 3).every((x) => x.c === 1)).toBe(true);
    expect((await buscar('mandacarus')).itens[0].ci).toBe('Cereus jamacaru');
  });

  it('"euterpe": as juçaras e açaís com ficha', async () =>
    expect(ci(await buscar('euterpe')).every((x) => x.startsWith('Euterpe'))).toBe(true));

  it('"handroantus": os Handroanthus, sem precisar de aviso', async () => {
    const r = await buscar('handroantus');
    expect(ci(r, 5).every((x) => x.startsWith('Handroanthus'))).toBe(true);
  });

  it('"tabebuia": sinônimo leva aos Handroanthus, depois dos aceitos', async () => {
    const r = await buscar('tabebuia');
    expect(r.itens[0].ci).toMatch(/^Tabebuia/);
    expect(r.itens.some((x) => x.ci === 'Handroanthus heptaphyllus')).toBe(true);
  });

  it.each(['myrtaceae', 'mirtaceas', 'Myrtáceas', 'myrta', 'myrtac', 'mirtasseas'])('%j: família Myrtaceae', async (t) => {
    const r = await buscar(t);
    expect(r.familia).toBe('Myrtaceae');
    expect(r.itens.length).toBeGreaterThan(1000);
    expect(r.itens.slice(0, 26).every((x) => x.c === 1 && x.f === 'Myrtaceae')).toBe(true);
    expect(r.itens.some((x) => x.c === 0)).toBe(true);
  });

  it.each([
    ['bromelia', 'Bromeliaceae'],
    ['bromélias', 'Bromeliaceae'],
    ['orquidea', 'Orchidaceae'],
    ['orquídeas', 'Orchidaceae'],
  ])('%j: pelo nome e pela família %s, com ficha primeiro', async (t, familia) => {
    const r = await buscar(t);
    expect(r.familia).toBe(familia);
    const curadas = r.itens.filter((x) => x.c);
    expect(r.itens.slice(0, curadas.length)).toEqual(curadas);
    expect(curadas.filter((x) => x.f === familia).length).toBeGreaterThanOrEqual(5);
  });

  it('meio do nome: "fruto", "rio grande", "cereja"', async () => {
    expect((await buscar('cereja')).itens[0].ci).toBe('Eugenia involucrata');
    expect((await buscar('rio grande')).itens.slice(0, 5).map((x) => x.ci)).toContain('Eugenia involucrata');
    expect((await buscar('fruto')).itens[0].c).toBe(1);
    const parte = await buscar('uticab');
    expect(parte.itens[0].s).toBe('jabuticabeira');
  });

  it.each([
    ['jenipapo', 'Genipa americana'],
    ['cajazeira', 'Spondias mombin'],
  ])('a árvore pela fruta e outra grafia, com ficha primeiro: %j', async (t, nome) => expect(ci(await buscar(t), 1)).toEqual([nome]));

  // nenhuma ficha tem "guabiroba" como nome principal; a guabirobeira, a mais conhecida, não pode sumir do topo
  it('"guabiroba": só Campomanesia no topo, com a guabirobeira', async () => {
    const topo = ci(await buscar('guabiroba'), 3);
    expect(topo.every((x) => x.startsWith('Campomanesia'))).toBe(true);
    expect(topo).toContain('Campomanesia xanthocarpa');
  });

  it.each([
    ['costela de eva', 'Monstera adansonii'],
    ['craveiro', 'Pimenta pseudocaryophyllus'],
    ['fruta de ema', 'Couepia grandiflora'],
    ['guembe', 'Thaumatophyllum bipinnatifidum'],
  ])('nome novo ou antigo da ficha: %j', async (t, nome) => expect(ci(await buscar(t), 3)).toContain(nome));

  it('"pequi" não vira "pequeno"', async () =>
    expect((await buscar('pequi')).itens.some((x) => x.nome?.n.includes('pequeno'))).toBe(false));

  it('letras repetidas', async () => {
    expect((await buscar('pitanngaa')).itens[0].s).toBe('pitangueira');
  });

  it('erro de digitação numa espécie só do catálogo', async () => {
    const r = await buscar('paepalanthuz');
    expect(r.itens.filter((x) => x.ci.startsWith('Paepalanthus')).length).toBeGreaterThan(5);
  });

  it('nome científico completo sempre vem primeiro', async () => {
    for (const nome of ['Smilax lutescens', 'Cereus jamacaru', 'Euterpe edulis', 'Eugenia cereja'])
      expect(ci(await buscar(nome), 1)).toEqual([nome]);
  });
});

describe('sem falso positivo', () => {
  it.each(['televisao', 'computador', 'asdfgh', 'xyzxyz', 'qqqq', 'bicicleta', '!!!', '%%', '日本'])('%j: nada', async (t) =>
    expect((await buscar(t)).itens.map((x) => x.ci)).toEqual([]));

  it('um caractere não busca nem baixa nada', async () => {
    carregar.mockClear();
    expect((await buscar(' p ')).itens).toEqual([]);
    expect(carregar).not.toHaveBeenCalled();
  });

  it('exato antes de tudo: "caju" é o cajueiro, "caja" não vira caju', async () => {
    expect((await buscar('caju')).itens[0].s).toBe('cajueiro');
    expect((await buscar('caja')).itens.every((x) => x.s !== 'cajueiro')).toBe(true);
  });

  it('"br": bromélias antes das frutas que só casam pela variedade', async () => {
    const r = await buscar('br');
    const variedade = r.itens.findIndex((x) => x.nome?.tipo === 3);
    const bromelia = r.itens.findIndex((x) => x.nome?.n.startsWith('brom'));
    expect(bromelia).toBeGreaterThanOrEqual(0);
    if (variedade >= 0) expect(bromelia).toBeLessThan(variedade);
  });

  it('variedade: "jabuticaba sabara"', async () => {
    const r = await buscar('jabuticaba sabara');
    expect(r.itens[0].s).toBe('jabuticabeira');
    expect(r.itens[0].nome?.v).toBe('sabará');
  });
});

describe('arquivos publicados', () => {
  it('toda espécie do catálogo é achada pelo nome científico inteiro', async () => {
    let n = 0;
    for (const e of lerCatalogo()) {
      if (n++ % 97) continue;
      const r = await buscar(e.cientifico);
      expect(r.itens[0]?.ci, e.cientifico).toBe(e.cientifico);
      expect(r.itens[0].s).toBe(e.curada ?? e.slug);
      expect(r.itens[0].f).toBe(e.familia);
    }
  });

  it('nenhuma chave passa do limite, e a primeira busca é leve', () => {
    // busca/curadas abre a busca; os nomes científicos antigos das fichas vêm à parte, só quando alguém busca
    const teto: Record<string, number> = { 'busca/nomes': 110_000, 'busca/curadas': 60_000, 'busca/sinonimos': 90_000 };
    for (const k of json.keys()) expect(gz(k), k).toBeLessThan(teto[k] ?? (k.startsWith('familia/') ? 60_000 : 30_000));
  });

  it('não multiplica os arquivos do site', () => expect(json.size).toBeLessThan(1400));

  it('filtro de bioma: só espécies do bioma, e o termo curto ainda traz 30', async () => {
    for (const [i] of BIOMAS.entries()) {
      const r = await buscar('ca', i);
      expect(r.itens.every((x) => x.b & (1 << i))).toBe(true);
      expect(r.itens.length).toBeGreaterThanOrEqual(30);
    }
  });
});

describe('rede', () => {
  it('sem o bloco do catálogo, as curadas continuam e a falha aparece', async () => {
    const m = await criarBusca((async (k: string) => {
      if (k !== 'busca/curadas') throw new Error('sem rede');
      return JSON.parse(json.get(k)!);
    }) as <T>(k: string) => Promise<T>);
    const r = await m.buscar('pitanga');
    expect(r.falhou).toBe(true);
    expect(r.itens[0].s).toBe('pitangueira');
  });

  it('sem os nomes antigos, as curadas continuam e a próxima busca tenta de novo', async () => {
    let cai = true;
    const m = await criarBusca((async (k: string) => {
      if (k === 'busca/sinonimos' && cai) throw new Error('sem rede');
      return JSON.parse(json.get(k)!);
    }) as <T>(k: string) => Promise<T>);
    const r = await m.buscar('pitanga');
    expect(r.falhou).toBe(true);
    expect(r.itens[0].s).toBe('pitangueira');
    cai = false;
    expect(ci(await m.buscar('Tabebuia chrysotricha'), 1)).toEqual(['Handroanthus chrysotrichus']);
  });

  it('arquivo de nomes antigos de outra publicação não troca o nome de uma planta com o de outra', async () => {
    const m = await criarBusca((async (k: string) => {
      const d = JSON.parse(json.get(k)!);
      return k === 'busca/curadas' ? { ...d, e: d.e.slice(3) } : d;
    }) as <T>(k: string) => Promise<T>);
    expect(ci(await m.buscar('Tabebuia chrysotricha'), 1)).toEqual(['Handroanthus chrysotrichus']);
  });

  it('a resposta imediata sai só das curadas, sem pedir nada', () => {
    carregar.mockClear();
    const r = motor.imediata('pitanga');
    expect(r.itens[0].s).toBe('pitangueira');
    expect(r.itens.every((x) => x.c === 1)).toBe(true);
    expect(carregar).not.toHaveBeenCalled();
  });
});
