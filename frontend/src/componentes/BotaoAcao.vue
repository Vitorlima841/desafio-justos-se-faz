<script setup lang="ts">
import IconeCarregamento from './IconeCarregamento.vue';

const { carregando = false, textoCarregando = 'Carregando…' } = defineProps<{
  carregando?: boolean;
  textoCarregando?: string;
}>();
</script>

<template>
  <button
    type="button"
    :disabled="carregando"
    class="inline-flex min-h-toque items-center justify-center gap-pequeno rounded-campo bg-primaria px-grande py-pequeno font-bold text-superficie hover:bg-primaria-forte disabled:cursor-wait disabled:bg-texto-suave"
  >
    <template v-if="carregando">
      <IconeCarregamento />
      {{ textoCarregando }}
    </template>
    <slot v-else />
  </button>
</template>
