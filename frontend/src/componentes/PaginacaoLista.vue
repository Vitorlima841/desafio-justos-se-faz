<template>
  <nav
    aria-label="Paginação"
    class="flex flex-wrap items-center justify-between gap-medio"
  >
    <RouterLink
      v-if="pagina > 1"
      :to="criarLink(pagina - 1)"
      class="inline-flex min-h-toque items-center rounded-campo border border-primaria px-grande font-bold text-primaria hover:bg-primaria-suave"
    >
      Anterior
    </RouterLink>
    <span
      v-else
      aria-disabled="true"
      class="inline-flex min-h-toque items-center rounded-campo border border-borda px-grande font-bold text-texto-suave"
    >
      Anterior
    </span>

    <p class="text-texto-suave">Página {{ pagina }} de {{ totalPaginas }}</p>

    <RouterLink
      v-if="pagina < totalPaginas"
      :to="criarLink(pagina + 1)"
      class="inline-flex min-h-toque items-center rounded-campo border border-primaria px-grande font-bold text-primaria hover:bg-primaria-suave"
    >
      Próxima
    </RouterLink>
    <span
      v-else
      aria-disabled="true"
      class="inline-flex min-h-toque items-center rounded-campo border border-borda px-grande font-bold text-texto-suave"
    >
      Próxima
    </span>
  </nav>
</template>

<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';

defineProps<{
  pagina: number;
  totalPaginas: number;
  criarLink: (pagina: number) => RouteLocationRaw;
}>();
</script>
