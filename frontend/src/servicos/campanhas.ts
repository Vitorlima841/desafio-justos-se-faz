import type { Campanha } from '@/tipos/campanha';
import { api } from './api';

function ehCampanha(dados: unknown): dados is Campanha {
  return (
    typeof dados === 'object' &&
    dados !== null &&
    'slug' in dados &&
    typeof dados.slug === 'string' &&
    'id' in dados &&
    typeof dados.id === 'string'
  );
}

const ERRO_RESPOSTA = 'Resposta inesperada da API de campanhas.';

export async function listarCampanhas(
  sinal?: AbortSignal,
): Promise<Campanha[]> {
  const resposta = await api.get<Campanha[]>('/campanhas', { signal: sinal });
  const { data } = resposta;

  if (!Array.isArray(data) || !data.every(ehCampanha)) {
    throw new Error(ERRO_RESPOSTA);
  }

  return data;
}

export async function buscarCampanha(
  slug: string,
  sinal?: AbortSignal,
): Promise<Campanha> {
  const resposta = await api.get<Campanha>(
    `/campanhas/${encodeURIComponent(slug)}`,
    { signal: sinal },
  );
  if (!ehCampanha(resposta.data)) {
    throw new Error(ERRO_RESPOSTA);
  }

  return resposta.data;
}
