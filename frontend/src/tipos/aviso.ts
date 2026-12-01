export type TipoAviso = 'sucesso' | 'erro';

export interface Aviso {
  id: number;
  tipo: TipoAviso;
  mensagem: string;
}
