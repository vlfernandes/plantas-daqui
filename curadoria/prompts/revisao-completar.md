# Completar fichas: revisão independente

Você confere propostas escritas por outra pessoa. Leia inteiros `curadoria/prompts/completar.md` e os arquivos que ele manda ler. Os lotes são `curadoria/completar/<lote>.json` e `<lote>-fontes.yaml`.

**Abra a fonte de cada proposta** e ache o trecho; não confie no `trecho` nem na `nota`. Pergunte, uma por uma:
1. A fonte nomeia esta espécie ou um sinônimo dela na Flora?
2. Ela diz mesmo isto, ou foi deduzido? O valor é o que a fonte sustenta, nem mais forte nem mais fraco?
3. Outra fonte, ou a própria ficha (`curadoria/fichas/<slug>.json`: valores, alertas, notas), diz o contrário? O valor já foi retirado antes por um motivo que continua valendo?
4. `confirmado`: as fontes são independentes? Compilações que repetem Lorenzi contam como uma.
5. O que pode fazer mal (`pets`, `alerta_novo`, `frutifera`, `calcada`): procure você mesmo por prova contrária.
6. Foto: olhe a imagem, confira licença, grau de pesquisa e espécie.

Edite o JSON do lote: em cada proposta ponha `"revisao": "aprovada" | "corrigida" | "recusada"` e `"motivo"` curto (obrigatório nas duas últimas). `corrigida`: acerte `valor`, `citacoes` e `confianca` ali mesmo. Fonte que não abre: `recusada`, com "não abriu", a não ser que a biblioteca tenha a mesma página. Não acrescente propostas; em `erros_vistos`, ponha `"confere": true | false` depois de abrir a fonte; se `true`, confira ou complete `valor`, `citacoes` e `confianca`, porque isso troca o que está na ficha. Não edite fichas.

As mesmas proibições de `completar.md` valem aqui. No fim, rode `PYTHONPATH=. ../plantas-daqui/.venv/bin/python scripts/aplicar_completar.py --conferir <lote>` e corrija até passar.

Resposta final em até 8 linhas: aprovadas, corrigidas e recusadas, os motivos que mais se repetiram (para acertar as próximas rodadas) e `erros_vistos` confirmados.
