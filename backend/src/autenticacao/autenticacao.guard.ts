import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AutenticacaoService } from './autenticacao.service.js';
import { CHAVE_ROTA_PUBLICA } from './decorators/publica.decorator.js';
import type { RequisicaoAutenticada } from './decorators/usuario-atual.decorator.js';

@Injectable()
export class AutenticacaoGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly autenticacaoService: AutenticacaoService,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const rotaPublica = this.reflector.getAllAndOverride<boolean>(
      CHAVE_ROTA_PUBLICA,
      [contexto.getHandler(), contexto.getClass()],
    );

    if (rotaPublica) {
      return true;
    }

    const requisicao = contexto
      .switchToHttp()
      .getRequest<RequisicaoAutenticada>();
    const token = extrairToken(requisicao.headers.authorization);

    if (!token) {
      throw new UnauthorizedException('Faça login para continuar.');
    }

    requisicao.usuario =
      await this.autenticacaoService.buscarUsuarioDoToken(token);
    return true;
  }
}

function extrairToken(cabecalho = ''): string | undefined {
  const [tipo, token] = cabecalho.split(' ');
  return tipo.toLowerCase() === 'bearer' ? token : undefined;
}
