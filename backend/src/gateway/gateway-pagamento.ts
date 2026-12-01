import type { StatusPagamento } from '../pagamentos/pagamento.enums.js';

export interface NovoPagamentoGateway {
  referencia: string;
  valor: string;
}

export interface PagamentoGateway {
  idPagamentoProvedor: string;
  status: StatusPagamento;
}

export interface PagamentoGatewayCriado extends PagamentoGateway {
  codigoPix: string;
}

export abstract class GatewayPagamento {
  abstract criarPagamento(
    pagamento: NovoPagamentoGateway,
  ): Promise<PagamentoGatewayCriado>;

  abstract consultarPagamento(
    idPagamentoProvedor: string,
  ): Promise<PagamentoGateway>;

  abstract aprovar(idPagamentoProvedor: string): Promise<PagamentoGateway>;

  abstract recusar(idPagamentoProvedor: string): Promise<PagamentoGateway>;

  abstract expirar(idPagamentoProvedor: string): Promise<PagamentoGateway>;

  abstract cancelar(idPagamentoProvedor: string): Promise<PagamentoGateway>;

  abstract estornar(idPagamentoProvedor: string): Promise<PagamentoGateway>;
}
