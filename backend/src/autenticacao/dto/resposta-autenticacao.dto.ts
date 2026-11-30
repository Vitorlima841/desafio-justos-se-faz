import { ApiProperty } from '@nestjs/swagger';
import { UsuarioRespostaDto } from '../../usuarios/dto/usuario-resposta.dto.js';

export class RespostaAutenticacaoDto {
  @ApiProperty({
    description: 'JWT para enviar no cabeçalho Authorization: Bearer <token>.',
  })
  tokenAcesso: string;

  @ApiProperty({ type: UsuarioRespostaDto })
  usuario: UsuarioRespostaDto;
}
