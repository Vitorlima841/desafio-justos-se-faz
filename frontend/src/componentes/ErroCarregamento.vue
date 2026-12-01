<template>
  <section
    class="flex flex-col items-start gap-medio rounded-cartao border border-erro bg-superficie p-grande"
  >
    <p role="alert" class="font-bold text-erro">{{ mensagem }}</p>
    <BotaoAcao @click="$emit('tentar')">Tentar novamente</BotaoAcao>
  </section>
</template>

<script setup lang="ts">
import BotaoAcao from './BotaoAcao.vue';

defineProps<{ mensagem: string }>();
defineEmits<{ tentar: [] }>();
</script>
