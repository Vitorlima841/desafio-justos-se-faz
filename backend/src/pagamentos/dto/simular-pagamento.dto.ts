import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { StatusPagamento } from '../pagamento.enums.js';

export type ResultadoSimulacao =
  | StatusPagamento.APROVADO
  | StatusPagamento.RECUSADO
  | StatusPagamento.EXPIRADO;

const RESULTADOS_SIMULACAO: ResultadoSimulacao[] = [
  StatusPagamento.APROVADO,
  StatusPagamento.RECUSADO,
  StatusPagamento.EXPIRADO,
];

export class SimularPagamentoDto {
  @ApiProperty({ enum: RESULTADOS_SIMULACAO })
  @IsIn(RESULTADOS_SIMULACAO, {
    message: `O resultado deve ser um destes: ${RESULTADOS_SIMULACAO.join(', ')}.`,
  })
  resultado: ResultadoSimulacao;
}
