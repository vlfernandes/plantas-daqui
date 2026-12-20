# Biblioteca base e lista de ameaçadas (20/12/2026)

Arquivos em `curadoria/biblioteca/` (fora do git). Cada PDF tem um `.txt` ao lado, com marcadores `=== página N ===` (número da página do PDF, não a numeração impressa). Fontes registradas em `curadoria/fontes.d/biblioteca-base.yaml`.

## A. Espécies ameaçadas: `curadoria/pesquisa/ameacadas.csv`

**A lista usada não é a Portaria 148/2022, e sim a que a substituiu.** A **Portaria GM/MMA nº 1.783, de 26/10/2026** (DOU de 28/10/2026) põe um novo Anexo na Portaria MMA 443/2014 e, no art. 2º, **revoga a Portaria MMA 148/2022**. A lista oficial em vigor hoje é a de 2026, e foi ela que usei (`fonte_id: mma-portaria-1783-2026`).

- **3.730 espécies** (3.731 linhas contando o cabeçalho): EN 2.162, VU 838, CR 730. Entre as CR, duas estão marcadas como "CR (PE)", possivelmente extintas: *Plinia rogersiana* e *Symplocos rizzinii*. No CSV elas aparecem só como `CR`. Esse detalhe está no .txt do anexo.
- 23 nomes são subespécies ou variedades (ex.: `Caryocar brasiliense subsp. intermedium`) e foram mantidos assim. Atenção: o pequi comum (*C. brasiliense* sem subespécie) **não** está na lista.
- Conferência de algumas espécies: *Euterpe edulis* VU · *Araucaria angustifolia* EN · *Paubrasilia echinata* **CR** (subiu de EN para CR, como noticiado) · *Dicksonia sellowiana* EN · *Dipteryx odorata* VU · *Butia eriospatha* EN · *Butia capitata* VU. A numeração vai de 1 a 3.730 sem falhas nem nomes repetidos.
- **Origem do texto.** As páginas do DOU (in.gov.br) só devolvem uma casca em JavaScript para clientes automáticos. As cópias da ICMBio/cepsul ficam atrás de um desafio Cloudflare, que não tentei contornar. Por isso a tabela foi extraída da reprodução integral do DOU no Atlas Público (atlaspublico.com.br/regulacao/dou/portaria-gm-mma-n-1-783-de-26-de-outubro-de-2026-881635), que aponta para o link oficial. A URL registrada é a do DOU. A transcrição completa (nº, novidade `*`, família, espécie, categoria) está em `biblioteca/mma-portaria-1783-2026.txt`. **Pendência:** quando houver acesso manual ao DOU, conferir umas 10 linhas contra o original.
- Também baixei, mas não usei: a Portaria 443/2014 (cópia na FAOLEX) e as Portarias 1.667/2026 e 1.704/2026, que tratam só de fauna. A Portaria 148/2022 não foi baixada: o link do gov.br/icmbio dá 404 e o do ICMBio está atrás do Cloudflare. Como foi revogada, isso não fez falta.

## B. Baixados

| id | arquivo | págs. | para que serve |
|---|---|---|---|
| plantas-futuro-sul | plantas-futuro-sul.pdf | 936 | Usos, cultivo, propagação e fenologia das nativas prioritárias do Sul (frutíferas, ornamentais, medicinais). **Substituí o PDF antigo**, que tinha só 6 páginas (as preliminares). Ver "Correções sugeridas". |
| plantas-futuro-centro-oeste | plantas-futuro-centro-oeste.pdf | 1162 | 177 espécies do Cerrado e Pantanal: frutíferas (pequi, baru, cagaita), ornamentais, floração e frutificação, propagação |
| plantas-futuro-nordeste | plantas-futuro-nordeste.pdf | 1314 | Caatinga e Mata Atlântica nordestina: pitanga, umbu, mandacaru, ornamentais, fenologia, cultivo |
| plantas-futuro-norte | plantas-futuro-norte.pdf | 1454 | Rega, luz e propagação de frutíferas amazônicas (açaí, cupuaçu, bacuri…), ornamentais e medicinais da Região Norte |
| embrapa-arboreas-v1 | embrapa-arboreas-v1.pdf | 1044 | Fichas de árvores: porte, fenologia (floração e fruto), polinizadores, dispersores (aves), propagação, silvicultura, uso paisagístico |
| embrapa-arboreas-v2 | embrapa-arboreas-v2.pdf | 629 | Idem, vol. 2 (pitangueira, ipê-amarelo-miúdo, sabiá…). Págs. 29 e 31 sem texto (mapas) |
| embrapa-arboreas-v3 | embrapa-arboreas-v3.pdf | 597 | Idem, vol. 3. Págs. 30 a 33 sem texto (mapas) |
| embrapa-arboreas-v5 | embrapa-arboreas-v5.pdf | 637 | Idem, vol. 5. **O id já existia em fontes.yaml como indisponível.** Ver "Correções sugeridas" |
| embrapa-pampa-ornamentais | embrapa-pampa-ornamentais.pdf | 276 | Ornamentais nativas do Pampa: porte, floração, luz, uso em jardim |
| embrapa-pampa-gramineas | embrapa-pampa-gramineas.pdf | 201 | Gramíneas ornamentais nativas do Pampa (capins para jardim) |
| embrapa-ornamentais-caatinga | embrapa-ornamentais-caatinga.pdf | 146 | Ornamentais da Caatinga: flores, frutos, época, uso paisagístico (bilíngue) |
| embrapa-trepadeiras-cerrado | embrapa-trepadeiras-cerrado.pdf | 61 | Trepadeiras ornamentais do Cerrado. **PDF criptografado e com OCR ruim:** o .txt saiu pelo PDFKit e tem muito lixo, então conferir no PDF |
| embrapa-recomposicao-cerrado-2023 | embrapa-recomposicao-cerrado-2023.pdf | 880 | Fichas de centenas de plantas do Cerrado: hábito, porte, luz, crescimento, propagação, fenologia |
| embrapa-plantas-do-pantanal-1994 | embrapa-plantas-do-pantanal-1994.pdf | 319 | Guia ilustrado com 520 espécies do Pantanal: hábito, floração, usos, fauna. OCR razoável |
| uern-caatinga-mudas | uern-caatinga-mudas.pdf | 100 | Propagação e produção de mudas de nativas da Caatinga |
| ufsc-restinga-ornamentais | ufsc-restinga-ornamentais.pdf | 30 | 17 nativas ornamentais de restinga (SC), com fenofases |
| embrapa-arca-noe-frutas-nativas | embrapa-arca-noe-frutas-nativas.pdf | 219 | Frutíferas nativas de todos os biomas: descrição, cultivo, propagação, épocas |
| shanley-frutiferas-amazonia | shanley-frutiferas-amazonia.pdf | 310 | Frutíferas e plantas úteis amazônicas: ecologia, fauna que come os frutos, frutificação, manejo |
| embrapa-frutas-nativas-amazonia | embrapa-frutas-nativas-amazonia.pdf | 2 | Fôlder. **Só imagem**: o .txt sai praticamente vazio, então consultar o PDF |
| mma-guia-abelhas-caatinga | mma-guia-abelhas-caatinga.pdf | 99 | Plantas da Caatinga visitadas por abelhas (incl. sem ferrão), floração, hábito |
| embrapa-plantas-visitadas-meliponinas | embrapa-plantas-visitadas-meliponinas.pdf | 3 | Lista curta de plantas visitadas por abelhas sem ferrão no Pará |
| sp-cidade-amiga-fauna | sp-cidade-amiga-fauna.pdf | 99 | Apêndice "lista das espécies vegetais atrativas à fauna" (aves, abelhas, borboletas) para jardins urbanos |
| mma-portaria-1783-2026 | mma-portaria-1783-2026.txt (sem PDF) | — | Anexo da lista oficial de ameaçadas (ver A) |

