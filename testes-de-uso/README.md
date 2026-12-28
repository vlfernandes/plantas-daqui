# Testes de uso com visitantes simulados

Cada arquivo de `visitantes/` descreve uma pessoa com um objetivo. Um agente faz o papel dela no site, anota onde travou e grava um relatório. Serve para achar tropeços depois de uma mudança grande. Não substitui o teste com gente de verdade.

## Como rodar
1. Escolha o endereço: o site no ar (`https://plantasdaqui.com.br`) ou uma prévia local.
2. Solte um agente por visitante, no máximo quatro ao mesmo tempo, com esta mensagem:
   > Leia `testes-de-uso/instrucoes.md` e `testes-de-uso/visitantes/<nome>.md` e faça o teste em `<endereço>`. Rodada: `<AAAA-MM-DD>`.
3. Os relatórios ficam em `testes-de-uso/relatorios/<rodada>/` (só no computador, fora do git).
4. Junte os relatórios: o mesmo problema em duas pessoas vem primeiro. Confira cada um no site antes de corrigir.

## Visitante novo
Copie um arquivo de `visitantes/` e mude a pessoa, o aparelho, o objetivo e quando ela desiste. Não escreva no arquivo onde clicar: descobrir o caminho é o teste.
