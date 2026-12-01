import { randomUUID } from 'node:crypto';
import type {
  GatewayPagamento,
  PagamentoGateway,
} from '../../src/gateway/gateway-pagamento.js';
import { StatusPagamento } from '../../src/pagamentos/pagamento.enums.js';

export const CODIGO_PIX_FALSO = 'codigo-pix-falso';

export class GatewayFalso implements GatewayPagamento {
  readonly criarPagamento = vi.fn<GatewayPagamento['criarPagamento']>(() =>
    Promise.resolve({
      idPagamentoProvedor: `falso_${randomUUID()}`,
      status: StatusPagamento.PENDENTE,
      codigoPix: CODIGO_PIX_FALSO,
    }),
  );

  readonly consultarPagamento = criarOperacao(StatusPagamento.APROVADO);
  readonly aprovar = criarOperacao(StatusPagamento.APROVADO);
  readonly recusar = criarOperacao(StatusPagamento.RECUSADO);
  readonly expirar = criarOperacao(StatusPagamento.EXPIRADO);
  readonly cancelar = criarOperacao(StatusPagamento.CANCELADO);
  readonly estornar = criarOperacao(StatusPagamento.ESTORNADO);
}

function criarOperacao(status: StatusPagamento) {
  return vi.fn((idPagamentoProvedor: string): Promise<PagamentoGateway> =>
    Promise.resolve({ idPagamentoProvedor, status }),
  );
}
