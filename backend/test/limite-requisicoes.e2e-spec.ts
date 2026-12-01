import type { INestApplication } from '@nestjs/common';
import requisitar from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { criarAplicacaoTeste } from './apoio/aplicacao-teste.js';
import { limparBanco } from './apoio/banco-teste.js';

const ROTA = '/api/autenticacao';
const ERRO_LIMITE = {
  codigo: 429,
  erro: 'Muitas requisições',
  mensagem: 'Muitas requisições. Tente novamente em instantes.',
};

describe('Limite de requisições (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    app = await criarAplicacaoTeste({ limitarRequisicoes: true });
    await limparBanco(app.get(DataSource));
  });

  afterEach(async () => {
    await app.close();
  });

  function enviar(rota: string, dados: object) {
    return requisitar(app.getHttpServer()).post(`${ROTA}/${rota}`).send(dados);
  }

  it('bloqueia o sexto login no mesmo minuto, mesmo com a senha certa', async () => {
    const credenciais = { email: 'joao@exemplo.com', senha: 'senha-correta' };
    await enviar('cadastro', { nome: 'João', ...credenciais }).expect(201);

    for (let tentativa = 1; tentativa <= 5; tentativa++) {
      await enviar('login', { ...credenciais, senha: 'errada' }).expect(401);
    }

    const resposta = await enviar('login', credenciais).expect(429);
    expect(resposta.body).toMatchObject(ERRO_LIMITE);
  });

  it('bloqueia o sexto cadastro no mesmo minuto sem bloquear o login', async () => {
    for (let tentativa = 1; tentativa <= 5; tentativa++) {
      await enviar('cadastro', {}).expect(400);
    }

    const resposta = await enviar('cadastro', {}).expect(429);
    expect(resposta.body).toMatchObject(ERRO_LIMITE);
    await enviar('login', {}).expect(400);
  });

  it('aplica o limite geral antes da autenticação', async () => {
    const buscarPerfil = () =>
      requisitar(app.getHttpServer()).get(`${ROTA}/perfil`);

    for (let requisicao = 1; requisicao <= 100; requisicao++) {
      await buscarPerfil().expect(401);
    }

    const resposta = await buscarPerfil().expect(429);
    expect(resposta.body).toMatchObject(ERRO_LIMITE);
  });

  it('ignora o X-Forwarded-For quando não há proxy confiável', async () => {
    const buscarPerfil = (ip: string) =>
      requisitar(app.getHttpServer())
        .get(`${ROTA}/perfil`)
        .set('X-Forwarded-For', ip);

    for (let requisicao = 1; requisicao <= 100; requisicao++) {
      await buscarPerfil(`10.0.0.${requisicao}`).expect(401);
    }

    await buscarPerfil('10.9.9.9').expect(429);
  });
});
