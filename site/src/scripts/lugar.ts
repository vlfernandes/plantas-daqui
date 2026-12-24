// Controle do formulário "onde você mora" (components/FormLugar.astro): CEP, cidade e localização
// → município. Usado no início e em /onde/; quem chama decide o que fazer com o município achado.
import { buscarCep, mascararCep } from '../lib/cep';
import { buscarCidades, indexarCidades, rotuloCidade, type IndiceCidades } from '../lib/cidades';
import { carregarJson } from '../lib/dados';
import { coordenadasValidas, municipioMaisProximo } from '../lib/gps';
import type { Municipio } from '../lib/tipos';

export const municipios = () => carregarJson<Municipio[]>('dados/municipios.json');

export function q<T extends Element>(raiz: ParentNode, sel: string): T {
  const el = raiz.querySelector<T>(sel);
  if (!el) throw new Error(`faltou ${sel}`);
  return el;
}

export type OpcoesLugar = {
  /**
   * Mostra o lugar; `atual()` diz se esta ainda é a busca mais nova. Devolve false se não mostrou.
   * `aoMostrar` acerta o formulário: quem muda a tela junto chama no mesmo instante.
   */
  mostrar: (m: Municipio, atual: () => boolean, aoMostrar?: () => void) => boolean | Promise<boolean>;
  /** "Trocar", na confirmação da localização, antes de o campo da cidade abrir. */
  aoTrocar?: () => void;
  /** Chamado na primeira interação, para baixar dados antes da pessoa terminar de digitar. */
  preaquecer?: () => void;
};

export type ControleLugar = {
  dizer: (texto: string, tipo?: 'info' | 'erro') => void;
  /** Resolve um CEP como se a pessoa tivesse enviado o formulário. */
  enviarCep: (valor: string) => Promise<void>;
  /** Mostra um município escolhido fora do formulário (no mapa), pelo mesmo caminho. */
  escolher: (m: Municipio) => void;
  /** Volta ao começo: campos vazios, sem mensagem, e o que ainda estava sendo procurado não vale mais. */
  limpar: () => void;
};

let indice: IndiceCidades | null = null;