Já estavam na biblioteca e são úteis para abelhas: `embrapa-calendario-abelhas` e `embrapa-meliponicultura-cap6`.

## Falhou ou não existe

- **plantas-futuro-sudeste.** Não achei registro de publicação do volume Sudeste: a série prometia cinco volumes, mas só saíram Sul, Centro-Oeste, Nordeste e Norte. Registrado como `indisponivel`.
- **miniguia-aves-cerrado-campo-grande** (Rufford, S3): AccessDenied. **butantan-plantando-passarinhos**: Access Denied (Akamai). Os dois ficaram registrados como `indisponivel`.
- **embrapa-guia-meliponicultura-amazonia** (Embrapa Amazônia Ocidental, 52 espécies): só encontrei notícia, sem PDF. Registrado como `indisponivel`.
- Os volumes completos de Plantas para o Futuro no site do MMA: o do Norte baixou do gov.br. Os links antigos do Sul e do Nordeste no gov.br dão 404 e o antigo.mma.gov.br saiu do ar. O **Nordeste** e o **Sul** vieram do espelho fitoterapiabrasil.com.br ("documentos-oficiais"), um portal que redistribui documentos oficiais. Na Embrapa Alice, os registros desses dois volumes têm só as preliminares (19 e 6 páginas).
- Não encontrei guias específicos do Instituto de Botânica de SP, do INSA (fora o de cactos, que já estava) nem um "Plantas do Pampa" da UFRGS. O Pampa ficou coberto pelos dois volumes "Cores e formas" da Embrapa Clima Temperado.
- Também não achei um guia institucional de plantas para aves por bioma acessível. A cobertura de aves vem do Espécies Arbóreas (dispersores), de Shanley, do apêndice da Prefeitura de SP e do `atlantic-frugivory`, que já existia.

## Correções sugeridas em `curadoria/fontes.yaml`

Não editei esse arquivo: estava fora do escopo da tarefa, e repetir um id com outra URL faz `carregar_fontes` dar erro.

1. **plantas-futuro-sul**: a URL registrada (Alice 906725/6525.pdf) tem só 6 páginas. O PDF completo (936 págs.) veio de `https://fitoterapiabrasil.com.br/sites/default/files/documentos-oficiais/regiao_sul.pdf`. Sugiro trocar a URL.
2. **embrapa-arboreas-v5**: está como `indisponivel`, mas o volume baixou de `https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/305634/2/Especies-Arboreas-Brasileiras-vol-5red.pdf`. Sugiro trocar a URL e tirar o `status`.

## Notas técnicas

- `scripts/pdf_para_texto.py` **quebra** em dois casos: em algumas páginas dos vols. 2 e 3 do Espécies Arbóreas (`LimitReachedError` do pypdf) e no PDF criptografado `embrapa-trepadeiras-cerrado` (precisa do pacote `cryptography`). Os .txt desses arquivos já foram gerados por fora, com tratamento de erro por página e PDFKit, e são mais novos que os PDFs, então o script os pula. Se alguém apagar esses .txt, o script volta a falhar.
- OCR fraco em `embrapa-trepadeiras-cerrado` e parcial em `embrapa-plantas-do-pantanal-1994`. Nesses dois, o grep pode não achar a espécie: abrir o PDF.
