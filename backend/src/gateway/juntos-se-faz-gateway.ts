import { HttpException, HttpStatus, Logger } from '@nestjs/common';
import { StatusPagamento } from '../pagamentos/pagamento.enums.js';
import type {
  GatewayPagamento,
  NovoPagamentoGateway,
  PagamentoGateway,
  PagamentoGatewayCriado,
} from './gateway-pagamento.js';

export interface OpcoesJuntosSeFaz {
  urlBase: string;
  token: string;
  tempoLimiteMs: number;
}

interface RespostaGateway {
  codigoHttp: number;
  corpo: Record<string, unknown>;
}

type Operacao = keyof GatewayPagamento;

const STATUS_CONHECIDOS = new Map<unknown, StatusPagamento>([
  ['pending', StatusPagamento.PENDENTE],
  ['approved', StatusPagamento.APROVADO],
  ['declined', StatusPagamento.RECUSADO],
  ['failed', StatusPagamento.FALHOU],
  ['expired', StatusPagamento.EXPIRADO],
  ['cancelled', StatusPagamento.CANCELADO],
  ['refunded', StatusPagamento.ESTORNADO],
]);

const FALHAS = {
  TEMPO_ESGOTADO: {
    codigo: HttpStatus.GATEWAY_TIMEOUT,
    mensagem:
      'O gateway de pagamento demorou para responder. Não foi possível confirmar a operação.',
  },
  FALHA_DE_REDE: {
    codigo: HttpStatus.BAD_GATEWAY,
    mensagem:
      'A comunicação com o gateway de pagamento falhou. Não foi possível confirmar a operação.',
  },
  RESPOSTA_INVALIDA: {
    codigo: HttpStatus.BAD_GATEWAY,
    mensagem:
      'O gateway de pagamento enviou uma resposta inválida. Não foi possível confirmar a operação.',
  },
  TOKEN_RECUSADO: {
    codigo: HttpStatus.BAD_GATEWAY,
    mensagem:
      'A plataforma não conseguiu se autenticar no gateway de pagamento.',
  },
  DADOS_RECUSADOS: {
    codigo: HttpStatus.UNPROCESSABLE_ENTITY,
    mensagem:
      'O gateway de pagamento recusou os dados enviados. Confira o valor do pagamento.',
  },
  LIMITE_DE_REQUISICOES: {
    codigo: HttpStatus.SERVICE_UNAVAILABLE,
    mensagem:
      'O gateway de pagamento recebeu muitas requisições. Tente novamente em instantes.',
  },
  GATEWAY_INDISPONIVEL: {
    codigo: HttpStatus.SERVICE_UNAVAILABLE,
    mensagem:
      'O gateway de pagamento está indisponível. Tente novamente em instantes.',
  },
  ERRO_INESPERADO: {
    codigo: HttpStatus.BAD_GATEWAY,
    mensagem: 'O gateway de pagamento não conseguiu concluir a operação.',
  },
};

type TipoFalha = keyof typeof FALHAS;

export class JuntosSeFazGateway implements GatewayPagamento {
  private readonly logger = new Logger(JuntosSeFazGateway.name);
  private readonly urlPagamentos: string;

  constructor(private readonly opcoes: OpcoesJuntosSeFaz) {
    this.urlPagamentos = `${opcoes.urlBase.replace(/\/+$/, '')}/payments`;
  }

