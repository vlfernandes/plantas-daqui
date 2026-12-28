# Plantas Daqui

Um site gratuito para descobrir plantas nativas do Brasil que combinam com o lugar onde você mora: **[plantasdaqui.com.br](https://plantasdaqui.com.br)**

Você diz o CEP ou a cidade, e o site mostra o bioma e as plantas nativas de lá, com foto, luz, rega, tamanho, bichos que elas alimentam e cuidados. Dá também para ver que árvore cabe na sua calçada, achar uma nativa no lugar de uma planta de fora e saber onde conseguir mudas.

## De onde vêm os dados

Cada dado tem fonte, e a ficha mostra qual: Flora e Funga do Brasil, Embrapa, universidades, manuais de arborização das prefeituras, listas da ASPCA e do Manual Veterinário MSD. Quando nenhuma fonte diz, o site escreve que não sabe. As regras estão em [REGRAS.md](REGRAS.md).

O site não pede cadastro. Os favoritos ficam só no seu aparelho.

## Achou um erro?

Abra uma [issue](https://github.com/vlfernandes/plantas-daqui/issues) com o nome da planta e, se puder, a fonte certa.

## Como funciona

- `curadoria/`: as fichas das plantas, as fontes e o jeito de pesquisar
- `nativas/` e `scripts/`: o Python que confere as fichas e gera os dados do site
- `site/`: o site, em [Astro](https://astro.build), sem servidor

```bash
npm ci --prefix site
```
```bash
npm run dev --prefix site
```

Para testar e publicar: [docs/publicar.md](docs/publicar.md). Para mudar algo, com ou sem IA, comece por [AGENTS.md](AGENTS.md).

## Licença

Código sob MIT; fichas e textos sob Creative Commons BY-SA 4.0; cada foto com a licença de quem fotografou. Detalhes em [LICENCA-CONTEUDO.md](LICENCA-CONTEUDO.md).
