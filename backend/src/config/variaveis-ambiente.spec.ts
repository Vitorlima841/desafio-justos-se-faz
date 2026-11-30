import { Ambiente, validarVariaveisAmbiente } from './variaveis-ambiente.js';

const DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/juntos';

describe('validarVariaveisAmbiente', () => {
  it('aplica os valores padrão quando só a DATABASE_URL é informada', () => {
    const variaveis = validarVariaveisAmbiente({ DATABASE_URL });

    expect(variaveis.NODE_ENV).toBe(Ambiente.Desenvolvimento);
    expect(variaveis.PORT).toBe(3000);
    expect(variaveis.CORS_ORIGIN).toBe('http://localhost:5173');
    expect(variaveis.JUNTOSEFAZ_TIMEOUT_MS).toBe(10000);
  });

  it('converte números que chegam como texto do process.env', () => {
    const variaveis = validarVariaveisAmbiente({
      DATABASE_URL,
      PORT: '8080',
      JUNTOSEFAZ_TIMEOUT_MS: '5000',
    });

    expect(variaveis.PORT).toBe(8080);
    expect(variaveis.JUNTOSEFAZ_TIMEOUT_MS).toBe(5000);
  });

  it('recusa a inicialização sem DATABASE_URL', () => {
    expect(() => validarVariaveisAmbiente({})).toThrow(/DATABASE_URL/);
  });

  it('recusa DATABASE_URL que não é do PostgreSQL', () => {
    expect(() =>
      validarVariaveisAmbiente({ DATABASE_URL: 'mysql://localhost/db' }),
    ).toThrow(/DATABASE_URL/);
  });

  it('recusa porta fora do intervalo válido', () => {
    expect(() =>
      validarVariaveisAmbiente({ DATABASE_URL, PORT: '70000' }),
    ).toThrow(/PORT/);
  });

  it('recusa NODE_ENV desconhecido', () => {
    expect(() =>
      validarVariaveisAmbiente({ DATABASE_URL, NODE_ENV: 'staging' }),
    ).toThrow(/NODE_ENV/);
  });
});
