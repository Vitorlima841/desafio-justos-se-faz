import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Pagamento } from './pagamento.entity.js';
import { OrigemEventoPagamento, StatusPagamento } from './pagamento.enums.js';

@Entity('eventos_pagamento')
@Index(['pagamentoId', 'criadoEm'])
export class EventoPagamento {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'pagamento_id', type: 'uuid' })
  pagamentoId: string;

  @Column({
    name: 'status_anterior',
    type: 'enum',
    enum: StatusPagamento,
    nullable: true,
  })
  statusAnterior: StatusPagamento | null;

  @Column({ name: 'status_novo', type: 'enum', enum: StatusPagamento })
  statusNovo: StatusPagamento;

  @Column({ type: 'enum', enum: OrigemEventoPagamento })
  origem: OrigemEventoPagamento;

  @Column({
    name: 'id_evento_externo',
    type: 'varchar',
    length: 120,
    nullable: true,
    unique: true,
  })
  idEventoExterno: string | null;

  @Column({ type: 'jsonb', nullable: true })
  dados: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'criado_em', type: 'timestamptz' })
  criadoEm: Date;

  @ManyToOne(() => Pagamento, (pagamento) => pagamento.eventos, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'pagamento_id' })
  pagamento: Relation<Pagamento>;
}
