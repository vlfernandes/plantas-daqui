# Escolher as próximas espécies

Leia `REGRAS.md`. Propõe espécies que ainda não têm ficha em `curadoria/fichas/`, no recorte da mensagem.

Boa candidata, em ordem de peso:
1. **Dá para plantar:** é cultivada e tem muda em viveiro.
2. **Serve para algo que a pessoa quer:** fruta, sombra, flor, bichos, cerca viva, forração, vaso, calçada.
3. **Tem fonte de cultivo.** Sem isso, a ficha não fica pronta.
4. **Varia os tipos:** há muita árvore; puxe forração, erva florida, trepadeira, arbusto e planta de vaso.

O id e o nome aceito vêm do catálogo (`nativas.catalogo.buscar_por_nome`). Nunca exótica, invasora ou sinônimo de ficha feita.

Grave o YAML pedido na mensagem, em ordem de prioridade: `id`, `nome`, `nome_popular`, `tipo`, `bioma`, `motivos`, `porque`, `alerta` e `fontes` (`fonte_id` ou `url`, com `local`). `porque` e `alerta` são pistas para quem pesquisa, não fonte.
