import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UsuarioAtual } from '../autenticacao/decorators/usuario-atual.decorator.js';
import { UsuarioRespostaDto } from '../usuarios/dto/usuario-resposta.dto.js';
import { ApiErrosGateway } from './decorators/api-erros-gateway.decorator.js';
import { IdPagamento } from './decorators/id-pagamento.decorator.js';
import { CriarPagamentoDto } from './dto/criar-pagamento.dto.js';
import { ListarPagamentosDto } from './dto/listar-pagamentos.dto.js';
import {
  PagamentoRespostaDto,
  PaginaPagamentosDto,
} from './dto/pagamento-resposta.dto.js';
import { SimularPagamentoDto } from './dto/simular-pagamento.dto.js';
import { PagamentosService } from './pagamentos.service.js';
import { SimulacaoHabilitadaGuard } from './simulacao-habilitada.guard.js';

@ApiTags('pagamentos')
@ApiBearerAuth()
@ApiBadRequestResponse({ description: 'Dados inválidos.' })
@ApiUnauthorizedResponse({
  description:
    'Token ausente, inválido ou expirado, ou usuário que não existe mais.',
})
@Controller('pagamentos')
export class PagamentosController {
  constructor(private readonly pagamentosService: PagamentosService) {}

  @Post()
  @ApiOperation({
    summary: 'Cria uma doação via PIX',
    description:
      'Se o gateway falhar, a tentativa fica no histórico com o status FALHOU.',
  })
  @ApiCreatedResponse({ type: PagamentoRespostaDto })
  @ApiNotFoundResponse({ description: 'Campanha inexistente ou inativa.' })
  @ApiConflictResponse({
    description: 'O gateway respondeu com um status que não é permitido.',
  })
  @ApiErrosGateway()
  criar(
    @UsuarioAtual() usuario: UsuarioRespostaDto,
    @Body() dados: CriarPagamentoDto,
  ): Promise<PagamentoRespostaDto> {
    return this.pagamentosService.criar(usuario.id, dados);
  }

  @Get()
  @ApiOperation({
    summary:
      'Lista os pagamentos do usuário, do mais recente para o mais antigo',
  })
  @ApiOkResponse({ type: PaginaPagamentosDto })
  listar(
    @UsuarioAtual() usuario: UsuarioRespostaDto,
    @Query() filtros: ListarPagamentosDto,
  ): Promise<PaginaPagamentosDto> {
    return this.pagamentosService.listar(usuario.id, filtros);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Mostra um pagamento do usuário, com a campanha e os eventos',
    description: 'Consulta só o banco da aplicação, nunca o gateway.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: PagamentoRespostaDto })
  @ApiNotFoundResponse({ description: 'Pagamento não encontrado.' })
  buscar(
    @UsuarioAtual() usuario: UsuarioRespostaDto,
    @IdPagamento() id: string,
  ): Promise<PagamentoRespostaDto> {
    return this.pagamentosService.buscar(usuario.id, id);
  }

  @Post(':id/cancelar')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancela um pagamento pendente' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: PagamentoRespostaDto })
  @ApiNotFoundResponse({ description: 'Pagamento não encontrado.' })
  @ApiConflictResponse({ description: 'O pagamento não pode ser cancelado.' })
  @ApiErrosGateway()
  cancelar(
    @UsuarioAtual() usuario: UsuarioRespostaDto,
    @IdPagamento() id: string,
  ): Promise<PagamentoRespostaDto> {
    return this.pagamentosService.cancelar(usuario.id, id);
  }

  @Post(':id/estornar')
  @HttpCode(200)
  @ApiOperation({ summary: 'Estorna um pagamento aprovado' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: PagamentoRespostaDto })
  @ApiNotFoundResponse({ description: 'Pagamento não encontrado.' })
  @ApiConflictResponse({ description: 'O pagamento não pode ser estornado.' })
  @ApiErrosGateway()
  estornar(
    @UsuarioAtual() usuario: UsuarioRespostaDto,
    @IdPagamento() id: string,
  ): Promise<PagamentoRespostaDto> {
    return this.pagamentosService.estornar(usuario.id, id);
  }

  @Post(':id/simular')
  @HttpCode(200)
  @UseGuards(SimulacaoHabilitadaGuard)
  @ApiOperation({
    summary: 'Simula o resultado de um pagamento pendente',
    description: 'Só funciona com PAYMENT_SIMULATION_ENABLED=true.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: PagamentoRespostaDto })
  @ApiForbiddenResponse({ description: 'A simulação está desligada.' })
  @ApiNotFoundResponse({ description: 'Pagamento não encontrado.' })
  @ApiConflictResponse({
    description: 'O pagamento não pode receber esse resultado.',
  })
  @ApiErrosGateway()
  simular(
    @UsuarioAtual() usuario: UsuarioRespostaDto,
    @IdPagamento() id: string,
    @Body() { resultado }: SimularPagamentoDto,
  ): Promise<PagamentoRespostaDto> {
    return this.pagamentosService.simular(usuario.id, id, resultado);
  }
}
