# Pesquisa — site de plantas nativas para jardim (19/12/2026)

## 1. Concorrentes e referências

**Brasil — nada faz "CEP → nativas para o meu jardim, com cuidados e fauna".**

| Quem | O que faz | Relação com a ideia |
|---|---|---|
| [O que plantar](https://www.oqueplantar.org.br) (CRIA + Nativas Brasil + Redário, patrocínio Itaú, lançado 02/12/2026) | Clica no mapa → espécies nativas indicadas, zona de sementes, clima futuro (2060/2100), viveiros e coletores próximos. ~1.935 espécies, dados abertos (CC). | Mais próximo. Foco em **restauração/árvores**, sem ficha de cultivo de jardim. Possível fonte de dados e parceiro. |
| [InfoA.B.E.L.H.A. – Abelhas-Plantas](https://abelha.org.br/en/info-abelha-2) | Base de interações abelha × planta para pesquisadores | Fonte para o selo de abelhas (status/licença a verificar) |
| PDFs: [Embrapa – calendário de plantas p/ abelhas sem ferrão](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1117446/1/Calendario-de-plantas-para-abelhas-sem-ferrao-2019.pdf), [IMA-SC – nativas de potencial paisagístico](https://ima.sc.gov.br/index.php/biodiversidade/educacao-ambiental/arquivos-ed-ambiental/outros-materiais/4012-1-guia-digital-especies-nativas-de-potencial-paisagistico/file), [Prefeitura SP – arbustivas ornamentais](https://www.prefeitura.sp.gov.br/cidade/secretarias/upload/meio_ambiente/Catálogo%20das%20Espécies%20Ornamentais%20Arbustivas.pdf) | Bons catálogos, mas soltos e sem busca | Fontes de conteúdo |
| PlantNet e afins | Identificam planta por foto | Não recomendam nada |
| ChatGPT | O que o público já usa ("achei mais fácil pedir pro ChatGPT") | Concorrente real; erra com confiança ([exemplo iNat](https://forum.inaturalist.org/t/chatgpt-and-alaskas-native-palms/51604)). Diferencial: **fonte citada por espécie** |

Mercado: ~70% das espécies usadas por paisagistas do DF são exóticas ([TCC UnB](https://www.bdm.unb.br/bitstream/10483/16452/1/2016_NataliaLoboTurchetti_tcc.pdf)); viveiros oferecem poucas nativas → **risco para afiliados** (pouco estoque à venda).

**Lá fora — o modelo já existe e funciona:**
- [NWF Native Plant Finder](https://nativeplantfinder.nwf.org/About): CEP → plantas do condado, **ranqueadas por quantas espécies de lagarta/borboleta sustentam**. Monetiza vendendo mudas.
- [Keystone plants / Homegrown National Park](https://homegrownnationalpark.org/keystone-plant-guides): lista curta das plantas-chave por ecorregião + kits regionais à venda.
- [Audubon Plants for Birds](https://www.audubon.org/native-plants): CEP → plantas + quais aves atraem + onde comprar perto.
- Calscape (Califórnia): endereço → nativas com filtros de sol/água + viveiros + listas salvas.

Padrão a copiar: **localização → região → ranking por fauna sustentada → ficha → onde comprar.**

## 2. Base de dados (o esqueleto)

- **Flora e Funga do Brasil (JBRJ)** — [download DwC-A](https://ipt.jbrj.gov.br/jbrj/resource?r=lista_especies_flora_brasil), CC-BY 4.0 no IPT (há indício de NC na cópia do GBIF — **confirmar**), semanal.
  - 42.699 vasculares aceitas; **35.296 nativas** (20.317 endêmicas); ~8.360 com forma de vida "Árvore".
  - Nativas por bioma: Mata Atlântica 16.138 · Amazônia 12.570 · Cerrado 12.466 · Caatinga 4.877 · Pampa 2.726 · Pantanal 1.529.
  - Tem: nativa/exótica, bioma, estado, forma de vida, nomes populares (só ~4.400 nativas têm nome popular). Não tem município.
  - Já marca a espatódia como exótica.
- **IBGE + ViaCEP**: [ViaCEP](https://viacep.com.br/ws/01001000/json/) dá o código IBGE → [tabela município × bioma](https://geoftp.ibge.gov.br/informacoes_ambientais/estudos_ambientais/biomas/documentos/). Caminho CEP → bioma: **resolvido**.
- **speciesLink** ([termos](https://specieslink.net/data_sharing_terms/v1)): ocorrência por município, texto CC-BY, imagens CC-BY-SA. Serve para refinar "ocorre perto de você".
- **GBIF**: idem, filtrar datasets CC-BY-NC.
- **Fotos (ponto fraco)**: iNaturalist tem nome em pt-BR e muita foto, mas licença por foto — muitas NC/ND, inúteis num site com afiliado. Filtrar CC0/CC-BY/CC-BY-SA; complementar com Wikimedia Commons e fotos próprias/da comunidade.
- **Ameaçadas**: Portaria MMA (lista oficial) / CNCFlora. **Invasoras**: Instituto Hórus (~210 plantas). SC proíbe plantio de espatódia (Lei 17.694/2019).

## 3. Cultivo, abelhas, aves, pets (o diferencial — e o trabalho)

Não existe base pronta que junte isso por espécie.

- **Cultivo**
  - [Embrapa – Espécies Arbóreas Brasileiras](https://revistacultivar.com.br/noticias/colecao-de-livros-%22especies-arboreas-brasileiras%22-esta-disponivel-para-download-gratuito) (P.E.R. Carvalho): **340 árvores, grátis**, com solo, sementes, produção de mudas, crescimento. Melhor fonte; em PDF (exige extração).
  - Lorenzi (Árvores Brasileiras, Plantas para jardim): referência máxima, mas comercial — usar **fatos citados**, nunca texto/fotos. Não linkar PDFs piratas.
  - [Plantas para o Futuro – Sul](https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/906725/1/6525.pdf) (MMA) e demais regiões.
  - Germinação: [RAS/MAPA quadro de florestais](https://wikisda.agricultura.gov.br/ras_2024/quadro_14.1_germinacao_florestais_rev._1_16.05.2025.pdf), [guia de 100 nativas – ICMBio](https://ava.icmbio.gov.br/pluginfile.php/4592/mod_data/content/16525/Guia%20germina%C3%A7%C3%A3o%20100%20esp%C3%A9cies%20nativas.pdf), [guia de mudas Embrapa](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1157385/1/Guia-de-mudas-Livro-Cpact.pdf).
  - Calçada: manuais de arborização urbana (SP, Cemig, Curitiba; [coletânea PodaLab/USP](https://sites.usp.br/podalab/)).
- **Abelhas**: [GloBI](http://www.globalbioticinteractions.org/data) (CSV), REBIPP, A.B.E.L.H.A., listas Embrapa ([500 perguntas – pasto](https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/1164447/1/Meliponicultura500Perguntas500RespostasCap6.pdf)). Néctar/pólen/resina por espécie quase não existe estruturado.
- **Aves**: **ATLANTIC-FRUGIVORY** (Bello et al. 2017) — 8.320 interações, 788 plantas, 331 vertebrados, CSV ([atlanticr](https://mauriciovancine.github.io/atlanticr/reference/atlantic_frugivory.html)). Só Mata Atlântica.
- **Pets**: nada brasileiro estruturado. ASPCA (EUA), [Manual MSD Vet](https://www.msdvetmanual.com/pt/toxicology/plantas-venenosas/plantas-dom%C3%A9sticas-e-ornamentais-t%C3%B3xicas-para-animais), apostila UFG. Regra: sem fonte = **"sem dados"**, nunca "não tóxica".

## 4. Legal / ética

- Quem vende mudas/sementes precisa de **RENASEM** (Lei 10.711/2003). Sugestão: só linkar fornecedores com RENASEM; desconfiar de muda arrancada da natureza; cuidado com espécies ameaçadas.
- Direito autoral (Lei 9.610/98): fatos e informações são livres (art. 8º); textos, fotos e a seleção/organização de bases são protegidos. Extrair fatos e **citar a fonte em cada ficha**.

## 5. Insights dos comentários do vídeo

- Pedem combinações prontas por cidade/situação ("varanda em SP", "jardim em Floripa").
- Usam ChatGPT por ser mais fácil → precisa ser tão fácil quanto e mais confiável.
- Casos de uso: parede/sub-bosque de folhagem, calçada, plantas espontâneas, sementes de "sementeiras".
- Quem já plantou algumas quer "o que mais plantar".
