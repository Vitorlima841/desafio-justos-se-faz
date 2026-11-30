import type { TransformFnParams } from 'class-transformer';

const UNICODE_MALFORMADO = /\p{Surrogate}/gu;
const CARACTERE_SUBSTITUTO = '�';

export function normalizarTexto({ value: valor }: TransformFnParams): unknown {
  return typeof valor === 'string'
    ? valor.replace(UNICODE_MALFORMADO, CARACTERE_SUBSTITUTO).trim()
    : valor;
}

export function normalizarEmail(parametros: TransformFnParams): unknown {
  const texto = normalizarTexto(parametros);
  return typeof texto === 'string' ? texto.toLowerCase() : texto;
}
