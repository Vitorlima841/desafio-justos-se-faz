<template>
  <div class="flex min-h-dvh flex-col">
    <a
      href="#conteudo"
      class="sr-only focus:not-sr-only focus:absolute focus:top-pequeno focus:left-pequeno focus:z-20 focus:rounded-campo focus:bg-superficie focus:p-medio focus:font-bold focus:text-primaria"
      @click.prevent="focarConteudo"
    >
      Pular para o conteúdo
    </a>

    <CabecalhoSite @sair="sair" />

    <main
      id="conteudo"
      ref="conteudo"
      tabindex="-1"
      class="mx-auto flex w-full max-w-site grow flex-col gap-grande px-medio py-grande outline-none sm:py-enorme"
    >
      <FalhaSessao
        v-if="sessao.erroVerificacao"
        :mensagem="sessao.erroVerificacao"
        :verificando="sessao.verificando"
        @tentar="tentarNovamente"
        @sair="sair"
      />
      <IndicadorCarregamento
        v-else-if="abrindoSite"
        texto="Confirmando sua sessão…"
      />
      <RouterView v-if="podeMostrarPagina" />
    </main>

    <footer
      class="border-t border-borda-suave bg-superficie p-medio text-center text-sm text-texto-suave"
    >
      Elo Solidário: ambiente de testes, sem dinheiro real.
    </footer>

    <AvisoGlobal />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AvisoGlobal from '@/componentes/AvisoGlobal.vue';
import CabecalhoSite from '@/componentes/CabecalhoSite.vue';
import FalhaSessao from '@/componentes/FalhaSessao.vue';
import IndicadorCarregamento from '@/componentes/IndicadorCarregamento.vue';
import { usarAvisos } from '@/estados/avisos';
import { usarSessao } from '@/estados/sessao';
import { obterCaminhoInterno } from '@/servicos/caminho-interno';

const sessao = usarSessao();
const avisos = usarAvisos();
const rota = useRoute();
const roteador = useRouter();
const conteudo = useTemplateRef('conteudo');

const podeMostrarPagina = computed(
  () => !rota.meta.exigeLogin || sessao.usuario !== null,
);
const abrindoSite = computed(
  () => sessao.verificando && rota.matched.length === 0,
);

roteador.afterEach(async (destino, origem, falha) => {
  const abriuOutraPagina =
    origem.matched.length > 0 && destino.path !== origem.path;

  if (!falha && abriuOutraPagina) {
    await focarConteudo();
  }
});

async function sair(): Promise<void> {
  sessao.encerrar();
  avisos.mostrarSucesso('Você saiu da sua conta.');
  await roteador.push({ name: 'inicio' });
  await focarConteudo();
}

async function tentarNovamente(): Promise<void> {
  await sessao.verificar();

  if (!sessao.usuario) {
    return;
  }

  if (rota.meta.somenteVisitante) {
    await roteador.replace(obterCaminhoInterno(rota.query.voltar));
  }

  await focarConteudo();
}

async function focarConteudo(): Promise<void> {
  await nextTick();
  conteudo.value?.focus({ preventScroll: true });
}
</script>
