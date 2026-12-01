import { Module, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AutenticacaoGuard } from './autenticacao/autenticacao.guard.js';
import { AutenticacaoModule } from './autenticacao/autenticacao.module.js';
import { BancoModule } from './banco/banco.module.js';
import { CampanhasModule } from './campanhas/campanhas.module.js';
import { ExcecoesFilter } from './comum/filtros/excecoes.filter.js';
import { criarErroValidacao } from './comum/validacao/erro-validacao.js';
import { validarVariaveisAmbiente } from './config/variaveis-ambiente.js';
import { GatewayModule } from './gateway/gateway.module.js';
import { PagamentosModule } from './pagamentos/pagamentos.module.js';
import { SaudeModule } from './saude/saude.module.js';
import { WebhooksModule } from './webhooks/webhooks.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'],
      validate: validarVariaveisAmbiente,
    }),
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 100 }],
      errorMessage: 'Muitas requisições. Tente novamente em instantes.',
    }),
    BancoModule,
    AutenticacaoModule,
    CampanhasModule,
    GatewayModule,
    PagamentosModule,
    SaudeModule,
    WebhooksModule,
  ],
  providers: [
    {
      provide: APP_PIPE,
      useFactory: () =>
        new ValidationPipe({
          whitelist: true,
          forbidNonWhitelisted: true,
          transform: true,
          exceptionFactory: criarErroValidacao,
        }),
    },
    { provide: APP_FILTER, useClass: ExcecoesFilter },
    ThrottlerGuard,
    { provide: APP_GUARD, useExisting: ThrottlerGuard },
    { provide: APP_GUARD, useExisting: AutenticacaoGuard },
  ],
})
export class AppModule {}
