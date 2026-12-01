import { flushPromises } from '@vue/test-utils';
import {
  criarCorpoErro,
  MARIA,
  type RespostaFalsa,
  SEM_CONEXAO,
  simularApi,
} from '../../test/apoio/api-falsa';
import { abrirSite } from '../../test/apoio/site';
import { usarAvisos } from '@/estados/avisos';
import { api } from '@/servicos/api';
import { lerToken, salvarToken } from '@/servicos/token';

const SESSAO_INVALIDA = {
  codigo: 401,
  corpo: criarCorpoErro(
    401,
    'Sessão inválida ou expirada. Faça login novamente.',
  ),
};
const MENSAGEM_SESSAO_EXPIRADA = 'Sua sessão expirou. Entre novamente.';

afterEach(() => {
  sessionStorage.clear();
});

describe('páginas protegidas', () => {
  it('leva quem não fez login para o login, com o caminho completo', async () => {
    const adaptador = simularApi(() => SESSAO_INVALIDA);

    const { site, roteador } = await abrirSite('/doacoes?pagina=2#lista');

    expect(roteador.currentRoute.value).toMatchObject({
      name: 'login',
      query: { voltar: '/doacoes?pagina=2#lista' },
    });
    expect(site.get('h1').text()).toBe('Entrar');
    expect(adaptador).not.toHaveBeenCalled();
  });

  it('só mostra a página depois que a API confirma a sessão', async () => {
    salvarToken('token-da-maria');
    const perfil = Promise.withResolvers<RespostaFalsa>();
    simularApi(() => perfil.promise);

    const { site, roteador } = await abrirSite('/doacoes');
    expect(site.find('h1').exists()).toBe(false);
    expect(site.get('main [role="status"]').text()).toBe(
      'Confirmando sua sessão…',
    );

    perfil.resolve({ codigo: 200, corpo: MARIA });
    await flushPromises();
    expect(roteador.currentRoute.value.name).toBe('doacoes');
    expect(site.get('h1').text()).toBe('Minhas doações');
    expect(site.find('main [role="status"]').exists()).toBe(false);
  });

  it('se o token tiver vencido, apaga o token e abre o login', async () => {
    salvarToken('token-vencido');
    simularApi(() => SESSAO_INVALIDA);

    const { site, roteador } = await abrirSite('/doacoes?pagina=2');

    expect(roteador.currentRoute.value).toMatchObject({
      name: 'login',
      query: { voltar: '/doacoes?pagina=2' },
    });
    expect(lerToken()).toBeNull();
    expect(site.get('[role="alert"]:not(main *)').text()).toContain(
      MENSAGEM_SESSAO_EXPIRADA,
    );
  });

  it('sem conexão, mantém o endereço e o token, mas não mostra a página', async () => {
    salvarToken('token-da-maria');
    simularApi(() => SEM_CONEXAO);

    const { site, roteador } = await abrirSite('/doacoes');

    expect(roteador.currentRoute.value.fullPath).toBe('/doacoes');
    expect(lerToken()).toBe('token-da-maria');
    expect(site.text()).toContain('Não foi possível confirmar sua sessão');
    expect(site.text()).not.toContain('Suas doações');
  });
});

describe('sessão recusada pela API', () => {
  it('abre o login ao receber 401 com a página já aberta', async () => {
    salvarToken('token-da-maria');
    let paginaAberta = false;
    simularApi(({ url }) => {
      if (url === '/autenticacao/perfil') {
        return { codigo: 200, corpo: MARIA };
      }

      if (!paginaAberta) {
        paginaAberta = true;
        return {
          codigo: 200,
          corpo: { itens: [], total: 0, pagina: 2, limite: 10 },
        };
      }

      return SESSAO_INVALIDA;
    });
    const { roteador, sessao } = await abrirSite('/doacoes?pagina=2');
    expect(sessao.usuario).toEqual(MARIA);

    await Promise.allSettled([api.get('/pagamentos'), api.get('/pagamentos')]);
    await flushPromises();

    expect(sessao.usuario).toBeNull();
    expect(lerToken()).toBeNull();
    expect(usarAvisos().atual).toMatchObject({
      id: 1,
      tipo: 'erro',
      mensagem: MENSAGEM_SESSAO_EXPIRADA,
    });
    expect(roteador.currentRoute.value).toMatchObject({
      name: 'login',
      query: { voltar: '/doacoes?pagina=2' },
    });
  });

  it('também abre o login se o token vencer em uma página pública', async () => {
    salvarToken('token-vencido');
    simularApi(() => SESSAO_INVALIDA);

    const { roteador } = await abrirSite('/?origem=email');

    expect(roteador.currentRoute.value).toMatchObject({
      name: 'login',
      query: { voltar: '/?origem=email' },
    });
    expect(lerToken()).toBeNull();
  });

  it('volta para a página que a pessoa estava tentando abrir', async () => {
    salvarToken('token-da-maria');
    const perfil = Promise.withResolvers<RespostaFalsa>();
    simularApi(() => perfil.promise);
    const { roteador } = await abrirSite('/');

    void roteador.push('/doacoes');
    await flushPromises();
    perfil.resolve(SESSAO_INVALIDA);
    await flushPromises();

    expect(roteador.currentRoute.value).toMatchObject({
      name: 'login',
      query: { voltar: '/doacoes' },
    });
  });

  it.each(['/login?voltar=/doacoes', '/cadastro?voltar=/doacoes'])(
    'continua em %s se o token vencido for recusado ali',
    async (caminho) => {
      salvarToken('token-vencido');
      simularApi(() => SESSAO_INVALIDA);

      const { roteador } = await abrirSite(caminho);

      expect(roteador.currentRoute.value.fullPath).toBe(caminho);
      expect(lerToken()).toBeNull();
    },
  );
});

describe('login e cadastro com a sessão aberta', () => {
  it.each([
    ['/login', '/'],
    ['/cadastro?voltar=/doacoes?pagina=2', '/doacoes?pagina=2'],
    ['/login?voltar=//site.com', '/'],
    ['/login?voltar=/%5Csite.com', '/'],
    ['/login?voltar=/login', '/'],
  ])('%s leva para %s', async (caminho, destino) => {
    salvarToken('token-da-maria');
    simularApi(() => ({ codigo: 200, corpo: MARIA }));

    const { roteador } = await abrirSite(caminho);

    expect(roteador.currentRoute.value.fullPath).toBe(destino);
  });
});

describe('outras páginas', () => {
  it('mostra a página inicial sem esperar a verificação da sessão', async () => {
    salvarToken('token-da-maria');
    simularApi(() => new Promise(() => {}));

    const { site } = await abrirSite('/');

    expect(site.get('h1').text()).toBe('Cada doação é um elo');
    expect(site.get('main [role="status"]').text()).toBe(
      'Carregando campanhas…',
    );
    expect(site.text()).not.toContain('Confirmando sua sessão');
  });

  it.each([
    ['/', 'Elo Solidário'],
    ['/login', 'Entrar | Elo Solidário'],
    ['/cadastro', 'Cadastrar | Elo Solidário'],
    ['/nao/existe', 'Página não encontrada | Elo Solidário'],
  ])('%s tem o título "%s"', async (caminho, titulo) => {
    await abrirSite(caminho);

    expect(document.title).toBe(titulo);
  });
});
