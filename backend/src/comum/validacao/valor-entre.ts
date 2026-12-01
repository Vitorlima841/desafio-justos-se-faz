import { ValidateBy, type ValidationOptions } from 'class-validator';

const VALOR_EM_REAIS = /^(0|[1-9]\d{0,9})(\.\d{1,2})?$/;

export function estaEntreValores(
  valor: unknown,
  minimo: string,
  maximo: string,
): boolean {
  if (typeof valor !== 'string' || !VALOR_EM_REAIS.test(valor)) {
    return false;
  }

  const centavos = converterParaCentavos(valor);
  return (
    centavos >= converterParaCentavos(minimo) &&
    centavos <= converterParaCentavos(maximo)
  );
}

export function ValorEntre(
  minimo: string,
  maximo: string,
  opcoes: ValidationOptions,
) {
  return ValidateBy(
    {
      name: 'valorEntre',
      constraints: [minimo, maximo],
      validator: {
        validate: (valor: unknown) => estaEntreValores(valor, minimo, maximo),
      },
    },
    opcoes,
  );
}

function converterParaCentavos(valor: string): bigint {
  const [reais, centavos = ''] = valor.split('.');
  return BigInt(reais + centavos.padEnd(2, '0'));
}
