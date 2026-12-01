import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  HttpException,
  type INestApplication,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import requisitar, { type Response } from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource, EntityManager } from 'typeorm';
import { Campanha } from '../src/campanhas/campanha.entity.js';
import { GatewayPagamento } from '../src/gateway/gateway-pagamento.js';
import type {
  PagamentoRespostaDto,
  PaginaPagamentosDto,
} from '../src/pagamentos/dto/pagamento-resposta.dto.js';
import { EventoPagamento } from '../src/pagamentos/evento-pagamento.entity.js';
import { Pagamento } from '../src/pagamentos/pagamento.entity.js';
import {
  OrigemEventoPagamento,
  StatusPagamento,
} from '../src/pagamentos/pagamento.enums.js';
import { PagamentosService } from '../src/pagamentos/pagamentos.service.js';
import { Usuario } from '../src/usuarios/usuario.entity.js';
import { criarAplicacaoTeste } from './apoio/aplicacao-teste.js';
import { limparBanco } from './apoio/banco-teste.js';
import { CODIGO_PIX_FALSO, type GatewayFalso } from './apoio/gateway-falso.js';

const ROTA = '/api/pagamentos';
const ID_INEXISTENTE = 'c1f3a1de-7a53-4d0c-9a53-0d7c4f0f5b11';
const DATA_ISO = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;
const MENSAGEM_STATUS_MUDOU =
  'O status do pagamento mudou durante a operação. Consulte o pagamento de novo.';
const MENSAGEM_GATEWAY =
  'O gateway de pagamento está indisponível. Tente novamente em instantes.';

const { PENDENTE, APROVADO, RECUSADO, FALHOU, EXPIRADO, CANCELADO, ESTORNADO } =
  StatusPagamento;
const { API, USUARIO, SIMULACAO } = OrigemEventoPagamento;
const TODOS_OS_STATUS = Object.values(StatusPagamento);

const MUDANCAS_PERMITIDAS = [
  [PENDENTE, APROVADO],
  [PENDENTE, RECUSADO],
  [PENDENTE, FALHOU],
  [PENDENTE, EXPIRADO],
  [PENDENTE, CANCELADO],
  [APROVADO, ESTORNADO],
];

const MUDANCAS = TODOS_OS_STATUS.flatMap((atual) =>
  TODOS_OS_STATUS.map((novo) => ({
    atual,
    novo,
    permitida: MUDANCAS_PERMITIDAS.some(
      ([de, para]) => de === atual && para === novo,
    ),
  })),
);

const ACOES = [
  {
    nome: 'cancelar',
    rota: 'cancelar',
    dados: undefined,
    operacao: 'cancelar',
    de: PENDENTE,
    para: CANCELADO,
    origem: USUARIO,
  },
  {
    nome: 'estornar',
    rota: 'estornar',
    dados: undefined,
    operacao: 'estornar',
    de: APROVADO,
    para: ESTORNADO,
    origem: USUARIO,
  },
  {
    nome: 'simular aprovação',
    rota: 'simular',
    dados: { resultado: APROVADO },
    operacao: 'aprovar',
    de: PENDENTE,
    para: APROVADO,
    origem: SIMULACAO,
  },
  {
    nome: 'simular recusa',
    rota: 'simular',
    dados: { resultado: RECUSADO },
    operacao: 'recusar',
    de: PENDENTE,
    para: RECUSADO,
    origem: SIMULACAO,
  },
  {
    nome: 'simular expiração',
    rota: 'simular',
    dados: { resultado: EXPIRADO },
    operacao: 'expirar',
    de: PENDENTE,
    para: EXPIRADO,
    origem: SIMULACAO,
  },
] as const;

