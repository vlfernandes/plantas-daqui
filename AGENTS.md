# Plantas Daqui: guia para quem mexe no projeto

Este projeto é feito com IA. Leia isto antes de qualquer mudança. Site: https://plantasdaqui.com.br, estático, em Astro; os dados saem de fichas em JSON por scripts em Python.

## Onde está cada coisa (um lugar só para cada assunto)

| Assunto | Lugar |
|---|---|
| Regras de conteúdo: fontes, pets, calçada, raiz, cultivo, nomes, fotos, texto | [REGRAS.md](REGRAS.md) |
| Dados das plantas | `curadoria/fichas/*.json` |
| Fontes | `curadoria/fontes.yaml` e `curadoria/fontes.d/` |
| Até onde cada fonte foi lida e a fila das próximas fichas | [curadoria/fontes-lidas.md](curadoria/fontes-lidas.md) |
| Formato da ficha e regra da calçada em código | `nativas/ficha.py` |
| Como pesquisar, revisar e aplicar um lote | [curadoria/README.md](curadoria/README.md) e `curadoria/prompts/` |
| Escrever ou revisar qualquer texto do site | [.claude/skills/textos/SKILL.md](.claude/skills/textos/SKILL.md) |
| Testar, publicar e desfazer | [docs/publicar.md](docs/publicar.md) |
| Visitas (GoatCounter) e buscas (Search Console) | [docs/medir.md](docs/medir.md) |
| Para quem é o site e o que ele faz | [PRODUCT.md](PRODUCT.md) |
| Cores, letras e componentes | [DESIGN.md](DESIGN.md) |

`docs/` com data no nome, `docs/superpowers/`, relatórios e `curadoria/lotes/` são história: não valem como regra.

## Não quebre
1. **Regra só em `REGRAS.md`.** Se algo mudou, troque lá. Não crie outro arquivo de regras nem repita uma regra em prompt.
2. **`site/dados/` é gerado.** Corrija a ficha em `curadoria/fichas/` e exporte de novo.
3. **Dado sem fonte não entra.** Na dúvida, `sem_dados`.
4. **Nunca escreva que uma planta é segura para bichos.**
5. **Endereço publicado não muda.**
6. **Publicar só com o "pode publicar" do dono**, a cada vez. Ir para `main` é publicar.
7. O repositório é público: nada pessoal, nenhuma senha, nenhum texto ou transcrição de terceiros.
8. Commits em português, sem linha de coautoria.
9. Quem pesquisa não revisa o próprio trabalho.

## Antes de dizer que está pronto
Rode as checagens de [docs/publicar.md](docs/publicar.md). As mesmas rodam no GitHub e travam a publicação.
