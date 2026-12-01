import { config as carregarEnv } from 'dotenv';

const URL_PADRAO = 'postgresql://postgres:postgres@localhost:5433/juntos';

const { parsed: valoresEnv } = carregarEnv({
  path: ['.env', '../.env'],
  processEnv: {},
  quiet: true,
});

const urlServidor =
  process.env.DATABASE_URL ?? valoresEnv?.DATABASE_URL ?? URL_PADRAO;

export const NOME_BANCO_TESTE = 'juntos_teste';
export const URL_BANCO_TESTE = criarUrlBanco(NOME_BANCO_TESTE);
export const URL_BANCO_ADMINISTRACAO = criarUrlBanco('postgres');

export const VARIAVEIS_TESTE = {
  NODE_ENV: 'test',
  DATABASE_URL: URL_BANCO_TESTE,
  JWT_SECRET: 'segredo-ficticio-usado-somente-nos-testes',
  JWT_EXPIRES_IN_SECONDS: '600',
  JUNTOSEFAZ_BASE_URL: 'http://gateway.invalid',
  JUNTOSEFAZ_TOKEN: 'token-ficticio',
  WEBHOOK_SECRET: 'segredo-ficticio-do-webhook-somente-para-testes',
  PAYMENT_SIMULATION_ENABLED: 'true',
};

function criarUrlBanco(nomeBanco: string): string {
  const url = new URL(urlServidor);
  url.pathname = `/${nomeBanco}`;
  return url.toString();
}
