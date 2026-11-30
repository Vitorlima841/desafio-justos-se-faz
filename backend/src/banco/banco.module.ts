import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { VariaveisAmbiente } from '../config/variaveis-ambiente.js';
import { criarOpcoesConexao } from './opcoes-conexao.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<VariaveisAmbiente, true>) =>
        criarOpcoesConexao(config.get('DATABASE_URL', { infer: true })),
    }),
  ],
})
export class BancoModule {}
