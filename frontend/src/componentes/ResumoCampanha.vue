<template>
  <div class="flex flex-col gap-pequeno">
    <BarraProgresso
      :percentual="campanha.percentual"
      :rotulo="`Progresso da campanha ${campanha.titulo}`"
    />
    <p class="flex flex-wrap items-baseline gap-x-pequeno">
      <strong class="text-xl font-extrabold text-primaria-forte">
        {{ formatarReais(campanha.valorArrecadado) }}
      </strong>
      <span class="text-texto-suave">
        arrecadados de {{ formatarReais(campanha.valorMeta) }}
      </span>
    </p>
    <p class="flex flex-wrap gap-x-medio text-texto-suave">
      <span data-percentual>{{ campanha.percentual }}% da meta</span>
      <span data-total-doacoes>{{ totalDoacoes }}</span>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { formatarReais } from '@/servicos/dinheiro';
import type { Campanha } from '@/tipos/campanha';
import BarraProgresso from './BarraProgresso.vue';

const { campanha } = defineProps<{ campanha: Campanha }>();

const totalDoacoes = computed(() =>
  campanha.totalDoacoes === 1 ? '1 doação' : `${campanha.totalDoacoes} doações`,
);
</script>
