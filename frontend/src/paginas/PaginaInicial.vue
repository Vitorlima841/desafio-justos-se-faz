<template>
  <section
    class="flex flex-col gap-medio rounded-cartao bg-primaria-suave p-grande sm:p-enorme"
  >
    <h1 class="text-3xl font-extrabold text-primaria-forte sm:text-4xl">
      Cada doação é um elo
    </h1>
    <p class="max-w-prose text-lg">
      O Elo Solidário aproxima quem quer ajudar de campanhas que precisam de
      apoio. Escolha uma causa, doe via PIX e acompanhe o pagamento.
    </p>
  </section>

  <section class="flex flex-col gap-medio" aria-labelledby="titulo-campanhas">
    <h2 id="titulo-campanhas" class="text-2xl font-extrabold">Campanhas</h2>

    <IndicadorCarregamento v-if="carregando" texto="Carregando campanhas…" />
    <ErroCarregamento
      v-else-if="erro"
      :mensagem="erro.mensagem"
      @tentar="carregar"
    />
    <p v-else-if="campanhas?.length === 0" class="text-texto-suave">
      Ainda não há campanhas disponíveis. Volte em breve.
    </p>
    <ul v-else class="grid gap-medio sm:grid-cols-2">
      <li v-for="campanha in campanhas" :key="campanha.id" class="flex">
        <CartaoCampanha :campanha="campanha" class="w-full" />
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import CartaoCampanha from '@/componentes/CartaoCampanha.vue';
import ErroCarregamento from '@/componentes/ErroCarregamento.vue';
import IndicadorCarregamento from '@/componentes/IndicadorCarregamento.vue';
import { listarCampanhas } from '@/servicos/campanhas';
import { usarRecurso } from '@/servicos/recurso';

const {
  dados: campanhas,
  carregando,
  erro,
  carregar,
} = usarRecurso(listarCampanhas);

void carregar();
</script>
