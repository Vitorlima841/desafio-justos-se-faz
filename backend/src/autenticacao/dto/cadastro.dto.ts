import { ApiProperty, PickType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { Matches, MinLength } from 'class-validator';
import { normalizarTexto } from '../../comum/validacao/normalizar-texto.js';
import { RespeitaLimiteBcrypt } from '../decorators/respeita-limite-bcrypt.decorator.js';
import { LoginDto } from './login.dto.js';

const NOME_VALIDO = /^\P{Control}{2,120}$/u;

export class CadastroDto extends PickType(LoginDto, ['email'] as const) {
  @ApiProperty({ example: 'Maria Silva', minLength: 2, maxLength: 120 })
  @Transform(normalizarTexto)
  @Matches(NOME_VALIDO, {
    message: 'O nome deve ter de 2 a 120 caracteres válidos.',
  })
  nome: string;

  @ApiProperty({
    format: 'password',
    minLength: 8,
    description: 'Pelo menos 8 caracteres e no máximo 72 bytes.',
  })
  @MinLength(8, { message: 'A senha deve ter pelo menos 8 caracteres.' })
  @RespeitaLimiteBcrypt({
    message:
      'A senha deve ter no máximo 72 bytes (acentos e emojis ocupam mais de 1 byte).',
  })
  senha: string;
}
