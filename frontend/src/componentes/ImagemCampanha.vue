<template>
  <div
    class="aspect-video w-full overflow-hidden rounded-campo bg-primaria-suave"
  >
    <img
      v-if="mostrarImagem"
      :src="url ?? undefined"
      alt=""
      loading="lazy"
      class="size-full object-cover"
      @error="falhou = true"
    />
    <div
      v-else
      data-alternativa
      class="flex size-full items-center justify-center"
    >
      <LogoElo class="w-1/3 max-w-40" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import LogoElo from './LogoElo.vue';

const { url } = defineProps<{ url: string | null }>();

const URL_PERMITIDA = /^https?:\/\//i;

const falhou = ref(false);
const mostrarImagem = computed(
  () => !falhou.value && url !== null && URL_PERMITIDA.test(url),
);

watch(
  () => url,
  () => {
    falhou.value = false;
  },
);
</script>
