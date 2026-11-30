import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import requisitar from 'supertest';
import { App } from 'supertest/types.js';
import { configurarAplicacao } from '../src/app.configuracao.js';
import { AppModule } from '../src/app.module.js';
import type { VariaveisAmbiente } from '../src/config/variaveis-ambiente.js';

describe('Saúde (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const modulo: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = modulo.createNestApplication();
    configurarAplicacao(
      app,
      app.get<ConfigService<VariaveisAmbiente, true>>(ConfigService),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/saude responde que a API está no ar', () => {
    return requisitar(app.getHttpServer())
      .get('/api/saude')
      .expect(200)
      .expect({ status: 'ok' });
  });

  it('GET /api/saude/banco confirma a conexão com o banco', () => {
    return requisitar(app.getHttpServer())
      .get('/api/saude/banco')
      .expect(200)
      .expect({ status: 'ok', banco: 'disponivel' });
  });

  it('rota inexistente devolve o formato padrão de erro', async () => {
    const resposta = await requisitar(app.getHttpServer())
      .get('/api/nao-existe')
      .expect(404);

    expect(resposta.body).toMatchObject({
      codigo: 404,
      erro: 'Não encontrado',
      caminho: '/api/nao-existe',
    });
  });

  it('envia headers de segurança do helmet', async () => {
    const resposta = await requisitar(app.getHttpServer()).get('/api/saude');

    expect(resposta.headers['x-content-type-options']).toBe('nosniff');
    expect(resposta.headers['x-powered-by']).toBeUndefined();
  });
});
