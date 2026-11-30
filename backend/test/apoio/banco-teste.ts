import type { DataSource } from 'typeorm';

export function verificarNomeBancoTeste(nome: string): void {
  if (!nome.endsWith('_teste')) {
    throw new Error(
      `Testes interrompidos: o nome do banco "${nome}" não termina em "_teste".`,
    );
  }
}

export async function verificarBancoConectado(
  conexao: DataSource,
): Promise<void> {
  const [{ nome }] = await conexao.query<{ nome: string }[]>(
    'SELECT current_database() AS nome',
  );
  verificarNomeBancoTeste(nome);
}

export async function limparBanco(conexao: DataSource): Promise<void> {
  await verificarBancoConectado(conexao);

  const tabelas = conexao.entityMetadatas
    .map(({ tableName }) => `"${tableName}"`)
    .join(', ');
  await conexao.query(`TRUNCATE TABLE ${tabelas} CASCADE`);
}
