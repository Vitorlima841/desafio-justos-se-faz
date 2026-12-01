<template>
  <div
    class="fixed inset-0 z-30 flex items-center justify-center bg-texto/60 p-medio"
    @click.self="pedirFechamento"
  >
    <div
      ref="caixa"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="idTitulo"
      :aria-describedby="idTexto"
      tabindex="-1"
      class="flex w-full max-w-formulario flex-col gap-medio rounded-cartao bg-superficie p-grande shadow-lg outline-none"
    >
      <h2 :id="idTitulo" class="text-xl font-extrabold text-primaria-forte">
        {{ titulo }}
      </h2>
      <p :id="idTexto" class="text-texto-suave">{{ texto }}</p>
      <div class="flex flex-wrap justify-end gap-pequeno">
        <BotaoAcao
          ref="voltar"
          variante="secundaria"
          :desabilitado="enviando"
          @click="$emit('cancelar')"
        >
          Voltar
        </BotaoAcao>
        <BotaoAcao
          variante="perigo"
          :carregando="enviando"
          texto-carregando="Enviando…"
          @click="$emit('confirmar')"
        >
          {{ textoConfirmar }}
        </BotaoAcao>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  nextTick,
  onBeforeUnmount,
  onMounted,
  useId,
  useTemplateRef,
  watch,
} from 'vue';
import BotaoAcao from './BotaoAcao.vue';

const { enviando = false } = defineProps<{
  titulo: string;
  texto: string;
  textoConfirmar: string;
  enviando?: boolean;
}>();
const emit = defineEmits<{ confirmar: []; cancelar: [] }>();

const id = useId();
const idTitulo = `${id}-titulo`;
const idTexto = `${id}-texto`;
const caixa = useTemplateRef('caixa');
const voltar = useTemplateRef('voltar');
let origem: HTMLElement | null = null;

function listarFocaveis(): HTMLElement[] {
  return Array.from(
    caixa.value?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [],
  );
}

function pedirFechamento(): void {
  if (!enviando) {
    emit('cancelar');
  }
}

function aoTeclar(evento: KeyboardEvent): void {
  if (evento.key === 'Escape') {
    evento.preventDefault();
    pedirFechamento();
    return;
  }

  if (evento.key !== 'Tab') {
    return;
  }

  const focaveis = listarFocaveis();
  const primeiro = focaveis[0];
  const ultimo = focaveis[focaveis.length - 1];
  const ativo = document.activeElement;
  const dentro = caixa.value?.contains(ativo) && ativo !== caixa.value;

  if (!primeiro || !ultimo) {
    evento.preventDefault();
    caixa.value?.focus();
  } else if (!dentro) {
    evento.preventDefault();
    (evento.shiftKey ? ultimo : primeiro).focus();
  } else if (evento.shiftKey && ativo === primeiro) {
    evento.preventDefault();
    ultimo.focus();
  } else if (!evento.shiftKey && ativo === ultimo) {
    evento.preventDefault();
    primeiro.focus();
  }
}

watch(
  () => enviando,
  async (agora) => {
    if (agora) {
      await nextTick();
      caixa.value?.focus();
    }
  },
);

onMounted(() => {
  origem =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  document.addEventListener('keydown', aoTeclar);
  const botao = voltar.value?.$el;

  if (botao instanceof HTMLElement) {
    botao.focus();
  }
});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', aoTeclar);

  if (origem && document.contains(origem)) {
    origem.focus();
  }
});
</script>
