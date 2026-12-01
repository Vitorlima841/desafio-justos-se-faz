import { ConflictException } from '@nestjs/common';
import { StatusPagamento } from './pagamento.enums.js';
import { verificarMudancaStatus } from './regras-status.js';

const TODOS_OS_STATUS = Object.values(StatusPagamento);

const PERMITIDAS = [
  'PENDENTE -> APROVADO',
  'PENDENTE -> RECUSADO',
  'PENDENTE -> FALHOU',
  'PENDENTE -> EXPIRADO',
  'PENDENTE -> CANCELADO',
  'APROVADO -> ESTORNADO',
];

describe('verificarMudancaStatus', () => {
  const mudancas = TODOS_OS_STATUS.flatMap((atual) =>
    TODOS_OS_STATUS.map((novo) => ({ atual, novo })),
  );
  const ehPermitida = ({ atual, novo }: (typeof mudancas)[number]) =>
    PERMITIDAS.includes(`${atual} -> ${novo}`);

  it('os testes cobrem as 49 combinações: 6 permitidas e 43 proibidas', () => {
    expect(mudancas).toHaveLength(49);
    expect(mudancas.filter(ehPermitida)).toHaveLength(6);
  });

  it.each(mudancas.filter(ehPermitida))(
    'permite mudar de $atual para $novo',
    ({ atual, novo }) => {
      expect(() => verificarMudancaStatus(atual, novo)).not.toThrow();
    },
  );

  it.each(mudancas.filter((mudanca) => !ehPermitida(mudanca)))(
    'recusa mudar de $atual para $novo com 409',
    ({ atual, novo }) => {
      expect(() => verificarMudancaStatus(atual, novo)).toThrow(
        new ConflictException(
          `Um pagamento com status ${atual} não pode mudar para ${novo}.`,
        ),
      );
    },
  );
});
