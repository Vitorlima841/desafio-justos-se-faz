import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { Pagamento } from '../pagamentos/pagamento.entity.js';

@Entity('campanhas')
export class Campanha {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 80, unique: true })
  slug: string;

  @Column({ type: 'varchar', length: 120 })
  titulo: string;

  @Column({ type: 'text' })
  descricao: string;

  @Column({ name: 'valor_meta', type: 'numeric', precision: 12, scale: 2 })
  valorMeta: string;

  @Column({ name: 'url_imagem', type: 'text', nullable: true })
  urlImagem: string | null;

  @Column({ type: 'boolean', default: true })
  ativa: boolean;

  @CreateDateColumn({ name: 'criado_em', type: 'timestamptz' })
  criadoEm: Date;

  @UpdateDateColumn({ name: 'atualizado_em', type: 'timestamptz' })
  atualizadoEm: Date;

  @OneToMany(() => Pagamento, (pagamento) => pagamento.campanha)
  pagamentos: Relation<Pagamento[]>;
}
