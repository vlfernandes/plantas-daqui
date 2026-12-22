import type { Municipio } from './tipos';

/** Município de centroide mais próximo (equiretangular, longitude × cos(latitude)). Tudo no aparelho. */
export function municipioMaisProximo(lat: number, lon: number, municipios: readonly Municipio[]): Municipio {
  if (municipios.length === 0) throw new Error('lista de municípios vazia');
  const k = Math.cos((lat * Math.PI) / 180);
  let melhor = municipios[0];
  let menor = Infinity;
  for (const m of municipios) {
    const dy = m.lat - lat;
    const dx = (m.lon - lon) * k;
    const d = dx * dx + dy * dy;
    if (d < menor || (d === menor && m.g < melhor.g)) {
      menor = d;
      melhor = m;
    }
  }
  return melhor;
}

/** Latitude e longitude são números finitos dentro da faixa (o GPS às vezes devolve lixo). */
export function coordenadasValidas(lat: unknown, lon: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180
  );
}
