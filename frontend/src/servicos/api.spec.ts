import type { AxiosRequestConfig } from 'axios';
import { simularApi } from '../../test/apoio/api-falsa';
import { salvarToken } from './token';

async function carregarApi(urlApi = '/api') {
  vi.resetModules();
  vi.stubEnv('VITE_API_URL', urlApi);
  return import('./api');
}

afterEach(() => {
  sessionStorage.clear();
  vi.unstubAllEnvs();
});

describe('envio do token', () => {
  async function obterAutorizacao(
    url: string,
    opcoes?: AxiosRequestConfig,
    urlApi?: string,
  ) {
    const { api } = await carregarApi(urlApi);
    const adaptador = simularApi(() => ({ codigo: 200 }), api);
    await api.get(url, opcoes);
    return adaptador.mock.calls[0]?.[0].headers.get('Authorization');
  }

  it.each([
    ['/api', '/pagamentos'],
    ['', '/pagamentos'],
    ['https://api.exemplo.com', '/pagamentos'],
    ['https://api.exemplo.com/api/', '/pagamentos'],
    ['https://api.exemplo.com/api', 'https://api.exemplo.com/api/pagamentos'],
  ])('envia o token com a URL base "%s" para %s', async (urlApi, url) => {
    salvarToken('token-da-maria');

    expect(await obterAutorizacao(url, {}, urlApi)).toBe(
      'Bearer token-da-maria',
    );
  });

  it('não envia o cabeçalho se não houver token', async () => {
    expect(await obterAutorizacao('/pagamentos')).toBeUndefined();
  });

  it.each(['/autenticacao/login', '/autenticacao/cadastro'])(
    'não envia o token para %s',
    async (url) => {
      salvarToken('token-da-maria');

      expect(await obterAutorizacao(url)).toBeUndefined();
    },
  );

  it.each([
    ['endereço externo', 'https://site.com/api/pagamentos', {}],
    ['endereço sem protocolo', '//site.com/api/pagamentos', {}],
    ['outra URL base', '/pagamentos', { baseURL: 'https://site.com/api' }],
    ['caminho fora da API', '/../pagamentos', {}],
    ['caminho parecido', '/pagamentos', { baseURL: '/api-externa' }],
  ])('não envia o token para %s', async (_caso, url, opcoes) => {
    salvarToken('token-da-maria');

    expect(await obterAutorizacao(url, opcoes)).toBeUndefined();
  });

  it.each([
    'https://api.exemplo.com.site.com/pagamentos',
    'https://api.exemplo.com@site.com/pagamentos',
  ])('não envia o token para o endereço parecido %s', async (url) => {
    salvarToken('token-da-maria');

    expect(
      await obterAutorizacao(url, {}, 'https://api.exemplo.com'),
    ).toBeUndefined();
  });
});

describe('resposta 401', () => {
  async function receberErro(
    url: string,
    { codigo = 401, opcoes = {}, duranteEnvio = () => {} } = {},
  ) {
    const { api, aoRecusarSessao } = await carregarApi();
    const tratar = vi.fn();
    aoRecusarSessao(tratar);
    simularApi(() => {
      duranteEnvio();
      return { codigo };
    }, api);

    await expect(api.get(url, opcoes)).rejects.toMatchObject({
      response: { status: codigo },
    });
    return tratar;
  }

  it('avisa que a sessão foi recusada e repassa o erro', async () => {
    salvarToken('token-vencido');

    expect(await receberErro('/pagamentos')).toHaveBeenCalledOnce();
  });

  it('também avisa se o token tiver sumido antes do envio', async () => {
    expect(await receberErro('/pagamentos')).toHaveBeenCalledOnce();
  });

  it.each(['/autenticacao/login', '/autenticacao/cadastro'])(
    'não encerra a sessão por causa de %s',
    async (url) => {
      salvarToken('token-da-maria');

      expect(await receberErro(url)).not.toHaveBeenCalled();
    },
  );

  it('não encerra a sessão por causa de outro servidor', async () => {
    salvarToken('token-da-maria');
    const tratar = await receberErro('https://site.com/pagamentos');

    expect(tratar).not.toHaveBeenCalled();
  });

  it('não encerra uma sessão nova por causa de uma resposta antiga', async () => {
    salvarToken('token-antigo');
    const tratar = await receberErro('/pagamentos', {
      duranteEnvio: () => salvarToken('token-novo'),
    });

    expect(tratar).not.toHaveBeenCalled();
  });

  it.each([400, 403, 404, 429, 500])(
    'não encerra a sessão com o código %i',
    async (codigo) => {
      salvarToken('token-da-maria');
      const tratar = await receberErro('/pagamentos', { codigo });

      expect(tratar).not.toHaveBeenCalled();
    },
  );
});
