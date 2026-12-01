import { estaEntreValores } from './valor-entre.js';

describe('estaEntreValores', () => {
  const ehAceito = (valor: unknown) =>
    estaEntreValores(valor, '1.00', '10000.00');

  it.each([
    '1',
    '1.0',
    '1.00',
    '1.01',
    '9.99',
    '39.9',
    '39.90',
    '9999.99',
    '10000',
    '10000.0',
    '10000.00',
  ])('aceita "%s"', (valor) => {
    expect(ehAceito(valor)).toBe(true);
  });

  it.each([
    ['abaixo do mínimo', '0.99'],
    ['zero', '0.00'],
    ['acima do máximo', '10000.01'],
    ['acima do máximo e sem casas decimais', '10001'],
    ['com mais dígitos do que cabe no banco', '10000000000.00'],
    ['negativo', '-10.00'],
    ['com sinal de mais', '+10.00'],
    ['com 3 casas decimais', '10.000'],
    ['com vírgula', '39,90'],
    ['com separador de milhar', '1.000.00'],
    ['com zero à esquerda', '010.00'],
    ['sem a parte inteira', '.99'],
    ['com ponto no final', '10.'],
    ['em notação científica', '1e3'],
    ['em hexadecimal', '0x10'],
    ['com espaços nas pontas', ' 10.00 '],
    ['com quebra de linha no final', '10.00\n'],
    ['vazio', ''],
    ['NaN', 'NaN'],
    ['com algarismos de outro alfabeto', '١٠.٠٠'],
  ])('recusa um texto %s', (_caso, valor) => {
    expect(ehAceito(valor)).toBe(false);
  });

  it.each([[39.9], [10], [null], [undefined], [['10.00']], [{}], [true]])(
    'recusa %j, que não é texto',
    (valor) => {
      expect(ehAceito(valor)).toBe(false);
    },
  );

  it.each([
    ['1.5', true],
    ['1.50', true],
    ['1.49', false],
    ['1.4', false],
    ['2.5', true],
    ['2.51', false],
    ['2.6', false],
  ])(
    'com limites de "1.50" a "2.50", a resposta para "%s" é %s',
    (valor, esperado) => {
      expect(estaEntreValores(valor, '1.50', '2.50')).toBe(esperado);
    },
  );
});
