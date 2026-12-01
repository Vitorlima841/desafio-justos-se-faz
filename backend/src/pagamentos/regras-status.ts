import { ConflictException } from '@nestjs/common';
import { StatusPagamento } from './pagamento.enums.js';

const MUDANCAS_PERMITIDAS: Record<StatusPagamento, StatusPagamento[]> = {
  [StatusPagamento.PENDENTE]: [
    StatusPagamento.APROVADO,
    StatusPagamento.RECUSADO,
    StatusPagamento.FALHOU,
    StatusPagamento.EXPIRADO,
    StatusPagamento.CANCELADO,
  ],
  [StatusPagamento.APROVADO]: [StatusPagamento.ESTORNADO],
  [StatusPagamento.RECUSADO]: [],
  [StatusPagamento.FALHOU]: [],
  [StatusPagamento.EXPIRADO]: [],
  [StatusPagamento.CANCELADO]: [],
  [StatusPagamento.ESTORNADO]: [],
};

export function verificarMudancaStatus(
  statusAtual: StatusPagamento,
  statusNovo: StatusPagamento,
): void {
  if (!MUDANCAS_PERMITIDAS[statusAtual].includes(statusNovo)) {
    throw new ConflictException(
      `Um pagamento com status ${statusAtual} não pode mudar para ${statusNovo}.`,
    );
  }
}
