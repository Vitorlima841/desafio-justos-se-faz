import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { VariaveisAmbiente } from '../config/variaveis-ambiente.js';
import { GatewayPagamento } from './gateway-pagamento.js';
import { JuntosSeFazGateway } from './juntos-se-faz-gateway.js';

@Module({
  providers: [
    {
      provide: GatewayPagamento,
      inject: [ConfigService],
      useFactory: (
        config: ConfigService<VariaveisAmbiente, true>,
      ): GatewayPagamento =>
        new JuntosSeFazGateway({
          urlBase: config.get('JUNTOSEFAZ_BASE_URL', { infer: true }),
          token: config.get('JUNTOSEFAZ_TOKEN', { infer: true }),
          tempoLimiteMs: config.get('JUNTOSEFAZ_TIMEOUT_MS', { infer: true }),
        }),
    },
  ],
  exports: [GatewayPagamento],
})
export class GatewayModule {}
