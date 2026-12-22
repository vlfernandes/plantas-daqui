// Projeção equiretangular compartilhada com nativas/geo.py (valores em dados/projecao.json).
export type Projecao = { lon0: number; lat0: number; k: number; lat_ref: number; viewBox: string };

export function projetar(lon: number, lat: number, p: Projecao): [number, number] {
  const c = Math.cos((p.lat_ref * Math.PI) / 180);
  return [(lon - p.lon0) * c * p.k, (p.lat0 - lat) * p.k];
}

/** viewBox "x y w h" quadrado, centrado no município, com meia largura = raioKm (1° de latitude ≈ 111,32 km). */
export function caixaMunicipio(m: { lat: number; lon: number }, p: Projecao, raioKm = 60): string {
  const [x, y] = projetar(m.lon, m.lat, p);
  const meio = (raioKm / 111.32) * p.k;
  return `${x - meio} ${y - meio} ${meio * 2} ${meio * 2}`;
}
