import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { App } from 'supertest/types.js';
import {
  configurarAplicacao,
  OPCOES_APLICACAO,
} from '../../src/app.configuracao.js';
import { AppModule } from '../../src/app.module.js';
import type { VariaveisAmbiente } from '../../src/config/variaveis-ambiente.js';
import { GatewayPagamento } from '../../src/gateway/gateway-pagamento.js';
import { GatewayFalso } from './gateway-falso.js';

interface OpcoesAplicacaoTeste {
  limitarRequisicoes?: boolean;
}

export async function criarAplicacaoTeste({
  limitarRequisicoes = false,
}: OpcoesAplicacaoTeste = {}): Promise<INestApplication<App>> {
  const construtor = Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(GatewayPagamento)
    .useValue(new GatewayFalso());

  if (!limitarRequisicoes) {
    construtor
      .overrideProvider(ThrottlerGuard)
      .useValue({ canActivate: () => true });
  }

  const modulo = await construtor.compile();
  const app =
    modulo.createNestApplication<INestApplication<App>>(OPCOES_APLICACAO);
  configurarAplicacao(
    app,
    app.get<ConfigService<VariaveisAmbiente, true>>(ConfigService),
  );
  await app.init();
  return app;
}
