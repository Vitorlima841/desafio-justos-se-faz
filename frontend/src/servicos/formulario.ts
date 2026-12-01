import { computed, nextTick, ref, type Ref } from 'vue';
import type { ErroTratado } from '@/tipos/erro';
import type { ErrosCampos } from '@/tipos/formulario';
import { converterErro } from './erros';

const SELETOR_ERRO = '[aria-invalid="true"], [data-erro-envio]';

interface OpcoesFormulario<Campo extends string> {
  elemento: Readonly<Ref<HTMLFormElement | null>>;
  validar: () => ErrosCampos<Campo>;
  enviar: () => Promise<void>;
}

export function usarFormulario<Campo extends string>({
  elemento,
  validar,
  enviar,
}: OpcoesFormulario<Campo>) {
  const tentouEnviar = ref(false);
  const enviando = ref(false);
  const erroEnvio = ref<ErroTratado | null>(null);
  const erros = computed<ErrosCampos<Campo>>(() =>
    tentouEnviar.value ? validar() : {},
  );

  async function aoEnviar(): Promise<void> {
    if (enviando.value) {
      return;
    }

    tentouEnviar.value = true;
    erroEnvio.value = null;

    if (Object.values(erros.value).some(Boolean)) {
      await focarErro();
      return;
    }

    enviando.value = true;

    try {
      await enviar();
    } catch (erro) {
      erroEnvio.value = converterErro(erro);
    } finally {
      enviando.value = false;
    }

    if (erroEnvio.value) {
      await focarErro();
    }
  }

  async function focarErro(): Promise<void> {
    await nextTick();
    elemento.value?.querySelector<HTMLElement>(SELETOR_ERRO)?.focus();
  }

  return { erros, erroEnvio, enviando, aoEnviar };
}
