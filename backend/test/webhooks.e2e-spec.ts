import { createHmac, randomUUID } from 'node:crypto';
import { type INestApplication, Logger } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import requisitar, { type Response } from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource, EntityManager, type Repository } from 'typeorm';
import { Campanha } from '../src/campanhas/campanha.entity.js';
import { EventoPagamento } from '../src/pagamentos/evento-pagamento.entity.js';
import { Pagamento } from '../src/pagamentos/pagamento.entity.js';
import {
  OrigemEventoPagamento,
  StatusPagamento,
} from '../src/pagamentos/pagamento.enums.js';
import { Usuario } from '../src/usuarios/usuario.entity.js';
import { VARIAVEIS_TESTE } from './apoio/ambiente-teste.js';
import { criarAplicacaoTeste } from './apoio/aplicacao-teste.js';
import { limparBanco } from './apoio/banco-teste.js';

const ROTA = '/api/webhooks/juntos-se-faz';
const TIMESTAMP = 'x-webhook-timestamp';
const ASSINATURA = 'x-webhook-assinatura';
const PROCESSADO = { recebido: true, processado: true };
const NAO_PROCESSADO = { recebido: true, processado: false };
const MENSAGEM_NAO_AUTENTICO =
  'A assinatura ou o horário do webhook é inválido.';

const { PENDENTE, APROVADO, RECUSADO, FALHOU, EXPIRADO, CANCELADO, ESTORNADO } =
  StatusPagamento;

type Cabecalhos = Record<string, string>;

