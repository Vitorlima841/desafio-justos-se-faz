import {
  ArgumentsHost,
  BadRequestException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { EntityNotFoundError, QueryFailedError } from 'typeorm';
import { ExcecoesFilter, type RespostaErro } from './excecoes.filter.js';

describe('ExcecoesFilter', () => {
  const responder = vi.fn();
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({}),
      getResponse: () => ({}),
    }),
  } as unknown as ArgumentsHost;

  const filtro = new ExcecoesFilter({
    httpAdapter: { reply: responder, getRequestUrl: () => '/api/teste' },
  } as unknown as HttpAdapterHost);

  function tratarEObterCorpo(excecao: unknown): RespostaErro {
    filtro.catch(excecao, host);
    const [, corpo, codigo] = responder.mock.lastCall as [
      unknown,
      RespostaErro,
      number,
    ];
    expect(corpo.codigo).toBe(codigo);
    return corpo;
  }

  function criarErroConsulta(codigo: string): QueryFailedError {
    const erroDriver = Object.assign(new Error('falha na consulta'), {
      code: codigo,
    });
    return new QueryFailedError('INSERT INTO usuarios', [], erroDriver);
  }

  beforeEach(() => {
    responder.mockClear();
  });

  it('mantém código e mensagem de uma HttpException', () => {
    const corpo = tratarEObterCorpo(
      new NotFoundException('Campanha não encontrada.'),
    );

    expect(corpo).toMatchObject({
      codigo: 404,
      erro: 'Não encontrado',
      mensagem: 'Campanha não encontrada.',
      caminho: '/api/teste',
    });
    expect(new Date(corpo.dataHora).toString()).not.toBe('Invalid Date');
  });

  it('aceita HttpException cuja resposta é apenas um texto', () => {
    const corpo = tratarEObterCorpo(new HttpException('Limite atingido.', 429));

    expect(corpo).toMatchObject({
      codigo: 429,
      erro: 'Muitas requisições',
      mensagem: 'Limite atingido.',
    });
  });

  it('repassa a lista de erros de validação do ValidationPipe', () => {
    const erros = ['valor deve ser positivo', 'campanhaId deve ser um UUID'];
    const corpo = tratarEObterCorpo(new BadRequestException(erros));

    expect(corpo).toMatchObject({
      codigo: 400,
      erro: 'Requisição inválida',
      mensagem: erros,
    });
  });

  it('converte violação de unicidade do PostgreSQL em 409', () => {
    const corpo = tratarEObterCorpo(criarErroConsulta('23505'));

    expect(corpo).toMatchObject({ codigo: 409, erro: 'Conflito' });
  });

  it('trata outros erros de consulta como 500 genérico', () => {
    const corpo = tratarEObterCorpo(criarErroConsulta('42P01'));

    expect(corpo.codigo).toBe(500);
    expect(corpo.mensagem).toBe('Erro interno. Tente novamente mais tarde.');
  });

  it('converte entidade não encontrada do TypeORM em 404', () => {
    const corpo = tratarEObterCorpo(new EntityNotFoundError('Campanha', {}));

    expect(corpo).toMatchObject({
      codigo: 404,
      erro: 'Não encontrado',
      mensagem: 'Registro não encontrado.',
    });
  });

  it('esconde detalhes de erros inesperados atrás de um 500 genérico', () => {
    const corpo = tratarEObterCorpo(new Error('senha do banco: 123'));

    expect(corpo.codigo).toBe(500);
    expect(corpo.mensagem).toBe('Erro interno. Tente novamente mais tarde.');
    expect(JSON.stringify(corpo)).not.toContain('senha');
  });
});
