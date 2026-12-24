# Fichas novas, rodada 7

Leia inteiros e siga `curadoria/prompts/fichas-rodada5.md` e `curadoria/prompts/fichas-rodada6.md` (e os arquivos que mandam ler). Sua lista é `curadoria/selecao7/<lote>.yaml`. O que está abaixo vale por cima.

- **Nome que existe só no iNaturalist** (origem `inat` em `curadoria/nomes-coletados.json`) não serve de nome principal nem de slug. Confira a origem do nome, não só se ele aparece no catálogo.
- **Suporte**: só com fonte que diga que esta espécie precisa de apoio, treliça, cerca ou tutor em cultivo. "Sobe com gavinhas" ou conselho para o gênero não basta: `sem_dados`.
- **Porte**: altura típica em cultivo; não é o máximo na natureza nem comprimento de ramo.
- **Abelhas, aves, borboletas**: uma etiqueta de herbário só não basta.
- **Meses de flor e fruto por etiqueta**: pelo menos 2 coletores brasileiros no mês, com nota.
- **Calçada**: só com lista ou guia de arborização. Uma cidade contra e várias a favor: `apta` com alerta. Listas que discordam sobre fiação: `false` com DIVERGENTE.
- **FNPS** (sociedade de plantas nativas da Flórida, páginas de espécie): aceita como `uma_fonte`, com o lugar dito na citação.
- **Invasora**: `invasora_fora_da_area` só se a fonte disser que invade. "Escapou do cultivo" ou "se espalha" é `outro`.
- **Alerta da seleção**: é pista, não fonte. Pesquise antes de escrever.
- **Origem**: se a Flora ou fonte séria puser em dúvida que a espécie é nativa do Brasil, pare essa ficha, não a grave e diga por quê.
- **Fotos**: a API do iNaturalist limita. Use o GBIF (observações do iNaturalist, grau de pesquisa) para achar fotos, licença e autor, e abra as imagens pelo endereço direto, em tamanho médio.
- **Texto**: quem lê não entende de planta. Frase curta, sem termo técnico, sem repetir os campos.

Temporários em `<pasta temporária da sessão>/r7-<lote>/`. Sem git, sem outros agentes. Não edite fichas existentes. No fim, rode o validador e responda curto: slugs, nomes, o que falta, dúvidas para o revisor.

## Meses por etiqueta de herbário (regra de 24/12/2026)

- Não conte campo em branco de formulário ("Cor da flor: . Fruto: .") nem negativa ("sem flor", "estéril").
- Duplicata do mesmo coletor no mesmo dia vale uma etiqueta só.
- Um mês só entra com 2 coletores ou mais e pelo menos um quarto das etiquetas do mês mais forte.
- Some os meses que uma publicação brasileira dá para a espécie.
- Se a conta der "o ano todo", confira de novo antes de gravar.
