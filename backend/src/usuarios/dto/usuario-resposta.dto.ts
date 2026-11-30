import { ApiProperty } from '@nestjs/swagger';
import type { Usuario } from '../usuario.entity.js';

export class UsuarioRespostaDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Maria Silva' })
  nome: string;

  @ApiProperty({ example: 'maria@exemplo.com' })
  email: string;

  static deUsuario({ id, nome, email }: Usuario): UsuarioRespostaDto {
    return { id, nome, email };
  }
}
