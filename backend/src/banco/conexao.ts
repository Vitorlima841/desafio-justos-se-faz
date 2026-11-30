import 'reflect-metadata';
import { config as carregarEnv } from 'dotenv';
import { DataSource } from 'typeorm';
import { criarOpcoesConexao } from './opcoes-conexao.js';

carregarEnv({ path: ['.env', '../.env'], quiet: true });

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error('DATABASE_URL não definida');
}

export default new DataSource(criarOpcoesConexao(url));
