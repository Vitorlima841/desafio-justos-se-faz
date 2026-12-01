import { flushPromises, type VueWrapper } from '@vue/test-utils';
import {
  criarCorpoErro,
  MARIA,
  type RespostaFalsa,
  SEM_CONEXAO,
  simularApi,
} from '../../test/apoio/api-falsa';
import {
  abrirSite,
  obterBotao,
  obterCampo,
  obterDescricao,
} from '../../test/apoio/site';
import { lerToken } from '@/servicos/token';

const LOGIN_ACEITO = {
  codigo: 200,
  corpo: { tokenAcesso: 'token-da-maria', usuario: MARIA },
};

afterEach(() => {
  sessionStorage.clear();
});

async function preencherEEnviar(site: VueWrapper) {
  await obterCampo(site, 'E-mail').setValue(MARIA.email);
  await obterCampo(site, 'Senha').setValue('senha-segura-123');
  await site.get('form').trigger('submit');
}

describe('PaginaLogin', () => {
  it('mostra os erros ao lado dos campos e não chama a API', async () => {
    const adaptador = simularApi(() => LOGIN_ACEITO);
    const { site } = await abrirSite('/login');
    expect(obterDescricao(site, 'E-mail')).toBe('');

    await site.get('form').trigger('submit');
    await flushPromises();

    expect(obterDescricao(site, 'E-mail')).toBe('Informe um e-mail válido.');
    expect(obterDescricao(site, 'Senha')).toBe('Informe a senha.');
    expect(obterCampo(site, 'E-mail').attributes('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(obterCampo(site, 'E-mail').element);
    expect(adaptador).not.toHaveBeenCalled();
  });

  it('atualiza os erros enquanto a pessoa corrige os campos', async () => {
    const { site } = await abrirSite('/login');
    await site.get('form').trigger('submit');

    await obterCampo(site, 'E-mail').setValue(MARIA.email);

    const campo = obterCampo(site, 'E-mail');
    expect(campo.attributes('aria-invalid')).toBeUndefined();
    expect(campo.attributes('aria-describedby')).toBeUndefined();
    expect(obterDescricao(site, 'Senha')).toBe('Informe a senha.');
  });

  it('desabilita o botão, mostra o carregamento e envia uma só vez', async () => {
    const resposta = Promise.withResolvers<RespostaFalsa>();
    const adaptador = simularApi(() => resposta.promise);
    const { site } = await abrirSite('/login');

    await preencherEEnviar(site);
    await site.get('form').trigger('submit');
    await flushPromises();

    const botao = site.get<HTMLButtonElement>('form button');
    expect(botao.element.disabled).toBe(true);
    expect(botao.text()).toBe('Entrando…');
    expect(adaptador).toHaveBeenCalledOnce();

    resposta.resolve(SEM_CONEXAO);
    await flushPromises();
    expect(obterBotao(site, 'Entrar').element.disabled).toBe(false);
  });

  it('com 401, mostra que os dados são inválidos e continua no login', async () => {
    simularApi(() => ({
      codigo: 401,
      corpo: criarCorpoErro(401, 'E-mail ou senha inválidos.'),
    }));
    const { site, roteador } = await abrirSite('/login?voltar=/doacoes');

    await preencherEEnviar(site);
    await flushPromises();

    const alerta = site.get('form [role="alert"]');
    expect(alerta.text()).toBe('E-mail ou senha inválidos.');
    expect(document.activeElement).toBe(alerta.get('p').element);
    expect(site.text()).not.toContain('Sua sessão expirou');
    expect(roteador.currentRoute.value.fullPath).toBe('/login?voltar=/doacoes');
    expect(obterCampo(site, 'E-mail').element.value).toBe(MARIA.email);
  });

  it.each<[string, RespostaFalsa, string]>([
    ['sem conexão', SEM_CONEXAO, 'Não foi possível conectar ao servidor.'],
    ['com 429', { codigo: 429 }, 'Muitas tentativas em pouco tempo.'],
    ['com 500', { codigo: 500 }, 'O servidor está com problemas'],
  ])('mostra uma mensagem clara %s', async (_caso, resposta, mensagem) => {
    simularApi(() => resposta);
    const { site } = await abrirSite('/login');

    await preencherEEnviar(site);
    await flushPromises();

    expect(site.get('form [role="alert"]').text()).toContain(mensagem);
    expect(lerToken()).toBeNull();
  });

  it.each([
    ['/doacoes?pagina=2', '/doacoes?pagina=2'],
    ['https://site.com', '/'],
    ['//site.com', '/'],
    ['/\\site.com', '/'],
    ['/\t/site.com', '/'],
    ['javascript:alert(1)', '/'],
  ])('depois do login, "voltar=%s" leva para %s', async (voltar, destino) => {
    simularApi(() => LOGIN_ACEITO);
    const { site, roteador } = await abrirSite(
      `/login?voltar=${encodeURIComponent(voltar)}`,
    );

    await preencherEEnviar(site);
    await flushPromises();

    expect(roteador.currentRoute.value.fullPath).toBe(destino);
    expect(site.get('[role="status"]').text()).toContain(
      'Boas-vindas, Maria Silva!',
    );
    expect(document.activeElement).toBe(site.get('main').element);
  });

  it('mantém o parâmetro voltar nos links para o cadastro', async () => {
    const { site } = await abrirSite('/login?voltar=/doacoes');

    const links = site
      .findAll('a')
      .filter((link) => link.attributes('href')?.startsWith('/cadastro'));

    expect(links.map((link) => link.attributes('href'))).toEqual([
      '/cadastro?voltar=/doacoes',
      '/cadastro?voltar=/doacoes',
    ]);
  });
});
