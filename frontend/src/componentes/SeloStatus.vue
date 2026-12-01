<template>
  <span
    :class="ESTILOS[status]"
    class="inline-flex items-center gap-pequeno rounded-campo border px-pequeno py-minimo text-sm font-bold"
  >
    <svg
      viewBox="0 0 24 24"
      class="size-5 shrink-0"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <template v-if="status === 'PENDENTE'">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </template>
      <template v-else-if="status === 'APROVADO'">
        <circle cx="12" cy="12" r="9" />
        <path d="m8 12 3 3 5-6" />
      </template>
      <template v-else-if="status === 'RECUSADO'">
        <circle cx="12" cy="12" r="9" />
        <path d="m9 9 6 6m0-6-6 6" />
      </template>
      <template v-else-if="status === 'FALHOU'">
        <path d="M12 4 3 20h18L12 4Z" />
        <path d="M12 10v4m0 3h.01" />
      </template>
      <template v-else-if="status === 'EXPIRADO'">
        <circle cx="12" cy="12" r="9" />
        <path d="M8 12h8" />
      </template>
      <template v-else-if="status === 'CANCELADO'">
        <circle cx="12" cy="12" r="9" />
        <path d="m6 6 12 12" />
      </template>
      <template v-else>
        <path d="M9 7 4 12l5 5" />
        <path d="M4 12h10a6 6 0 0 1 0 8h-2" />
      </template>
    </svg>
    {{ ROTULOS_STATUS[status] }}
  </span>
</template>

<script setup lang="ts">
import { ROTULOS_STATUS } from '@/servicos/status-doacao';
import type { StatusDoacao } from '@/tipos/doacao';

const ESTILOS: Record<StatusDoacao, string> = {
  PENDENTE: 'border-primaria bg-primaria-suave text-primaria-forte',
  APROVADO: 'border-sucesso bg-sucesso-suave text-sucesso',
  RECUSADO: 'border-erro bg-erro-suave text-erro',
  FALHOU: 'border-erro bg-erro-suave text-erro',
  EXPIRADO: 'border-borda bg-fundo text-texto-suave',
  CANCELADO: 'border-borda bg-fundo text-texto-suave',
  ESTORNADO: 'border-destaque bg-destaque-suave text-destaque',
};

defineProps<{ status: StatusDoacao }>();
</script>
