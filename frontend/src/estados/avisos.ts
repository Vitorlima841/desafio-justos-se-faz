import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { Aviso, TipoAviso } from '@/tipos/aviso';

export const DURACAO_SUCESSO_MS = 8_000;

export const usarAvisos = defineStore('avisos', () => {
  const atual = ref<Aviso | null>(null);
  let ultimoId = 0;
  let temporizador: ReturnType<typeof setTimeout> | undefined;

  function mostrarSucesso(mensagem: string): void {
    mostrar('sucesso', mensagem);
    temporizador = setTimeout(fechar, DURACAO_SUCESSO_MS);
  }

  function mostrarErro(mensagem: string): void {
    mostrar('erro', mensagem);
  }

  function fechar(): void {
    clearTimeout(temporizador);
    atual.value = null;
  }

  function mostrar(tipo: TipoAviso, mensagem: string): void {
    clearTimeout(temporizador);
    ultimoId += 1;
    atual.value = { id: ultimoId, tipo, mensagem };
  }

  return { atual, mostrarSucesso, mostrarErro, fechar };
});
