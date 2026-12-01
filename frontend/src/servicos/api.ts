import axios, { isAxiosError, type InternalAxiosRequestConfig } from 'axios';
import { lerToken } from './token';

export const ROTA_LOGIN = '/autenticacao/login';
export const ROTA_CADASTRO = '/autenticacao/cadastro';

const ROTAS_SEM_TOKEN = [ROTA_LOGIN, ROTA_CADASTRO];
const TEMPO_LIMITE_MS = 15_000;

const URL_API = import.meta.env.VITE_API_URL || '/api';
const PREFIXO_API = `${resolverUrl(URL_API).replace(/\/+$/, '')}/`;

let tratarSessaoRecusada: () => void = () => {};

export const api = axios.create({
  baseURL: URL_API,
  timeout: TEMPO_LIMITE_MS,
});

export function aoRecusarSessao(tratar: () => void): void {
  tratarSessaoRecusada = tratar;
}

api.interceptors.request.use((requisicao) => {
  const autorizacao = montarAutorizacao();

  if (autorizacao && usaToken(requisicao)) {
    requisicao.headers.set('Authorization', autorizacao);
  }

  return requisicao;
});

api.interceptors.response.use(undefined, (erro: unknown) => {
  if (
    isAxiosError(erro) &&
    erro.response?.status === 401 &&
    erro.config &&
    usaToken(erro.config) &&
    enviouTokenAtual(erro.config)
  ) {
    tratarSessaoRecusada();
  }

  return Promise.reject(erro);
});

function usaToken(requisicao: InternalAxiosRequestConfig): boolean {
  return (
    resolverUrl(api.getUri(requisicao)).startsWith(PREFIXO_API) &&
    !ROTAS_SEM_TOKEN.includes(requisicao.url ?? '')
  );
}

function enviouTokenAtual(requisicao: InternalAxiosRequestConfig): boolean {
  const autorizacaoEnviada = requisicao.headers.get('Authorization') ?? null;
  return autorizacaoEnviada === montarAutorizacao();
}

function montarAutorizacao(): string | null {
  const token = lerToken();
  return token ? `Bearer ${token}` : null;
}

function resolverUrl(url: string): string {
  return new URL(url, window.location.origin).href;
}
