import { truncates } from 'bcryptjs';
import { ValidateBy, type ValidationOptions } from 'class-validator';

export function RespeitaLimiteBcrypt(opcoes: ValidationOptions) {
  return ValidateBy(
    {
      name: 'respeitaLimiteBcrypt',
      validator: {
        validate: (valor: unknown) =>
          typeof valor === 'string' && !truncates(valor),
      },
    },
    opcoes,
  );
}
