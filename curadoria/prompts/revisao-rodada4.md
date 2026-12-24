# Rodada 4: revisão independente das fichas

Raiz de trabalho: `/Users/vitor/Documents/repos/github.com/vlfernandes/plantas-daqui-fotos`.
Leia `curadoria/prompts/revisao.md` inteiro e siga à risca. Leia também `curadoria/prompts/extracao.md` e `curadoria/prompts/fichas-rodada4.md`, que têm os caminhos do Python e da biblioteca e as regras extras desta rodada. Você mesmo revisa, uma ficha de cada vez; não crie outros agentes.

- Abra cada fonte citada e confira cada campo, cada nome popular, cada variedade e cada alerta.
- **Fotos**: baixe para a sua pasta de temporários e olhe se mostram a planta certa. Tire a errada; se a principal não mostrar bem a planta, troque a ordem.
- **Pets**: ausência nas listas não basta se qualquer fonte apontar toxicidade na espécie ou no gênero → `sem_dados`.
- Fontes novas vão em `curadoria/fontes.d/<slug>-revisao.yaml`.
- As dúvidas de quem escreveu vêm na sua mensagem. São perguntas, não respostas: decida pelas fontes. Sem fonte clara, o valor sai.
- Não rode comandos do git, não edite outras fichas nem `fontes.yaml`, não passe por captcha ou login, e nada de dados pessoais do dono do projeto em pedidos à web.

## Resposta final (curta)
Por ficha: o que mudou, divergências, se ficou curada, o que não deu para conferir.
