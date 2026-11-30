import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, type SelectQueryBuilder } from 'typeorm';
import { StatusPagamento } from '../pagamentos/pagamento.enums.js';
import { Campanha } from './campanha.entity.js';
import type { CampanhaRespostaDto } from './dto/campanha-resposta.dto.js';

const ORDEM_ALFABETICA = 'campanha.titulo COLLATE "pt-BR-x-icu"';
const CARACTERE_NULO = '\0';

type LinhaCampanha = Omit<
  CampanhaRespostaDto,
  'percentual' | 'totalDoacoes'
> & {
  percentual: string;
  totalDoacoes: string;
};

@Injectable()
export class CampanhasService {
  constructor(
    @InjectRepository(Campanha)
    private readonly campanhas: Repository<Campanha>,
  ) {}

  async listar(): Promise<CampanhaRespostaDto[]> {
    const linhas = await this.consultarAtivas()
      .orderBy(ORDEM_ALFABETICA)
      .getRawMany<LinhaCampanha>();

    return linhas.map(criarResposta);
  }

  async buscarPorSlug(slug: string): Promise<CampanhaRespostaDto> {
    const linha = slug.includes(CARACTERE_NULO)
      ? undefined
      : await this.consultarAtivas()
          .andWhere('campanha.slug = :slug', { slug })
          .getRawOne<LinhaCampanha>();

    if (!linha) {
      throw new NotFoundException('Campanha não encontrada.');
    }

    return criarResposta(linha);
  }

  private consultarAtivas(): SelectQueryBuilder<Campanha> {
    return this.campanhas
      .createQueryBuilder('campanha')
      .leftJoin(
        'campanha.pagamentos',
        'pagamento',
        'pagamento.status = :status',
        { status: StatusPagamento.APROVADO },
      )
      .select('campanha.id', 'id')
      .addSelect('campanha.slug', 'slug')
      .addSelect('campanha.titulo', 'titulo')
      .addSelect('campanha.descricao', 'descricao')
      .addSelect('campanha.urlImagem', 'urlImagem')
      .addSelect('campanha.valorMeta', 'valorMeta')
      .addSelect('COALESCE(SUM(pagamento.valor), 0.00)', 'valorArrecadado')
      .addSelect(
        'COALESCE(DIV(SUM(pagamento.valor) * 100, NULLIF(campanha.valorMeta, 0)), 0)',
        'percentual',
      )
      .addSelect('COUNT(pagamento.id)', 'totalDoacoes')
      .where('campanha.ativa = true')
      .groupBy('campanha.id');
  }
}

function criarResposta(linha: LinhaCampanha): CampanhaRespostaDto {
  return {
    ...linha,
    percentual: Number(linha.percentual),
    totalDoacoes: Number(linha.totalDoacoes),
  };
}
