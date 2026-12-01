import {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { api } from '@/servicos/api';

export const SEM_CONEXAO = 'sem-conexao';

export type RespostaFalsa =
  typeof SEM_CONEXAO | { codigo: number; corpo?: unknown };

type Responder = (
  requisicao: InternalAxiosRequestConfig,
) => RespostaFalsa | Promise<RespostaFalsa>;

export const MARIA = {
  id: '7b0f2f0e-6f0c-4a52-9d3e-0a4c0a8f7c11',
  nome: 'Maria Silva',
  email: 'maria@exemplo.com',
};

export function simularApi(responder: Responder, instancia = api) {
  const adaptador = vi.fn(async (requisicao: InternalAxiosRequestConfig) => {
    const resposta = await responder(requisicao);

    if (resposta === SEM_CONEXAO) {
      throw new AxiosError(
        'Network Error',
        AxiosError.ERR_NETWORK,
        requisicao,
        {},
      );
    }

    return concluir(requisicao, resposta.codigo, resposta.corpo);
  });

  instancia.defaults.adapter = adaptador;
  return adaptador;
}

export function criarCorpoErro(codigo: number, mensagem: string | string[]) {
  return {
    codigo,
    erro: 'Erro',
    mensagem,
    caminho: '/api/teste',
    dataHora: '2026-12-01T12:00:00.000Z',
  };
}

function concluir(
  requisicao: InternalAxiosRequestConfig,
  codigo: number,
  corpo: unknown,
): AxiosResponse {
  const resposta: AxiosResponse = {
    status: codigo,
    statusText: '',
    data: corpo,
    headers: {},
    config: requisicao,
  };

  if (codigo >= 400) {
    throw new AxiosError(`Erro ${codigo}`, undefined, requisicao, {}, resposta);
  }

  return resposta;
}
