import {
  BadGatewayException,
  ConflictException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Campanha } from '../campanhas/campanha.entity.js';
import { ehViolacaoUnicidade } from '../comum/erros/violacao-unicidade.js';
import { GatewayPagamento } from '../gateway/gateway-pagamento.js';
import type { CriarPagamentoDto } from './dto/criar-pagamento.dto.js';
import type { ListarPagamentosDto } from './dto/listar-pagamentos.dto.js';
import {
  PagamentoRespostaDto,
  PagamentoResumoDto,
  type PaginaPagamentosDto,
} from './dto/pagamento-resposta.dto.js';
import type { ResultadoSimulacao } from './dto/simular-pagamento.dto.js';
import { EventoPagamento } from './evento-pagamento.entity.js';
import { Pagamento } from './pagamento.entity.js';
import { OrigemEventoPagamento, StatusPagamento } from './pagamento.enums.js';
import { verificarMudancaStatus } from './regras-status.js';

const ACOES_DO_GATEWAY = {
  [StatusPagamento.APROVADO]: 'aprovar',
  [StatusPagamento.RECUSADO]: 'recusar',
  [StatusPagamento.EXPIRADO]: 'expirar',
  [StatusPagamento.CANCELADO]: 'cancelar',
  [StatusPagamento.ESTORNADO]: 'estornar',
} as const;

export interface MudancaStatus {
  pagamentoId: string;
  statusAtual: StatusPagamento;
  statusNovo: StatusPagamento;
  origem: OrigemEventoPagamento;
  motivoFalha?: string;
  idEventoExterno?: string;
}

@Injectable()
export class PagamentosService {
  constructor(
    @InjectRepository(Pagamento)
    private readonly pagamentos: Repository<Pagamento>,
    @InjectRepository(Campanha)
    private readonly campanhas: Repository<Campanha>,
    private readonly conexao: DataSource,
    private readonly gateway: GatewayPagamento,
  ) {}

  async criar(
    usuarioId: string,
    dados: CriarPagamentoDto,
  ): Promise<PagamentoRespostaDto> {
    const campanhaAtiva = await this.campanhas.existsBy({
      id: dados.campanhaId,
      ativa: true,
    });

    if (!campanhaAtiva) {
      throw new NotFoundException('Campanha não encontrada.');
    }

    const pagamentoId = await this.salvarPendente(usuarioId, dados);
    const statusNoGateway = await this.criarNoGateway(pagamentoId, dados.valor);

    if (statusNoGateway !== StatusPagamento.PENDENTE) {
      await this.mudarStatus({
        pagamentoId,
        statusAtual: StatusPagamento.PENDENTE,
        statusNovo: statusNoGateway,
        origem: OrigemEventoPagamento.API,
      });
    }

    return this.buscar(usuarioId, pagamentoId);
  }

  async listar(
    usuarioId: string,
    { status, pagina, limite }: ListarPagamentosDto,
  ): Promise<PaginaPagamentosDto> {
    const [pagamentos, total] = await this.pagamentos.findAndCount({
      where: { usuarioId, ...(status && { status }) },
      relations: { campanha: true },
      order: { criadoEm: 'DESC', id: 'DESC' },
      skip: (pagina - 1) * limite,
      take: limite,
    });

    return {
      itens: pagamentos.map((pagamento) =>
        PagamentoResumoDto.dePagamento(pagamento),
      ),
      total,
      pagina,
      limite,
    };
  }

  async buscar(usuarioId: string, id: string): Promise<PagamentoRespostaDto> {
    const pagamento = await this.pagamentos.findOne({
      where: { id, usuarioId },
      relations: { campanha: true, eventos: true },
      order: { eventos: { criadoEm: 'ASC' } },
    });

    return PagamentoRespostaDto.dePagamento(exigirPagamento(pagamento));
  }

  cancelar(usuarioId: string, id: string): Promise<PagamentoRespostaDto> {
    return this.executarAcao(
      usuarioId,
      id,
      StatusPagamento.CANCELADO,
      OrigemEventoPagamento.USUARIO,
    );
  }

