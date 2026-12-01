import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ehViolacaoUnicidade } from '../comum/erros/violacao-unicidade.js';
import { EventoPagamento } from '../pagamentos/evento-pagamento.entity.js';
import { Pagamento } from '../pagamentos/pagamento.entity.js';
import {
  OrigemEventoPagamento,
  ProvedorPagamento,
} from '../pagamentos/pagamento.enums.js';
import { PagamentosService } from '../pagamentos/pagamentos.service.js';
import type { EventoWebhookDto } from './dto/evento-webhook.dto.js';
import type { RespostaWebhookDto } from './dto/resposta-webhook.dto.js';

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(
    @InjectRepository(Pagamento)
    private readonly pagamentos: Repository<Pagamento>,
    @InjectRepository(EventoPagamento)
    private readonly eventos: Repository<EventoPagamento>,
    private readonly pagamentosService: PagamentosService,
  ) {}

  async processar(evento: EventoWebhookDto): Promise<RespostaWebhookDto> {
    const pagamento = await this.pagamentos.findOneBy({
      provedor: ProvedorPagamento.JUNTOS_SE_FAZ,
      idPagamentoProvedor: evento.idPagamento,
    });

    if (!pagamento) {
      throw new NotFoundException('Pagamento não encontrado.');
    }

    const jaProcessado = await this.eventos.existsBy({
      idEventoExterno: evento.idEvento,
    });
    const processado =
      !jaProcessado && (await this.mudarStatus(pagamento, evento));

    return { recebido: true, processado };
  }

  private async mudarStatus(
    { id: pagamentoId, status: statusAtual }: Pagamento,
    { idEvento, status: statusNovo }: EventoWebhookDto,
  ): Promise<boolean> {
    try {
      await this.pagamentosService.mudarStatus({
        pagamentoId,
        statusAtual,
        statusNovo,
        origem: OrigemEventoPagamento.WEBHOOK,
        idEventoExterno: idEvento,
      });

      return true;
    } catch (erro) {
      if (erro instanceof ConflictException) {
        this.logger.warn(
          `Evento não processado | Pagamento: ${pagamentoId} | Motivo: ${erro.message}`,
        );
        return false;
      }

      if (ehViolacaoUnicidade(erro)) {
        return false;
      }

      throw erro;
    }
  }
}
