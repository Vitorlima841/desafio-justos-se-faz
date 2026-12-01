import { obterCaminhoInterno } from './caminho-interno';

describe('obterCaminhoInterno', () => {
  it.each([
    '/',
    '/doacoes',
    '/doacoes/123?pagina=2&status=PENDENTE#eventos',
    '/campanhas/horta-na-escola',
    '/busca?destino=https://site.com',
    '/busca?destino=//site.com',
  ])('aceita o caminho interno %s', (caminho) => {
    expect(obterCaminhoInterno(caminho)).toBe(caminho);
  });

  it.each([
    ['endereço externo', 'https://site.com'],
    ['endereço externo com maiúsculas', 'HTTPS://SITE.COM/doacoes'],
    ['duas barras', '//site.com'],
    ['três barras', '///site.com'],
    ['barra e barra invertida', '/\\site.com'],
    ['barra invertida e barra', '\\/site.com'],
    ['duas barras invertidas', '\\\\site.com'],
    ['tabulação entre as barras', '/\t/site.com'],
    ['tabulação e caminho externo', '/\t/site.com/doacoes'],
    ['tabulação e endereço inválido', '/\t/['],
    ['quebra de linha entre as barras', '/\n/site.com'],
    ['retorno de carro e barra invertida', '/\r\\site.com'],
    ['espaço no início', ' //site.com'],
    ['caractere de controle no início', '\u0000//site.com'],
    ['ponto que vira duas barras', '/.//site.com'],
    ['volta de pasta que vira duas barras', '/doacoes/..//site.com'],
    ['ponto codificado que vira duas barras', '/%2e//site.com'],
    ['volta de pasta com barras invertidas', '/doacoes\\..\\\\site.com'],
    ['javascript', 'javascript:alert(1)'],
    ['data', 'data:text/html,teste'],
    ['barras ainda codificadas', '%2F%2Fsite.com'],
    ['caminho sem barra', 'doacoes'],
    ['endereço inválido', '//['],
    ['texto vazio', ''],
  ])('recusa %s', (_caso, caminho) => {
    expect(obterCaminhoInterno(caminho)).toBe('/');
  });

  it.each([
    ['ausente', undefined],
    ['nulo', null],
    ['repetido', ['/doacoes', '//site.com']],
  ])('recusa o parâmetro %s', (_caso, valor) => {
    expect(obterCaminhoInterno(valor)).toBe('/');
  });
});
