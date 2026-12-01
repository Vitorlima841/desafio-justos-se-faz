import { onScopeDispose, ref, shallowRef } from 'vue';
import type { ErroTratado } from '@/tipos/erro';
import { converterErro } from './erros';

export function usarRecurso<Dados>(
  buscar: (sinal: AbortSignal) => Promise<Dados>,
) {
  const dados = shallowRef<Dados | null>(null);
  const carregando = ref(false);
  const erro = ref<ErroTratado | null>(null);
  let controlador: AbortController | null = null;
  let ultimaBusca = 0;

  async function carregar(): Promise<void> {
    controlador?.abort();
    const atual = new AbortController();
    controlador = atual;
    ultimaBusca += 1;
    const numero = ultimaBusca;

    carregando.value = true;
    erro.value = null;
    dados.value = null;

    try {
      const resultado = await buscar(atual.signal);

      if (numero === ultimaBusca) {
        dados.value = resultado;
      }
    } catch (falha) {
      if (numero === ultimaBusca) {
        erro.value = converterErro(falha);
      }
    } finally {
      if (numero === ultimaBusca) {
        carregando.value = false;
      }
    }
  }

  onScopeDispose(() => {
    ultimaBusca += 1;
    controlador?.abort();
  });

  return { dados, carregando, erro, carregar };
}
