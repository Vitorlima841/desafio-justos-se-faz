import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsUUID, Matches, ValidateIf } from 'class-validator';
import { normalizarTexto } from '../../comum/validacao/normalizar-texto.js';
import { ValorEntre } from '../../comum/validacao/valor-entre.js';

const VALOR_MINIMO = '1.00';
const VALOR_MAXIMO = '10000.00';
const MENSAGEM_VALIDA = /^[\P{Control}\n\r\t]{0,280}$/u;

export class CriarPagamentoDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all', { message: 'O ID da campanha deve ser um UUID.' })
  campanhaId: string;

  @ApiProperty({
    example: '39.90',
    description: `Valor em reais, em texto, entre "${VALOR_MINIMO}" e "${VALOR_MAXIMO}", com até 2 casas decimais.`,
  })
  @ValorEntre(VALOR_MINIMO, VALOR_MAXIMO, {
    message: `O valor deve ser um texto entre "${VALOR_MINIMO}" e "${VALOR_MAXIMO}", com ponto e até 2 casas decimais.`,
  })
  valor: string;

  @ApiPropertyOptional({
    maxLength: 280,
    example: 'Parabéns pelo projeto!',
    description:
      'Pode ser omitida, mas não pode ser nula. Se ficar vazia, é salva como nula.',
  })
  @Transform(normalizarTexto)
  @ValidateIf((_dados, mensagem) => mensagem !== undefined)
  @Matches(MENSAGEM_VALIDA, {
    message:
      'A mensagem deve ser um texto de até 280 caracteres, sem caracteres de controle.',
  })
  mensagem?: string;
}
