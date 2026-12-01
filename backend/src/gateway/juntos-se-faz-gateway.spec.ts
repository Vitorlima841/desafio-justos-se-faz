import { inspect } from 'node:util';
import { HttpException, Logger } from '@nestjs/common';
import { StatusPagamento } from '../pagamentos/pagamento.enums.js';
import type { GatewayPagamento } from './gateway-pagamento.js';
import { JuntosSeFazGateway } from './juntos-se-faz-gateway.js';

const URL_BASE = 'https://gateway.exemplo/api/v1';
const TOKEN = 'token-ficticio-que-nao-pode-vazar';
const TEMPO_LIMITE_MS = 5000;
const ID = 'payments_0123456789abcdef';
const CODIGO_PIX = `SIMULATED_PIX_NOT_PAYABLE_${ID}`;
const NOVO_PAGAMENTO = {
  referencia: '3f0c8f0e-52a4-4f0e-9b0a-0d1d3c1b7a55',
  valor: '39.90',
};

const STATUS_TRADUZIDOS = [
  ['pending', StatusPagamento.PENDENTE],
  ['approved', StatusPagamento.APROVADO],
  ['declined', StatusPagamento.RECUSADO],
  ['failed', StatusPagamento.FALHOU],
  ['expired', StatusPagamento.EXPIRADO],
  ['cancelled', StatusPagamento.CANCELADO],
  ['refunded', StatusPagamento.ESTORNADO],
] as const;

const STATUS_DESCONHECIDOS = [
  'captured',
  'confirmed',
  'updated',
  'deleted',
  'APPROVED',
  'constructor',
  '',
  null,
  undefined,
  1,
];

const ACOES = [
  ['aprovar', 'approve', 'approved', StatusPagamento.APROVADO],
  ['recusar', 'decline', 'declined', StatusPagamento.RECUSADO],
  ['expirar', 'expire', 'expired', StatusPagamento.EXPIRADO],
  ['cancelar', 'cancel', 'cancelled', StatusPagamento.CANCELADO],
  ['estornar', 'refund', 'refunded', StatusPagamento.ESTORNADO],
] as const;

type Operacao = keyof GatewayPagamento;

const OPERACOES: Operacao[] = [
  'criarPagamento',
  'consultarPagamento',
  ...ACOES.map(([operacao]) => operacao),
];

const UMA_OPERACAO_POR_FLUXO: Operacao[] = [
  'criarPagamento',
  'consultarPagamento',
  'aprovar',
];

