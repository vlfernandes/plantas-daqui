# Curadoria

Cada ficha em `fichas/` é um JSON validado por `nativas/ficha.py`. Todo dado tem fonte (`fontes.yaml`).

Ciclo para uma espécie:

1. Preparar (uma vez): `python scripts/construir_catalogo.py` e `python scripts/pdf_para_texto.py` (os PDFs de `biblioteca/` não vão para o git — baixe-os pelas URLs de `fontes.yaml`).
2. **Extração**: um agente novo recebe `prompts/extracao.md` + espécie → escreve `fichas/<slug>.json`.
3. **Revisão**: outro agente novo, que não viu a extração, recebe `prompts/revisao.md` + a ficha → confere cada dado na fonte e corrige.
4. `python scripts/validar_fichas.py` → precisa sair `ok`.
5. Commit da ficha (e de fontes novas em `fontes.yaml`). Fichas com `DIVERGENTE:` nas notas → o mantenedor dá uma olhada.

## Variedades conhecidas
Campo opcional `variedades` na ficha: `[{nome, nota?, citacoes}]`, cada uma com ao menos uma citação (a validação recusa sem). A ficha do site mostra "Variedades conhecidas" só quando o campo existe. Os nomes entram na busca como apelidos da espécie: de cada variedade saem `"<nome popular principal> <variedade>"` (se a variedade já contém o nome popular, só ela) e a variedade sozinha, e a busca mostra o nome com acento ("achada por “jabuticaba sabará”"). Depois de mexer em variedades, reconstrua o catálogo (`python scripts/construir_catalogo.py`) e exporte de novo para atualizar a busca. Instruções de pesquisa: `prompts/extracao.md` e `prompts/revisao.md`.
