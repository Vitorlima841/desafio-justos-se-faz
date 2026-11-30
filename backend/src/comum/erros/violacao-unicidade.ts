import { QueryFailedError } from 'typeorm';

const VIOLACAO_UNICIDADE_POSTGRES = '23505';

export function ehViolacaoUnicidade(excecao: unknown): boolean {
  if (!(excecao instanceof QueryFailedError)) {
    return false;
  }
  const { code: codigo } = excecao.driverError as { code?: string };
  return codigo === VIOLACAO_UNICIDADE_POSTGRES;
}
