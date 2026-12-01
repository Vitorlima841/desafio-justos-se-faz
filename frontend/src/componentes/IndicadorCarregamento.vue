<script setup lang="ts">
import IconeCarregamento from './IconeCarregamento.vue';

defineProps<{ texto: string }>();
</script>

<template>
  <p
    role="status"
    class="flex items-center justify-center gap-pequeno py-enorme text-texto-suave"
  >
    <IconeCarregamento />
    {{ texto }}
  </p>
</template>
