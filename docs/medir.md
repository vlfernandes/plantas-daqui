# Visitas e buscas

Dois serviços mostram como o site está indo. Cada um responde uma coisa, e eles se completam.

| Serviço | O que responde | Onde |
|---|---|---|
| Google Search Console | O que as pessoas procuram no Google, em que posição o site aparece, quantas clicam e quais páginas o Google leu | [search.google.com/search-console](https://search.google.com/search-console), propriedade do domínio |
| GoatCounter | Quais páginas são abertas, quantas vezes e de que site a pessoa veio | [plantasdaqui.goatcounter.com](https://plantasdaqui.goatcounter.com) |

Só o dono tem a senha. Quem ajuda olha com ele já conectado, sem mudar nada. **Os números não vão para o repositório**, que é público.

## O que o contador recebe
- O caminho da página, como `/planta/pitangueira/`, e o site de onde a pessoa veio.
- **Não recebe** o que vem depois de `?` no endereço, onde ficam a cidade, a busca e os filtros. Por isso ele não diz o que as pessoas procuram dentro do site.
- Não usa cookie nem script de fora: é uma imagem de um ponto. O código está em `site/src/components/Contador.astro` e `site/src/lib/visita.ts`.
- Conta também quando a pessoa troca de página sem recarregar. Não conta robô de teste nem a montagem local.

**Ligar e desligar:** a variável `PUBLIC_CONTADOR` do repositório, no GitHub, guarda o endereço. Vazia, o contador some na publicação seguinte, junto com a frase sobre ele em Como funciona.

## Quando olhar os dois juntos
Uma vez por mês, e um mês depois de mudança grande.

1. **Muita procura e pouco clique** no Search Console: o título ou a descrição daquela página não responde à pergunta.
2. **Procura por nome que não temos:** candidata a ficha, a outro nome numa ficha ou a página de nome repetido.
3. **Página muito aberta com campo `sem_dados`:** é onde vale procurar primeiro quando aparecer fonte nova.
4. **Página que ninguém abre pelo site, mas recebe gente do Google:** falta caminho até ela.
5. **Endereço com erro** no Search Console: endereço publicado não muda; ache o que quebrou.

O que sair daí entra na lista de afazeres com o motivo.

## Não quebre
- O registro TXT `google-site-verification`, no DNS do domínio, prova ao Google de quem é o site. Não apague.
- O mapa do site é `https://plantasdaqui.com.br/sitemap-index.xml`, gerado na montagem.
