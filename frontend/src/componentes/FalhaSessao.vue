<script setup lang="ts">
import BotaoAcao from './BotaoAcao.vue';

defineProps<{ mensagem: string; verificando: boolean }>();
defineEmits<{ tentar: []; sair: [] }>();
</script>

<template>
  <section
    class="flex flex-col gap-medio rounded-cartao border border-erro bg-superficie p-grande"
    aria-labelledby="titulo-falha-sessao"
  >
    <h2 id="titulo-falha-sessao" class="text-xl font-extrabold">
      Não foi possível confirmar sua sessão
    </h2>
    <p role="alert">
      {{ verificando ? 'Confirmando sua sessão…' : mensagem }}
    </p>
    <p class="text-texto-suave">Seu acesso continua salvo nesta aba.</p>
    <div class="flex flex-wrap items-center gap-pequeno">
      <BotaoAcao
        :carregando="verificando"
        texto-carregando="Tentando…"
        @click="$emit('tentar')"
      >
        Tentar novamente
      </BotaoAcao>
      <button
        type="button"
        :disabled="verificando"
        class="min-h-toque rounded-campo px-medio font-bold text-primaria underline disabled:text-texto-suave"
        @click="$emit('sair')"
      >
        Sair
      </button>
    </div>
  </section>
</template>
