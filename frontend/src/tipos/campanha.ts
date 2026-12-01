export interface Campanha {
  id: string;
  slug: string;
  titulo: string;
  descricao: string;
  urlImagem: string | null;
  valorMeta: string;
  valorArrecadado: string;
  percentual: number;
  totalDoacoes: number;
}
