import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare, hash, truncates } from 'bcryptjs';
import { isUUID } from 'class-validator';
import { UsuarioRespostaDto } from '../usuarios/dto/usuario-resposta.dto.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import { UsuariosService } from '../usuarios/usuarios.service.js';
import type { CadastroDto } from './dto/cadastro.dto.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RespostaAutenticacaoDto } from './dto/resposta-autenticacao.dto.js';

export const CUSTO_BCRYPT = 12;
export const HASH_FICTICIO =
  '$2b$12$K3AtxG4ZGMa/x2uvYGaS4u6WYeBFqfRp/nXNjIos9mI0jxUWA2iG2';

const MENSAGEM_SESSAO_INVALIDA =
  'Sessão inválida ou expirada. Faça login novamente.';

interface ConteudoToken {
  sub: string;
}

@Injectable()
export class AutenticacaoService {
  constructor(
    private readonly usuariosService: UsuariosService,
    private readonly jwtService: JwtService,
  ) {}

  async cadastrar({
    nome,
    email,
    senha,
  }: CadastroDto): Promise<RespostaAutenticacaoDto> {
    const senhaHash = await hash(senha, CUSTO_BCRYPT);
    const usuario = await this.usuariosService.criar({
      nome,
      email,
      senhaHash,
    });
    return this.criarResposta(usuario);
  }

  async entrar({ email, senha }: LoginDto): Promise<RespostaAutenticacaoDto> {
    const usuario =
      await this.usuariosService.buscarPorEmailComSenhaHash(email);
    const senhaConfere = await compare(
      senha,
      usuario?.senhaHash ?? HASH_FICTICIO,
    );

    if (!usuario || !senhaConfere || truncates(senha)) {
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }

    return this.criarResposta(usuario);
  }

  async buscarUsuarioDoToken(token: string): Promise<UsuarioRespostaDto> {
    const id = await this.lerIdDoToken(token);
    const usuario = isUUID(id)
      ? await this.usuariosService.buscarPorId(id)
      : null;

    if (!usuario) {
      throw new UnauthorizedException(MENSAGEM_SESSAO_INVALIDA);
    }

    return UsuarioRespostaDto.deUsuario(usuario);
  }

  private async lerIdDoToken(token: string): Promise<string> {
    try {
      const { sub } = await this.jwtService.verifyAsync<ConteudoToken>(token);
      return sub;
    } catch {
      throw new UnauthorizedException(MENSAGEM_SESSAO_INVALIDA);
    }
  }

  private async criarResposta(
    usuario: Usuario,
  ): Promise<RespostaAutenticacaoDto> {
    const conteudo: ConteudoToken = { sub: usuario.id };
    return {
      tokenAcesso: await this.jwtService.signAsync(conteudo),
      usuario: UsuarioRespostaDto.deUsuario(usuario),
    };
  }
}
