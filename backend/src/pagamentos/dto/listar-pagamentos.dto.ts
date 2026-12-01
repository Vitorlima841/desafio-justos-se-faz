import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { StatusPagamento } from '../pagamento.enums.js';

const PAGINA_MAXIMA = 1_000_000;
const LIMITE_MAXIMO = 50;

export class ListarPagamentosDto {
  @ApiPropertyOptional({ enum: StatusPagamento, enumName: 'StatusPagamento' })
  @IsOptional()
  @IsEnum(StatusPagamento, {
    message: `O status deve ser um destes: ${Object.values(StatusPagamento).join(', ')}.`,
  })
  status?: StatusPagamento;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: PAGINA_MAXIMA,
    default: 1,
  })
  @Type(() => Number)
  @IsInt({ message: 'A página deve ser um número inteiro.' })
  @Min(1, { message: 'A página deve ser pelo menos 1.' })
  @Max(PAGINA_MAXIMA, {
    message: `A página deve ser no máximo ${PAGINA_MAXIMA}.`,
  })
  pagina: number = 1;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: LIMITE_MAXIMO,
    default: 10,
  })
  @Type(() => Number)
  @IsInt({ message: 'O limite deve ser um número inteiro.' })
  @Min(1, { message: 'O limite deve ser pelo menos 1.' })
  @Max(LIMITE_MAXIMO, {
    message: `O limite deve ser no máximo ${LIMITE_MAXIMO}.`,
  })
  limite: number = 10;
}