  estornar(usuarioId: string, id: string): Promise<PagamentoRespostaDto> {
    return this.executarAcao(
      usuarioId,
      id,
      StatusPagamento.ESTORNADO,
      OrigemEventoPagamento.USUARIO,
    );
  }

  simular(
    usuarioId: string,
    id: string,
    resultado: ResultadoSimulacao,
  ): Promise<PagamentoRespostaDto> {
    return this.executarAcao(
      usuarioId,
      id,
      resultado,
      OrigemEventoPagamento.SIMULACAO,
    );
  }

  async mudarStatus({
    pagamentoId,
    statusAtual,
    statusNovo,
    origem,
    motivoFalha = 'O gateway de pagamento informou que o pagamento falhou.',
    idEventoExterno,
  }: MudancaStatus): Promise<void> {
    verificarMudancaStatus(statusAtual, statusNovo);

    await this.conexao.transaction(async (gerenciador) => {
      const { affected: linhasAlteradas } = await gerenciador.update(
        Pagamento,
        { id: pagamentoId, status: statusAtual },
        {
          status: statusNovo,
          ...(statusNovo === StatusPagamento.FALHOU && { motivoFalha }),
        },
      );

      if (!linhasAlteradas) {
        throw new ConflictException(
          'O status do pagamento mudou durante a operação. Consulte o pagamento de novo.',
        );
      }

      await gerenciador.insert(EventoPagamento, {
        pagamentoId,
        statusAnterior: statusAtual,
        statusNovo,
        origem,
        idEventoExterno,
      });
    });
  }

  private salvarPendente(
    usuarioId: string,
    { campanhaId, valor, mensagem }: CriarPagamentoDto,
  ): Promise<string> {
    return this.conexao.transaction(async (gerenciador) => {
      const { id: pagamentoId } = await gerenciador.save(Pagamento, {
        usuarioId,
        campanhaId,
        valor,
        mensagem: mensagem || null,
        status: StatusPagamento.PENDENTE,
      });

      await gerenciador.insert(EventoPagamento, {
        pagamentoId,
        statusAnterior: null,
        statusNovo: StatusPagamento.PENDENTE,
        origem: OrigemEventoPagamento.API,
      });

      return pagamentoId;
    });
  }

  private async criarNoGateway(
    pagamentoId: string,
    valor: string,
  ): Promise<StatusPagamento> {
    try {
      const { idPagamentoProvedor, codigoPix, status } =
        await this.gateway.criarPagamento({ referencia: pagamentoId, valor });

      await this.pagamentos.update(
        { id: pagamentoId },
        { idPagamentoProvedor, codigoPix },
      );

      return status;
    } catch (erro) {
      const falha = ehViolacaoUnicidade(erro)
        ? new BadGatewayException(
            'O gateway de pagamento devolveu um ID que já está em uso.',
          )
        : erro;

      await this.mudarStatus({
        pagamentoId,
        statusAtual: StatusPagamento.PENDENTE,
        statusNovo: StatusPagamento.FALHOU,
        origem: OrigemEventoPagamento.API,
        motivoFalha:
          falha instanceof HttpException
            ? falha.message
            : 'Não foi possível criar o pagamento.',
      });

      throw falha;
    }
  }

  private async executarAcao(
    usuarioId: string,
    id: string,
    statusNovo: keyof typeof ACOES_DO_GATEWAY,
    origem: OrigemEventoPagamento,
  ): Promise<PagamentoRespostaDto> {
    const { status: statusAtual, idPagamentoProvedor } = exigirPagamento(
      await this.pagamentos.findOneBy({ id, usuarioId }),
    );
    verificarMudancaStatus(statusAtual, statusNovo);

    if (!idPagamentoProvedor) {
      throw new ConflictException(
        'O pagamento não tem um ID do gateway, então esta ação não está disponível.',
      );
    }

    await this.gateway[ACOES_DO_GATEWAY[statusNovo]](idPagamentoProvedor);
    await this.mudarStatus({
      pagamentoId: id,
      statusAtual,
      statusNovo,
      origem,
    });

    return this.buscar(usuarioId, id);
  }
}

function exigirPagamento(pagamento: Pagamento | null): Pagamento {
  if (!pagamento) {
    throw new NotFoundException('Pagamento não encontrado.');
  }

  return pagamento;
}
