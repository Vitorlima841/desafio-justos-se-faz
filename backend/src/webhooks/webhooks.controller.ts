import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Publica } from '../autenticacao/decorators/publica.decorator.js';
import { AssinaturaWebhookGuard } from './assinatura-webhook.guard.js';
import {
  CABECALHO_ASSINATURA,
  CABECALHO_TIMESTAMP,
} from './assinatura-webhook.js';
import { EventoWebhookDto } from './dto/evento-webhook.dto.js';
import { RespostaWebhookDto } from './dto/resposta-webhook.dto.js';
import { WebhooksService } from './webhooks.service.js';

@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post('juntos-se-faz')
  @HttpCode(200)
  @Publica()
  @UseGuards(AssinaturaWebhookGuard)
  @ApiOperation({
    summary: 'Recebe um aviso de mudança de status',
    description:
      'O formato foi criado para este projeto, e os eventos são simulados: a documentação do gateway não descreve o envio de webhooks.',
  })
  @ApiHeader({
    name: CABECALHO_TIMESTAMP,
    required: true,
    description:
      'Data e hora do envio em segundos (Unix), com até 5 minutos de diferença.',
  })
  @ApiHeader({
    name: CABECALHO_ASSINATURA,
    required: true,
    description:
      'HMAC-SHA256 do texto timestamp.corpoBruto, em hexadecimal com letras minúsculas.',
  })
  @ApiOkResponse({ type: RespostaWebhookDto })
  @ApiBadRequestResponse({ description: 'Dados inválidos.' })
  @ApiUnauthorizedResponse({
    description: 'Assinatura ou horário ausente ou inválido.',
  })
  @ApiNotFoundResponse({ description: 'Pagamento não encontrado.' })
  receber(@Body() evento: EventoWebhookDto): Promise<RespostaWebhookDto> {
    return this.webhooksService.processar(evento);
  }
}
