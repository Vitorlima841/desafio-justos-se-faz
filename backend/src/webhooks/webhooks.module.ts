import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventoPagamento } from '../pagamentos/evento-pagamento.entity.js';
import { Pagamento } from '../pagamentos/pagamento.entity.js';
import { PagamentosModule } from '../pagamentos/pagamentos.module.js';
import { WebhooksController } from './webhooks.controller.js';
import { WebhooksService } from './webhooks.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Pagamento, EventoPagamento]),
    PagamentosModule,
  ],
  controllers: [WebhooksController],
  providers: [WebhooksService],
})
export class WebhooksModule {}