export function ligarFormLugar(form: HTMLFormElement, opcoes: OpcoesLugar): ControleLugar {
  const cep = q<HTMLInputElement>(form, '[data-cep]');
  const enviarTexto = q<HTMLElement>(form, '[data-enviar-texto]');
  const textoBotao = enviarTexto.textContent;
  const alternativas = q<HTMLElement>(form, '[data-alternativas]');
  const abrirCidade = q<HTMLButtonElement>(form, '[data-abrir-cidade]');
  const btnGps = q<HTMLButtonElement>(form, '[data-gps]');
  const blocoCidade = q<HTMLElement>(form, '[data-bloco-cidade]');
  const cidade = q<HTMLInputElement>(form, '[data-cidade]');
  const opcoesEl = q<HTMLUListElement>(form, '[data-opcoes]');
  const confirmacao = q<HTMLElement>(form, '[data-confirmacao]');
  const confirmacaoTexto = q<HTMLElement>(form, '[data-confirmacao-texto]');
  const trocar = q<HTMLButtonElement>(form, '[data-trocar]');
  const estado = q<HTMLElement>(form, '[data-estado-texto]');

  alternativas.hidden = false;
  if (!('geolocation' in navigator)) btnGps.hidden = true;

  function dizer(texto: string, tipo: 'info' | 'erro' = 'info') {
    estado.textContent = texto;
    estado.dataset.tipo = tipo;
  }
  function ocupado(sim: boolean) {
    form.setAttribute('aria-busy', String(sim));
    enviarTexto.textContent = sim ? 'Procurando…' : textoBotao;
  }

  const preaquecer = () => {
    municipios().catch(() => {});
    opcoes.preaquecer?.();
  };
  form.addEventListener('focusin', preaquecer, { once: true });
  form.addEventListener('pointerdown', preaquecer, { once: true });

  let pedido = 0; // só a última busca vale
  const atualDe = (meu: number) => () => meu === pedido;

  /* ----- CEP ----- */

  cep.addEventListener('input', () => {
    const v = mascararCep(cep.value);
    if (v !== cep.value) cep.value = v;
    cep.removeAttribute('aria-invalid');
  });

  async function enviarCep(valor: string) {
    const meu = ++pedido;
    confirmacao.hidden = true;
    const r0 = mascararCep(valor);
    cep.value = r0;
    if (r0.replace(/\D/g, '').length !== 8) {
      cep.setAttribute('aria-invalid', 'true');
      dizer('O CEP tem 8 números. Confira e tente de novo.', 'erro');
      cep.focus();
      return;
    }
    ocupado(true);
    dizer('Procurando o CEP…');
    const [r, lista] = await Promise.all([buscarCep(r0), municipios().catch(() => null)]);
    if (meu !== pedido) return;
    ocupado(false);
    if (!r.ok) {
      if (r.motivo === 'formato') {
        cep.setAttribute('aria-invalid', 'true');
        dizer('O CEP tem 8 números. Confira e tente de novo.', 'erro');
      } else if (r.motivo === 'inexistente') {
        cep.setAttribute('aria-invalid', 'true');
        dizer('Não encontramos esse CEP. Confira os números ou busque pela cidade.', 'erro');
      } else {
        dizer('Não conseguimos consultar o CEP agora. Busque pela cidade aqui embaixo.', 'erro');
        mostrarCidade(true);
      }
      return;
    }
    if (!lista) {
      dizer('Não conseguimos carregar a lista de municípios. Confira a conexão e tente de novo.', 'erro');
      return;
    }
    const m = lista.find((x) => x.g === r.geocodigo);
    if (!m) {
      dizer('Esse CEP é de um município que não está no nosso mapa. Busque pela cidade.', 'erro');
      mostrarCidade(true);
      return;
    }
    await opcoes.mostrar(m, atualDe(meu), () => (cidade.value = ''));
  }

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    void enviarCep(cep.value);
  });

  /* ----- cidade (combobox) ----- */

  let achadas: Municipio[] = [];
  let ativa = -1;

  function mostrarCidade(abrir: boolean, focar = false) {
    blocoCidade.hidden = !abrir;
    abrirCidade.setAttribute('aria-expanded', String(abrir));
    if (abrir) {
      municipios().catch(() => {});
      if (focar) cidade.focus();
    } else {
      fecharOpcoes();
    }
  }
  abrirCidade.addEventListener('click', () => {
    const abrir = Boolean(blocoCidade.hidden);
    mostrarCidade(abrir, abrir);
  });

  function fecharOpcoes() {
    opcoesEl.hidden = true;
    cidade.setAttribute('aria-expanded', 'false');
    cidade.removeAttribute('aria-activedescendant');
    ativa = -1;
  }
  function marcarAtiva(i: number) {
    ativa = i;
    [...opcoesEl.children].forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
    if (i >= 0) {
      const li = opcoesEl.children[i] as HTMLElement;
      cidade.setAttribute('aria-activedescendant', li.id);
      li.scrollIntoView({ block: 'nearest' });
    } else {
      cidade.removeAttribute('aria-activedescendant');
    }
  }
  function desenharOpcoes() {
    opcoesEl.replaceChildren(
      ...achadas.map((m, i) => {
        const li = document.createElement('li');
        li.id = `cidade-op-${i}`;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', 'false');
        const nome = document.createElement('span');
        nome.textContent = m.n;
        const uf = document.createElement('span');
        uf.className = 'uf';
        uf.textContent = m.uf;
        uf.setAttribute('aria-hidden', 'true');
        const sr = document.createElement('span');
        sr.className = 'visualmente-oculto';
        sr.textContent = ` – ${m.uf}`;
        li.append(nome, sr, uf);
        // pointerdown + preventDefault: o campo não perde o foco antes do clique
        li.addEventListener('pointerdown', (e) => e.preventDefault());
        li.addEventListener('click', () => escolher(i));
        return li;
      }),
    );
    const aberta = achadas.length > 0;
    opcoesEl.hidden = !aberta;
    cidade.setAttribute('aria-expanded', String(aberta));
    ativa = -1;
    cidade.removeAttribute('aria-activedescendant');
  }

  let digitacao = 0;
  cidade.addEventListener('input', async () => {
    const meu = ++digitacao;
    const texto = cidade.value;
    if (!texto.trim()) {
      achadas = [];
      desenharOpcoes();
      return;
    }
    let lista: Municipio[];
    try {
      lista = await municipios();
    } catch {
      if (meu === digitacao) dizer('Não conseguimos carregar a lista de municípios. Confira a conexão.', 'erro');
      return;
    }
    if (meu !== digitacao) return;
    indice ??= indexarCidades(lista);
    achadas = buscarCidades(indice, texto, 8);
    desenharOpcoes();
    if (achadas.length === 0) dizer(`Nenhum município começa com “${texto.trim()}”.`);
    else if (estado.dataset.tipo !== 'erro') dizer('');
  });

  cidade.addEventListener('keydown', (e) => {
    const n = achadas.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!n) return;
      e.preventDefault();
      if (opcoesEl.hidden) {
        opcoesEl.hidden = false;
        cidade.setAttribute('aria-expanded', 'true');
      }
      const passo = e.key === 'ArrowDown' ? 1 : -1;
      marcarAtiva(ativa < 0 ? (passo > 0 ? 0 : n - 1) : (ativa + passo + n) % n);
    } else if (e.key === 'Enter') {
      e.preventDefault(); // nunca envia o formulário do CEP
      if (n && !opcoesEl.hidden) escolher(ativa >= 0 ? ativa : 0);
    } else if (e.key === 'Escape') {
      if (!opcoesEl.hidden) {
        e.preventDefault();
        fecharOpcoes();
      } else if (cidade.value) {
        e.preventDefault();
        cidade.value = '';
      }
    }
  });
  cidade.addEventListener('blur', () => fecharOpcoes());

  function escolher(i: number) {
    const m = achadas[i];
    if (!m) return;
    cidade.value = rotuloCidade(m);
    cep.value = ''; // o CEP antigo não descreve mais o lugar mostrado
    cep.removeAttribute('aria-invalid');
    fecharOpcoes();
    void opcoes.mostrar(m, atualDe(++pedido), () => (confirmacao.hidden = true));
  }

  /* ----- localização ----- */

  btnGps.addEventListener('click', () => {
    if (!('geolocation' in navigator)) {
      dizer('Este navegador não informa a localização. Use o CEP ou busque pela cidade.', 'erro');
      return;
    }
    const meu = ++pedido;
    confirmacao.hidden = true;
    dizer('Procurando sua localização… Ela fica só no seu aparelho.');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        if (meu !== pedido) return;
        const { latitude, longitude } = pos.coords;
        if (!coordenadasValidas(latitude, longitude)) {
          dizer('Não deu para achar sua localização agora. Use o CEP ou busque pela cidade.', 'erro');
          return;
        }
        let lista: Municipio[];
        try {
          lista = await municipios();
        } catch {
          dizer('Não conseguimos carregar a lista de municípios. Confira a conexão e tente de novo.', 'erro');
          return;
        }
        if (meu !== pedido) return;
        const m = municipioMaisProximo(latitude, longitude, lista);
        // mais de ~1,5° do centro do município mais próximo: provavelmente fora do Brasil
        const k = Math.cos((latitude * Math.PI) / 180);
        if (Math.hypot(m.lat - latitude, (m.lon - longitude) * k) > 1.5) {
          dizer('Sua localização parece estar fora do Brasil. Use o CEP ou busque pela cidade.', 'erro');
          return;
        }
        cep.value = '';
        cidade.value = '';
        // a confirmação só aparece se o lugar foi mesmo mostrado
        const confirmar = () => {
          confirmacaoTexto.textContent = `Parece que você está em ${m.n}-${m.uf}.`;
          confirmacao.hidden = false;
        };
        if (await opcoes.mostrar(m, atualDe(meu), confirmar)) confirmar();
      },
      (err) => {
        if (meu !== pedido) return;
        dizer(
          err.code === err.PERMISSION_DENIED
            ? 'Sem permissão para usar a localização. Use o CEP ou busque pela cidade.'
            : 'Não deu para achar sua localização agora. Use o CEP ou busque pela cidade.',
          'erro',
        );
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 10 * 60 * 1000 },
    );
  });
  trocar.addEventListener('click', () => {
    confirmacao.hidden = true;
    opcoes.aoTrocar?.();
    mostrarCidade(true, true);
  });

  /** O CEP e a cidade digitados não descrevem mais o lugar mostrado. */
  function limparCampos() {
    cep.value = '';
    cep.removeAttribute('aria-invalid');
    cidade.value = '';
    mostrarCidade(false);
    confirmacao.hidden = true;
  }

  return {
    dizer,
    enviarCep,
    escolher: (m) => void opcoes.mostrar(m, atualDe(++pedido), limparCampos),
    limpar() {
      pedido++;
      ocupado(false);
      limparCampos();
      dizer('');
    },
  };
}
