# Testar, publicar e desfazer

## Preparar
Python 3.12 ou mais novo e Node 24.

```bash
python3 -m venv .venv && .venv/bin/pip install -e ".[dev]"
```
```bash
npm ci --prefix site
```

Os testes e a montagem não precisam da pasta `data/`. Para refazer o catálogo ou exportar, `python scripts/construir_catalogo.py` baixa o que falta.

## Testar

| O quê | Comando |
|---|---|
| Fichas e fontes | `python scripts/validar_fichas.py` |
| Regras e scripts | `python -m pytest -q` |
| Código do site | `npm test` e `npm run check`, em `site/` |
| Montagem | `npm run build` e `npm run verificar`, em `site/`, com `SITE_URL=https://plantasdaqui.com.br BASE_PATH=/` |
| Uso real em tela de celular | `npm run uso`, em `site/`, depois da montagem (usa o Google Chrome instalado) |

## Mudou alguma ficha?
Nesta ordem: `scripts/construir_catalogo.py`, `scripts/exportar_site.py`, `node scripts/fotos_nossas.mjs`, `node scripts/medir_fotos.mjs`. Depois, os testes.

## Publicar
1. Só com o "pode publicar" do dono.
2. Mande a mudança para um ramo e abra um pedido (PR) para `main`. O GitHub roda todas as checagens.
3. Com tudo verde, junte o pedido. `.github/workflows/site.yml` testa de novo e publica em alguns minutos. **Se algo falhar, o site antigo continua no ar.**
4. Abra o site e confira o que mudou.

## Desfazer
**Mais rápido, sem mexer no código:** no GitHub, em Actions, "Publicar site", abra a última publicação que estava boa e clique em "Re-run all jobs". Ela volta ao ar em alguns minutos. Isso funciona por cerca de um mês depois da execução; passado isso, use o jeito abaixo.

**Definitivo:** desfaça a mudança com `git revert <commit>`, por um pedido, como em Publicar. Sem isso, a próxima publicação traz o problema de volta.

## Avisos automáticos
- **Fontes:** toda segunda, `.github/workflows/vigia.yml` confere se uma fonte principal mudou e abre um aviso em Issues. O que fazer com ele está em `curadoria/README.md`.
- **Segurança:** o GitHub avisa de falhas nos pacotes. Uma vez por mês, o Dependabot abre um pedido com as atualizações pequenas.
