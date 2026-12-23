// Aberto a todos os robôs, inclusive os de IA. Os buscadores só leem o robots.txt da raiz do domínio.
import { absoluta } from '../lib/seo';

export function GET() {
  const sitemap = absoluta('sitemap-index.xml');
  const linhas = ['User-agent: *', 'Allow: /', ...(sitemap ? ['', `Sitemap: ${sitemap}`] : [])];
  return new Response(`${linhas.join('\n')}\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
