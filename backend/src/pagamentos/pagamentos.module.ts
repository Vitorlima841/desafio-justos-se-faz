import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Campanha } from '../campanhas/campanha.entity.js';
import { GatewayModule } from '../gateway/gateway.module.js';
import { Pagamento } from './pagamento.entity.js';
import { PagamentosController } from './pagamentos.controller.js';
import { PagamentosService } from './pagamentos.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Pagamento, Campanha]), GatewayModule],
  controllers: [PagamentosController],
  providers: [PagamentosService],
  exports: [PagamentosService],
})
export class PagamentosModule {}
