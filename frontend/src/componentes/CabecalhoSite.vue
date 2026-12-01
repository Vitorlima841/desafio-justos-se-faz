<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { usarSessao } from '@/estados/sessao';
import LogoElo from './LogoElo.vue';

defineEmits<{ sair: [] }>();

const CLASSE_ITEM =
  'inline-flex min-h-toque items-center rounded-campo px-pequeno font-bold text-primaria hover:bg-primaria-suave hover:text-primaria-forte aria-[current=page]:bg-primaria-suave aria-[current=page]:text-primaria-forte';

const sessao = usarSessao();
const rota = useRoute();

const ehVisitante = computed(
  () => !sessao.usuario && !sessao.verificando && !sessao.erroVerificacao,
);
const consultaAcesso = computed(() =>
  rota.meta.somenteVisitante ? rota.query : {},
);
</script>

<template>
  <header class="border-b border-borda-suave bg-superficie">
    <div
      class="mx-auto flex max-w-site flex-wrap items-center justify-between gap-x-grande gap-y-minimo px-medio py-pequeno"
    >
      <RouterLink
        :to="{ name: 'inicio' }"
        class="inline-flex min-h-toque items-center gap-pequeno rounded-campo text-xl font-extrabold text-primaria-forte"
      >
        <LogoElo class="w-enorme shrink-0" />
        Elo Solidário
      </RouterLink>

      <nav aria-label="Principal">
        <ul class="-mx-pequeno flex flex-wrap items-center gap-minimo">
          <li>
            <RouterLink :to="{ name: 'inicio' }" :class="CLASSE_ITEM">
              Campanhas
            </RouterLink>
          </li>
          <template v-if="sessao.usuario">
            <li>
              <RouterLink :to="{ name: 'doacoes' }" :class="CLASSE_ITEM">
                Minhas doações
              </RouterLink>
            </li>
            <li class="max-w-40 truncate px-pequeno text-texto-suave">
              {{ sessao.usuario.nome }}
            </li>
            <li>
              <button type="button" :class="CLASSE_ITEM" @click="$emit('sair')">
                Sair
              </button>
            </li>
          </template>
          <template v-else-if="ehVisitante">
            <li>
              <RouterLink
                :to="{ name: 'login', query: consultaAcesso }"
                :class="CLASSE_ITEM"
              >
                Entrar
              </RouterLink>
            </li>
            <li>
              <RouterLink
                :to="{ name: 'cadastro', query: consultaAcesso }"
                :class="CLASSE_ITEM"
              >
                Cadastrar
              </RouterLink>
            </li>
          </template>
        </ul>
      </nav>
    </div>
  </header>
</template>
