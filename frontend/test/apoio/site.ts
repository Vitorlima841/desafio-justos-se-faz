import {
  enableAutoUnmount,
  flushPromises,
  mount,
  type VueWrapper,
} from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';
import App from '@/App.vue';
import { usarSessao } from '@/estados/sessao';
import { criarRoteador } from '@/rotas';

enableAutoUnmount(afterEach);

export async function abrirSite(caminho: string) {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

  const pinia = createPinia();
  setActivePinia(pinia);

  const historico = createMemoryHistory();
  historico.replace(caminho);
  const roteador = criarRoteador(historico);
  const sessao = usarSessao();

  void sessao.verificar();
  const site = mount(App, {
    attachTo: document.body,
    global: { plugins: [pinia, roteador] },
  });
  await flushPromises();

  return { site, roteador, sessao };
}

export function obterCampo(site: VueWrapper, rotulo: string) {
  const label = site.findAll('label').find((item) => item.text() === rotulo);

  if (!label) {
    throw new Error(`Campo não encontrado: ${rotulo}`);
  }

  return site.get<HTMLInputElement>(`#${label.attributes('for')}`);
}

export function obterDescricao(site: VueWrapper, rotulo: string): string {
  const ids = obterCampo(site, rotulo).attributes('aria-describedby') ?? '';

  return ids
    .split(' ')
    .filter(Boolean)
    .map((id) => site.get(`#${id}`).text())
    .join(' ');
}

export function obterBotao(site: VueWrapper, texto: string) {
  const botao = site.findAll('button').find((item) => item.text() === texto);

  if (!botao) {
    throw new Error(`Botão não encontrado: ${texto}`);
  }

  return botao;
}

export function listarNavegacao(site: VueWrapper): string[] {
  return site.findAll('nav li').map((item) => item.text());
}
