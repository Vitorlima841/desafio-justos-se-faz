<template>
  <section aria-labelledby="titulo-historico" class="flex flex-col gap-medio">
    <h2
      id="titulo-historico"
      class="text-xl font-extrabold text-primaria-forte"
    >
      Mudanças de status
    </h2>
    <ol class="flex flex-col gap-pequeno">
      <li
        v-for="(evento, indice) in ordenados"
        :key="indice"
        data-evento
        class="flex flex-col gap-minimo rounded-campo border border-borda-suave bg-superficie p-medio"
      >
        <p class="flex flex-wrap items-center gap-pequeno font-bold">
          <SeloStatus :status="evento.statusNovo" />
          <span class="text-sm font-normal text-texto-suave">
            {{ descrever(evento) }}
          </span>
        </p>
        <p class="text-sm text-texto-suave">
          {{ formatarDataHora(evento.criadoEm) }} ·
          {{ ROTULOS_ORIGEM[evento.origem] ?? evento.origem }}
        </p>
      </li>
    </ol>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { formatarDataHora } from '@/servicos/datas';
import { ROTULOS_ORIGEM, ROTULOS_STATUS } from '@/servicos/status-doacao';
import type { EventoDoacao } from '@/tipos/doacao';
import SeloStatus from './SeloStatus.vue';

const { eventos } = defineProps<{ eventos: EventoDoacao[] }>();

const ordenados = computed(() =>
  eventos
    .map((evento, posicao) => ({ evento, posicao }))
    .sort(
      (a, b) =>
        new Date(a.evento.criadoEm).getTime() -
          new Date(b.evento.criadoEm).getTime() || a.posicao - b.posicao,
    )
    .map(({ evento }) => evento),
);

function descrever(evento: EventoDoacao): string {
  return evento.statusAnterior
    ? `Antes: ${ROTULOS_STATUS[evento.statusAnterior]}`
    : 'Doação criada';
}
</script>
