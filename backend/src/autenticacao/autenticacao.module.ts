import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import type { VariaveisAmbiente } from '../config/variaveis-ambiente.js';
import { UsuariosModule } from '../usuarios/usuarios.module.js';
import { AutenticacaoController } from './autenticacao.controller.js';
import { AutenticacaoGuard } from './autenticacao.guard.js';
import { AutenticacaoService } from './autenticacao.service.js';

@Module({
  imports: [
    UsuariosModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<VariaveisAmbiente, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: {
          algorithm: 'HS256',
          expiresIn: config.get('JWT_EXPIRES_IN_SECONDS', { infer: true }),
        },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
  ],
  controllers: [AutenticacaoController],
  providers: [AutenticacaoService, AutenticacaoGuard],
  exports: [AutenticacaoGuard],
})
export class AutenticacaoModule {}
