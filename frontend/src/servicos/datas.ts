const FORMATO = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
});

export function formatarDataHora(texto: string): string {
  const data = new Date(texto);
  return Number.isNaN(data.getTime())
    ? 'Data indisponível'
    : FORMATO.format(data);
}
