import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UsuarioRespostaDto } from '../usuarios/dto/usuario-resposta.dto.js';
import { AutenticacaoService } from './autenticacao.service.js';
import { Publica } from './decorators/publica.decorator.js';
import { UsuarioAtual } from './decorators/usuario-atual.decorator.js';
import { CadastroDto } from './dto/cadastro.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RespostaAutenticacaoDto } from './dto/resposta-autenticacao.dto.js';

const LIMITE_TENTATIVAS = { default: { limit: 5, ttl: 60_000 } };

@ApiTags('autenticação')
@Controller('autenticacao')
export class AutenticacaoController {
  constructor(private readonly autenticacaoService: AutenticacaoService) {}

  @Post('cadastro')
  @Publica()
  @Throttle(LIMITE_TENTATIVAS)
  @ApiOperation({ summary: 'Cadastra um usuário e devolve o token de acesso' })
  @ApiCreatedResponse({ type: RespostaAutenticacaoDto })
  @ApiBadRequestResponse({ description: 'Dados inválidos.' })
  @ApiConflictResponse({ description: 'E-mail já cadastrado.' })
  @ApiTooManyRequestsResponse({
    description: 'Mais de 5 requisições em 1 minuto.',
  })
  cadastrar(@Body() dados: CadastroDto): Promise<RespostaAutenticacaoDto> {
    return this.autenticacaoService.cadastrar(dados);
  }

  @Post('login')
  @HttpCode(200)
  @Publica()
  @Throttle(LIMITE_TENTATIVAS)
  @ApiOperation({ summary: 'Faz login e devolve o token de acesso' })
  @ApiOkResponse({ type: RespostaAutenticacaoDto })
  @ApiBadRequestResponse({ description: 'Dados inválidos.' })
  @ApiUnauthorizedResponse({ description: 'E-mail ou senha inválidos.' })
  @ApiTooManyRequestsResponse({
    description: 'Mais de 5 requisições em 1 minuto.',
  })
  entrar(@Body() dados: LoginDto): Promise<RespostaAutenticacaoDto> {
    return this.autenticacaoService.entrar(dados);
  }

  @Get('perfil')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mostra os dados do usuário logado' })
  @ApiOkResponse({ type: UsuarioRespostaDto })
  @ApiUnauthorizedResponse({
    description:
      'Token ausente, inválido ou expirado, ou usuário que não existe mais.',
  })
  obterPerfil(@UsuarioAtual() usuario: UsuarioRespostaDto): UsuarioRespostaDto {
    return usuario;
  }
}
