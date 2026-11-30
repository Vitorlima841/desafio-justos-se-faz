import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, MaxLength, MinLength } from 'class-validator';
import { normalizarEmail } from '../../comum/validacao/normalizar-texto.js';

export class LoginDto {
  @ApiProperty({ example: 'maria@exemplo.com', maxLength: 254 })
  @Transform(normalizarEmail)
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  @MaxLength(254, { message: 'O e-mail deve ter até 254 caracteres.' })
  email: string;

  @ApiProperty({ format: 'password' })
  @MinLength(1, { message: 'Informe a senha.' })
  senha: string;
}
