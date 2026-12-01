import type { DadosDoacao, Doacao } from '@/tipos/doacao';
import { api } from './api';

export async function criarDoacao(dados: DadosDoacao): Promise<Doacao> {
  const resposta = await api.post<Doacao>('/pagamentos', dados);
  return resposta.data;
}
