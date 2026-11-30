import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcryptjs';
import requisitar, { type Response } from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import type { RespostaAutenticacaoDto } from '../src/autenticacao/dto/resposta-autenticacao.dto.js';
import { Usuario } from '../src/usuarios/usuario.entity.js';
import { criarAplicacaoTeste } from './apoio/aplicacao-teste.js';
import { limparBanco } from './apoio/banco-teste.js';

const ROTA = '/api/autenticacao';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const MENSAGEM_LOGIN_INVALIDO = 'E-mail ou senha inválidos.';
const MENSAGEM_SESSAO_INVALIDA =
  'Sessão inválida ou expirada. Faça login novamente.';

const MARIA = {
  nome: 'Maria Silva',
  email: 'maria@exemplo.com',
  senha: 'senha-segura-123',
};

describe('Autenticação (e2e)', () => {
  let app: INestApplication<App>;
  let conexao: DataSource;
  let jwtService: JwtService;

  beforeAll(async () => {
    app = await criarAplicacaoTeste();
    conexao = app.get(DataSource);
    jwtService = app.get(JwtService);
  });

  beforeEach(async () => {
    await limparBanco(conexao);
  });

  afterAll(async () => {
    await app.close();
  });

  function conferirSemSenhaHash(resposta: Response): Response {
    expect(resposta.text).not.toMatch(/senha_?hash|\$2[aby]\$/i);
    return resposta;
  }

  async function cadastrar(dados: object): Promise<Response> {
    return conferirSemSenhaHash(
      await requisitar(app.getHttpServer())
        .post(`${ROTA}/cadastro`)
        .send(dados),
    );
  }

  async function entrar(dados: object): Promise<Response> {
    return conferirSemSenhaHash(
      await requisitar(app.getHttpServer()).post(`${ROTA}/login`).send(dados),
    );
  }

  async function buscarPerfil(autorizacao?: string): Promise<Response> {
    const requisicao = requisitar(app.getHttpServer()).get(`${ROTA}/perfil`);
    if (autorizacao !== undefined) {
      void requisicao.set('Authorization', autorizacao);
    }
    return conferirSemSenhaHash(await requisicao);
  }

  async function cadastrarMaria(): Promise<RespostaAutenticacaoDto> {
    const resposta = await cadastrar(MARIA);
    expect(resposta.status).toBe(201);
    return resposta.body as RespostaAutenticacaoDto;
  }

  describe('POST /api/autenticacao/cadastro', () => {
    it('cadastra o usuário e devolve só o token e os dados públicos', async () => {
      const resposta = await cadastrar(MARIA);

      expect(resposta.status).toBe(201);
      expect(resposta.body).toEqual({
        tokenAcesso: expect.any(String),
        usuario: {
          id: expect.stringMatching(UUID),
          nome: MARIA.nome,
          email: MARIA.email,
        },
      });
    });

    it('salva nome e e-mail normalizados e a senha com bcrypt de custo 12', async () => {
      const resposta = await cadastrar({
        ...MARIA,
        nome: '  Maria Silva ',
        email: '  MARIA@Exemplo.COM ',
      });
      expect(resposta.status).toBe(201);

      const usuario = await conexao.getRepository(Usuario).findOneOrFail({
        select: { nome: true, email: true, senhaHash: true },
        where: { email: MARIA.email },
      });
      expect(usuario.nome).toBe(MARIA.nome);
      expect(usuario.senhaHash).toMatch(/^\$2b\$12\$/);
      expect(await compare(MARIA.senha, usuario.senhaHash)).toBe(true);
    });

    it('guarda no token só o ID do usuário, com HS256 e a validade configurada', async () => {
      const { tokenAcesso, usuario } = await cadastrarMaria();

      const { header, payload } = jwtService.decode<{
        sub: string;
        iat: number;
        exp: number;
      }>(tokenAcesso, { complete: true });
      expect(header.alg).toBe('HS256');
      expect(Object.keys(payload).sort()).toEqual(['exp', 'iat', 'sub']);
      expect(payload.sub).toBe(usuario.id);
      expect(payload.exp - payload.iat).toBe(600);
    });

    it.each([
      ['igual', MARIA.email],
      ['com letras maiúsculas', 'MARIA@EXEMPLO.COM'],
      ['com espaços nas pontas', ' maria@exemplo.com '],
    ])('recusa e-mail repetido %s com 409', async (_caso, email) => {
      await cadastrarMaria();

      const resposta = await cadastrar({ ...MARIA, nome: 'Outra', email });

      expect(resposta.status).toBe(409);
      expect(resposta.body).toMatchObject({
        codigo: 409,
        erro: 'Conflito',
        mensagem: 'E-mail já cadastrado.',
      });
      expect(await conexao.getRepository(Usuario).count()).toBe(1);
    });

    it('cria um só usuário quando dois cadastros iguais chegam juntos', async () => {
      const respostas = await Promise.all([cadastrar(MARIA), cadastrar(MARIA)]);

      const codigos = respostas.map(({ status }) => status);
      expect(codigos.sort((a, b) => a - b)).toEqual([201, 409]);
      expect(await conexao.getRepository(Usuario).count()).toBe(1);
    });

    it.each([
      ['nome curto', { nome: 'M' }, 'O nome deve ter de 2 a 120'],
      ['nome só com espaços', { nome: '     ' }, 'O nome deve ter de 2 a 120'],
      ['nome longo', { nome: 'a'.repeat(121) }, 'O nome deve ter de 2 a 120'],
      ['nome com NUL', { nome: 'Ana\u0000' }, 'O nome deve ter de 2 a 120'],
      ['nome ausente', { nome: undefined }, 'O nome deve ter de 2 a 120'],
      ['e-mail inválido', { email: 'maria' }, 'Informe um e-mail válido.'],
      ['e-mail em lista', { email: [MARIA.email] }, 'Informe um e-mail válido'],
      [
        'e-mail com Unicode malformado',
        { email: '\ud800@exemplo.com' },
        'Informe um e-mail válido.',
      ],
      [
        'e-mail longo',
        { email: `${'a'.repeat(243)}@exemplo.com` },
        'O e-mail deve ter até 254 caracteres.',
      ],
      ['senha curta', { senha: '1234567' }, 'pelo menos 8 caracteres'],
      ['senha numérica', { senha: 12345678 }, 'pelo menos 8 caracteres'],
      ['senha com 73 bytes', { senha: 'a'.repeat(73) }, 'máximo 72 bytes'],
      ['senha com 37 "á"', { senha: 'á'.repeat(37) }, 'máximo 72 bytes'],
      [
        'campo não permitido',
        { senhaExtra: 'x' },
        'O campo "senhaExtra" não é permitido.',
      ],
    ])('recusa %s com 400', async (_caso, alteracao, mensagem) => {
      const resposta = await cadastrar({ ...MARIA, ...alteracao });

      expect(resposta.status).toBe(400);
      expect((resposta.body as { mensagem: string[] }).mensagem).toEqual(
        expect.arrayContaining([expect.stringContaining(mensagem)]),
      );
      expect(await conexao.getRepository(Usuario).count()).toBe(0);
    });

    it.each([
      ['mínimos', 'Al', '12345678'],
      ['máximos', '😀'.repeat(120), 'á'.repeat(36)],
    ])('aceita nome e senha nos limites %s', async (_caso, nome, senha) => {
      const resposta = await cadastrar({ ...MARIA, nome, senha });

      expect(resposta.status).toBe(201);
      expect((await entrar({ email: MARIA.email, senha })).status).toBe(200);
    });
  });

  describe('POST /api/autenticacao/login', () => {
    it('devolve um token que dá acesso ao perfil', async () => {
      const { usuario } = await cadastrarMaria();

      const resposta = await entrar({
        email: ' MARIA@exemplo.com ',
        senha: MARIA.senha,
      });

      expect(resposta.status).toBe(200);
      expect(resposta.body).toEqual({
        tokenAcesso: expect.any(String),
        usuario,
      });
      const { tokenAcesso } = resposta.body as RespostaAutenticacaoDto;
      expect((await buscarPerfil(`Bearer ${tokenAcesso}`)).status).toBe(200);
    });

    it('responde o mesmo 401 para senha errada e e-mail inexistente', async () => {
      await cadastrarMaria();

      const respostas = [
        await entrar({ email: MARIA.email, senha: 'errada' }),
        await entrar({ email: 'ninguem@exemplo.com', senha: MARIA.senha }),
      ];

      for (const { status, body } of respostas) {
        expect(status).toBe(401);
        expect(body).toEqual({
          codigo: 401,
          erro: 'Não autenticado',
          mensagem: MENSAGEM_LOGIN_INVALIDO,
          caminho: `${ROTA}/login`,
          dataHora: expect.any(String),
        });
      }
    });

    it('recusa a senha certa de 72 bytes seguida de outros caracteres', async () => {
      const senha = 'a'.repeat(72);
      expect((await cadastrar({ ...MARIA, senha })).status).toBe(201);

      const resposta = await entrar({
        email: MARIA.email,
        senha: `${senha}sobra`,
      });

      expect(resposta.status).toBe(401);
      expect(resposta.body).toMatchObject({
        mensagem: MENSAGEM_LOGIN_INVALIDO,
      });
    });

    it.each([
      ['e-mail e senha ausentes', {}],
      ['e-mail inválido', { email: 'maria', senha: MARIA.senha }],
      ['senha vazia', { email: MARIA.email, senha: '' }],
      ['senha em objeto', { email: MARIA.email, senha: { tamanho: 8 } }],
    ])('recusa requisição com %s com 400', async (_caso, dados) => {
      expect((await entrar(dados)).status).toBe(400);
    });
  });

  describe('GET /api/autenticacao/perfil', () => {
    it.each(['Bearer', 'bearer'])(
      'devolve só os dados públicos com o token no esquema "%s"',
      async (esquema) => {
        const { tokenAcesso, usuario } = await cadastrarMaria();

        const resposta = await buscarPerfil(`${esquema} ${tokenAcesso}`);

        expect(resposta.status).toBe(200);
        expect(resposta.body).toEqual(usuario);
        expect(Object.keys(resposta.body as object).sort()).toEqual([
          'email',
          'id',
          'nome',
        ]);
      },
    );

    it.each([
      ['sem cabeçalho', undefined],
      ['sem token', 'Bearer'],
      ['com outro esquema', 'Basic bWFyaWE6c2VuaGE='],
    ])('responde 401 %s', async (_caso, autorizacao) => {
      const resposta = await buscarPerfil(autorizacao);

      expect(resposta.status).toBe(401);
      expect(resposta.body).toMatchObject({
        codigo: 401,
        erro: 'Não autenticado',
        mensagem: 'Faça login para continuar.',
      });
    });

    it.each<[string, (id: string) => string]>([
      ['malformado', () => 'token-invalido'],
      [
        'assinado com outro segredo',
        (sub) =>
          jwtService.sign(
            { sub },
            { secret: 'outro-segredo-ficticio-com-mais-de-32-caracteres' },
          ),
      ],
      ['expirado', (sub) => jwtService.sign({ sub }, { expiresIn: -1 })],
      [
        'assinado com HS512',
        (sub) => jwtService.sign({ sub }, { algorithm: 'HS512' }),
      ],
      ['sem assinatura (alg none)', criarTokenSemAssinatura],
      ['sem sub', () => jwtService.sign({})],
      ['com sub que não é UUID', () => jwtService.sign({ sub: '1' })],
    ])('responde 401 para token %s', async (_caso, criarToken) => {
      const { usuario } = await cadastrarMaria();

      const resposta = await buscarPerfil(`Bearer ${criarToken(usuario.id)}`);

      expect(resposta.status).toBe(401);
      expect(resposta.body).toMatchObject({
        codigo: 401,
        mensagem: MENSAGEM_SESSAO_INVALIDA,
      });
    });

    it('responde 401 quando o usuário do token foi removido', async () => {
      const { tokenAcesso, usuario } = await cadastrarMaria();
      await conexao.getRepository(Usuario).delete({ id: usuario.id });

      const resposta = await buscarPerfil(`Bearer ${tokenAcesso}`);

      expect(resposta.status).toBe(401);
      expect(resposta.body).toMatchObject({
        mensagem: MENSAGEM_SESSAO_INVALIDA,
      });
    });
  });

  describe('rotas públicas', () => {
    it.each(['/api/saude', '/api/saude/banco'])(
      'GET %s funciona sem token e com token inválido',
      async (rota) => {
        const servidor = app.getHttpServer();

        await requisitar(servidor).get(rota).expect(200);
        await requisitar(servidor)
          .get(rota)
          .set('Authorization', 'Bearer token-invalido')
          .expect(200);
      },
    );
  });
});

function criarTokenSemAssinatura(sub: string): string {
  const codificar = (valor: object) =>
    Buffer.from(JSON.stringify(valor)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 600;
  return `${codificar({ alg: 'none', typ: 'JWT' })}.${codificar({ sub, exp })}.`;
}
