<script setup lang="ts">
defineProps<{ titulo: string; subtitulo: string }>();
</script>

<template>
  <section
    class="mx-auto flex w-full max-w-formulario flex-col gap-grande rounded-cartao border border-borda-suave bg-superficie p-grande"
  >
    <div class="flex flex-col gap-minimo">
      <h1 class="text-2xl font-extrabold text-primaria-forte">{{ titulo }}</h1>
      <p class="text-texto-suave">{{ subtitulo }}</p>
    </div>
    <slot />
  </section>
</template>
