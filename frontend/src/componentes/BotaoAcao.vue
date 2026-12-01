<template>
  <button
    type="button"
    :disabled="carregando || desabilitado"
    :class="ESTILOS[variante]"
    class="inline-flex min-h-toque items-center justify-center gap-pequeno rounded-campo px-grande py-pequeno font-bold disabled:cursor-not-allowed"
  >
    <template v-if="carregando">
      <IconeCarregamento />
      {{ textoCarregando }}
    </template>
    <slot v-else />
  </button>
</template>

<script setup lang="ts">
import IconeCarregamento from './IconeCarregamento.vue';

const ESTILOS = {
  primaria:
    'bg-primaria text-superficie hover:bg-primaria-forte disabled:bg-texto-suave',
  secundaria:
    'border border-primaria bg-superficie text-primaria hover:bg-primaria-suave disabled:border-borda disabled:bg-superficie disabled:text-texto-suave',
  perigo: 'bg-erro text-superficie hover:bg-texto disabled:bg-texto-suave',
} as const;

const {
  carregando = false,
  desabilitado = false,
  textoCarregando = 'Carregando…',
  variante = 'primaria',
} = defineProps<{
  carregando?: boolean;
  desabilitado?: boolean;
  textoCarregando?: string;
  variante?: keyof typeof ESTILOS;
}>();
</script>
