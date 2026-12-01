import { ApiProperty } from '@nestjs/swagger';

export class RespostaWebhookDto {
  @ApiProperty({ example: true })
  recebido: boolean;

  @ApiProperty({
    example: true,
    description:
      'Falso se o evento for repetido ou se a mudança de status não for permitida.',
  })
  processado: boolean;
}
