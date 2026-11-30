import { UnauthorizedException } from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import { compare, getRounds } from 'bcryptjs';
import type { UsuariosService } from '../usuarios/usuarios.service.js';
import {
  AutenticacaoService,
  CUSTO_BCRYPT,
  HASH_FICTICIO,
} from './autenticacao.service.js';

vi.mock('bcryptjs', { spy: true });

describe('AutenticacaoService', () => {
  const buscarPorEmailComSenhaHash = vi.fn();
  const buscarPorId = vi.fn();
  const verifyAsync = vi.fn();

  const service = new AutenticacaoService(
    {
      buscarPorEmailComSenhaHash,
      buscarPorId,
    } as unknown as UsuariosService,
    { verifyAsync } as unknown as JwtService,
  );

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('compara a senha com o hash fixo quando o e-mail não existe', async () => {
    buscarPorEmailComSenhaHash.mockResolvedValue(null);

    await expect(
      service.entrar({ email: 'ninguem@exemplo.com', senha: 'qualquer' }),
    ).rejects.toThrow(new UnauthorizedException('E-mail ou senha inválidos.'));
    expect(compare).toHaveBeenCalledExactlyOnceWith('qualquer', HASH_FICTICIO);
  });

  it('usa no hash fixo o mesmo custo das senhas cadastradas', () => {
    expect(CUSTO_BCRYPT).toBe(12);
    expect(getRounds(HASH_FICTICIO)).toBe(CUSTO_BCRYPT);
  });

  it('não consulta o banco quando o token é inválido', async () => {
    verifyAsync.mockRejectedValue(new Error('jwt malformed'));

    await expect(service.buscarUsuarioDoToken('invalido')).rejects.toThrow(
      UnauthorizedException,
    );
    expect(buscarPorId).not.toHaveBeenCalled();
  });

  it('não transforma uma falha do banco em erro de autenticação', async () => {
    const falha = new Error('banco indisponível');
    verifyAsync.mockResolvedValue({
      sub: 'c1f3a1de-7a53-4d0c-9a53-0d7c4f0f5b11',
    });
    buscarPorId.mockRejectedValue(falha);

    await expect(service.buscarUsuarioDoToken('valido')).rejects.toBe(falha);
  });
});
