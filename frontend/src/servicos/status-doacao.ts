import type { OrigemEvento, StatusDoacao } from '@/tipos/doacao';

export const ROTULOS_STATUS: Record<StatusDoacao, string> = {
  PENDENTE: 'Pendente',
  APROVADO: 'Aprovado',
  RECUSADO: 'Recusado',
  FALHOU: 'Falhou',
  EXPIRADO: 'Expirado',
  CANCELADO: 'Cancelado',
  ESTORNADO: 'Estornado',
};

export const EXPLICACOES_STATUS: Record<StatusDoacao, string> = {
  PENDENTE: 'Estamos aguardando o pagamento do PIX.',
  APROVADO: 'O pagamento foi aprovado. Obrigado por ajudar!',
  RECUSADO: 'O pagamento foi recusado.',
  FALHOU: 'Não foi possível criar o pagamento.',
  EXPIRADO: 'O tempo para pagar acabou.',
  CANCELADO: 'A doação foi cancelada.',
  ESTORNADO: 'O valor desta doação foi estornado.',
};

export const ROTULOS_ORIGEM: Record<OrigemEvento, string> = {
  API: 'Sistema',
  WEBHOOK: 'Aviso do gateway',
  SIMULACAO: 'Simulação de testes',
  USUARIO: 'Você',
};
