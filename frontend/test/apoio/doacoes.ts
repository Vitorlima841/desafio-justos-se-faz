import type { InternalAxiosRequestConfig } from 'axios';
import type {
  DoacaoDetalhada,
  PaginaDoacoes,
  ResumoDoacao,
} from '@/tipos/doacao';
import type { simularApi } from './api-falsa';

export const CODIGO_PIX = '00020126580014br.gov.bcb.pix-codigo-de-teste';
export const ID_DOACAO = '5d0c1c8e-3a55-4b0e-9a43-6d1f0f4b7a10';

export function criarDoacao(
  alteracoes: Partial<DoacaoDetalhada> = {},
): DoacaoDetalhada {
  return {
    id: ID_DOACAO,
    campanha: {
      id: '0b0f2f0e-6f0c-4a52-9d3e-0a4c0a8f7c11',
      slug: 'horta-na-escola',
      titulo: 'Horta na escola municipal',
    },
    valor: '39.90',
    status: 'PENDENTE',
    mensagem: 'Parabéns pelo projeto!',
    motivoFalha: null,
    criadoEm: '2026-11-30T15:00:00.000Z',
    atualizadoEm: '2026-11-30T15:00:01.000Z',
    idPagamentoProvedor: 'payments_0123456789abcdef',
    codigoPix: CODIGO_PIX,
    eventos: [
      {
        statusAnterior: null,
        statusNovo: 'PENDENTE',
        origem: 'API',
        criadoEm: '2026-11-30T15:00:00.000Z',
      },
    ],
    ...alteracoes,
  };
}

export function criarResumo(
  alteracoes: Partial<ResumoDoacao> = {},
): ResumoDoacao {
  const {
    id,
    campanha,
    valor,
    status,
    mensagem,
    motivoFalha,
    criadoEm,
    atualizadoEm,
  } = criarDoacao(alteracoes);
  return {
    id,
    campanha,
    valor,
    status,
    mensagem,
    motivoFalha,
    criadoEm,
    atualizadoEm,
  };
}

export function criarPagina(
  itens: ResumoDoacao[],
  alteracoes: Partial<PaginaDoacoes> = {},
): PaginaDoacoes {
  return { itens, total: itens.length, pagina: 1, limite: 10, ...alteracoes };
}

export function criarDeferido<Valor>() {
  let resolver: (valor: Valor) => void = () => {};
  const promessa = new Promise<Valor>((aoResolver) => {
    resolver = aoResolver;
  });
  return { promessa, resolver };
}

export function chamadas(
  adaptador: ReturnType<typeof simularApi>,
  metodo: string,
  parte: string,
): InternalAxiosRequestConfig[] {
  return adaptador.mock.calls
    .map(([requisicao]) => requisicao)
    .filter(
      (requisicao) =>
        requisicao.method?.toLowerCase() === metodo.toLowerCase() &&
        (requisicao.url ?? '').includes(parte),
    );
}
