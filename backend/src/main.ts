import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  configurarAplicacao,
  configurarSwagger,
  OPCOES_APLICACAO,
  PREFIXO_API,
} from './app.configuracao.js';
import { AppModule } from './app.module.js';
import type { VariaveisAmbiente } from './config/variaveis-ambiente.js';

const app = await NestFactory.create<NestExpressApplication>(
  AppModule,
  OPCOES_APLICACAO,
);
const config = app.get<ConfigService<VariaveisAmbiente, true>>(ConfigService);

configurarAplicacao(app, config);
configurarSwagger(app);
app.enableShutdownHooks();

const porta = config.get('PORT', { infer: true });
await app.listen(porta, '0.0.0.0');

Logger.log(
  `API em http://localhost:${porta}/${PREFIXO_API} — documentação em /${PREFIXO_API}/docs`,
  'Inicializacao',
);
