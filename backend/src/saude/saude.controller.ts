import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Publica } from '../autenticacao/decorators/publica.decorator.js';

@ApiTags('saúde')
@Publica()
@SkipThrottle()
@Controller('saude')
export class SaudeController {
  constructor(@InjectDataSource() private readonly conexao: DataSource) {}

  @Get()
  @ApiOperation({ summary: 'Verifica se a API está no ar' })
  @ApiOkResponse({ description: 'A API está no ar.' })
  verificarApi() {
    return { status: 'ok' };
  }

  @Get('banco')
  @ApiOperation({ summary: 'Verifica se a API consegue acessar o banco' })
  @ApiOkResponse({ description: 'API e banco de dados disponíveis.' })
  @ApiServiceUnavailableResponse({
    description: 'Banco de dados indisponível.',
  })
  async verificarBanco() {
    try {
      await this.conexao.query('SELECT 1');
    } catch {
      throw new ServiceUnavailableException('Banco de dados indisponível.');
    }
    return { status: 'ok', banco: 'disponivel' };
  }
}
