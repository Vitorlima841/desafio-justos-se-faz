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
