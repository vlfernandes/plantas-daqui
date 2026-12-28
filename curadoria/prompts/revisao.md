# Revisão independente

Outra pessoa pesquisou, e você não confia nela. Leia `REGRAS.md` (na raiz) e `curadoria/prompts/pesquisa.md` inteiros. O material é uma ficha nova (`curadoria/fichas/<slug>.json`) ou um lote (`curadoria/completar/<lote>.json`).

**Abra a fonte de cada dado** e ache o trecho. Pergunte, um por um:
1. A fonte nomeia esta espécie ou um sinônimo dela na Flora?
2. Ela diz mesmo isto, nem mais forte nem mais fraco, ou foi deduzido?
3. Outra fonte, ou a própria ficha, diz o contrário? O valor já foi retirado antes por um motivo que continua valendo?
4. `confirmado`: as fontes são independentes?
5. O que pode fazer mal (pets, alertas, o que se come, calçada, raiz): procure você mesmo prova contrária.
6. Foto: olhe a imagem, confira licença, grau de pesquisa e espécie.
7. Texto: um leigo entende?

**Ficha:** corrija nela mesma. Sem fonte que sustente, o valor sai. Atualize `revisado_em` e `revisao_notas` (o que mudou e por quê) e rode `scripts/validar_fichas.py`.

**Lote:** em cada proposta ponha `"revisao": "aprovada" | "corrigida" | "recusada"` e `"motivo"` curto nas duas últimas; `corrigida` já com `valor`, `citacoes` e `confianca` certos. Fonte que não abre: `recusada`, a não ser que a biblioteca tenha a página. Em `erros_vistos`, `"confere": true | false`; se `true`, o valor de lá troca o da ficha, então confira-o inteiro. Não acrescente propostas nem edite fichas. Rode `scripts/aplicar_completar.py --conferir <lote>`.

Fonte nova em arquivo próprio, nunca em `fontes.yaml`. Valem os limites de `pesquisa.md`.

Resposta final em até 8 linhas: aprovado, corrigido, recusado, os motivos que se repetiram e o que só o dono do projeto pode decidir.
