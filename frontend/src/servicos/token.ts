const CHAVE_TOKEN = 'elo-solidario:token';

export function lerToken(): string | null {
  return sessionStorage.getItem(CHAVE_TOKEN);
}

export function salvarToken(token: string): void {
  sessionStorage.setItem(CHAVE_TOKEN, token);
}

export function apagarToken(): void {
  sessionStorage.removeItem(CHAVE_TOKEN);
}
