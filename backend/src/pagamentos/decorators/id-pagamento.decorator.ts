import { BadRequestException, Param, ParseUUIDPipe } from '@nestjs/common';

export function IdPagamento(): ParameterDecorator {
  return Param(
    'id',
    new ParseUUIDPipe({
      exceptionFactory: () =>
        new BadRequestException('O ID do pagamento deve ser um UUID.'),
    }),
  );
}
