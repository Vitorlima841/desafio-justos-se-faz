import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { criarOpcoesConexao } from '../../src/banco/opcoes-conexao.js';
import {
  NOME_BANCO_TESTE,
  URL_BANCO_ADMINISTRACAO,
  URL_BANCO_TESTE,
} from './ambiente-teste.js';
import {
  limparBanco,
  verificarBancoConectado,
  verificarNomeBancoTeste,
} from './banco-teste.js';

export default async function prepararBanco(): Promise<void> {
  verificarNomeBancoTeste(NOME_BANCO_TESTE);
  await criarBancoSeNaoExistir();

  const conexao = new DataSource(criarOpcoesConexao(URL_BANCO_TESTE));
  await conexao.initialize();

  try {
    await verificarBancoConectado(conexao);
    await conexao.runMigrations();
    await limparBanco(conexao);
  } finally {
    await conexao.destroy();
  }
}

async function criarBancoSeNaoExistir(): Promise<void> {
  const conexao = new DataSource({
    type: 'postgres',
    url: URL_BANCO_ADMINISTRACAO,
  });
  await conexao.initialize();

  try {
    const executor = conexao.createQueryRunner();
    await executor.createDatabase(NOME_BANCO_TESTE, true);
    await executor.release();
  } finally {
    await conexao.destroy();
  }
}
