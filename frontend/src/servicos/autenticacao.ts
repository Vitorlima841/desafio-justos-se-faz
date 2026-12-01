import type {
  DadosCadastro,
  DadosLogin,
  RespostaAutenticacao,
  Usuario,
} from '@/tipos/autenticacao';
import { api, ROTA_CADASTRO, ROTA_LOGIN } from './api';

export async function enviarCadastro(
  dados: DadosCadastro,
): Promise<RespostaAutenticacao> {
  const resposta = await api.post<RespostaAutenticacao>(ROTA_CADASTRO, dados);
  return resposta.data;
}

export async function enviarLogin(
  dados: DadosLogin,
): Promise<RespostaAutenticacao> {
  const resposta = await api.post<RespostaAutenticacao>(ROTA_LOGIN, dados);
  return resposta.data;
}

export async function buscarPerfil(): Promise<Usuario> {
  const resposta = await api.get<Usuario>('/autenticacao/perfil');
  return resposta.data;
}
