# Programas de mudas

As regras estão em `REGRAS.md`, na parte de onde conseguir mudas. A pesquisa vai em `curadoria/pesquisa/mudas/<arquivo>.json`; quem revisa abre a página oficial de cada programa e grava `curadoria/mudas/<arquivo>.json`:

```json
{"programas": [{
  "publicar": true, "motivo": null,
  "nome": "", "orgao": "", "uf": "MG", "municipio": null,
  "acao": ["doa"],
  "quem": "", "limite": "", "como": "", "documentos": "", "onde": "",
  "aviso": null, "url": "", "conferido_em": "AAAA-MM-DD"
}]}
```
- `acao`: `doa`, `vende`, `troca`, só o que a página diz. `municipio` vazio só quando atende o estado inteiro.
- Os textos são frases curtas, sem ponto final; o que a página não diz fica `null`. Telefone e endereço, só os institucionais.
- `publicar: false` leva o `motivo`. `url`: a página oficial, sem parâmetros de rastreio.

Valem os limites de `pesquisa.md`. Site que recusa acesso: `publicar: false`.
