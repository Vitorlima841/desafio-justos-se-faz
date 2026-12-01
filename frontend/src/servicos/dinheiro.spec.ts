import { converterValor, formatarReais } from './dinheiro';

const ERRO_FORMATO =
  'Use o formato 39,90 ou 1.234,56, com vírgula nos centavos.';
const ERRO_LIMITE = 'O valor deve ficar entre R$ 1,00 e R$ 10.000,00.';

describe('converterValor', () => {
  it.each([
    ['39,90', '39.90'],
    ['1.234,56', '1234.56'],
    ['10', '10.00'],
    ['1,5', '1.50'],
    ['25,00', '25.00'],
    ['R$ 25,00', '25.00'],
    ['R$25', '25.00'],
    ['  50,00  ', '50.00'],
    ['0010,00', '10.00'],
    ['9.999,99', '9999.99'],
  ])('converte "%s" para "%s"', (texto, valor) => {
    expect(converterValor(texto)).toEqual({ valor });
  });

  it.each([
    ['1,00', '1.00'],
    ['1', '1.00'],
    ['10.000,00', '10000.00'],
    ['10000', '10000.00'],
  ])('aceita o limite "%s"', (texto, valor) => {
    expect(converterValor(texto)).toEqual({ valor });
  });

  it.each([
    '0,99',
    '0',
    '0,00',
    '10.000,01',
    '10001',
    '99999999999999999999,00',
  ])('recusa "%s" por estar fora dos limites', (texto) => {
    expect(converterValor(texto)).toEqual({ erro: ERRO_LIMITE });
  });

  it.each([
    '39.90',
    '1.234',
    '10.000',
    '1,234,56',
    '1.23,45',
    '1.2345,00',
    '1234.567,89',
    '39,999',
    '1,',
    ',50',
    '-5',
    '+5',
    '1e3',
    'abc',
    '1 234,56',
    '١٢',
    '１２',
    '12,3a',
  ])('recusa o formato "%s"', (texto) => {
    expect(converterValor(texto)).toEqual({ erro: ERRO_FORMATO });
  });

  it.each(['', '   ', 'R$ '])(
    'pede o valor quando o campo está vazio',
    (texto) => {
      expect(converterValor(texto)).toEqual({
        erro: 'Informe o valor da doação.',
      });
    },
  );
});

describe('formatarReais', () => {
  it.each([
    ['39.90', 'R$ 39,90'],
    ['1234.56', 'R$ 1.234,56'],
    ['10000.00', 'R$ 10.000,00'],
    ['1000000.00', 'R$ 1.000.000,00'],
    ['0.5', 'R$ 0,50'],
    ['25', 'R$ 25,00'],
    ['0.00', 'R$ 0,00'],
    ['0002500.00', 'R$ 2.500,00'],
  ])('mostra "%s" como "%s"', (valor, texto) => {
    expect(formatarReais(valor)).toBe(texto);
  });

  it('devolve o texto original quando não é um valor da API', () => {
    expect(formatarReais('abc')).toBe('abc');
  });
});
