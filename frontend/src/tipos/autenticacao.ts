export interface Usuario {
  id: string;
  nome: string;
  email: string;
}

export interface DadosLogin {
  email: string;
  senha: string;
}

export interface DadosCadastro extends DadosLogin {
  nome: string;
}

export interface RespostaAutenticacao {
  tokenAcesso: string;
  usuario: Usuario;
}
