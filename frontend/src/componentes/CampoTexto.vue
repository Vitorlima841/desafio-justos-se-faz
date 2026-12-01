<script setup lang="ts">
import { computed, useId } from 'vue';

defineOptions({ inheritAttrs: false });

const { erro, dica } = defineProps<{
  rotulo: string;
  erro?: string;
  dica?: string;
}>();
const valor = defineModel<string>({ required: true });

const id = useId();
const idDica = `${id}-dica`;
const idErro = `${id}-erro`;
const idsDescricao = computed(
  () => [dica && idDica, erro && idErro].filter(Boolean).join(' ') || undefined,
);
</script>

<template>
  <div class="flex flex-col gap-minimo">
    <label :for="id" class="font-bold">{{ rotulo }}</label>
    <input
      v-bind="$attrs"
      :id="id"
      v-model="valor"
      :aria-invalid="erro ? true : undefined"
      :aria-describedby="idsDescricao"
      class="min-h-toque w-full rounded-campo border border-borda bg-superficie px-medio py-pequeno aria-invalid:border-2 aria-invalid:border-erro"
    />
    <p v-if="dica" :id="idDica" class="text-sm text-texto-suave">{{ dica }}</p>
    <p v-if="erro" :id="idErro" class="text-sm font-bold text-erro">
      {{ erro }}
    </p>
  </div>
</template>
