import type {
  DadosDoacao,
  Doacao,
  DoacaoDetalhada,
  FiltrosDoacoes,
  PaginaDoacoes,
  ResultadoSimulacao,
  ResumoDoacao,
  StatusDoacao,
} from '@/tipos/doacao';
import { STATUS_DOACAO } from '@/tipos/doacao';
import { api } from './api';

const ERRO_RESPOSTA = 'Resposta inesperada da API de doações.';

function ehObjeto(dados: unknown): dados is Record<string, unknown> {
  return typeof dados === 'object' && dados !== null;
}

function ehStatus(valor: unknown): valor is StatusDoacao {
  return STATUS_DOACAO.some((status) => status === valor);
}

function ehResumo(dados: unknown): dados is ResumoDoacao {
  return (
    ehObjeto(dados) &&
    typeof dados.id === 'string' &&
    typeof dados.valor === 'string' &&
    typeof dados.criadoEm === 'string' &&
    ehStatus(dados.status) &&
    ehObjeto(dados.campanha) &&
    typeof dados.campanha.slug === 'string' &&
    typeof dados.campanha.titulo === 'string'
  );
}

function ehDetalhada(dados: unknown): dados is DoacaoDetalhada {
  return (
    ehResumo(dados) &&
    'eventos' in dados &&
    Array.isArray(dados.eventos) &&
    dados.eventos.every(
      (evento) =>
        ehObjeto(evento) &&
        ehStatus(evento.statusNovo) &&
        typeof evento.criadoEm === 'string',
    )
  );
}

function ehPagina(dados: unknown): dados is PaginaDoacoes {
  return (
    ehObjeto(dados) &&
    Array.isArray(dados.itens) &&
    dados.itens.every(ehResumo) &&
    typeof dados.total === 'number' &&
    typeof dados.pagina === 'number' &&
    typeof dados.limite === 'number'
  );
}

function conferirDetalhada(dados: unknown): DoacaoDetalhada {
  if (!ehDetalhada(dados)) {
    throw new Error(ERRO_RESPOSTA);
  }

  return dados;
}

function caminho(id: string, acao?: string): string {
  const base = `/pagamentos/${encodeURIComponent(id)}`;
  return acao ? `${base}/${acao}` : base;
}

export async function criarDoacao(dados: DadosDoacao): Promise<Doacao> {
  const resposta = await api.post<Doacao>('/pagamentos', dados);
  return resposta.data;
}

export async function buscarDoacao(
  id: string,
  sinal?: AbortSignal,
): Promise<DoacaoDetalhada> {
  const resposta = await api.get<unknown>(caminho(id), { signal: sinal });
  return conferirDetalhada(resposta.data);
}

export async function listarDoacoes(
  filtros: FiltrosDoacoes,
  sinal?: AbortSignal,
): Promise<PaginaDoacoes> {
  const resposta = await api.get<unknown>('/pagamentos', {
    params: filtros,
    signal: sinal,
  });

  if (!ehPagina(resposta.data)) {
    throw new Error(ERRO_RESPOSTA);
  }

  return resposta.data;
}

export async function cancelarDoacao(id: string): Promise<DoacaoDetalhada> {
  const resposta = await api.post<unknown>(caminho(id, 'cancelar'));
  return conferirDetalhada(resposta.data);
}

export async function estornarDoacao(id: string): Promise<DoacaoDetalhada> {
  const resposta = await api.post<unknown>(caminho(id, 'estornar'));
  return conferirDetalhada(resposta.data);
}

export async function simularDoacao(
  id: string,
  resultado: ResultadoSimulacao,
): Promise<DoacaoDetalhada> {
  const resposta = await api.post<unknown>(caminho(id, 'simular'), {
    resultado,
  });
  return conferirDetalhada(resposta.data);
}
