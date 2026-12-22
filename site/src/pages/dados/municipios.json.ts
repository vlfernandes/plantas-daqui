// Cópia de dados/municipios.json no build: o início baixa sob demanda (CEP, cidade, GPS).
import municipios from '../../../dados/municipios.json';

export function GET() {
  return new Response(JSON.stringify(municipios), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
