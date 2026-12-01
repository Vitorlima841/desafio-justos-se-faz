import { ApiProperty } from '@nestjs/swagger';
import type { Campanha } from '../../campanhas/campanha.entity.js';
import type { EventoPagamento } from '../evento-pagamento.entity.js';
import type { Pagamento } from '../pagamento.entity.js';
import { OrigemEventoPagamento, StatusPagamento } from '../pagamento.enums.js';

export class CampanhaPagamentoDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'horta-na-escola' })
  slug: string;

  @ApiProperty({ example: 'Horta na escola municipal' })
  titulo: string;

  static deCampanha({ id, slug, titulo }: Campanha): CampanhaPagamentoDto {
    return { id, slug, titulo };
  }
}

export class EventoPagamentoDto {
  @ApiProperty({
    enum: StatusPagamento,
    enumName: 'StatusPagamento',
    nullable: true,
    description: 'Nulo no primeiro evento, que registra a criação.',
  })
  statusAnterior: StatusPagamento | null;

  @ApiProperty({ enum: StatusPagamento, enumName: 'StatusPagamento' })
  statusNovo: StatusPagamento;

  @ApiProperty({
    enum: OrigemEventoPagamento,
    enumName: 'OrigemEventoPagamento',
  })
  origem: OrigemEventoPagamento;

  @ApiProperty()
  criadoEm: Date;

  static deEvento({
    statusAnterior,
    statusNovo,
    origem,
    criadoEm,
  }: EventoPagamento): EventoPagamentoDto {
    return { statusAnterior, statusNovo, origem, criadoEm };
  }
}

export class PagamentoResumoDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: CampanhaPagamentoDto })
  campanha: CampanhaPagamentoDto;

  @ApiProperty({
    example: '39.90',
    description: 'Valor em reais, com 2 casas decimais.',
  })
  valor: string;

  @ApiProperty({ enum: StatusPagamento, enumName: 'StatusPagamento' })
  status: StatusPagamento;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Parabéns pelo projeto!',
  })
  mensagem: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: null,
    description: 'Preenchido só quando o status é FALHOU.',
  })
  motivoFalha: string | null;

  @ApiProperty()
  criadoEm: Date;

  @ApiProperty()
  atualizadoEm: Date;

  static dePagamento(pagamento: Pagamento): PagamentoResumoDto {
    return montarResumo(pagamento);
  }
}

export class PagamentoRespostaDto extends PagamentoResumoDto {
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'ID do pagamento no gateway. Nulo se o gateway não tiver criado o pagamento.',
  })
  idPagamentoProvedor: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Código PIX do ambiente de testes, que não pode ser pago. Nulo se o gateway não tiver criado o pagamento.',
  })
  codigoPix: string | null;

  @ApiProperty({
    type: [EventoPagamentoDto],
    description: 'Mudanças de status, da mais antiga para a mais recente.',
  })
  eventos: EventoPagamentoDto[];

  static override dePagamento(pagamento: Pagamento): PagamentoRespostaDto {
    return {
      ...montarResumo(pagamento),
      idPagamentoProvedor: pagamento.idPagamentoProvedor,
      codigoPix: pagamento.codigoPix,
      eventos: pagamento.eventos.map((evento) =>
        EventoPagamentoDto.deEvento(evento),
      ),
    };
  }
}

export class PaginaPagamentosDto {
  @ApiProperty({ type: [PagamentoResumoDto] })
  itens: PagamentoResumoDto[];

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 1,
    description: 'Total de pagamentos encontrados, somando todas as páginas.',
  })
  total: number;

  @ApiProperty({ type: 'integer', minimum: 1, example: 1 })
  pagina: number;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 50, example: 10 })
  limite: number;
}

function montarResumo(pagamento: Pagamento) {
  return {
    id: pagamento.id,
    campanha: CampanhaPagamentoDto.deCampanha(pagamento.campanha),
    valor: pagamento.valor,
    status: pagamento.status,
    mensagem: pagamento.mensagem,
    motivoFalha: pagamento.motivoFalha,
    criadoEm: pagamento.criadoEm,
    atualizadoEm: pagamento.atualizadoEm,
  };
}
