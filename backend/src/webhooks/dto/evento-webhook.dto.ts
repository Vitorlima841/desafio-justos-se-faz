import { ApiProperty } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import { IsEnum, Matches } from 'class-validator';
import { STATUS_CONHECIDOS } from '../../gateway/status-juntos-se-faz.js';
import { StatusPagamento } from '../../pagamentos/pagamento.enums.js';

const ID_VALIDO = /^(?=.*\S)[^\p{Control}\p{Surrogate}]{1,120}$/u;
const STATUS_ACEITOS = [...STATUS_CONHECIDOS.keys()];

export class EventoWebhookDto {
  @ApiProperty({ example: 'evt_123', minLength: 1, maxLength: 120 })
  @Matches(ID_VALIDO, {
    message:
      'O ID do evento deve ser um texto preenchido, com até 120 caracteres válidos.',
  })
  idEvento: string;

  @ApiProperty({
    example: 'payments_0123456789abcdef',
    minLength: 1,
    maxLength: 120,
    description: 'ID do pagamento no gateway.',
  })
  @Matches(ID_VALIDO, {
    message:
      'O ID do pagamento deve ser um texto preenchido, com até 120 caracteres válidos.',
  })
  idPagamento: string;

  @ApiProperty({
    type: String,
    enum: STATUS_ACEITOS,
    example: 'approved',
    description: 'Status no formato do gateway.',
  })
  @Transform(({ value: valor }: TransformFnParams) =>
    STATUS_CONHECIDOS.get(valor),
  )
  @IsEnum(StatusPagamento, {
    message: `O status deve ser um destes: ${STATUS_ACEITOS.join(', ')}.`,
  })
  status: StatusPagamento;
}
