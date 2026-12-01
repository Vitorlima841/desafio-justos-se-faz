import { isAxiosError } from 'axios';
import type { ErroTratado } from '@/tipos/erro';

const MENSAGEM_PADRAO =
  'Não foi possível concluir a operação. Tente novamente.';
const MENSAGEM_SEM_CONEXAO =
  'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
const MENSAGEM_MUITAS_REQUISICOES =
  'Muitas tentativas em pouco tempo. Aguarde um minuto e tente novamente.';
const MENSAGEM_ERRO_SERVIDOR =
  'O servidor está com problemas no momento. Tente novamente mais tarde.';

export function converterErro(erro: unknown): ErroTratado {
  if (!isAxiosError(erro)) {
    return { codigo: null, mensagem: MENSAGEM_PADRAO };
  }

  if (!erro.response) {
    return { codigo: null, mensagem: MENSAGEM_SEM_CONEXAO };
  }

  const { status, data: corpo } = erro.response;
  return {
    codigo: status,
    mensagem: extrairMensagem(corpo) ?? escolherMensagem(status),
  };
}

function extrairMensagem(corpo: unknown): string | null {
  if (typeof corpo !== 'object' || corpo === null || !('mensagem' in corpo)) {
    return null;
  }

  const textos = [corpo.mensagem]
    .flat()
    .filter((texto) => typeof texto === 'string' && texto.trim() !== '');

  return textos.join(' ') || null;
}

function escolherMensagem(status: number): string {
  if (status === 429) {
    return MENSAGEM_MUITAS_REQUISICOES;
  }

  return status >= 500 ? MENSAGEM_ERRO_SERVIDOR : MENSAGEM_PADRAO;
}
