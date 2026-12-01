import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  type RawBodyRequest,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { VariaveisAmbiente } from '../config/variaveis-ambiente.js';
import {
  assinaturasSaoIguais,
  CABECALHO_ASSINATURA,
  CABECALHO_TIMESTAMP,
  calcularAssinatura,
  timestampEstaNoPrazo,
} from './assinatura-webhook.js';

@Injectable()
export class AssinaturaWebhookGuard implements CanActivate {
  constructor(
    private readonly config: ConfigService<VariaveisAmbiente, true>,
  ) {}

  canActivate(contexto: ExecutionContext): boolean {
    const requisicao = contexto
      .switchToHttp()
      .getRequest<RawBodyRequest<Request>>();
    const timestamp = requisicao.get(CABECALHO_TIMESTAMP);
    const assinatura = requisicao.get(CABECALHO_ASSINATURA);
    const { rawBody: corpoBruto } = requisicao;

    if (
      !timestamp ||
      !assinatura ||
      !corpoBruto ||
      !this.conferirAssinatura(assinatura, timestamp, corpoBruto) ||
      !timestampEstaNoPrazo(timestamp)
    ) {
      throw new UnauthorizedException(
        'A assinatura ou o horário do webhook é inválido.',
      );
    }

    return true;
  }

  private conferirAssinatura(
    assinatura: string,
    timestamp: string,
    corpoBruto: Buffer,
  ): boolean {
    const segredo = this.config.get('WEBHOOK_SECRET', { infer: true });

    return assinaturasSaoIguais(
      assinatura,
      calcularAssinatura(segredo, timestamp, corpoBruto),
    );
  }
}
