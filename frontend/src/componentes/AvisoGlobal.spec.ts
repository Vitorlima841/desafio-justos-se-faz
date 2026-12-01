import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';
import { DURACAO_SUCESSO_MS, usarAvisos } from '@/estados/avisos';
import AvisoGlobal from './AvisoGlobal.vue';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function montar() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const componente = mount(AvisoGlobal, { global: { plugins: [pinia] } });

  return {
    avisos: usarAvisos(),
    componente,
    sucesso: componente.get('[role="status"]'),
    erro: componente.get('[role="alert"]'),
  };
}

describe('AvisoGlobal', () => {
  it('mantém as áreas dos leitores de tela na página, mesmo sem avisos', () => {
    const { sucesso, erro } = montar();

    expect(sucesso.text()).toBe('');
    expect(erro.text()).toBe('');
  });

  it('mostra o sucesso com texto e o remove depois de um tempo', async () => {
    const { avisos, sucesso, erro } = montar();

    avisos.mostrarSucesso('Conta criada.');
    await nextTick();
    expect(sucesso.get('p').text()).toBe('Sucesso: Conta criada.');
    expect(erro.text()).toBe('');

    vi.advanceTimersByTime(DURACAO_SUCESSO_MS);
    await nextTick();
    expect(sucesso.text()).toBe('');
  });

  it('mantém o erro na tela até a pessoa fechar', async () => {
    const { avisos, componente, sucesso, erro } = montar();

    avisos.mostrarSucesso('Conta criada.');
    avisos.mostrarErro('Sua sessão expirou.');
    vi.advanceTimersByTime(DURACAO_SUCESSO_MS * 10);
    await nextTick();
    expect(erro.get('p').text()).toBe('Erro: Sua sessão expirou.');
    expect(sucesso.text()).toBe('');

    await componente.get('button').trigger('click');
    expect(erro.text()).toBe('');
  });

  it('anuncia de novo um aviso com o mesmo texto', async () => {
    const { avisos, erro } = montar();

    avisos.mostrarErro('Falhou.');
    await nextTick();
    const primeiro = erro.get('p').element;

    avisos.mostrarErro('Falhou.');
    await nextTick();
    expect(erro.get('p').element).not.toBe(primeiro);
  });

  it('dá o tempo completo ao sucesso mais recente', async () => {
    const { avisos, sucesso } = montar();

    avisos.mostrarSucesso('Primeiro.');
    vi.advanceTimersByTime(DURACAO_SUCESSO_MS - 1);
    avisos.mostrarSucesso('Segundo.');
    vi.advanceTimersByTime(DURACAO_SUCESSO_MS - 1);
    await nextTick();

    expect(sucesso.get('p').text()).toBe('Sucesso: Segundo.');
  });
});
