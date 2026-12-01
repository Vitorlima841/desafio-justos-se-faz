import { createPinia, setActivePinia } from 'pinia';
import {
  criarCorpoErro,
  MARIA,
  type RespostaFalsa,
  SEM_CONEXAO,
  simularApi,
} from '../../test/apoio/api-falsa';
import { lerToken, salvarToken } from '@/servicos/token';
import { usarSessao } from './sessao';

const JOAO = { ...MARIA, id: 'outro-id', nome: 'João' };
const DADOS = {
  nome: MARIA.nome,
  email: MARIA.email,
  senha: 'senha-segura-123',
};

beforeEach(() => {
  setActivePinia(createPinia());
});

afterEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

describe('entrada e saída', () => {
  it('faz login, envia só e-mail e senha e guarda o token na aba', async () => {
    const adaptador = simularApi(() => ({
      codigo: 200,
      corpo: { tokenAcesso: 'token-da-maria', usuario: MARIA },
    }));
    const sessao = usarSessao();
    const { email, senha } = DADOS;

    await sessao.entrar({ email, senha });

    const requisicao = adaptador.mock.calls[0]?.[0];
    expect(requisicao).toMatchObject({
      method: 'post',
      url: '/autenticacao/login',
    });
    expect(JSON.parse(requisicao?.data)).toEqual({ email, senha });
    expect(sessao.usuario).toEqual(MARIA);
    expect(lerToken()).toBe('token-da-maria');
    expect(localStorage).toHaveLength(0);
  });

  it('cadastra e já entra na conta', async () => {
    const adaptador = simularApi(() => ({
      codigo: 201,
      corpo: { tokenAcesso: 'token-da-maria', usuario: MARIA },
    }));
    const sessao = usarSessao();

    await sessao.cadastrar(DADOS);

    const requisicao = adaptador.mock.calls[0]?.[0];
    expect(requisicao).toMatchObject({
      method: 'post',
      url: '/autenticacao/cadastro',
    });
    expect(JSON.parse(requisicao?.data)).toEqual(DADOS);
    expect(sessao.usuario).toEqual(MARIA);
    expect(lerToken()).toBe('token-da-maria');
  });

  it('não cria sessão se o login for recusado', async () => {
    simularApi(() => ({
      codigo: 401,
      corpo: criarCorpoErro(401, 'E-mail ou senha inválidos.'),
    }));
    const sessao = usarSessao();

    await expect(sessao.entrar(DADOS)).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(sessao.usuario).toBeNull();
    expect(lerToken()).toBeNull();
  });

  it('sai da conta e apaga o token', async () => {
    salvarToken('token-da-maria');
    simularApi(() => ({ codigo: 200, corpo: MARIA }));
    const sessao = usarSessao();
    await sessao.verificar();

    sessao.encerrar();

    expect(sessao.usuario).toBeNull();
    expect(lerToken()).toBeNull();
  });
});

describe('recuperação da sessão', () => {
  it('não chama a API se não houver token', async () => {
    const adaptador = simularApi(() => ({ codigo: 200, corpo: MARIA }));
    const sessao = usarSessao();

    await sessao.verificar();

    expect(adaptador).not.toHaveBeenCalled();
    expect(sessao.usuario).toBeNull();
  });

  it('confirma o token no perfil e só depois define o usuário', async () => {
    salvarToken('token-da-maria');
    const resposta = Promise.withResolvers<RespostaFalsa>();
    const adaptador = simularApi(() => resposta.promise);
    const sessao = usarSessao();

    const verificacao = sessao.verificar();
    expect(sessao.verificando).toBe(true);
    expect(sessao.usuario).toBeNull();

    resposta.resolve({ codigo: 200, corpo: MARIA });
    await verificacao;

    expect(adaptador.mock.calls[0]?.[0].url).toBe('/autenticacao/perfil');
    expect(sessao.verificando).toBe(false);
    expect(sessao.usuario).toEqual(MARIA);
  });

  it('faz uma só consulta se várias partes do site pedirem juntas', async () => {
    salvarToken('token-da-maria');
    const adaptador = simularApi(() => ({ codigo: 200, corpo: MARIA }));
    const sessao = usarSessao();

    await Promise.all([sessao.verificar(), sessao.verificar()]);
    await sessao.verificar();

    expect(adaptador).toHaveBeenCalledOnce();
  });

  it.each<[string, RespostaFalsa, string]>([
    [
      'sem conexão',
      SEM_CONEXAO,
      'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
    ],
    [
      'com erro 503',
      { codigo: 503 },
      'O servidor está com problemas no momento. Tente novamente mais tarde.',
    ],
    [
      'com erro 429',
      { codigo: 429 },
      'Muitas tentativas em pouco tempo. Aguarde um minuto e tente novamente.',
    ],
  ])(
    'mantém o token %s e recupera a sessão na nova tentativa',
    async (_caso, falha, mensagem) => {
      salvarToken('token-da-maria');
      let resposta = falha;
      simularApi(() => resposta);
      const sessao = usarSessao();

      await sessao.verificar();
      expect(lerToken()).toBe('token-da-maria');
      expect(sessao.usuario).toBeNull();
      expect(sessao.verificando).toBe(false);
      expect(sessao.erroVerificacao).toBe(mensagem);

      resposta = { codigo: 200, corpo: MARIA };
      await sessao.verificar();
      expect(sessao.usuario).toEqual(MARIA);
      expect(sessao.erroVerificacao).toBe('');
    },
  );

  it('ignora o perfil antigo se a pessoa entrar em outra conta', async () => {
    salvarToken('token-da-maria');
    const perfil = Promise.withResolvers<RespostaFalsa>();
    simularApi(({ url }) =>
      url === '/autenticacao/perfil'
        ? perfil.promise
        : {
            codigo: 200,
            corpo: { tokenAcesso: 'token-do-joao', usuario: JOAO },
          },
    );
    const sessao = usarSessao();
    const verificacao = sessao.verificar();
    await sessao.entrar(DADOS);

    perfil.resolve({ codigo: 200, corpo: MARIA });
    await verificacao;

    expect(sessao.usuario).toEqual(JOAO);
    expect(lerToken()).toBe('token-do-joao');
  });

  it.each<[string, RespostaFalsa]>([
    ['o perfil', { codigo: 200, corpo: MARIA }],
    ['uma falha de conexão', SEM_CONEXAO],
  ])('ignora %s se a pessoa já tiver saído', async (_caso, resposta) => {
    salvarToken('token-da-maria');
    const perfil = Promise.withResolvers<RespostaFalsa>();
    simularApi(() => perfil.promise);
    const sessao = usarSessao();
    const verificacao = sessao.verificar();
    sessao.encerrar();

    perfil.resolve(resposta);
    await verificacao;

    expect(sessao.usuario).toBeNull();
    expect(sessao.erroVerificacao).toBe('');
    expect(lerToken()).toBeNull();
  });
});
