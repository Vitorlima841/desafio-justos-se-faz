import { flushPromises } from '@vue/test-utils';
import {
  MARIA,
  type RespostaFalsa,
  SEM_CONEXAO,
  simularApi,
} from '../test/apoio/api-falsa';
import { abrirSite, listarNavegacao, obterBotao } from '../test/apoio/site';
import { lerToken, salvarToken } from '@/servicos/token';

const PERFIL_ACEITO = { codigo: 200, corpo: MARIA };

afterEach(() => {
  sessionStorage.clear();
});

describe('cabeçalho', () => {
  it('mostra Entrar e Cadastrar para visitantes', async () => {
    const { site } = await abrirSite('/');

    expect(site.get('header a').text()).toBe('Elo Solidário');
    expect(listarNavegacao(site)).toEqual(['Campanhas', 'Entrar', 'Cadastrar']);
  });

  it('mostra as doações, o nome e Sair para quem fez login', async () => {
    salvarToken('token-da-maria');
    simularApi(() => PERFIL_ACEITO);

    const { site } = await abrirSite('/');

    expect(listarNavegacao(site)).toEqual([
      'Campanhas',
      'Minhas doações',
      MARIA.nome,
      'Sair',
    ]);
  });

  it('mostra o nome como texto, sem interpretar HTML', async () => {
    salvarToken('token-da-maria');
    const nome = '<img src="x" onerror="alert(1)">';
    simularApi(() => ({ codigo: 200, corpo: { ...MARIA, nome } }));

    const { site } = await abrirSite('/');

    expect(listarNavegacao(site)).toContain(nome);
    expect(site.find('img').exists()).toBe(false);
  });

  it('não mostra Entrar enquanto a sessão é verificada', async () => {
    salvarToken('token-da-maria');
    simularApi(() => new Promise(() => {}));

    const { site } = await abrirSite('/');

    expect(listarNavegacao(site)).toEqual(['Campanhas']);
  });
});

describe('saída', () => {
  it('apaga o token, sai da página protegida e avisa', async () => {
    salvarToken('token-da-maria');
    simularApi(() => PERFIL_ACEITO);
    const { site, roteador } = await abrirSite('/doacoes');

    await obterBotao(site, 'Sair').trigger('click');
    await flushPromises();

    expect(lerToken()).toBeNull();
    expect(roteador.currentRoute.value.fullPath).toBe('/');
    expect(listarNavegacao(site)).toEqual(['Campanhas', 'Entrar', 'Cadastrar']);
    expect(site.get('[role="status"]').text()).toContain(
      'Você saiu da sua conta.',
    );
    expect(document.activeElement).toBe(site.get('main').element);

    await roteador.push('/doacoes');
    expect(roteador.currentRoute.value.name).toBe('login');
  });
});

describe('falha ao verificar a sessão', () => {
  it('permite tentar de novo até recuperar a página protegida', async () => {
    salvarToken('token-da-maria');
    let resposta: RespostaFalsa | Promise<RespostaFalsa> = SEM_CONEXAO;
    simularApi(() => resposta);
    const { site, roteador } = await abrirSite('/doacoes');
    const alerta = site.get('main [role="alert"]');
    expect(alerta.text()).toContain('Não foi possível conectar ao servidor.');

    const segundaResposta = Promise.withResolvers<RespostaFalsa>();
    resposta = segundaResposta.promise;
    await obterBotao(site, 'Tentar novamente').trigger('click');
    expect(alerta.text()).toBe('Confirmando sua sessão…');
    expect(obterBotao(site, 'Tentando…').element.disabled).toBe(true);
    expect(obterBotao(site, 'Sair').element.disabled).toBe(true);

    segundaResposta.resolve(SEM_CONEXAO);
    await flushPromises();
    expect(alerta.text()).toContain('Não foi possível conectar ao servidor.');
    expect(site.find('h1').exists()).toBe(false);
    expect(lerToken()).toBe('token-da-maria');

    resposta = PERFIL_ACEITO;
    await obterBotao(site, 'Tentar novamente').trigger('click');
    await flushPromises();
    expect(site.get('h1').text()).toBe('Minhas doações');
    expect(site.text()).not.toContain('Não foi possível confirmar sua sessão');
    expect(roteador.currentRoute.value.fullPath).toBe('/doacoes');
    expect(document.activeElement).toBe(site.get('main').element);
  });

  it('mostra a falha sem esconder as páginas públicas', async () => {
    salvarToken('token-da-maria');
    simularApi(() => SEM_CONEXAO);

    const { site } = await abrirSite('/');

    expect(site.text()).toContain('Não foi possível confirmar sua sessão');
    expect(site.get('h1').text()).toBe('Cada doação é um elo');
    expect(listarNavegacao(site)).toEqual(['Campanhas']);
  });

  it('sai do login se a nova tentativa recuperar a sessão', async () => {
    salvarToken('token-da-maria');
    let resposta: RespostaFalsa = SEM_CONEXAO;
    simularApi(() => resposta);
    const { site, roteador } = await abrirSite('/login?voltar=/doacoes');
    expect(site.get('h1').text()).toBe('Entrar');

    resposta = PERFIL_ACEITO;
    await obterBotao(site, 'Tentar novamente').trigger('click');
    await flushPromises();

    expect(roteador.currentRoute.value.fullPath).toBe('/doacoes');
  });

  it('permite sair sem conexão', async () => {
    salvarToken('token-da-maria');
    simularApi(() => SEM_CONEXAO);
    const { site, roteador } = await abrirSite('/doacoes');

    await obterBotao(site, 'Sair').trigger('click');
    await flushPromises();

    expect(lerToken()).toBeNull();
    expect(roteador.currentRoute.value.fullPath).toBe('/');
    expect(listarNavegacao(site)).toEqual(['Campanhas', 'Entrar', 'Cadastrar']);
  });
});

describe('teclado', () => {
  it('permite pular o menu e ir direto para o conteúdo', async () => {
    const { site } = await abrirSite('/');

    await site.get('a[href="#conteudo"]').trigger('click');
    await flushPromises();

    expect(document.activeElement).toBe(site.get('main').element);
  });

  it('não move o foco ao abrir o site', async () => {
    await abrirSite('/login');

    expect(document.activeElement).toBe(document.body);
  });
});