describe('Pagamentos (e2e)', () => {
  let app: INestApplication<App>;
  let conexao: DataSource;
  let gateway: GatewayFalso;
  let campanha: Campanha;
  let maria: Usuario;
  let joao: Usuario;

  beforeAll(async () => {
    app = await criarAplicacaoTeste();
    conexao = app.get(DataSource);
    gateway = app.get<GatewayPagamento, GatewayFalso>(GatewayPagamento);
  });

  beforeEach(async () => {
    await limparBanco(conexao);
    campanha = await criarCampanha();
    maria = await criarUsuario('maria@exemplo.com');
    joao = await criarUsuario('joao@exemplo.com');
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  function criarCampanha(dados: Partial<Campanha> = {}): Promise<Campanha> {
    return conexao.getRepository(Campanha).save({
      slug: 'horta',
      titulo: 'Horta',
      descricao: 'Uma horta para a escola.',
      valorMeta: '100.00',
      ...dados,
    });
  }

  function criarUsuario(email: string): Promise<Usuario> {
    return conexao
      .getRepository(Usuario)
      .save({ nome: 'Pessoa', email, senhaHash: 'hash-ficticio' });
  }

  function inserirPagamento(dados: Partial<Pagamento> = {}) {
    return conexao.getRepository(Pagamento).save({
      usuarioId: maria.id,
      campanhaId: campanha.id,
      valor: '10.00',
      idPagamentoProvedor: `falso_${randomUUID()}`,
      ...dados,
    });
  }

  async function enviar(
    metodo: 'get' | 'post',
    caminho: string,
    dados?: object,
    usuario: Usuario | null = maria,
  ): Promise<Response> {
    const requisicao = requisitar(app.getHttpServer())[metodo](
      `${ROTA}${caminho}`,
    );

    if (usuario) {
      const token = app.get(JwtService).sign({ sub: usuario.id });
      void requisicao.set('Authorization', `Bearer ${token}`);
    }

    return dados ? requisicao.send(dados) : requisicao;
  }

  function doar(dados: object = {}): Promise<Response> {
    return enviar('post', '', {
      campanhaId: campanha.id,
      valor: '39.90',
      ...dados,
    });
  }

  function conferirErro(
    resposta: Response,
    codigo: number,
    mensagem: unknown,
  ): void {
    expect(resposta.status).toBe(codigo);
    expect(resposta.body).toMatchObject({ codigo, mensagem });
  }

  function conferirErroValidacao(resposta: Response, mensagem: string): void {
    conferirErro(
      resposta,
      400,
      expect.arrayContaining([expect.stringContaining(mensagem)]),
    );
  }

  function conferirGatewayNaoChamado(): void {
    for (const operacao of Object.values(gateway)) {
      expect(operacao).not.toHaveBeenCalled();
    }
  }

  function buscarNoBanco(id: string): Promise<Pagamento> {
    return conexao.getRepository(Pagamento).findOneByOrFail({ id });
  }

  function listarEventos(pagamentoId: string): Promise<EventoPagamento[]> {
    return conexao
      .getRepository(EventoPagamento)
      .find({ where: { pagamentoId }, order: { criadoEm: 'ASC' } });
  }

  async function conferirSemMudanca(
    id: string,
    status: StatusPagamento,
  ): Promise<void> {
    expect((await buscarNoBanco(id)).status).toBe(status);
    expect(await listarEventos(id)).toEqual([]);
  }

  async function contarTransacoesAbertas(): Promise<number> {
    const [{ total }] = await conexao.query<{ total: number }[]>(
      `SELECT COUNT(*)::int AS total FROM pg_stat_activity
       WHERE datname = current_database() AND state LIKE 'idle in transaction%'`,
    );
    return total;
  }

  describe('POST /api/pagamentos', () => {
    it('cria o pagamento pendente, com o código PIX e o primeiro evento', async () => {
      const resposta = await doar({ mensagem: '  Parabéns!  ' });

      const { id } = resposta.body as PagamentoRespostaDto;
      const { idPagamentoProvedor } = await buscarNoBanco(id);
      expect(resposta.status).toBe(201);
      expect(resposta.body).toEqual({
        id: expect.any(String),
        campanha: { id: campanha.id, slug: 'horta', titulo: 'Horta' },
        valor: '39.90',
        status: PENDENTE,
        mensagem: 'Parabéns!',
        motivoFalha: null,
        criadoEm: expect.stringMatching(DATA_ISO),
        atualizadoEm: expect.stringMatching(DATA_ISO),
        idPagamentoProvedor,
        codigoPix: CODIGO_PIX_FALSO,
        eventos: [
          {
            statusAnterior: null,
            statusNovo: PENDENTE,
            origem: API,
            criadoEm: expect.stringMatching(DATA_ISO),
          },
        ],
      });
      expect(idPagamentoProvedor).toMatch(/^falso_/);
      expect(gateway.criarPagamento).toHaveBeenCalledExactlyOnceWith({
        referencia: id,
        valor: '39.90',
      });
    });

    it('salva o pagamento e o evento antes de chamar o gateway, sem transação aberta', async () => {
      const verificar = vi.fn<(dados: object) => void>();
      gateway.criarPagamento.mockImplementationOnce(async ({ referencia }) => {
        const { status, idPagamentoProvedor } = await buscarNoBanco(referencia);
        verificar({
          status,
          idPagamentoProvedor,
          eventos: (await listarEventos(referencia)).length,
          transacoesAbertas: await contarTransacoesAbertas(),
        });
        return {
          idPagamentoProvedor: 'falso_1',
          status: PENDENTE,
          codigoPix: CODIGO_PIX_FALSO,
        };
      });

      expect((await doar()).status).toBe(201);
      expect(verificar).toHaveBeenCalledExactlyOnceWith({
        status: PENDENTE,
        idPagamentoProvedor: null,
        eventos: 1,
        transacoesAbertas: 0,
      });
    });

    it('não salva o pagamento nem chama o gateway se o primeiro evento falhar', async () => {
      vi.spyOn(EntityManager.prototype, 'insert').mockRejectedValueOnce(
        new Error('falha ao salvar o evento'),
      );

      const resposta = await doar();

      expect(resposta.status).toBe(500);
      expect(await conexao.getRepository(Pagamento).count()).toBe(0);
      conferirGatewayNaoChamado();
    });

    it('marca como FALHOU, devolve o erro do gateway e mantém a tentativa no histórico', async () => {
      gateway.criarPagamento.mockRejectedValueOnce(
        new HttpException(MENSAGEM_GATEWAY, 503),
      );

      conferirErro(await doar(), 503, MENSAGEM_GATEWAY);

      const historico = await enviar('get', '');
      expect(historico.body).toMatchObject({
        total: 1,
        itens: [{ status: FALHOU, motivoFalha: MENSAGEM_GATEWAY }],
      });
      const [{ id }] = (historico.body as PaginaPagamentosDto).itens;
      expect((await enviar('get', `/${id}`)).body).toMatchObject({
        idPagamentoProvedor: null,
        codigoPix: null,
        eventos: [
          { statusAnterior: null, statusNovo: PENDENTE, origem: API },
          { statusAnterior: PENDENTE, statusNovo: FALHOU, origem: API },
        ],
      });
      expect(gateway.criarPagamento).toHaveBeenCalledTimes(1);
    });

    it('não mostra detalhes de um erro inesperado', async () => {
      gateway.criarPagamento.mockRejectedValueOnce(
        new Error('token-secreto-do-gateway'),
      );

      const resposta = await doar();

      conferirErro(resposta, 500, 'Erro interno. Tente novamente mais tarde.');
      const historico = await enviar('get', '');
      expect(historico.body).toMatchObject({
        itens: [
          {
            status: FALHOU,
            motivoFalha: 'Não foi possível criar o pagamento.',
          },
        ],
      });
      expect(resposta.text + historico.text).not.toContain('token-secreto');
    });

    it('marca como FALHOU quando o gateway repete um ID já usado', async () => {
      const primeiro = await inserirPagamento();
      gateway.criarPagamento.mockResolvedValueOnce({
        idPagamentoProvedor: primeiro.idPagamentoProvedor!,
        status: PENDENTE,
        codigoPix: CODIGO_PIX_FALSO,
      });
      const mensagem =
        'O gateway de pagamento devolveu um ID que já está em uso.';

      conferirErro(await doar(), 502, mensagem);

      expect((await enviar('get', '?status=FALHOU')).body).toMatchObject({
        total: 1,
        itens: [{ motivoFalha: mensagem }],
      });
      await conferirSemMudanca(primeiro.id, PENDENTE);
    });

    it.each([
      [APROVADO, null],
      [RECUSADO, null],
      [EXPIRADO, null],
      [CANCELADO, null],
      [FALHOU, 'O gateway de pagamento informou que o pagamento falhou.'],
    ])(
      'aplica o status %s devolvido pelo gateway',
      async (status, motivoFalha) => {
        gateway.criarPagamento.mockResolvedValueOnce({
          idPagamentoProvedor: 'falso_1',
          status,
          codigoPix: CODIGO_PIX_FALSO,
        });

        const resposta = await doar();

        expect(resposta.status).toBe(201);
        expect(resposta.body).toMatchObject({
          status,
          motivoFalha,
          idPagamentoProvedor: 'falso_1',
          eventos: [
            { statusAnterior: null, statusNovo: PENDENTE, origem: API },
            { statusAnterior: PENDENTE, statusNovo: status, origem: API },
          ],
        });
      },
    );

    it('responde 409 e continua PENDENTE se o gateway devolver um status proibido', async () => {
      gateway.criarPagamento.mockResolvedValueOnce({
        idPagamentoProvedor: 'falso_1',
        status: ESTORNADO,
        codigoPix: CODIGO_PIX_FALSO,
      });

      conferirErro(
        await doar(),
        409,
        'Um pagamento com status PENDENTE não pode mudar para ESTORNADO.',
      );

      const [pagamento] = await conexao.getRepository(Pagamento).find();
      expect(pagamento).toMatchObject({
        status: PENDENTE,
        idPagamentoProvedor: 'falso_1',
        codigoPix: CODIGO_PIX_FALSO,
      });
      expect(await listarEventos(pagamento.id)).toHaveLength(1);
    });

    it.each([
      ['1', '1.00'],
      ['1.00', '1.00'],
      ['1.01', '1.01'],
      ['39.9', '39.90'],
      ['9999.99', '9999.99'],
      ['10000.00', '10000.00'],
    ])('aceita o valor "%s" e devolve "%s"', async (valor, esperado) => {
      const resposta = await doar({ valor });

      expect(resposta.status).toBe(201);
      expect(resposta.body).toMatchObject({ valor: esperado });
    });

    it.each([
      ['abaixo do mínimo', '0.99'],
      ['acima do máximo', '10000.01'],
      ['zerado', '0.00'],
      ['negativo', '-10.00'],
      ['com 3 casas decimais', '10.001'],
      ['com vírgula', '39,90'],
      ['em notação científica', '1e3'],
      ['numérico', 39.9],
      ['nulo', null],
      ['ausente', undefined],
    ])('recusa valor %s com 400', async (_caso, valor) => {
      conferirErroValidacao(
        await doar({ valor }),
        'O valor deve ser um texto entre "1.00" e "10000.00"',
      );
      expect(await conexao.getRepository(Pagamento).count()).toBe(0);
      conferirGatewayNaoChamado();
    });

    it.each([
      ['omitida', undefined, null],
      ['vazia', '', null],
      ['só com espaços', '   ', null],
      ['com quebra de linha', 'Linha 1\nLinha 2', 'Linha 1\nLinha 2'],
      [
        'com 280 letras e espaços nas pontas',
        ` ${'a'.repeat(280)} `,
        'a'.repeat(280),
      ],
      ['com 280 emojis', '😀'.repeat(280), '😀'.repeat(280)],
    ])('aceita mensagem %s', async (_caso, mensagem, esperada) => {
      const resposta = await doar({ mensagem });

      expect(resposta.status).toBe(201);
      expect(resposta.body).toMatchObject({ mensagem: esperada });
    });

    it.each([
      ['nula', null],
      ['com 281 letras', 'a'.repeat(281)],
      ['com 281 emojis', '😀'.repeat(281)],
      ['com seletores invisíveis além do limite', '❤️'.repeat(141)],
      ['com caractere nulo', 'Oi\0'],
      ['numérica', 123],
      ['em lista', ['Oi']],
    ])('recusa mensagem %s com 400', async (_caso, mensagem) => {
      conferirErroValidacao(
        await doar({ mensagem }),
        'A mensagem deve ser um texto de até 280 caracteres',
      );
      expect(await conexao.getRepository(Pagamento).count()).toBe(0);
    });

    it.each([
      ['inexistente', () => Promise.resolve(ID_INEXISTENTE)],
      [
        'inativa',
        async () => (await criarCampanha({ slug: 'inativa', ativa: false })).id,
      ],
    ])('responde 404 para campanha %s', async (_caso, obterId) => {
      conferirErro(
        await doar({ campanhaId: await obterId() }),
        404,
        'Campanha não encontrada.',
      );
      expect(await conexao.getRepository(Pagamento).count()).toBe(0);
      conferirGatewayNaoChamado();
    });

    it.each([['horta'], [null], [undefined], [123]])(
      'recusa campanhaId igual a %j com 400',
      async (campanhaId) => {
        conferirErroValidacao(
          await doar({ campanhaId }),
          'O ID da campanha deve ser um UUID.',
        );
      },
    );

    it.each(['status', 'usuarioId', 'idPagamentoProvedor'])(
      'recusa o campo "%s", que o usuário não pode definir',
      async (campo) => {
        conferirErroValidacao(
          await doar({ [campo]: APROVADO }),
          `O campo "${campo}" não é permitido.`,
        );
      },
    );
  });

  describe('acesso', () => {
    const rotas = [
      ['post', '', {}],
      ['get', '', undefined],
      ['get', '/:id', undefined],
      ...ACOES.map(
        ({ rota, dados }) => ['post', `/:id/${rota}`, dados] as const,
      ),
    ] as const;
    const rotasComId = rotas.filter(([, caminho]) => caminho !== '');

    it.each(rotas)(
      '%s %s responde 401 sem login',
      async (metodo, caminho, dados) => {
        const { id } = await inserirPagamento();

        const resposta = await enviar(
          metodo,
          caminho.replace(':id', id),
          dados,
          null,
        );

        conferirErro(resposta, 401, 'Faça login para continuar.');
        conferirGatewayNaoChamado();
      },
    );

    it.each(rotasComId)(
      '%s %s responde 404 para o pagamento de outra pessoa, com dados %j',
      async (metodo, caminho, dados) => {
        const status = caminho.endsWith('estornar') ? APROVADO : PENDENTE;
        const { id } = await inserirPagamento({ status });

        const resposta = await enviar(
          metodo,
          caminho.replace(':id', id),
          dados,
          joao,
        );

        conferirErro(resposta, 404, 'Pagamento não encontrado.');
        conferirGatewayNaoChamado();
        await conferirSemMudanca(id, status);
      },
    );

    it.each(rotasComId)(
      '%s %s responde 404 para um ID inexistente e 400 se não for UUID, com dados %j',
      async (metodo, caminho, dados) => {
        conferirErro(
          await enviar(metodo, caminho.replace(':id', ID_INEXISTENTE), dados),
          404,
          'Pagamento não encontrado.',
        );
        conferirErro(
          await enviar(metodo, caminho.replace(':id', '123'), dados),
          400,
          'O ID do pagamento deve ser um UUID.',
        );
      },
    );
  });

  describe('GET /api/pagamentos/:id', () => {
    it('mostra os eventos em ordem cronológica, só com os campos documentados', async () => {
      const { id } = await inserirPagamento({ status: ESTORNADO });
      const criarEvento = (
        statusAnterior: StatusPagamento | null,
        statusNovo: StatusPagamento,
        segundo: number,
      ) => ({
        pagamentoId: id,
        statusAnterior,
        statusNovo,
        origem: API,
        criadoEm: new Date(Date.UTC(2026, 0, 1, 12, 0, segundo)),
      });
      await conexao
        .getRepository(EventoPagamento)
        .insert([
          criarEvento(APROVADO, ESTORNADO, 3),
          criarEvento(null, PENDENTE, 1),
          criarEvento(PENDENTE, APROVADO, 2),
        ]);

      const resposta = await enviar('get', `/${id}`);

      expect(resposta.status).toBe(200);
      expect((resposta.body as PagamentoRespostaDto).eventos).toEqual([
        {
          statusAnterior: null,
          statusNovo: PENDENTE,
          origem: API,
          criadoEm: '2026-01-01T12:00:01.000Z',
        },
        {
          statusAnterior: PENDENTE,
          statusNovo: APROVADO,
          origem: API,
          criadoEm: '2026-01-01T12:00:02.000Z',
        },
        {
          statusAnterior: APROVADO,
          statusNovo: ESTORNADO,
          origem: API,
          criadoEm: '2026-01-01T12:00:03.000Z',
        },
      ]);
    });

    it('usa só o nosso banco, mesmo se o gateway informar outro status', async () => {
      const { id } = await inserirPagamento();

      const resposta = await enviar('get', `/${id}`);

      expect(resposta.body).toMatchObject({ status: PENDENTE });
      conferirGatewayNaoChamado();
      await conferirSemMudanca(id, PENDENTE);
    });

    it('continua mostrando o pagamento quando a campanha é desativada', async () => {
      const { id } = await inserirPagamento();
      await conexao
        .getRepository(Campanha)
        .update({ id: campanha.id }, { ativa: false });

      const resposta = await enviar('get', `/${id}`);

      expect(resposta.status).toBe(200);
      expect(resposta.body).toMatchObject({ campanha: { slug: 'horta' } });
    });
  });

  describe('GET /api/pagamentos', () => {
    async function listar(consulta = ''): Promise<PaginaPagamentosDto> {
      const resposta = await enviar('get', consulta);
      expect(resposta.status).toBe(200);
      return resposta.body as PaginaPagamentosDto;
    }

    function inserirNoDia(dia: number, dados: Partial<Pagamento> = {}) {
      return inserirPagamento({
        valor: `${dia}.00`,
        criadoEm: new Date(Date.UTC(2026, 0, dia)),
        ...dados,
      });
    }

    const listarValores = ({ itens }: PaginaPagamentosDto) =>
      itens.map(({ valor }) => valor);

    it('lista só os pagamentos do usuário, do mais recente para o mais antigo', async () => {
      await inserirNoDia(2);
      await inserirNoDia(3);
      await inserirNoDia(1);
      await inserirNoDia(4, { usuarioId: joao.id });

      const pagina = await listar();

      expect(listarValores(pagina)).toEqual(['3.00', '2.00', '1.00']);
      expect(pagina).toMatchObject({ total: 3, pagina: 1, limite: 10 });
      expect(pagina.itens[0]).toEqual({
        id: expect.any(String),
        campanha: { id: campanha.id, slug: 'horta', titulo: 'Horta' },
        valor: '3.00',
        status: PENDENTE,
        mensagem: null,
        motivoFalha: null,
        criadoEm: '2026-01-03T00:00:00.000Z',
        atualizadoEm: expect.stringMatching(DATA_ISO),
      });
    });

    it('devolve uma lista vazia quando não há pagamentos', async () => {
      expect(await listar()).toEqual({
        itens: [],
        total: 0,
        pagina: 1,
        limite: 10,
      });
    });

    it.each(TODOS_OS_STATUS)('filtra pelo status %s', async (status) => {
      for (const statusExistente of TODOS_OS_STATUS) {
        await inserirPagamento({ status: statusExistente });
      }
      await inserirPagamento({ status, usuarioId: joao.id });

      const pagina = await listar(`?status=${status}`);

      expect(pagina.total).toBe(1);
      expect(pagina.itens.map((item) => item.status)).toEqual([status]);
    });

    it('divide o histórico em páginas e conta o total com o filtro', async () => {
      for (let dia = 1; dia <= 5; dia++) {
        await inserirNoDia(dia, { status: APROVADO });
      }
      await inserirNoDia(6);

      const primeira = await listar('?status=APROVADO&pagina=1&limite=2');
      const ultima = await listar('?status=APROVADO&pagina=3&limite=2');
      const depoisDoFim = await listar('?status=APROVADO&pagina=4&limite=2');

      expect(listarValores(primeira)).toEqual(['5.00', '4.00']);
      expect(primeira).toMatchObject({ total: 5, pagina: 1, limite: 2 });
      expect(listarValores(ultima)).toEqual(['1.00']);
      expect(ultima).toMatchObject({ total: 5, pagina: 3, limite: 2 });
      expect(depoisDoFim).toEqual({
        itens: [],
        total: 5,
        pagina: 4,
        limite: 2,
      });
    });

    it('não repete nem pula pagamentos criados no mesmo instante', async () => {
      const ids: string[] = [];
      for (let indice = 0; indice < 6; indice++) {
        ids.push((await inserirNoDia(1)).id);
      }

      const paginas = [
        await listar('?limite=2&pagina=1'),
        await listar('?limite=2&pagina=2'),
        await listar('?limite=2&pagina=3'),
      ];

      expect(paginas.flatMap(({ itens }) => itens.map(({ id }) => id))).toEqual(
        ids.sort().reverse(),
      );
    });

    it('usa 10 itens por página como padrão e aceita até 50', async () => {
      for (let indice = 0; indice < 11; indice++) {
        await inserirPagamento();
      }

      expect((await listar()).itens).toHaveLength(10);
      expect((await listar('?limite=50')).itens).toHaveLength(11);
      expect((await listar('?pagina=1000000&limite=50')).itens).toEqual([]);
    });

    it.each([
      ['status=PAGO', 'O status deve ser um destes: PENDENTE, APROVADO'],
      ['status=', 'O status deve ser um destes'],
      ['status=APROVADO&status=PENDENTE', 'O status deve ser um destes'],
      ['pagina=0', 'A página deve ser pelo menos 1.'],
      ['pagina=1.5', 'A página deve ser um número inteiro.'],
      ['pagina=abc', 'A página deve ser um número inteiro.'],
      ['pagina=1e308', 'A página deve ser no máximo 1000000.'],
      ['limite=0', 'O limite deve ser pelo menos 1.'],
      ['limite=51', 'O limite deve ser no máximo 50.'],
      ['limite=abc', 'O limite deve ser um número inteiro.'],
      ['usuarioId=1', 'O campo "usuarioId" não é permitido.'],
    ])('recusa "%s" com 400', async (consulta, mensagem) => {
      conferirErroValidacao(await enviar('get', `?${consulta}`), mensagem);
    });
  });

  describe('mudarStatus', () => {
    function mudarStatus(
      pagamentoId: string,
      statusAtual: StatusPagamento,
      statusNovo: StatusPagamento,
      origem = OrigemEventoPagamento.WEBHOOK,
    ): Promise<void> {
      return app
        .get(PagamentosService)
        .mudarStatus({ pagamentoId, statusAtual, statusNovo, origem });
    }

    it.each(MUDANCAS.filter(({ permitida }) => permitida))(
      'muda de $atual para $novo e registra um evento',
      async ({ atual, novo }) => {
        const { id } = await inserirPagamento({ status: atual });
        const outro = await inserirPagamento({ status: atual });

        await mudarStatus(id, atual, novo);

        expect((await buscarNoBanco(id)).status).toBe(novo);
        expect(await listarEventos(id)).toMatchObject([
          {
            statusAnterior: atual,
            statusNovo: novo,
            origem: OrigemEventoPagamento.WEBHOOK,
          },
        ]);
        await conferirSemMudanca(outro.id, atual);
      },
    );

    it.each(MUDANCAS.filter(({ permitida }) => !permitida))(
      'recusa mudar de $atual para $novo',
      async ({ atual, novo }) => {
        const { id } = await inserirPagamento({ status: atual });

        await expect(mudarStatus(id, atual, novo)).rejects.toThrow(
          new ConflictException(
            `Um pagamento com status ${atual} não pode mudar para ${novo}.`,
          ),
        );
        await conferirSemMudanca(id, atual);
      },
    );

    it('recusa a mudança se o status no banco não for mais o esperado', async () => {
      const { id } = await inserirPagamento({ status: CANCELADO });

      await expect(mudarStatus(id, PENDENTE, APROVADO)).rejects.toThrow(
        new ConflictException(MENSAGEM_STATUS_MUDOU),
      );
      await conferirSemMudanca(id, CANCELADO);
    });

    it('desfaz a mudança de status se o evento não puder ser salvo', async () => {
      const { id } = await inserirPagamento();

      await expect(
        mudarStatus(
          id,
          PENDENTE,
          APROVADO,
          'ORIGEM_INVALIDA' as OrigemEventoPagamento,
        ),
      ).rejects.toThrow('ORIGEM_INVALIDA');
      await conferirSemMudanca(id, PENDENTE);
    });
  });

  describe('cancelamento, estorno e simulação', () => {
    it.each(ACOES)(
      '$nome muda de $de para $para depois que o gateway confirma',
      async ({ rota, dados, operacao, de, para, origem }) => {
        const { id, idPagamentoProvedor } = await inserirPagamento({
          status: de,
        });
        const verificar = vi.fn<(dados: object) => void>();
        gateway[operacao].mockImplementationOnce(async (idNoGateway) => {
          verificar({
            idNoGateway,
            status: (await buscarNoBanco(id)).status,
            transacoesAbertas: await contarTransacoesAbertas(),
          });
          return { idPagamentoProvedor: idNoGateway, status: para };
        });

        const resposta = await enviar('post', `/${id}/${rota}`, dados);

        expect(resposta.status).toBe(200);
        expect(resposta.body).toMatchObject({
          id,
          status: para,
          motivoFalha: null,
          eventos: [{ statusAnterior: de, statusNovo: para, origem }],
        });
        expect((await buscarNoBanco(id)).status).toBe(para);
        expect(verificar).toHaveBeenCalledExactlyOnceWith({
          idNoGateway: idPagamentoProvedor,
          status: de,
          transacoesAbertas: 0,
        });
        for (const [nome, chamada] of Object.entries(gateway)) {
          expect(chamada).toHaveBeenCalledTimes(nome === operacao ? 1 : 0);
        }
      },
    );

    it.each(
      ACOES.flatMap((acao) =>
        TODOS_OS_STATUS.filter((status) => status !== acao.de).map(
          (status) => ({ ...acao, status }),
        ),
      ),
    )(
      '$nome responde 409 para um pagamento $status, sem chamar o gateway',
      async ({ rota, dados, para, status }) => {
        const { id } = await inserirPagamento({ status });

        conferirErro(
          await enviar('post', `/${id}/${rota}`, dados),
          409,
          `Um pagamento com status ${status} não pode mudar para ${para}.`,
        );
        conferirGatewayNaoChamado();
        await conferirSemMudanca(id, status);
      },
    );

    it.each(ACOES)(
      '$nome mantém o status e devolve o erro quando o gateway falha',
      async ({ rota, dados, operacao, de }) => {
        const { id } = await inserirPagamento({ status: de });
        gateway[operacao].mockRejectedValueOnce(
          new HttpException(MENSAGEM_GATEWAY, 503),
        );

        conferirErro(
          await enviar('post', `/${id}/${rota}`, dados),
          503,
          MENSAGEM_GATEWAY,
        );
        expect(gateway[operacao]).toHaveBeenCalledTimes(1);
        expect((await buscarNoBanco(id)).motivoFalha).toBeNull();
        await conferirSemMudanca(id, de);
      },
    );

    it.each(ACOES)(
      '$nome responde 409 se o pagamento não tiver ID do gateway',
      async ({ rota, dados, de }) => {
        const { id } = await inserirPagamento({
          status: de,
          idPagamentoProvedor: null,
        });

        conferirErro(
          await enviar('post', `/${id}/${rota}`, dados),
          409,
          'O pagamento não tem um ID do gateway, então esta ação não está disponível.',
        );
        conferirGatewayNaoChamado();
        await conferirSemMudanca(id, de);
      },
    );

    it.each([
      ...TODOS_OS_STATUS.filter(
        (status) => ![APROVADO, RECUSADO, EXPIRADO].includes(status),
      ),
      'aprovado',
      '',
      null,
      undefined,
      [APROVADO],
    ])('recusa simular o resultado %j com 400', async (resultado) => {
      const { id } = await inserirPagamento();

      conferirErroValidacao(
        await enviar('post', `/${id}/simular`, { resultado }),
        'O resultado deve ser um destes: APROVADO, RECUSADO, EXPIRADO.',
      );
      conferirGatewayNaoChamado();
      await conferirSemMudanca(id, PENDENTE);
    });

    it('soma a doação aprovada na campanha e desconta depois do estorno', async () => {
      const { id } = (await doar()).body as PagamentoRespostaDto;
      const buscarValorArrecadado = async () => {
        const resposta = await requisitar(app.getHttpServer()).get(
          '/api/campanhas/horta',
        );
        return (resposta.body as { valorArrecadado: string }).valorArrecadado;
      };
      expect(await buscarValorArrecadado()).toBe('0.00');

      await enviar('post', `/${id}/simular`, { resultado: APROVADO });
      expect(await buscarValorArrecadado()).toBe('39.90');

      const { body } = await enviar('post', `/${id}/estornar`);
      expect(await buscarValorArrecadado()).toBe('0.00');
      expect(body).toMatchObject({
        status: ESTORNADO,
        eventos: [
          { statusAnterior: null, statusNovo: PENDENTE, origem: API },
          {
            statusAnterior: PENDENTE,
            statusNovo: APROVADO,
            origem: SIMULACAO,
          },
          { statusAnterior: APROVADO, statusNovo: ESTORNADO, origem: USUARIO },
        ],
      });
    });
  });

  describe('simulação desligada', () => {
    let config: ConfigService;

    beforeEach(() => {
      config = app.get(ConfigService);
      config.set('PAYMENT_SIMULATION_ENABLED', false);
    });

    afterEach(() => {
      config.set('PAYMENT_SIMULATION_ENABLED', true);
    });

    it.each([
      ['válidos', { resultado: APROVADO }],
      ['inválidos', { resultado: 'PAGO' }],
    ])(
      'responde 403 com dados %s, sem chamar o gateway',
      async (_caso, dados) => {
        const { id } = await inserirPagamento();

        conferirErro(
          await enviar('post', `/${id}/simular`, dados),
          403,
          'A simulação de pagamentos está desligada.',
        );
        conferirGatewayNaoChamado();
        await conferirSemMudanca(id, PENDENTE);
      },
    );

    it('continua exigindo login e não impede o cancelamento', async () => {
      const { id } = await inserirPagamento();
      const dados = { resultado: APROVADO };

      expect((await enviar('post', `/${id}/simular`, dados, null)).status).toBe(
        401,
      );
      expect((await enviar('post', `/${id}/cancelar`)).status).toBe(200);
    });
  });

  describe('simulações simultâneas', () => {
    it.each([
      [APROVADO, APROVADO],
      [APROVADO, RECUSADO],
    ])(
      'com %s e %s, só uma muda o status e gera um evento',
      async (...resultados) => {
        const { id } = await inserirPagamento();
        esperarDuasChamadas();

        const respostas = await Promise.all(
          resultados.map((resultado) =>
            enviar('post', `/${id}/simular`, { resultado }),
          ),
        );

        const aceita = respostas.find(({ status }) => status === 200);
        const recusada = respostas.find(({ status }) => status === 409);
        expect(aceita).toBeDefined();
        expect(recusada?.body).toMatchObject({
          mensagem: MENSAGEM_STATUS_MUDOU,
        });

        const { status } = aceita!.body as PagamentoRespostaDto;
        expect(resultados).toContain(status);
        expect((await buscarNoBanco(id)).status).toBe(status);
        expect(await listarEventos(id)).toMatchObject([
          { statusAnterior: PENDENTE, statusNovo: status, origem: SIMULACAO },
        ]);
        expect(
          gateway.aprovar.mock.calls.length + gateway.recusar.mock.calls.length,
        ).toBe(2);
      },
    );

    function esperarDuasChamadas(): void {
      let chamadas = 0;
      let liberar: () => void;
      const duasChegaram = new Promise<void>((resolver) => {
        liberar = resolver;
      });

      const criarEspera =
        (status: StatusPagamento) => async (idPagamentoProvedor: string) => {
          chamadas += 1;
          if (chamadas === 2) {
            liberar();
          }
          await duasChegaram;
          return { idPagamentoProvedor, status };
        };

      gateway.aprovar.mockImplementation(criarEspera(APROVADO));
      gateway.recusar.mockImplementation(criarEspera(RECUSADO));
    }
  });
});
