import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { criarCorpoErro } from '../../test/apoio/api-falsa';
import { converterErro } from './erros';

const MENSAGEM_PADRAO =
  'Não foi possível concluir a operação. Tente novamente.';
const MENSAGEM_SERVIDOR =
  'O servidor está com problemas no momento. Tente novamente mais tarde.';
const CONFIGURACAO = {} as InternalAxiosRequestConfig;

function criarErro(codigo: number, corpo: unknown): AxiosError {
  return new AxiosError(
    'Erro',
    undefined,
    CONFIGURACAO,
    {},
    {
      status: codigo,
      statusText: '',
      data: corpo,
      headers: {},
      config: CONFIGURACAO,
    },
  );
}

describe('converterErro', () => {
  it('usa a mensagem em texto enviada pela API', () => {
    const erro = criarErro(409, criarCorpoErro(409, 'E-mail já cadastrado.'));

    expect(converterErro(erro)).toEqual({
      codigo: 409,
      mensagem: 'E-mail já cadastrado.',
    });
  });

  it('junta as mensagens enviadas em lista', () => {
    const erro = criarErro(
      400,
      criarCorpoErro(400, ['Informe um e-mail válido.', 'Informe a senha.']),
    );

    expect(converterErro(erro)).toEqual({
      codigo: 400,
      mensagem: 'Informe um e-mail válido. Informe a senha.',
    });
  });

  it.each([
    ['falha de rede', AxiosError.ERR_NETWORK],
    ['tempo esgotado', AxiosError.ECONNABORTED],
  ])('explica a falta de conexão em caso de %s', (_caso, codigo) => {
    const erro = new AxiosError('Erro', codigo, CONFIGURACAO, {});

    expect(converterErro(erro)).toEqual({
      codigo: null,
      mensagem:
        'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
    });
  });

  it.each([
    [
      429,
      'Muitas tentativas em pouco tempo. Aguarde um minuto e tente novamente.',
    ],
    [500, MENSAGEM_SERVIDOR],
    [502, MENSAGEM_SERVIDOR],
    [503, MENSAGEM_SERVIDOR],
    [504, MENSAGEM_SERVIDOR],
    [404, MENSAGEM_PADRAO],
  ])(
    'tem uma mensagem para o código %i sem corpo da API',
    (codigo, mensagem) => {
      const erro = criarErro(codigo, '<html>Erro no proxy</html>');

      expect(converterErro(erro)).toEqual({ codigo, mensagem });
    },
  );

  it.each([
    [429, 'Muitas requisições. Tente novamente em instantes.'],
    [504, 'O gateway de pagamento demorou para responder.'],
  ])('mantém a mensagem da API no código %i', (codigo, mensagem) => {
    const erro = criarErro(codigo, criarCorpoErro(codigo, mensagem));

    expect(converterErro(erro)).toEqual({ codigo, mensagem });
  });

  it.each([
    ['nulo', null],
    ['vazio', ''],
    ['sem mensagem', {}],
    ['com mensagem nula', { mensagem: null }],
    ['com mensagem em branco', { mensagem: '   ' }],
    ['com mensagem em objeto', { mensagem: { texto: 'Erro' } }],
    ['com lista vazia', { mensagem: [] }],
    ['com lista sem textos', { mensagem: [1, null, ' '] }],
  ])('usa a mensagem padrão se o corpo for %s', (_caso, corpo) => {
    expect(converterErro(criarErro(400, corpo)).mensagem).toBe(MENSAGEM_PADRAO);
  });

  it.each([
    ['um erro do código', new TypeError('x is not a function')],
    ['um texto', 'falhou'],
    ['undefined', undefined],
  ])('não mostra detalhes técnicos se receber %s', (_caso, erro) => {
    expect(converterErro(erro)).toEqual({
      codigo: null,
      mensagem: MENSAGEM_PADRAO,
    });
  });
});
