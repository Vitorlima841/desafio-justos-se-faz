<template>
  <IndicadorCarregamento v-if="carregando" texto="Carregando campanha…" />

  <section
    v-else-if="erro?.codigo === STATUS_NAO_ENCONTRADA"
    class="flex flex-col items-start gap-medio"
  >
    <h1 class="text-3xl font-extrabold text-primaria-forte">
      Campanha não encontrada
    </h1>
    <p class="text-texto-suave">
      Ela pode ter sido encerrada ou o endereço pode estar errado.
    </p>
    <RouterLink
      :to="{ name: 'inicio' }"
      class="rounded-campo font-bold text-primaria underline"
    >
      Ver as campanhas
    </RouterLink>
  </section>

  <ErroCarregamento
    v-else-if="erro"
    :mensagem="erro.mensagem"
    @tentar="carregar"
  />

  <div v-else-if="campanha" class="grid gap-grande lg:grid-cols-[1fr_24rem]">
    <article class="flex flex-col gap-medio">
      <ImagemCampanha :url="campanha.urlImagem" />
      <h1 class="text-3xl font-extrabold text-primaria-forte">
        {{ campanha.titulo }}
      </h1>
      <ResumoCampanha :campanha="campanha" />
      <p class="max-w-prose whitespace-pre-line text-lg">
        {{ campanha.descricao }}
      </p>
    </article>

    <FormularioDoacao
      :key="campanha.id"
      :campanha="campanha"
      class="self-start"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import ErroCarregamento from '@/componentes/ErroCarregamento.vue';
import FormularioDoacao from '@/componentes/FormularioDoacao.vue';
import ImagemCampanha from '@/componentes/ImagemCampanha.vue';
import IndicadorCarregamento from '@/componentes/IndicadorCarregamento.vue';
import ResumoCampanha from '@/componentes/ResumoCampanha.vue';
import { buscarCampanha } from '@/servicos/campanhas';
import { usarRecurso } from '@/servicos/recurso';

const STATUS_NAO_ENCONTRADA = 404;

const rota = useRoute();
const slug = computed(() => String(rota.params.slug));

const {
  dados: campanha,
  carregando,
  erro,
  carregar,
} = usarRecurso((sinal) => buscarCampanha(slug.value, sinal));

watch(slug, carregar, { immediate: true });
</script>
