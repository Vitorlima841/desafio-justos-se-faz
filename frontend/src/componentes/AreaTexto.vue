<template>
  <div class="flex flex-col gap-minimo">
    <label :for="id" class="font-bold">{{ rotulo }}</label>
    <textarea
      v-bind="$attrs"
      :id="id"
      v-model="valor"
      :aria-invalid="erro ? true : undefined"
      :aria-describedby="idsDescricao"
      class="min-h-24 w-full rounded-campo border border-borda bg-superficie px-medio py-pequeno aria-invalid:border-2 aria-invalid:border-erro"
    ></textarea>
    <p v-if="dica" :id="idDica" class="text-sm text-texto-suave">{{ dica }}</p>
    <p
      v-if="contador"
      :id="idContador"
      class="text-sm"
      :class="erro ? 'font-bold text-erro' : 'text-texto-suave'"
    >
      {{ contador }}
    </p>
    <p v-if="erro" :id="idErro" class="text-sm font-bold text-erro">
      {{ erro }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue';

defineOptions({ inheritAttrs: false });

const { erro, dica, contador } = defineProps<{
  rotulo: string;
  erro?: string;
  dica?: string;
  contador?: string;
}>();
const valor = defineModel<string>({ required: true });

const id = useId();
const idDica = `${id}-dica`;
const idContador = `${id}-contador`;
const idErro = `${id}-erro`;
const idsDescricao = computed(
  () =>
    [dica && idDica, contador && idContador, erro && idErro]
      .filter(Boolean)
      .join(' ') || undefined,
);
</script>
