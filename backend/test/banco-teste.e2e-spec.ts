import type { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { criarAplicacaoTeste } from './apoio/aplicacao-teste.js';
import { limparBanco, verificarNomeBancoTeste } from './apoio/banco-teste.js';

describe('Proteção do banco de testes (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await criarAplicacaoTeste();
  });

  afterAll(async () => {
    await app.close();
  });

  it('conecta a aplicação ao banco juntos_teste', async () => {
    const resultado = await app
      .get(DataSource)
      .query<{ nome: string }[]>('SELECT current_database() AS nome');

    expect(resultado).toEqual([{ nome: 'juntos_teste' }]);
  });

  it.each(['juntos', 'postgres', 'juntos_teste_2'])(
    'recusa o banco "%s", que não termina em _teste',
    (nome) => {
      expect(() => verificarNomeBancoTeste(nome)).toThrow(
        'Testes interrompidos',
      );
    },
  );

  it('não limpa as tabelas quando a conexão é com outro banco', async () => {
    const consultar = vi.fn().mockResolvedValue([{ nome: 'juntos' }]);
    const conexao = { query: consultar } as unknown as DataSource;

    await expect(limparBanco(conexao)).rejects.toThrow('Testes interrompidos');
    expect(consultar).toHaveBeenCalledTimes(1);
    expect(consultar).not.toHaveBeenCalledWith(
      expect.stringContaining('TRUNCATE'),
    );
  });
});
