const CAMINHO_PADRAO = '/';
const INICIO_PERMITIDO = /^\/(?![/\\])/;
const ORIGEM_FICTICIA = 'https://interno.invalid';

export function obterCaminhoInterno(valor: unknown): string {
  if (
    typeof valor !== 'string' ||
    !INICIO_PERMITIDO.test(valor) ||
    !URL.canParse(valor, ORIGEM_FICTICIA)
  ) {
    return CAMINHO_PADRAO;
  }

  const { origin, pathname, search, hash } = new URL(valor, ORIGEM_FICTICIA);
  const continuaInterno =
    origin === ORIGEM_FICTICIA && INICIO_PERMITIDO.test(pathname);

  return continuaInterno ? pathname + search + hash : CAMINHO_PADRAO;
}
