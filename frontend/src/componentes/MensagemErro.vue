<template>
  <div role="alert" class="empty:sr-only">
    <p
      v-if="mensagem"
      tabindex="-1"
      data-erro-envio
      class="rounded-campo border border-erro bg-erro-suave p-medio font-bold text-erro"
    >
      {{ mensagem }}
    </p>
  </div>
</template>

<script setup lang="ts">
defineProps<{ mensagem?: string }>();
</script>
