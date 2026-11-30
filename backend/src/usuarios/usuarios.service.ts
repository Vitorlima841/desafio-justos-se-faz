import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ehViolacaoUnicidade } from '../comum/erros/violacao-unicidade.js';
import { Usuario } from './usuario.entity.js';

@Injectable()
export class UsuariosService {
  constructor(
    @InjectRepository(Usuario)
    private readonly usuarios: Repository<Usuario>,
  ) {}

  async criar(
    dados: Pick<Usuario, 'nome' | 'email' | 'senhaHash'>,
  ): Promise<Usuario> {
    try {
      return await this.usuarios.save(this.usuarios.create(dados));
    } catch (erro) {
      if (ehViolacaoUnicidade(erro)) {
        throw new ConflictException('E-mail já cadastrado.');
      }
      throw erro;
    }
  }

  buscarPorId(id: string): Promise<Usuario | null> {
    return this.usuarios.findOneBy({ id });
  }

  buscarPorEmailComSenhaHash(email: string): Promise<Usuario | null> {
    return this.usuarios.findOne({
      select: { id: true, nome: true, email: true, senhaHash: true },
      where: { email },
    });
  }
}
