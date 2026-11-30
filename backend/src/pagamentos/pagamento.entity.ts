import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Campanha } from '../campanhas/campanha.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { EventoPagamento } from './evento-pagamento.entity.js';
import {
  MetodoPagamento,
  ProvedorPagamento,
  StatusPagamento,
} from './pagamento.enums.js';

@Entity('pagamentos')
@Unique(['provedor', 'idPagamentoProvedor'])
@Index(['usuarioId', 'criadoEm'])
@Index(['campanhaId', 'status'])
export class Pagamento {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'usuario_id', type: 'uuid' })
  usuarioId: string;

  @Column({ name: 'campanha_id', type: 'uuid' })
  campanhaId: string;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  valor: string;

  @Column({ type: 'char', length: 3, default: 'BRL' })
  moeda: string;

  @Column({ type: 'enum', enum: MetodoPagamento, default: MetodoPagamento.PIX })
  metodo: MetodoPagamento;

  @Column({
    type: 'enum',
    enum: StatusPagamento,
    default: StatusPagamento.PENDENTE,
  })
  status: StatusPagamento;

  @Column({
    type: 'enum',
    enum: ProvedorPagamento,
    default: ProvedorPagamento.JUNTOS_SE_FAZ,
  })
  provedor: ProvedorPagamento;

  @Column({
    name: 'id_pagamento_provedor',
    type: 'varchar',
    length: 120,
    nullable: true,
  })
  idPagamentoProvedor: string | null;

  @Column({ name: 'codigo_pix', type: 'text', nullable: true })
  codigoPix: string | null;

  @Column({ type: 'varchar', length: 280, nullable: true })
  mensagem: string | null;

  @Column({ name: 'motivo_falha', type: 'text', nullable: true })
  motivoFalha: string | null;

  @CreateDateColumn({ name: 'criado_em', type: 'timestamptz' })
  criadoEm: Date;

  @UpdateDateColumn({ name: 'atualizado_em', type: 'timestamptz' })
  atualizadoEm: Date;

  @ManyToOne(() => Usuario, (usuario) => usuario.pagamentos, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'usuario_id' })
  usuario: Relation<Usuario>;

  @ManyToOne(() => Campanha, (campanha) => campanha.pagamentos, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'campanha_id' })
  campanha: Relation<Campanha>;

  @OneToMany(() => EventoPagamento, (evento) => evento.pagamento)
  eventos: Relation<EventoPagamento[]>;
}
