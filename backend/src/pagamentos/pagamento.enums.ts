export enum StatusPagamento {
  PENDENTE = 'PENDENTE',
  APROVADO = 'APROVADO',
  RECUSADO = 'RECUSADO',
  FALHOU = 'FALHOU',
  EXPIRADO = 'EXPIRADO',
  CANCELADO = 'CANCELADO',
  ESTORNADO = 'ESTORNADO',
}

export enum MetodoPagamento {
  PIX = 'PIX',
}

export enum ProvedorPagamento {
  JUNTOS_SE_FAZ = 'JUNTOS_SE_FAZ',
}

export enum OrigemEventoPagamento {
  API = 'API',
  WEBHOOK = 'WEBHOOK',
  SIMULACAO = 'SIMULACAO',
  USUARIO = 'USUARIO',
}