describe('Webhook do gateway (e2e)', () => {
  let app: INestApplication<App>;
  let conexao: DataSource;
  let pagamento: Pagamento;

  beforeAll(async () => {
    app = await criarAplicacaoTeste();
    conexao = app.get(DataSource);
  });

  beforeEach(async () => {
    await limparBanco(conexao);
    pagamento = await inserirPagamento();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  async function inserirPagamento(
    dados: Partial<Pagamento> = {},
  ): Promise<Pagamento> {
    const sufixo = randomUUID();
    const usuario = await conexao.getRepository(Usuario).save({
      nome: 'Pessoa',
      email: `${sufixo}@exemplo.com`,
      senhaHash: 'hash-ficticio',
    });
    const campanha = await conexao.getRepository(Campanha).save({
      slug: sufixo,
      titulo: 'Horta',
      descricao: 'Uma horta para a escola.',
      valorMeta: '100.00',
    });

    return conexao.getRepository(Pagamento).save({
      usuarioId: usuario.id,
      campanhaId: campanha.id,
      valor: '10.00',
      idPagamentoProvedor: `falso_${sufixo}`,
      ...dados,
    });
  }

  function criarCorpo(dados: object = {}): string {
    return JSON.stringify({
      idEvento: 'evt_1',
      idPagamento: pagamento.idPagamentoProvedor,
      status: 'approved',
      ...dados,
    });
  }

  function criarTimestamp(diferencaEmSegundos = 0): string {
    return String(Math.floor(Date.now() / 1000) + diferencaEmSegundos);
  }

  function assinar(
    corpo: string,
    timestamp = criarTimestamp(),
    segredo = VARIAVEIS_TESTE.WEBHOOK_SECRET,
  ) {
    return {
      [TIMESTAMP]: timestamp,
      [ASSINATURA]: createHmac('sha256', segredo)
        .update(`${timestamp}.${corpo}`)
        .digest('hex'),
    };
  }

  async function enviarCorpo(
    corpo: string,
    cabecalhos: Cabecalhos = assinar(corpo),
  ): Promise<Response> {
    return requisitar(app.getHttpServer())
      .post(ROTA)
      .set('Content-Type', 'application/json')
      .set(cabecalhos)
      .send(corpo);
  }

  function enviar(dados: object = {}): Promise<Response> {
    return enviarCorpo(criarCorpo(dados));
  }

  function conferirResposta(resposta: Response, esperada: object): void {
    expect(resposta.status).toBe(200);
    expect(resposta.body).toEqual(esperada);
  }

  function conferirErro(
    resposta: Response,
    codigo: number,
    mensagem: unknown,
  ): void {
    expect(resposta.status).toBe(codigo);
    expect(resposta.body).toMatchObject({ codigo, mensagem });
  }

  function buscarNoBanco(id = pagamento.id): Promise<Pagamento> {
    return conexao.getRepository(Pagamento).findOneByOrFail({ id });
  }

  function listarEventos(): Promise<EventoPagamento[]> {
    return conexao.getRepository(EventoPagamento).find();
  }

  async function conferirSemMudanca(status = PENDENTE): Promise<void> {
    expect((await buscarNoBanco()).status).toBe(status);
    expect(await listarEventos()).toEqual([]);
  }

  describe('evento válido', () => {
    it.each([
      ['approved', PENDENTE, APROVADO, null],
      ['declined', PENDENTE, RECUSADO, null],
      [
        'failed',
        PENDENTE,
        FALHOU,
        'O gateway de pagamento informou que o pagamento falhou.',
      ],
      ['expired', PENDENTE, EXPIRADO, null],
      ['cancelled', PENDENTE, CANCELADO, null],
      ['refunded', APROVADO, ESTORNADO, null],
    ])(
      '"%s" muda o status de %s para %s e registra o evento',
      async (status, statusAnterior, statusNovo, motivoFalha) => {
        pagamento = await inserirPagamento({ status: statusAnterior });
        const outro = await inserirPagamento({ status: statusAnterior });

        conferirResposta(await enviar({ status }), PROCESSADO);

        expect(await buscarNoBanco()).toMatchObject({
          status: statusNovo,
          motivoFalha,
        });
        expect((await buscarNoBanco(outro.id)).status).toBe(statusAnterior);
        expect(await listarEventos()).toMatchObject([
          {
            pagamentoId: pagamento.id,
            statusAnterior,
            statusNovo,
            origem: OrigemEventoPagamento.WEBHOOK,
            idEventoExterno: 'evt_1',
          },
        ]);
      },
    );

    it('usa o corpo original na assinatura, com espaços, acentos e campos em outra ordem', async () => {
      const corpo = `{ "status" : "approved",\n\t"idPagamento":"${pagamento.idPagamentoProvedor}", "idEvento": "evt_doação_\\u00e9" }`;

      conferirResposta(await enviarCorpo(corpo), PROCESSADO);
      expect(await listarEventos()).toMatchObject([
        { idEventoExterno: 'evt_doação_é' },
      ]);
    });

    it.each([-290, 290])(
      'aceita um aviso com %i segundos de diferença',
      async (diferenca) => {
        const corpo = criarCorpo();

        conferirResposta(
          await enviarCorpo(corpo, assinar(corpo, criarTimestamp(diferenca))),
          PROCESSADO,
        );
      },
    );

    it('muda o status e salva o evento na mesma transação do banco', async () => {
      conferirResposta(await enviar(), PROCESSADO);

      expect(
        await conexao.query(
          `SELECT pagamento.xmin = evento.xmin AS "mesmaTransacao"
           FROM pagamentos pagamento
           JOIN eventos_pagamento evento ON evento.pagamento_id = pagamento.id`,
        ),
      ).toEqual([{ mesmaTransacao: true }]);
    });

    it('desfaz a mudança se o evento não puder ser salvo e aceita o reenvio', async () => {
      vi.spyOn(EntityManager.prototype, 'insert').mockRejectedValueOnce(
        new Error('falha ao salvar o evento'),
      );

      conferirErro(
        await enviar(),
        500,
        'Erro interno. Tente novamente mais tarde.',
      );
      await conferirSemMudanca();

      conferirResposta(await enviar(), PROCESSADO);
      expect((await buscarNoBanco()).status).toBe(APROVADO);
    });
  });

  describe('evento repetido', () => {
    it.each(['approved', 'refunded'])(
      'responde 200 sem processar de novo, mesmo se vier com o status "%s"',
      async (status) => {
        const avisar = vi.spyOn(Logger.prototype, 'warn');
        conferirResposta(await enviar(), PROCESSADO);

        conferirResposta(await enviar({ status }), NAO_PROCESSADO);

        expect((await buscarNoBanco()).status).toBe(APROVADO);
        expect(await listarEventos()).toHaveLength(1);
        expect(avisar).not.toHaveBeenCalled();
      },
    );

    it('não usa em outro pagamento um evento já processado', async () => {
      const primeiro = pagamento;
      conferirResposta(await enviar(), PROCESSADO);
      pagamento = await inserirPagamento();

      conferirResposta(await enviar(), NAO_PROCESSADO);

      expect((await buscarNoBanco()).status).toBe(PENDENTE);
      expect(await listarEventos()).toMatchObject([
        { pagamentoId: primeiro.id },
      ]);
    });
  });

  describe('envios simultâneos', () => {
    function esperarDuasConsultas() {
      const eventos = app.get<Repository<EventoPagamento>>(
        getRepositoryToken(EventoPagamento),
      );
      const existsByOriginal = eventos.existsBy.bind(eventos);
      let consultas = 0;
      let liberar: () => void;
      const duasTerminaram = new Promise<void>((resolver) => {
        liberar = resolver;
      });

      return vi
        .spyOn(eventos, 'existsBy')
        .mockImplementation(async (filtro) => {
          const existe = await existsByOriginal(filtro);
          consultas += 1;
          if (consultas === 2) {
            liberar();
          }
          await duasTerminaram;
          return existe;
        });
    }

    async function enviarJuntos(...envios: [object, object]): Promise<void> {
      const consultar = esperarDuasConsultas();

      const respostas = await Promise.all(envios.map((dados) => enviar(dados)));

      expect(consultar.mock.settledResults).toMatchObject([
        { value: false },
        { value: false },
      ]);
      expect(respostas.map(({ status }) => status)).toEqual([200, 200]);
      expect(respostas.map(({ body }) => body as object)).toEqual(
        expect.arrayContaining([PROCESSADO, NAO_PROCESSADO]),
      );
    }

    it('do mesmo evento geram uma única mudança', async () => {
      await enviarJuntos({}, {});

      expect((await buscarNoBanco()).status).toBe(APROVADO);
      expect(await listarEventos()).toMatchObject([
        {
          statusAnterior: PENDENTE,
          statusNovo: APROVADO,
          idEventoExterno: 'evt_1',
        },
      ]);
    });

    it('de eventos diferentes para o mesmo pagamento geram uma única mudança', async () => {
      await enviarJuntos(
        { idEvento: 'evt_1', status: 'approved' },
        { idEvento: 'evt_2', status: 'declined' },
      );

      const { status } = await buscarNoBanco();
      expect([APROVADO, RECUSADO]).toContain(status);
      expect(await listarEventos()).toMatchObject([
        {
          statusAnterior: PENDENTE,
          statusNovo: status,
          idEventoExterno: status === APROVADO ? 'evt_1' : 'evt_2',
        },
      ]);
    });

    it('do mesmo evento para pagamentos diferentes mudam só um deles', async () => {
      const outro = await inserirPagamento();

      await enviarJuntos({}, { idPagamento: outro.idPagamentoProvedor });

      const eventos = await listarEventos();
      const pagamentos = await conexao.getRepository(Pagamento).find();
      expect(eventos).toHaveLength(1);
      expect(
        pagamentos.filter(({ status }) => status === APROVADO),
      ).toMatchObject([{ id: eventos[0].pagamentoId }]);
      expect(
        pagamentos.filter(({ status }) => status === PENDENTE),
      ).toHaveLength(1);
    });
  });

  describe('assinatura e horário', () => {
    const casos: [string, (corpo: string) => Cabecalhos][] = [
      ['sem os dois cabeçalhos', () => ({})],
      ['sem assinatura', () => ({ [TIMESTAMP]: criarTimestamp() })],
      [
        'sem horário',
        (corpo) => ({ [ASSINATURA]: assinar(corpo)[ASSINATURA] }),
      ],
      [
        'com assinatura incorreta',
        (corpo) => ({ ...assinar(corpo), [ASSINATURA]: '0'.repeat(64) }),
      ],
      [
        'com assinatura curta',
        (corpo) => ({
          ...assinar(corpo),
          [ASSINATURA]: assinar(corpo)[ASSINATURA].slice(2),
        }),
      ],
      [
        'com assinatura longa',
        (corpo) => ({
          ...assinar(corpo),
          [ASSINATURA]: `${assinar(corpo)[ASSINATURA]}00`,
        }),
      ],
      [
        'com assinatura que não é hexadecimal',
        (corpo) => ({ ...assinar(corpo), [ASSINATURA]: 'z'.repeat(64) }),
      ],
      [
        'com assinatura feita com outro segredo',
        (corpo) => assinar(corpo, criarTimestamp(), 'outro-segredo'),
      ],
      [
        'com horário alterado depois da assinatura',
        (corpo) => ({ ...assinar(corpo), [TIMESTAMP]: criarTimestamp(-10) }),
      ],
      [
        'com horário de mais de 5 minutos atrás',
        (corpo) => assinar(corpo, criarTimestamp(-301)),
      ],
      [
        'com horário mais de 5 minutos no futuro',
        (corpo) => assinar(corpo, criarTimestamp(310)),
      ],
      [
        'com horário em milissegundos',
        (corpo) => assinar(corpo, `${criarTimestamp()}000`),
      ],
      ['com horário em texto', (corpo) => assinar(corpo, 'agora')],
    ];

    it.each(casos)('responde 401 %s', async (_caso, criarCabecalhos) => {
      const corpo = criarCorpo();

      conferirErro(
        await enviarCorpo(corpo, criarCabecalhos(corpo)),
        401,
        MENSAGEM_NAO_AUTENTICO,
      );
      await conferirSemMudanca();
    });

    it.each([
      [
        'o status',
        (corpo: string) => corpo.replace('"approved"', '"declined"'),
      ],
      ['só os espaços', (corpo: string) => corpo.replaceAll(':', ': ')],
    ])(
      'responde 401 se %s do corpo mudar depois da assinatura',
      async (_caso, alterar) => {
        const corpo = criarCorpo();
        const corpoAlterado = alterar(corpo);
        expect(corpoAlterado).not.toBe(corpo);

        conferirErro(
          await enviarCorpo(corpoAlterado, assinar(corpo)),
          401,
          MENSAGEM_NAO_AUTENTICO,
        );
        await conferirSemMudanca();
      },
    );

    it('responde 401 sem corpo, mesmo com uma assinatura correta', async () => {
      const resposta = await requisitar(app.getHttpServer())
        .post(ROTA)
        .set(assinar(''));

      conferirErro(resposta, 401, MENSAGEM_NAO_AUTENTICO);
    });

    it('confere a assinatura antes de validar o corpo', async () => {
      conferirErro(await enviarCorpo('{}', {}), 401, MENSAGEM_NAO_AUTENTICO);
      expect((await enviarCorpo('{}')).status).toBe(400);
    });
  });

  describe('pagamento inexistente', () => {
    it.each([
      ['desconhecido', () => 'falso_desconhecido'],
      ['igual ao ID do nosso banco', () => pagamento.id],
    ])('responde 404 para um ID %s', async (_caso, obterId) => {
      conferirErro(
        await enviar({ idPagamento: obterId() }),
        404,
        'Pagamento não encontrado.',
      );
      await conferirSemMudanca();
    });

    it('processa o reenvio quando o pagamento passa a existir', async () => {
      const idPagamento = 'falso_novo';
      expect((await enviar({ idPagamento })).status).toBe(404);

      pagamento = await inserirPagamento({ idPagamentoProvedor: idPagamento });

      conferirResposta(await enviar(), PROCESSADO);
    });
  });

  describe('corpo inválido', () => {
    it.each([
      'captured',
      'confirmed',
      'APROVADO',
      'Approved',
      'constructor',
      '',
      null,
      undefined,
      123,
      ['approved'],
    ])('recusa o status %j com 400', async (status) => {
      conferirErro(await enviar({ status }), 400, [
        'O status deve ser um destes: pending, approved, declined, failed, expired, cancelled, refunded.',
      ]);
      await conferirSemMudanca();
    });

    const campos = [
      ['idEvento', 'O ID do evento'],
      ['idPagamento', 'O ID do pagamento'],
    ] as const;
    const valores = [
      ['vazio', ''],
      ['só com espaços', '   '],
      ['com 121 caracteres', 'a'.repeat(121)],
      ['com caractere nulo', 'evt\0'],
      ['com Unicode malformado', 'evt\ud800'],
      ['nulo', null],
      ['ausente', undefined],
      ['numérico', 123],
      ['em lista', ['evt_1']],
    ] as const;

    it.each(
      campos.flatMap(([campo, nome]) =>
        valores.map(([caso, valor]) => ({ campo, nome, caso, valor })),
      ),
    )('recusa $campo $caso com 400', async ({ campo, nome, valor }) => {
      conferirErro(await enviar({ [campo]: valor }), 400, [
        `${nome} deve ser um texto preenchido, com até 120 caracteres válidos.`,
      ]);
      await conferirSemMudanca();
    });

    it.each([
      ['letras', 'a'.repeat(120)],
      ['emojis', '😀'.repeat(120)],
    ])('aceita IDs com 120 %s', async (_caso, id) => {
      pagamento = await inserirPagamento({ idPagamentoProvedor: id });

      conferirResposta(await enviar({ idEvento: id }), PROCESSADO);
      expect(await listarEventos()).toMatchObject([{ idEventoExterno: id }]);
    });

    it('recusa campos desconhecidos com 400', async () => {
      conferirErro(await enviar({ valor: '1.00' }), 400, [
        'O campo "valor" não é permitido.',
      ]);
      await conferirSemMudanca();
    });
  });

  describe('mudança proibida', () => {
    it.each([
      [APROVADO, 'approved', APROVADO],
      [APROVADO, 'declined', RECUSADO],
      [CANCELADO, 'approved', APROVADO],
      [PENDENTE, 'refunded', ESTORNADO],
      [PENDENTE, 'pending', PENDENTE],
    ])(
      'com o pagamento %s, "%s" responde 200 sem mudar nada e registra no log',
      async (statusAtual, status, statusNovo) => {
        const avisar = vi.spyOn(Logger.prototype, 'warn');
        pagamento = await inserirPagamento({ status: statusAtual });

        conferirResposta(await enviar({ status }), NAO_PROCESSADO);

        await conferirSemMudanca(statusAtual);
        expect(avisar.mock.calls).toEqual([
          [
            `Evento não processado | Pagamento: ${pagamento.id} | Motivo: Um pagamento com status ${statusAtual} não pode mudar para ${statusNovo}.`,
          ],
        ]);
      },
    );
  });
});
