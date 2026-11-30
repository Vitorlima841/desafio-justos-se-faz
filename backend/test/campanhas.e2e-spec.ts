import type { INestApplication } from '@nestjs/common';
import requisitar, { type Response } from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { Campanha } from '../src/campanhas/campanha.entity.js';
import type { CampanhaRespostaDto } from '../src/campanhas/dto/campanha-resposta.dto.js';
import { Pagamento } from '../src/pagamentos/pagamento.entity.js';
import { StatusPagamento } from '../src/pagamentos/pagamento.enums.js';
import { Usuario } from '../src/usuarios/usuario.entity.js';
import { criarAplicacaoTeste } from './apoio/aplicacao-teste.js';
import { limparBanco } from './apoio/banco-teste.js';

const ROTA = '/api/campanhas';
const { APROVADO, PENDENTE } = StatusPagamento;

describe('Campanhas (e2e)', () => {
  let app: INestApplication<App>;
  let conexao: DataSource;
  let doador: Usuario;

  beforeAll(async () => {
    app = await criarAplicacaoTeste();
    conexao = app.get(DataSource);
  });

  beforeEach(async () => {
    await limparBanco(conexao);
    doador = await conexao.getRepository(Usuario).save({
      nome: 'Maria Silva',
      email: 'maria@exemplo.com',
      senhaHash: 'hash-ficticio',
    });
  });

  afterEach(() => {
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

  async function doar(
    campanha: Campanha,
    ...doacoes: [valor: string, status: StatusPagamento][]
  ): Promise<void> {
    await conexao.getRepository(Pagamento).insert(
      doacoes.map(([valor, status]) => ({
        usuarioId: doador.id,
        campanhaId: campanha.id,
        valor,
        status,
      })),
    );
  }

  function buscar(caminho = ''): Promise<Response> {
    return requisitar(app.getHttpServer()).get(`${ROTA}${caminho}`);
  }

  async function listar(): Promise<CampanhaRespostaDto[]> {
    const resposta = await buscar();
    expect(resposta.status).toBe(200);
    return resposta.body as CampanhaRespostaDto[];
  }

  async function conferirTotais(
    { slug }: Campanha,
    totais: Pick<
      CampanhaRespostaDto,
      'valorArrecadado' | 'percentual' | 'totalDoacoes'
    >,
  ): Promise<void> {
    const campanhas = await listar();
    expect(campanhas.find((campanha) => campanha.slug === slug)).toMatchObject(
      totais,
    );

    const resposta = await buscar(`/${slug}`);
    expect(resposta.status).toBe(200);
    expect(resposta.body).toMatchObject(totais);
  }

  async function conferirNaoEncontrada(caminho: string): Promise<void> {
    const resposta = await buscar(caminho);
    expect(resposta.status).toBe(404);
    expect(resposta.body).toMatchObject({
      codigo: 404,
      erro: 'Não encontrado',
      mensagem: 'Campanha não encontrada.',
    });
  }

  describe('acesso e formato', () => {
    it('mostra a lista e a campanha sem login, só com os campos documentados', async () => {
      const { id } = await criarCampanha({
        urlImagem: 'https://exemplo.com/horta.jpg',
      });
      const esperada = {
        id,
        slug: 'horta',
        titulo: 'Horta',
        descricao: 'Uma horta para a escola.',
        urlImagem: 'https://exemplo.com/horta.jpg',
        valorMeta: '100.00',
        valorArrecadado: '0.00',
        percentual: 0,
        totalDoacoes: 0,
      };

      expect(await listar()).toEqual([esperada]);

      const resposta = await buscar('/horta');
      expect(resposta.status).toBe(200);
      expect(resposta.body).toEqual(esperada);
    });

    it('devolve urlImagem nula quando a campanha não tem imagem', async () => {
      await criarCampanha();

      const resposta = await buscar('/horta');

      expect(resposta.body).toMatchObject({ urlImagem: null });
    });

    it('devolve uma lista vazia quando não há campanhas', async () => {
      expect(await listar()).toEqual([]);
    });
  });

  describe('ordem, inativas e inexistentes', () => {
    it('lista em ordem alfabética, mesmo com acentos e letras minúsculas', async () => {
      const titulos = ['Zebra', 'Água', 'Banana', 'abacaxi', 'Ágata'];
      for (const [indice, titulo] of titulos.entries()) {
        await criarCampanha({ slug: `campanha-${indice}`, titulo });
      }

      const campanhas = await listar();

      expect(campanhas.map(({ titulo }) => titulo)).toEqual([
        'abacaxi',
        'Ágata',
        'Água',
        'Banana',
        'Zebra',
      ]);
    });

    it('esconde a campanha inativa, mesmo com doação aprovada', async () => {
      const inativa = await criarCampanha({ slug: 'inativa', ativa: false });
      await doar(inativa, ['10.00', APROVADO]);
      await criarCampanha();

      const campanhas = await listar();

      expect(campanhas.map(({ slug }) => slug)).toEqual(['horta']);
      await conferirNaoEncontrada('/inativa');
    });

    it.each([
      ['inexistente', '/nao-existe'],
      ['com caractere nulo, que o PostgreSQL recusa', '/horta%00'],
      ['com aspas', "/horta'--"],
    ])('responde 404 para um slug %s', async (_caso, caminho) => {
      await criarCampanha();

      await conferirNaoEncontrada(caminho);
    });
  });

  describe('valores arrecadados', () => {
    it('conta só os pagamentos aprovados quando há todos os status', async () => {
      const campanha = await criarCampanha();
      const umaDeCadaStatus = Object.values(StatusPagamento).map(
        (status): [string, StatusPagamento] => ['10.25', status],
      );
      await doar(campanha, ...umaDeCadaStatus, ['22.50', APROVADO]);

      await conferirTotais(campanha, {
        valorArrecadado: '32.75',
        percentual: 32,
        totalDoacoes: 2,
      });
    });

    it('mantém visível, com valores zerados, a campanha sem pagamentos aprovados', async () => {
      const campanha = await criarCampanha();
      await doar(
        campanha,
        ...Object.values(StatusPagamento)
          .filter((status) => status !== APROVADO)
          .map((status): [string, StatusPagamento] => ['10.00', status]),
      );

      await conferirTotais(campanha, {
        valorArrecadado: '0.00',
        percentual: 0,
        totalDoacoes: 0,
      });
    });

    it('soma centavos sem erro de arredondamento', async () => {
      const campanha = await criarCampanha({ valorMeta: '0.30' });
      await doar(campanha, ['0.10', APROVADO], ['0.20', APROVADO]);

      await conferirTotais(campanha, {
        valorArrecadado: '0.30',
        percentual: 100,
        totalDoacoes: 2,
      });
    });

    it('arredonda o percentual para baixo', async () => {
      const campanha = await criarCampanha();
      await doar(campanha, ['99.99', APROVADO]);

      await conferirTotais(campanha, {
        valorArrecadado: '99.99',
        percentual: 99,
        totalDoacoes: 1,
      });
    });

    it.each([
      ['acima de 100%', '100.00', '250.00', 250],
      ['acima do limite do tipo integer', '0.01', '1000000.00', 10_000_000_000],
      ['zero quando a meta é zero', '0.00', '10.00', 0],
    ])(
      'devolve percentual %s',
      async (_caso, valorMeta, valorArrecadado, percentual) => {
        const campanha = await criarCampanha({ valorMeta });
        await doar(campanha, [valorArrecadado, APROVADO]);

        await conferirTotais(campanha, {
          valorArrecadado,
          percentual,
          totalDoacoes: 1,
        });
      },
    );

    it('não mistura as doações e usa uma única consulta para toda a lista', async () => {
      const horta = await criarCampanha();
      const abrigo = await criarCampanha({ slug: 'abrigo', titulo: 'Abrigo' });
      await criarCampanha({ slug: 'kits', titulo: 'Kits' });
      await doar(horta, ['10.00', APROVADO], ['5.00', APROVADO]);
      await doar(abrigo, ['40.00', APROVADO], ['7.00', PENDENTE]);
      const criarExecutor = vi.spyOn(conexao, 'createQueryRunner');

      const campanhas = await listar();

      expect(criarExecutor).toHaveBeenCalledTimes(1);
      expect(campanhas).toMatchObject([
        { slug: 'abrigo', valorArrecadado: '40.00', totalDoacoes: 1 },
        { slug: 'horta', valorArrecadado: '15.00', totalDoacoes: 2 },
        { slug: 'kits', valorArrecadado: '0.00', totalDoacoes: 0 },
      ]);
    });
  });
});