describe('JuntosSeFazGateway', () => {
  const fetchSimulado = vi.fn<typeof fetch>();
  const registrarLog = vi.fn();
  let gateway: JuntosSeFazGateway;

  beforeEach(() => {
    fetchSimulado.mockReset();
    registrarLog.mockReset();
    vi.stubGlobal('fetch', fetchSimulado);
    Logger.overrideLogger({
      log: registrarLog,
      error: registrarLog,
      warn: registrarLog,
      debug: registrarLog,
      verbose: registrarLog,
      fatal: registrarLog,
    });
    gateway = criarGateway();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function criarGateway(
    opcoes: { urlBase?: string; tempoLimiteMs?: number } = {},
  ): JuntosSeFazGateway {
    return new JuntosSeFazGateway({
      urlBase: URL_BASE,
      token: TOKEN,
      tempoLimiteMs: TEMPO_LIMITE_MS,
      ...opcoes,
    });
  }

  function responder(corpo: unknown, codigoHttp = 200): void {
    fetchSimulado.mockResolvedValueOnce(
      Response.json(corpo, { status: codigoHttp }),
    );
  }

  function responderTexto(corpo: string | null, codigoHttp: number): void {
    fetchSimulado.mockResolvedValueOnce(
      new Response(corpo, { status: codigoHttp }),
    );
  }

  function criarCorpo(campos: Record<string, unknown> = {}) {
    return {
      id: ID,
      type: 'payments',
      status: 'pending',
      environment: 'staging',
      simulated: true,
      created_at: '2026-01-01T12:00:00.000Z',
      ...campos,
    };
  }

  function criarCorpoCriacao(campos: Record<string, unknown> = {}) {
    return criarCorpo({ pix_code: CODIGO_PIX, ...campos });
  }

  function executar(
    operacao: Operacao,
    alvo: GatewayPagamento = gateway,
  ): Promise<unknown> {
    return operacao === 'criarPagamento'
      ? alvo.criarPagamento(NOVO_PAGAMENTO)
      : alvo[operacao](ID);
  }

  function lerChamada() {
    expect(fetchSimulado).toHaveBeenCalledOnce();
    const [url, opcoes = {}] = fetchSimulado.mock.calls[0];
    return { url, opcoes, cabecalhos: new Headers(opcoes.headers) };
  }

  function lerCorpoEnviado(): unknown {
    return JSON.parse(lerChamada().opcoes.body as string);
  }

  async function capturarErro(
    resultado: Promise<unknown>,
  ): Promise<HttpException> {
    const erro = await resultado.then(
      () => undefined,
      (motivo: unknown) => motivo,
    );
    expect(erro).toBeInstanceOf(HttpException);
    return erro as HttpException;
  }

  function verificarLog(
    operacao: Operacao,
    codigoHttp: number | 'sem resposta',
    tipo: string,
  ): void {
    expect(registrarLog.mock.calls).toEqual([
      [
        `Operação: ${operacao} | HTTP: ${codigoHttp} | Falha: ${tipo}`,
        undefined,
        JuntosSeFazGateway.name,
      ],
    ]);
  }

  async function verificarFalha(
    resultado: Promise<unknown>,
    codigo: number,
    mensagem: RegExp,
  ): Promise<void> {
    const erro = await capturarErro(resultado);

    expect(erro.getStatus()).toBe(codigo);
    expect(erro.message).toMatch(mensagem);
    expect(erro.getResponse()).toBe(erro.message);
    expect(fetchSimulado).toHaveBeenCalledOnce();
  }

  describe('requisições', () => {
    it('cria o pagamento com a URL, os cabeçalhos e o corpo esperados', async () => {
      responder(criarCorpoCriacao(), 201);

      await expect(gateway.criarPagamento(NOVO_PAGAMENTO)).resolves.toEqual({
        idPagamentoProvedor: ID,
        status: StatusPagamento.PENDENTE,
        codigoPix: CODIGO_PIX,
      });

      const { url, opcoes, cabecalhos } = lerChamada();
      expect(url).toBe(`${URL_BASE}/payments`);
      expect(opcoes.method).toBe('POST');
      expect(Object.fromEntries(cabecalhos)).toEqual({
        accept: 'application/json',
        authorization: `Bearer ${TOKEN}`,
        'content-type': 'application/json',
      });
      expect(lerCorpoEnviado()).toEqual({
        amount: 39.9,
        currency: 'BRL',
        reference: NOVO_PAGAMENTO.referencia,
        method: 'pix',
      });
    });

    it.each([
      ['1.00', 1],
      ['39.90', 39.9],
      ['0.10', 0.1],
      ['10000.00', 10000],
      ['9999999999.99', 9999999999.99],
    ])('converte o valor "%s" no número %d', async (valor, amount) => {
      responder(criarCorpoCriacao(), 201);

      await gateway.criarPagamento({ ...NOVO_PAGAMENTO, valor });

      expect(lerCorpoEnviado()).toMatchObject({ amount });
    });

    it('consulta o pagamento com GET e sem corpo', async () => {
      responder(criarCorpo());

      await expect(gateway.consultarPagamento(ID)).resolves.toEqual({
        idPagamentoProvedor: ID,
        status: StatusPagamento.PENDENTE,
      });

      const { url, opcoes, cabecalhos } = lerChamada();
      expect(url).toBe(`${URL_BASE}/payments/${ID}`);
      expect(opcoes.method).toBe('GET');
      expect(opcoes.body).toBeUndefined();
      expect(Object.fromEntries(cabecalhos)).toEqual({
        accept: 'application/json',
        authorization: `Bearer ${TOKEN}`,
      });
    });

    it.each(ACOES)(
      '%s chama a ação %s e devolve o status traduzido',
      async (operacao, acao, statusGateway, status) => {
        responder(criarCorpo({ status: statusGateway }));

        await expect(gateway[operacao](ID)).resolves.toEqual({
          idPagamentoProvedor: ID,
          status,
        });

        const { url, opcoes, cabecalhos } = lerChamada();
        expect(url).toBe(`${URL_BASE}/payments/${ID}/${acao}`);
        expect(opcoes.method).toBe('POST');
        expect(opcoes.body).toBeUndefined();
        expect(cabecalhos.get('authorization')).toBe(`Bearer ${TOKEN}`);
      },
    );

    it('codifica o ID usado na URL', async () => {
      const id = 'a/b?c=d#e f';
      const idCodificado = 'a%2Fb%3Fc%3Dd%23e%20f';
      responder(criarCorpo({ id }));
      responder(criarCorpo({ id, status: 'approved' }));

      await gateway.consultarPagamento(id);
      await gateway.aprovar(id);

      expect(fetchSimulado.mock.calls.map(([url]) => url)).toEqual([
        `${URL_BASE}/payments/${idCodificado}`,
        `${URL_BASE}/payments/${idCodificado}/approve`,
      ]);
    });

    it('aceita a URL base com barra no final', async () => {
      responder(criarCorpo());

      await criarGateway({ urlBase: `${URL_BASE}/` }).consultarPagamento(ID);

      expect(lerChamada().url).toBe(`${URL_BASE}/payments/${ID}`);
    });

    it.each(OPERACOES)(
      '%s usa o tempo limite configurado e não segue redirecionamentos',
      async (operacao) => {
        const criarSinal = vi.spyOn(AbortSignal, 'timeout');
        responderTexto(null, 307);

        await verificarFalha(
          executar(operacao),
          502,
          /não conseguiu concluir a operação/,
        );

        const { opcoes } = lerChamada();
        expect(criarSinal).toHaveBeenCalledExactlyOnceWith(TEMPO_LIMITE_MS);
        expect(opcoes.signal).toBe(criarSinal.mock.results[0].value);
        expect(opcoes.redirect).toBe('manual');
      },
    );
  });

  describe('status', () => {
    it.each(STATUS_TRADUZIDOS)(
      'traduz "%s" para %s na criação e na consulta',
      async (statusGateway, status) => {
        responder(criarCorpoCriacao({ status: statusGateway }), 201);
        responder(criarCorpo({ status: statusGateway }));

        await expect(
          gateway.criarPagamento(NOVO_PAGAMENTO),
        ).resolves.toMatchObject({ status });
        await expect(gateway.consultarPagamento(ID)).resolves.toMatchObject({
          status,
        });
      },
    );

    describe.each(UMA_OPERACAO_POR_FLUXO)('em %s', (operacao) => {
      it.each(STATUS_DESCONHECIDOS)(
        'trata o status desconhecido %j como erro',
        async (status) => {
          responder(criarCorpoCriacao({ status }));

          await verificarFalha(executar(operacao), 502, /resposta inválida/);
        },
      );
    });

    describe.each(ACOES)('em %s', (operacao, _acao, statusEsperado) => {
      const outrosStatus = STATUS_TRADUZIDOS.map(([status]) => status).filter(
        (status) => status !== statusEsperado,
      );

      it.each(outrosStatus)(
        'recusa "%s", que não é o status esperado',
        async (status) => {
          responder(criarCorpo({ status }));

          await verificarFalha(executar(operacao), 502, /resposta inválida/);
        },
      );
    });
  });

  describe('respostas inválidas', () => {
    it.each([
      ['sem id', { id: undefined }],
      ['com id vazio', { id: '' }],
      ['com id que não é texto', { id: 123 }],
      ['sem pix_code', { pix_code: undefined }],
      ['com pix_code nulo', { pix_code: null }],
      ['com pix_code em branco', { pix_code: '  ' }],
      ['com pix_code que não é texto', { pix_code: { codigo: CODIGO_PIX } }],
    ])('recusa uma criação %s', async (_caso, campos) => {
      responder(criarCorpoCriacao(campos), 201);

      await verificarFalha(
        gateway.criarPagamento(NOVO_PAGAMENTO),
        502,
        /resposta inválida/,
      );
    });

    it.each([
      ['consultarPagamento', 'pending'] as const,
      ...ACOES.map(([operacao, , status]) => [operacao, status] as const),
    ])(
      '%s recusa uma resposta sem id ou com o id de outro pagamento',
      async (operacao, status) => {
        for (const id of [undefined, 'payments_outro']) {
          fetchSimulado.mockClear();
          responder(criarCorpo({ id, status }));

          await verificarFalha(gateway[operacao](ID), 502, /resposta inválida/);
        }
      },
    );

    describe.each(UMA_OPERACAO_POR_FLUXO)('em %s', (operacao) => {
      it.each([null, [], 'approved', 1, true, {}])(
        'recusa o JSON %j',
        async (corpo) => {
          responder(corpo);

          await verificarFalha(executar(operacao), 502, /resposta inválida/);
        },
      );

      it.each([
        ['HTML', '<html>approved</html>', 200],
        ['JSON incompleto', '{"id":', 200],
        ['corpo vazio', '', 200],
        ['HTTP 204 sem corpo', null, 204],
      ])('recusa resposta com %s', async (_caso, corpo, codigoHttp) => {
        responderTexto(corpo, codigoHttp);

        await verificarFalha(executar(operacao), 502, /resposta inválida/);
      });
    });
  });

  describe('falhas', () => {
    const FALHAS_HTTP = [
      [302, 502, /não conseguiu concluir/, 'ERRO_INESPERADO'],
      [400, 502, /não conseguiu concluir/, 'ERRO_INESPERADO'],
      [401, 502, /não conseguiu se autenticar/, 'TOKEN_RECUSADO'],
      [403, 502, /não conseguiu concluir/, 'ERRO_INESPERADO'],
      [404, 502, /não conseguiu concluir/, 'ERRO_INESPERADO'],
      [413, 502, /não conseguiu concluir/, 'ERRO_INESPERADO'],
      [422, 422, /recusou os dados/, 'DADOS_RECUSADOS'],
      [429, 503, /muitas requisições/, 'LIMITE_DE_REQUISICOES'],
      [500, 502, /não conseguiu concluir/, 'ERRO_INESPERADO'],
      [502, 502, /não conseguiu concluir/, 'ERRO_INESPERADO'],
      [503, 503, /está indisponível/, 'GATEWAY_INDISPONIVEL'],
      [504, 502, /não conseguiu concluir/, 'ERRO_INESPERADO'],
    ] as const;

    describe.each(UMA_OPERACAO_POR_FLUXO)('em %s', (operacao) => {
      it.each(FALHAS_HTTP)(
        'transforma HTTP %d em %d e registra só o necessário',
        async (codigoHttp, codigo, mensagem, tipo) => {
          responder({ error: 'detalhe-do-gateway' }, codigoHttp);

          await verificarFalha(executar(operacao), codigo, mensagem);

          verificarLog(operacao, codigoHttp, tipo);
        },
      );
    });

    it('entende o erro 429 mesmo quando a resposta não é JSON', async () => {
      responderTexto('Too many requests', 429);

      await verificarFalha(executar('aprovar'), 503, /muitas requisições/);
    });

    it('mantém o erro HTTP quando não consegue descartar o corpo', async () => {
      const corpo = new ReadableStream({
        cancel: () => Promise.reject(new Error('conexão encerrada')),
      });
      fetchSimulado.mockResolvedValueOnce(new Response(corpo, { status: 503 }));

      await verificarFalha(executar('aprovar'), 503, /está indisponível/);
    });

    it.each(OPERACOES)(
      '%s responde 504 quando o gateway não responde a tempo',
      async (operacao) => {
        fetchSimulado.mockImplementationOnce(
          (_url, opcoes) =>
            new Promise((_resolver, rejeitar) => {
              aoAbortar(opcoes, rejeitar);
            }),
        );

        await verificarFalha(
          executar(operacao, criarGateway({ tempoLimiteMs: 10 })),
          504,
          /demorou para responder/,
        );
        verificarLog(operacao, 'sem resposta', 'TEMPO_ESGOTADO');
      },
    );

    it('responde 504 quando o tempo acaba durante a leitura do corpo', async () => {
      fetchSimulado.mockImplementationOnce((_url, opcoes) => {
        const corpo = new ReadableStream({
          start: (controle) => {
            aoAbortar(opcoes, (motivo) => controle.error(motivo));
          },
        });
        return Promise.resolve(new Response(corpo));
      });

      await verificarFalha(
        executar('aprovar', criarGateway({ tempoLimiteMs: 10 })),
        504,
        /demorou para responder/,
      );
      verificarLog('aprovar', 200, 'TEMPO_ESGOTADO');
    });

    it.each(OPERACOES)(
      '%s responde 502 quando há falha de rede',
      async (operacao) => {
        fetchSimulado.mockRejectedValueOnce(new TypeError('fetch failed'));

        await verificarFalha(
          executar(operacao),
          502,
          /comunicação com o gateway de pagamento falhou/,
        );
        verificarLog(operacao, 'sem resposta', 'FALHA_DE_REDE');
      },
    );

    it('responde 502 quando a conexão cai durante a leitura do corpo', async () => {
      const corpo = new ReadableStream({
        start: (controle) => controle.error(new TypeError('terminated')),
      });
      fetchSimulado.mockResolvedValueOnce(new Response(corpo));

      await verificarFalha(
        executar('aprovar'),
        502,
        /comunicação com o gateway de pagamento falhou/,
      );
      verificarLog('aprovar', 200, 'FALHA_DE_REDE');
    });

    function aoAbortar(
      opcoes: RequestInit | undefined,
      executarAoAbortar: (motivo: unknown) => void,
    ): void {
      const sinal = opcoes?.signal;
      sinal?.addEventListener('abort', () => executarAoAbortar(sinal.reason));
    }
  });

  describe('segredos', () => {
    const CORPO_COM_TOKEN = `{"erro":"dado-interno","token":"${TOKEN}"`;

    it.each([
      [
        'o fetch cita o cabeçalho no erro',
        () =>
          fetchSimulado.mockRejectedValueOnce(
            new TypeError(
              `Headers.append: "Bearer ${TOKEN}" is an invalid header value. dado-interno`,
            ),
          ),
      ],
      [
        'o JSON inválido contém o token',
        () => responderTexto(CORPO_COM_TOKEN, 200),
      ],
      [
        'a resposta incompleta contém o token',
        () => responder({ token: TOKEN, detalhe: 'dado-interno' }),
      ],
      [
        'o erro do gateway contém o token',
        () => responderTexto(CORPO_COM_TOKEN, 401),
      ],
    ])('não mostra dados sensíveis quando %s', async (_caso, preparar) => {
      preparar();

      const erro = await capturarErro(gateway.criarPagamento(NOVO_PAGAMENTO));
      const textos = [
        inspect(erro, { depth: null, showHidden: true }),
        String(erro.stack),
        JSON.stringify(erro.getResponse()),
        inspect(registrarLog.mock.calls, { depth: null }),
      ].join('\n');

      expect(registrarLog).toHaveBeenCalledOnce();
      expect(textos).not.toContain(TOKEN);
      expect(textos).not.toContain('Bearer');
      expect(textos).not.toContain('dado-interno');
    });

    it('não registra nada quando a operação dá certo', async () => {
      responder(criarCorpoCriacao(), 201);

      await gateway.criarPagamento(NOVO_PAGAMENTO);

      expect(registrarLog).not.toHaveBeenCalled();
    });
  });
});
