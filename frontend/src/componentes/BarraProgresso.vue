<template>
  <div
    role="progressbar"
    :aria-label="rotulo"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="preenchimento"
    :aria-valuetext="`${percentual}% da meta`"
    class="h-3 w-full overflow-hidden rounded-full bg-primaria-suave"
  >
    <div
      data-preenchimento
      class="h-full rounded-full bg-primaria"
      :style="{ width: `${preenchimento}%` }"
    ></div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const { percentual, rotulo } = defineProps<{
  percentual: number;
  rotulo: string;
}>();

const preenchimento = computed(() =>
  Math.min(Math.max(Math.floor(percentual), 0), 100),
);
</script>
