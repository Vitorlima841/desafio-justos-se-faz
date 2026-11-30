import { BadRequestException, type ValidationError } from '@nestjs/common';

const REGRA_CAMPO_NAO_PERMITIDO = 'whitelistValidation';

export function criarErroValidacao(
  erros: ValidationError[],
): BadRequestException {
  return new BadRequestException(erros.flatMap(listarMensagens));
}

function listarMensagens(erro: ValidationError): string[] {
  const mensagens = Object.entries(erro.constraints ?? {}).map(
    ([regra, mensagem]) =>
      regra === REGRA_CAMPO_NAO_PERMITIDO
        ? `O campo "${erro.property}" não é permitido.`
        : mensagem,
  );

  return [...mensagens, ...(erro.children ?? []).flatMap(listarMensagens)];
}
