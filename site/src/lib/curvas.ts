// Curvas de nível do fundo: um relevo inventado (soma de morros gaussianos, semente fixa)
// cortado em níveis por marching squares. Roda só no build; a saída é texto de <path>.

export type Curvas = { largura: number; altura: number; finas: string; mestras: string };

type Opcoes = {
  largura?: number;
  altura?: number;
  passo?: number;
  niveis?: number;
  mestraACada?: number;
  semente?: number;
  morros?: number;
  minimo?: number;
};

function aleatorio(semente: number): () => number {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Ponto = [number, number];

export function gerarCurvas(op: Opcoes = {}): Curvas {
  const largura = op.largura ?? 1600;
  const altura = op.altura ?? 1000;
  const passo = op.passo ?? 25;
  const niveis = op.niveis ?? 13;
  const mestraACada = op.mestraACada ?? 5;
  const minimo = op.minimo ?? 16;
  const rnd = aleatorio(op.semente ?? 20261221);

  const morros = Array.from({ length: op.morros ?? 16 }, () => ({
    x: rnd() * largura,
    y: rnd() * altura,
    s: 70 + rnd() * 160,
    a: (rnd() < 0.8 ? 1 : -0.8) * (0.7 + 0.5 * rnd()),
  }));
  const relevo = (x: number, y: number) => {
    let v = 0.25 * Math.sin(x / 260 + y / 410) + 0.15 * Math.cos(y / 230 - x / 520);
    for (const m of morros) {
      const dx = x - m.x;
      const dy = y - m.y;
      v += m.a * Math.exp(-(dx * dx + dy * dy) / (2 * m.s * m.s));
    }
    return v;
  };

  const nx = Math.ceil(largura / passo);
  const ny = Math.ceil(altura / passo);
  const v: number[][] = [];
  for (let j = 0; j <= ny; j++) {
    const linha: number[] = [];
    for (let i = 0; i <= nx; i++) {
      linha.push(relevo(i * passo, j * passo));
    }
    v.push(linha);
  }

  const ordenados = v.flat().sort((a, b) => a - b);
  const finas: string[] = [];
  const mestras: string[] = [];
  for (let k = 1; k <= niveis; k++) {
    // níveis por quantil: as linhas se espalham pela folha em vez de se amontoar no morro mais alto
    const nivel = ordenados[Math.floor((ordenados.length * k) / (niveis + 1))];
    const d = isolinhas(v, nx, ny, passo, nivel).map((l) => caminho(l, minimo)).join('');
    (k % mestraACada === 0 ? mestras : finas).push(d);
  }
  return { largura, altura, finas: finas.join(''), mestras: mestras.join('') };
}

/** Marching squares; os nós são as arestas da grade, então segmentos vizinhos se ligam sem tolerância. */
function isolinhas(v: number[][], nx: number, ny: number, passo: number, nivel: number): Ponto[][] {
  const pos = new Map<string, Ponto>();
  const viz = new Map<string, string[]>();
  const corte = (a: number, b: number) => (nivel - a) / (b - a);
  const no = (tipo: 'h' | 'v', i: number, j: number): string => {
    const id = `${tipo}${i},${j}`;
    if (!pos.has(id)) {
      pos.set(
        id,
        tipo === 'h'
          ? [(i + corte(v[j][i], v[j][i + 1])) * passo, j * passo]
          : [i * passo, (j + corte(v[j][i], v[j + 1][i])) * passo],
      );
    }
    return id;
  };
  const ligar = (a: string, b: string) => {
    viz.set(a, [...(viz.get(a) ?? []), b]);
    viz.set(b, [...(viz.get(b) ?? []), a]);
  };

  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const tl = v[j][i];
      const tr = v[j][i + 1];
      const br = v[j + 1][i + 1];
      const bl = v[j + 1][i];
      const caso = (tl > nivel ? 8 : 0) | (tr > nivel ? 4 : 0) | (br > nivel ? 2 : 0) | (bl > nivel ? 1 : 0);
      if (caso === 0 || caso === 15) continue;
      const topo = () => no('h', i, j);
      const base = () => no('h', i, j + 1);
      const esq = () => no('v', i, j);
      const dir = () => no('v', i + 1, j);
      const centroAlto = (tl + tr + br + bl) / 4 > nivel;
      switch (caso) {
        case 1: case 14: ligar(esq(), base()); break;
        case 2: case 13: ligar(base(), dir()); break;
        case 3: case 12: ligar(esq(), dir()); break;
        case 4: case 11: ligar(topo(), dir()); break;
        case 6: case 9: ligar(topo(), base()); break;
        case 7: case 8: ligar(esq(), topo()); break;
        case 5:
          if (centroAlto) { ligar(esq(), topo()); ligar(base(), dir()); }
          else { ligar(esq(), base()); ligar(topo(), dir()); }
          break;
        case 10:
          if (centroAlto) { ligar(esq(), base()); ligar(topo(), dir()); }
          else { ligar(esq(), topo()); ligar(base(), dir()); }
          break;
      }
    }
  }

  const visto = new Set<string>();
  const linhas: Ponto[][] = [];
  const andar = (inicio: string) => {
    const ids = [inicio];
    visto.add(inicio);
    let atual = inicio;
    for (;;) {
      const prox = (viz.get(atual) ?? []).find((n) => !visto.has(n));
      if (!prox) break;
      visto.add(prox);
      ids.push(prox);
      atual = prox;
    }
    const fechada = ids.length > 2 && (viz.get(atual) ?? []).includes(inicio);
    const pts = ids.map((id) => pos.get(id)!);
    if (fechada) pts.push(pts[0]);
    linhas.push(pts);
  };
  for (const [id, n] of viz) if (n.length === 1 && !visto.has(id)) andar(id); // abertas (tocam a borda)
  for (const id of viz.keys()) if (!visto.has(id)) andar(id); // fechadas
  return linhas;
}

const r = (n: number) => Math.round(n);

/** Suaviza com quadráticas pelos pontos médios e descarta pontos muito próximos. */
function caminho(pts: Ponto[], minimo: number): string {
  const p: Ponto[] = [];
  for (const q of pts) {
    const u = p[p.length - 1];
    if (!u || Math.hypot(q[0] - u[0], q[1] - u[1]) >= minimo) p.push(q);
  }
  const fim = pts[pts.length - 1];
  const fechada = pts.length > 2 && fim[0] === pts[0][0] && fim[1] === pts[0][1];
  if (p.length < 3) return '';
  if (fechada) {
    if (p[p.length - 1] === pts[0] || Math.hypot(p[p.length - 1][0] - p[0][0], p[p.length - 1][1] - p[0][1]) < minimo) p.pop();
    const m = (a: Ponto, b: Ponto): Ponto => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const ini = m(p[p.length - 1], p[0]);
    let d = `M${r(ini[0])} ${r(ini[1])}`;
    for (let i = 0; i < p.length; i++) {
      const c = p[i];
      const e = m(c, p[(i + 1) % p.length]);
      d += `Q${r(c[0])} ${r(c[1])} ${r(e[0])} ${r(e[1])}`;
    }
    return d + 'Z';
  }
  if (p[p.length - 1] !== fim) p.push(fim);
  let d = `M${r(p[0][0])} ${r(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++) {
    const e: Ponto = [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2];
    d += `Q${r(p[i][0])} ${r(p[i][1])} ${r(e[0])} ${r(e[1])}`;
  }
  return d + `L${r(fim[0])} ${r(fim[1])}`;
}
