import { ApiProperty } from '@nestjs/swagger';

export class CampanhaRespostaDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'horta-na-escola' })
  slug: string;

  @ApiProperty({ example: 'Horta na escola municipal' })
  titulo: string;

  @ApiProperty({ example: 'Ferramentas e sementes para a horta dos alunos.' })
  descricao: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'https://exemplo.com/horta.jpg',
  })
  urlImagem: string | null;

  @ApiProperty({
    example: '2500.00',
    description: 'Meta em reais, com 2 casas decimais.',
  })
  valorMeta: string;

  @ApiProperty({
    example: '639.90',
    description: 'Soma das doações aprovadas, em reais, com 2 casas decimais.',
  })
  valorArrecadado: string;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 25,
    description:
      'Percentual da meta já arrecadado, arredondado para baixo. Pode passar de 100.',
  })
  percentual: number;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 12,
    description: 'Quantidade de doações aprovadas.',
  })
  totalDoacoes: number;
}
