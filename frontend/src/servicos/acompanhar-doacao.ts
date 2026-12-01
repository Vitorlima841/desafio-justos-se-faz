import { onScopeDispose, ref, shallowRef, watch } from 'vue';
import type { DoacaoDetalhada } from '@/tipos/doacao';
import type { ErroTratado } from '@/tipos/erro';
import { buscarDoacao } from './doacoes';
import { converterErro } from './erros';
import { ROTULOS_STATUS } from './status-doacao';

export const INTERVALO_MS = 3_000;
export const FALHAS_PARA_PAUSAR = 3;
const STATUS_CONFLITO = 409;

export type ResultadoAcao =
  { ok: true } | { ok: false; erro: ErroTratado; conflito: boolean };

export function usarAcompanhamentoDoacao(lerId: () => string) {
  const doacao = shallowRef<DoacaoDetalhada | null>(null);
  const carregando = ref(true);
  const erro = ref<ErroTratado | null>(null);
  const erroAtualizacao = ref<ErroTratado | null>(null);
  const pausada = ref(false);
  const executando = ref(false);
  const anuncio = ref('');

  let falhasSeguidas = 0;
  let versao = 0;
  let consultando = false;
  let oculta = document.visibilityState === 'hidden';
  let controlador: AbortController | null = null;
  let temporizador: ReturnType<typeof setTimeout> | undefined;

  function limparTemporizador(): void {
    clearTimeout(temporizador);
    temporizador = undefined;
  }

  function invalidar(): void {
    versao += 1;
    controlador?.abort();
    controlador = null;
    consultando = false;
    limparTemporizador();
  }

  function estaPendente(): boolean {
    return doacao.value?.status === 'PENDENTE';
  }

  function agendar(): void {
    limparTemporizador();

    if (
      estaPendente() &&
      !pausada.value &&
      !oculta &&
      !executando.value &&
      !consultando
    ) {
      temporizador = setTimeout(() => void consultar(), INTERVALO_MS);
    }
  }

  function aplicar(nova: DoacaoDetalhada): void {
    const anterior = doacao.value;

    if (anterior && anterior.status !== nova.status) {
      anuncio.value = `Status da doação atualizado: ${ROTULOS_STATUS[nova.status]}.`;
    }

    doacao.value = nova;
  }

  function registrarFalha(falha: unknown): void {
    const tratado = converterErro(falha);

    if (!doacao.value) {
      erro.value = tratado;
      return;
    }

    erroAtualizacao.value = tratado;
    falhasSeguidas += 1;

    if (falhasSeguidas >= FALHAS_PARA_PAUSAR) {
      pausada.value = true;
    }
  }

  async function consultar(): Promise<void> {
    if (consultando || executando.value) {
      return;
    }

    limparTemporizador();
    consultando = true;
    const minhaVersao = versao;
    const atual = new AbortController();
    controlador = atual;

    try {
      const nova = await buscarDoacao(lerId(), atual.signal);

      if (minhaVersao !== versao) {
        return;
      }

      aplicar(nova);
      falhasSeguidas = 0;
      erro.value = null;
      erroAtualizacao.value = null;
    } catch (falha) {
      if (minhaVersao !== versao) {
        return;
      }

      registrarFalha(falha);
    }

    consultando = false;
    carregando.value = false;
    agendar();
  }

  function iniciar(): void {
    invalidar();
    doacao.value = null;
    erro.value = null;
    erroAtualizacao.value = null;
    pausada.value = false;
    executando.value = false;
    anuncio.value = '';
    falhasSeguidas = 0;
    carregando.value = true;
    void consultar();
  }

  function tentarNovamente(): void {
    pausada.value = false;
    falhasSeguidas = 0;
    erroAtualizacao.value = null;

    if (!doacao.value) {
      erro.value = null;
      carregando.value = true;
    }

    void consultar();
  }

  async function executar(
    acao: (id: string) => Promise<DoacaoDetalhada>,
  ): Promise<ResultadoAcao> {
    invalidar();
    const minhaVersao = versao;
    executando.value = true;

    try {
      const nova = await acao(lerId());

      if (minhaVersao === versao) {
        aplicar(nova);
        falhasSeguidas = 0;
        erroAtualizacao.value = null;
      }

      return { ok: true };
    } catch (falha) {
      const tratado = converterErro(falha);
      return {
        ok: false,
        erro: tratado,
        conflito: tratado.codigo === STATUS_CONFLITO,
      };
    } finally {
      if (minhaVersao === versao) {
        executando.value = false;
        agendar();
      }
    }
  }

  async function atualizarAgora(): Promise<void> {
    await consultar();
  }

  function aoMudarVisibilidade(): void {
    oculta = document.visibilityState === 'hidden';

    if (oculta) {
      limparTemporizador();
      return;
    }

    if (estaPendente() && !pausada.value) {
      void consultar();
    }
  }

  document.addEventListener('visibilitychange', aoMudarVisibilidade);

  watch(lerId, iniciar, { immediate: true });

  onScopeDispose(() => {
    document.removeEventListener('visibilitychange', aoMudarVisibilidade);
    invalidar();
  });

  return {
    doacao,
    carregando,
    erro,
    erroAtualizacao,
    pausada,
    executando,
    anuncio,
    tentarNovamente,
    executar,
    atualizarAgora,
  };
}
