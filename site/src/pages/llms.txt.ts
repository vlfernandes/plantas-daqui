// Resumo do site para ferramentas de IA (formato llmstxt.org). A Busca do Google não usa este arquivo;
// é uma convenção aberta, barata de manter porque os números saem dos dados.
import curadas from '../../dados/curadas.json';
import indice from '../../dados/catalogo/indice.json';
import { absoluta } from '../lib/seo';
import { url } from '../lib/rotas';

export function GET() {
  const link = (caminho: string) => absoluta(caminho) ?? url(caminho);
  const total = Object.keys(indice).length.toLocaleString('pt-BR');
  const texto = `# Plantas Daqui

> Site gratuito, em português, sobre plantas nativas do Brasil para o quintal, a varanda e a calçada, a partir do bioma onde a pessoa mora.

São ${curadas.length} fichas de cultivo, em que cada dado de cuidado, fauna e segurança cita a fonte, e um catálogo com ${total} espécies nativas segundo a Flora e Funga do Brasil.

Ao citar:

- "Sem relatos de toxicidade nas fontes" não é garantia: quer dizer só que a planta não aparece como tóxica nas listas consultadas.
- "Sem dados" quer dizer que não achamos fonte, não que a resposta seja "não".
- As fotos são do iNaturalist e têm licença própria (CC0, CC BY ou CC BY-SA), com o crédito ao lado de cada uma.

## Páginas

- [Explorar](${link('explorar/')}): todas as plantas com ficha
- [Buscar](${link('busca/')}): busca por nome popular ou científico
- [Árvore para a minha calçada](${link('arvore-na-calcada/')}): nativas que cabem na calçada, pela cidade, pela largura e pelo fio
- [Troque esta por uma nativa](${link('troque-por-nativa/')}): plantas de fora comuns no Brasil e as nativas que fazem o mesmo papel
- [Onde conseguir mudas](${link('mudas/')}): programas públicos que doam ou vendem mudas e sementes, por estado
- [Poda de árvore](${link('poda/')}): quem pode podar na calçada e no quintal, o corte certo e o que a poda drástica faz
- [Como funciona e fontes](${link('sobre/')}): regras de pets e calçada e a lista de fontes
`;
  return new Response(texto, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
