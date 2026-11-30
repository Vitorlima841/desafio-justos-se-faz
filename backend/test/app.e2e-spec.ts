import type { INestApplication } from '@nestjs/common';
import requisitar from 'supertest';
import type { App } from 'supertest/types.js';
import { criarAplicacaoTeste } from './apoio/aplicacao-teste.js';

describe('Saúde (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await criarAplicacaoTeste();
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
