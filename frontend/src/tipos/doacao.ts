export interface DadosDoacao {
  campanhaId: string;
  valor: string;
  mensagem?: string;
}

export interface Doacao {
  id: string;
  valor: string;
  status: string;
}

export interface CamposDoacao {
  valor: string;
  mensagem: string;
}

export const STATUS_DOACAO = [
  'PENDENTE',
  'APROVADO',
  'RECUSADO',
  'FALHOU',
  'EXPIRADO',
  'CANCELADO',
  'ESTORNADO',
] as const;

export type StatusDoacao = (typeof STATUS_DOACAO)[number];

export const RESULTADOS_SIMULACAO = [
  'APROVADO',
  'RECUSADO',
  'EXPIRADO',
] as const;

export type ResultadoSimulacao = (typeof RESULTADOS_SIMULACAO)[number];

export type OrigemEvento = 'API' | 'WEBHOOK' | 'SIMULACAO' | 'USUARIO';

export interface CampanhaDoacao {
  id: string;
  slug: string;
  titulo: string;
}

export interface EventoDoacao {
  statusAnterior: StatusDoacao | null;
  statusNovo: StatusDoacao;
  origem: OrigemEvento;
  criadoEm: string;
}

export interface ResumoDoacao {
  id: string;
  campanha: CampanhaDoacao;
  valor: string;
  status: StatusDoacao;
  mensagem: string | null;
  motivoFalha: string | null;
  criadoEm: string;
  atualizadoEm: string;
}

export interface DoacaoDetalhada extends ResumoDoacao {
  idPagamentoProvedor: string | null;
  codigoPix: string | null;
  eventos: EventoDoacao[];
}

export interface PaginaDoacoes {
  itens: ResumoDoacao[];
  total: number;
  pagina: number;
  limite: number;
}

export interface FiltrosDoacoes {
  status?: StatusDoacao;
  pagina: number;
  limite: number;
}

export type AcaoConfirmada = 'cancelar' | 'estornar';
