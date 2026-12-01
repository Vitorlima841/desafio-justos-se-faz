import { applyDecorators } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiGatewayTimeoutResponse,
  ApiServiceUnavailableResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';

export function ApiErrosGateway() {
  return applyDecorators(
    ApiUnprocessableEntityResponse({
      description: 'O gateway recusou os dados enviados.',
    }),
    ApiBadGatewayResponse({
      description:
        'A comunicação com o gateway falhou ou a resposta dele é inválida.',
    }),
    ApiServiceUnavailableResponse({
      description: 'O gateway está indisponível ou recebeu muitas requisições.',
    }),
    ApiGatewayTimeoutResponse({
      description: 'O gateway demorou para responder.',
    }),
  );
}
