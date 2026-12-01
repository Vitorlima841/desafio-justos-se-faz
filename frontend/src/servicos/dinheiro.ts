const VALOR_COM_VIRGULA = /^([0-9]+|[0-9]{1,3}(?:\.[0-9]{3})+),([0-9]{1,2})$/;
const VALOR_INTEIRO = /^[0-9]+$/;
const PREFIXO_REAIS = /^R\$\s*/;
const VALOR_DA_API = /^([0-9]+)(?:\.([0-9]{1,2}))?$/;
const GRUPOS_DE_MILHAR = /\B(?=(?:[0-9]{3})+(?![0-9]))/g;

export const VALOR_MINIMO = '1.00';
export const VALOR_MAXIMO = '10000.00';

const CENTAVOS_MINIMO = 100n;
const CENTAVOS_MAXIMO = 1_000_000n;

export type ResultadoValor = { valor: string } | { erro: string };

export function converterValor(texto: string): ResultadoValor {
  const limpo = texto.trim().replace(PREFIXO_REAIS, '');

  if (limpo === '') {
    return { erro: 'Informe o valor da doação.' };
  }

  const partes = separarPartes(limpo);

  if (!partes) {
    return {
      erro: 'Use o formato 39,90 ou 1.234,56, com vírgula nos centavos.',
    };
  }

  const reais = partes.inteiro.replaceAll('.', '').replace(/^0+(?=[0-9])/, '');
  const centavos = partes.centavos.padEnd(2, '0');
  const totalEmCentavos = BigInt(reais + centavos);

  if (totalEmCentavos < CENTAVOS_MINIMO || totalEmCentavos > CENTAVOS_MAXIMO) {
    return {
      erro: `O valor deve ficar entre ${formatarReais(VALOR_MINIMO)} e ${formatarReais(VALOR_MAXIMO)}.`,
    };
  }

  return { valor: `${reais}.${centavos}` };
}

export function formatarReais(valor: string): string {
  const partes = VALOR_DA_API.exec(valor);

  if (!partes) {
    return valor;
  }

  const [, inteiroBruto = '', centavosBrutos = ''] = partes;
  const inteiro = inteiroBruto
    .replace(/^0+(?=[0-9])/, '')
    .replace(GRUPOS_DE_MILHAR, '.');
  const centavos = centavosBrutos.padEnd(2, '0');

  return `R$ ${inteiro},${centavos}`;
}

function separarPartes(
  texto: string,
): { inteiro: string; centavos: string } | null {
  if (VALOR_INTEIRO.test(texto)) {
    return { inteiro: texto, centavos: '' };
  }

  const grupos = VALOR_COM_VIRGULA.exec(texto);
  return grupos
    ? { inteiro: grupos[1] ?? '', centavos: grupos[2] ?? '' }
    : null;
}
