import type { INestApplication, NestApplicationOptions } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import type { VariaveisAmbiente } from './config/variaveis-ambiente.js';

export const PREFIXO_API = 'api';
export const OPCOES_APLICACAO: NestApplicationOptions = { rawBody: true };

export function configurarAplicacao(
  app: INestApplication,
  config: ConfigService<VariaveisAmbiente, true>,
): void {
  app
    .getHttpAdapter()
    .getInstance()
    .set('trust proxy', config.get('TRUST_PROXY_HOPS', { infer: true }));
  app.setGlobalPrefix(PREFIXO_API);
  app.use(helmet());
  app.enableCors({
    origin: config
      .get('CORS_ORIGIN', { infer: true })
      .split(',')
      .map((origem) => origem.trim())
      .filter(Boolean),
  });
}

export function configurarSwagger(app: INestApplication): void {
  const documento = new DocumentBuilder()
    .setTitle('Juntos Se Faz — API de doações')
    .setDescription(
      'API da plataforma de campanhas solidárias com pagamentos via gateway Juntos Se Faz (sandbox).',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  SwaggerModule.setup(`${PREFIXO_API}/docs`, app, () =>
    SwaggerModule.createDocument(app, documento),
  );
}
