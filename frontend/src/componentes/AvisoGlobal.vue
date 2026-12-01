<script setup lang="ts">
import { usarAvisos } from '@/estados/avisos';

const REGIOES = [
  {
    tipo: 'sucesso',
    papel: 'status',
    titulo: 'Sucesso:',
    classe: 'border-sucesso bg-sucesso-suave text-sucesso',
  },
  {
    tipo: 'erro',
    papel: 'alert',
    titulo: 'Erro:',
    classe: 'border-erro bg-erro-suave text-erro',
  },
] as const;

const avisos = usarAvisos();
</script>

<template>
  <div
    class="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex justify-center p-medio"
  >
    <div v-for="regiao in REGIOES" :key="regiao.tipo" :role="regiao.papel">
      <div
        v-if="avisos.atual?.tipo === regiao.tipo"
        :key="avisos.atual.id"
        :class="regiao.classe"
        class="pointer-events-auto flex max-w-formulario items-center gap-medio rounded-campo border px-medio py-pequeno shadow-lg"
      >
        <p>
          <strong>{{ regiao.titulo }}</strong>
          {{ avisos.atual.mensagem }}
        </p>
        <button
          type="button"
          class="min-h-toque shrink-0 rounded-campo px-pequeno font-bold underline"
          aria-label="Fechar aviso"
          @click="avisos.fechar()"
        >
          Fechar
        </button>
      </div>
    </div>
  </div>
</template>
