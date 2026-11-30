import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { UsuarioRespostaDto } from '../../usuarios/dto/usuario-resposta.dto.js';

export interface RequisicaoAutenticada extends Request {
  usuario: UsuarioRespostaDto;
}

export const UsuarioAtual = createParamDecorator(
  (_dados: unknown, contexto: ExecutionContext): UsuarioRespostaDto =>
    contexto.switchToHttp().getRequest<RequisicaoAutenticada>().usuario,
);
