import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Publica } from '../autenticacao/decorators/publica.decorator.js';
import { CampanhasService } from './campanhas.service.js';
import { CampanhaRespostaDto } from './dto/campanha-resposta.dto.js';

@ApiTags('campanhas')
@Publica()
@Controller('campanhas')
export class CampanhasController {
  constructor(private readonly campanhasService: CampanhasService) {}

  @Get()
  @ApiOperation({
    summary: 'Lista as campanhas ativas em ordem alfabética, pelo título',
  })
  @ApiOkResponse({ type: [CampanhaRespostaDto] })
  listar(): Promise<CampanhaRespostaDto[]> {
    return this.campanhasService.listar();
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Mostra uma campanha ativa' })
  @ApiParam({ name: 'slug', example: 'horta-na-escola' })
  @ApiOkResponse({ type: CampanhaRespostaDto })
  @ApiNotFoundResponse({ description: 'Campanha não encontrada.' })
  buscarPorSlug(@Param('slug') slug: string): Promise<CampanhaRespostaDto> {
    return this.campanhasService.buscarPorSlug(slug);
  }
}