  async criarPagamento({
    referencia,
    valor,
  }: NovoPagamentoGateway): Promise<PagamentoGatewayCriado> {
    const operacao = 'criarPagamento';
    const { codigoHttp, corpo } = await this.requisitar(
      operacao,
      this.urlPagamentos,
      {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(valor),
          currency: 'BRL',
          reference: referencia,
          method: 'pix',
        }),
      },
    );
    const { id, pix_code: codigoPix } = corpo;
    const status = STATUS_CONHECIDOS.get(corpo.status);

    if (!ehTextoPreenchido(id) || !ehTextoPreenchido(codigoPix) || !status) {
      throw this.registrarFalha(operacao, 'RESPOSTA_INVALIDA', codigoHttp);
    }

    return { idPagamentoProvedor: id, status, codigoPix };
  }

  async consultarPagamento(
    idPagamentoProvedor: string,
  ): Promise<PagamentoGateway> {
    const operacao = 'consultarPagamento';
    const resposta = await this.requisitar(
      operacao,
      this.criarUrl(idPagamentoProvedor),
      { method: 'GET' },
    );

    return this.lerPagamento(operacao, resposta, idPagamentoProvedor);
  }

  async aprovar(idPagamentoProvedor: string): Promise<PagamentoGateway> {
    return this.executarAcao(
      'aprovar',
      'approve',
      idPagamentoProvedor,
      StatusPagamento.APROVADO,
    );
  }

  async recusar(idPagamentoProvedor: string): Promise<PagamentoGateway> {
    return this.executarAcao(
      'recusar',
      'decline',
      idPagamentoProvedor,
      StatusPagamento.RECUSADO,
    );
  }

  async expirar(idPagamentoProvedor: string): Promise<PagamentoGateway> {
    return this.executarAcao(
      'expirar',
      'expire',
      idPagamentoProvedor,
      StatusPagamento.EXPIRADO,
    );
  }

  async cancelar(idPagamentoProvedor: string): Promise<PagamentoGateway> {
    return this.executarAcao(
      'cancelar',
      'cancel',
      idPagamentoProvedor,
      StatusPagamento.CANCELADO,
    );
  }

  async estornar(idPagamentoProvedor: string): Promise<PagamentoGateway> {
    return this.executarAcao(
      'estornar',
      'refund',
      idPagamentoProvedor,
      StatusPagamento.ESTORNADO,
    );
  }

  private async executarAcao(
    operacao: Operacao,
    acao: string,
    idPagamentoProvedor: string,
    statusEsperado: StatusPagamento,
  ): Promise<PagamentoGateway> {
    const resposta = await this.requisitar(
      operacao,
      `${this.criarUrl(idPagamentoProvedor)}/${acao}`,
      { method: 'POST' },
    );
    const pagamento = this.lerPagamento(
      operacao,
      resposta,
      idPagamentoProvedor,
    );

    if (pagamento.status !== statusEsperado) {
      throw this.registrarFalha(
        operacao,
        'RESPOSTA_INVALIDA',
        resposta.codigoHttp,
      );
    }

    return pagamento;
  }

  private lerPagamento(
    operacao: Operacao,
    { codigoHttp, corpo }: RespostaGateway,
    idPagamentoProvedor: string,
  ): PagamentoGateway {
    const status = STATUS_CONHECIDOS.get(corpo.status);

    if (corpo.id !== idPagamentoProvedor || !status) {
      throw this.registrarFalha(operacao, 'RESPOSTA_INVALIDA', codigoHttp);
    }

    return { idPagamentoProvedor, status };
  }

  private criarUrl(idPagamentoProvedor: string): string {
    return `${this.urlPagamentos}/${encodeURIComponent(idPagamentoProvedor)}`;
  }

  private async requisitar(
    operacao: Operacao,
    url: string,
    requisicao: Pick<RequestInit, 'method' | 'body'>,
  ): Promise<RespostaGateway> {
    let codigoHttp: number | undefined;

    try {
      const resposta = await fetch(url, {
        ...requisicao,
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${this.opcoes.token}`,
          ...(requisicao.body && { 'Content-Type': 'application/json' }),
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(this.opcoes.tempoLimiteMs),
      });
      codigoHttp = resposta.status;

      if (resposta.ok) {
        const corpo: unknown = await resposta.json();
        return { codigoHttp, corpo: ehObjeto(corpo) ? corpo : {} };
      }

      await resposta.body?.cancel().catch(() => undefined);
    } catch (erro) {
      throw this.registrarFalha(
        operacao,
        identificarFalhaDaRequisicao(erro),
        codigoHttp,
      );
    }

    throw this.registrarFalha(
      operacao,
      identificarFalhaHttp(codigoHttp),
      codigoHttp,
    );
  }

  private registrarFalha(
    operacao: Operacao,
    tipo: TipoFalha,
    codigoHttp?: number,
  ): HttpException {
    this.logger.error(
      `Operação: ${operacao} | HTTP: ${codigoHttp ?? 'sem resposta'} | Falha: ${tipo}`,
    );

    const { codigo, mensagem } = FALHAS[tipo];
    return new HttpException(mensagem, codigo);
  }
}

function identificarFalhaDaRequisicao(erro: unknown): TipoFalha {
  if (erro instanceof Error && erro.name === 'TimeoutError') {
    return 'TEMPO_ESGOTADO';
  }

  return erro instanceof SyntaxError ? 'RESPOSTA_INVALIDA' : 'FALHA_DE_REDE';
}

function identificarFalhaHttp(codigoHttp: number): TipoFalha {
  switch (codigoHttp) {
    case 401:
      return 'TOKEN_RECUSADO';
    case 422:
      return 'DADOS_RECUSADOS';
    case 429:
      return 'LIMITE_DE_REQUISICOES';
    case 503:
      return 'GATEWAY_INDISPONIVEL';
    default:
      return 'ERRO_INESPERADO';
  }
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null;
}

function ehTextoPreenchido(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.trim() !== '';
}
