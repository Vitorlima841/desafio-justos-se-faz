import type { DataSourceOptions } from 'typeorm';
import { Campanha } from '../campanhas/campanha.entity.js';
import { EventoPagamento } from '../pagamentos/evento-pagamento.entity.js';
import { Pagamento } from '../pagamentos/pagamento.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { EstruturaInicial1796045615744 } from './migrations/1796045615744-EstruturaInicial.js';

export function criarOpcoesConexao(url: string) {
  return {
    type: 'postgres',
    url,
    entities: [Usuario, Campanha, Pagamento, EventoPagamento],
    migrations: [EstruturaInicial1796045615744],
    synchronize: false,
    uuidExtension: 'pgcrypto',
    installExtensions: false,
  } satisfies DataSourceOptions;
}
