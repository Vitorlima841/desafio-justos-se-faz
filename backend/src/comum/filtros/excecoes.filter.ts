import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { EntityNotFoundError, QueryFailedError } from 'typeorm';

export interface RespostaErro {
  codigo: number;
  erro: string;
  mensagem: string | string[];
  caminho: string;
  dataHora: string;
}

type ErroTratado = Pick<RespostaErro, 'codigo' | 'erro' | 'mensagem'>;

const MENSAGEM_ERRO_INTERNO = 'Erro interno. Tente novamente mais tarde.';
const VIOLACAO_UNICIDADE_POSTGRES = '23505';

const DESCRICOES_STATUS: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'Requisição inválida',
  [HttpStatus.UNAUTHORIZED]: 'Não autenticado',
  [HttpStatus.FORBIDDEN]: 'Acesso negado',
  [HttpStatus.NOT_FOUND]: 'Não encontrado',
  [HttpStatus.CONFLICT]: 'Conflito',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'Conteúdo muito grande',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'Dados inválidos',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Muitas requisições',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'Erro interno',
  [HttpStatus.BAD_GATEWAY]: 'Falha no serviço externo',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'Serviço indisponível',
  [HttpStatus.GATEWAY_TIMEOUT]: 'Tempo de resposta esgotado',
};

@Catch()
export class ExcecoesFilter implements ExceptionFilter {
  private readonly logger = new Logger(ExcecoesFilter.name);

  constructor(private readonly adaptadorHttp: HttpAdapterHost) {}

  catch(excecao: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.adaptadorHttp;
    const contexto = host.switchToHttp();
    const requisicao: unknown = contexto.getRequest();
    const erroTratado = this.tratar(excecao);

    if (erroTratado.codigo >= 500) {
      this.logger.error(
        excecao instanceof Error ? excecao.message : String(excecao),
        excecao instanceof Error ? excecao.stack : undefined,
      );
    }

    const corpo: RespostaErro = {
      ...erroTratado,
      caminho: String(httpAdapter.getRequestUrl(requisicao)),
      dataHora: new Date().toISOString(),
    };

    httpAdapter.reply(contexto.getResponse(), corpo, erroTratado.codigo);
  }

  private tratar(excecao: unknown): ErroTratado {
    if (excecao instanceof HttpException) {
      return criarErro(excecao.getStatus(), extrairMensagem(excecao));
    }

    if (ehViolacaoUnicidade(excecao)) {
      return criarErro(
        HttpStatus.CONFLICT,
        'Já existe um registro com esses dados.',
      );
    }

    if (excecao instanceof EntityNotFoundError) {
      return criarErro(HttpStatus.NOT_FOUND, 'Registro não encontrado.');
    }

    return criarErro(HttpStatus.INTERNAL_SERVER_ERROR, MENSAGEM_ERRO_INTERNO);
  }
}

function extrairMensagem(excecao: HttpException): string | string[] {
  const resposta = excecao.getResponse();

  if (typeof resposta === 'string') {
    return resposta;
  }

  const { message: mensagem } = resposta as { message?: string | string[] };
  return mensagem ?? excecao.message;
}

function ehViolacaoUnicidade(excecao: unknown): boolean {
  if (!(excecao instanceof QueryFailedError)) {
    return false;
  }
  const { code: codigo } = excecao.driverError as { code?: string };
  return codigo === VIOLACAO_UNICIDADE_POSTGRES;
}

function criarErro(codigo: number, mensagem: string | string[]): ErroTratado {
  return { codigo, erro: DESCRICOES_STATUS[codigo] ?? 'Erro', mensagem };
}
