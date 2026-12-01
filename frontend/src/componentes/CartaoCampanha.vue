<template>
  <article
    class="relative flex flex-col gap-medio rounded-cartao border border-borda-suave bg-superficie p-medio focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-destaque"
  >
    <ImagemCampanha :url="campanha.urlImagem" />
    <h3 class="text-xl font-extrabold">
      <RouterLink
        :to="{ name: 'campanha', params: { slug: campanha.slug } }"
        class="rounded-campo text-primaria-forte outline-none after:absolute after:inset-0 after:content-[''] hover:underline"
      >
        {{ campanha.titulo }}
      </RouterLink>
    </h3>
    <p data-resumo class="line-clamp-3 text-texto-suave">
      {{ campanha.descricao }}
    </p>
    <ResumoCampanha :campanha="campanha" class="mt-auto" />
  </article>
</template>

<script setup lang="ts">
import type { Campanha } from '@/tipos/campanha';
import ImagemCampanha from './ImagemCampanha.vue';
import ResumoCampanha from './ResumoCampanha.vue';

defineProps<{ campanha: Campanha }>();
</script>
