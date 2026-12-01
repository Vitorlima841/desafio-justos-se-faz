import { StatusPagamento } from '../pagamentos/pagamento.enums.js';

export const STATUS_CONHECIDOS = new Map<unknown, StatusPagamento>([
  ['pending', StatusPagamento.PENDENTE],
  ['approved', StatusPagamento.APROVADO],
  ['declined', StatusPagamento.RECUSADO],
  ['failed', StatusPagamento.FALHOU],
  ['expired', StatusPagamento.EXPIRADO],
  ['cancelled', StatusPagamento.CANCELADO],
  ['refunded', StatusPagamento.ESTORNADO],
]);
