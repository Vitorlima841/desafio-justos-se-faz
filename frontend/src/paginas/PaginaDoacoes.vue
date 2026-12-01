<template>
  <section class="flex flex-col gap-medio">
    <h1 class="text-3xl font-extrabold text-primaria-forte">Minhas doações</h1>

    <div class="flex max-w-formulario flex-col gap-minimo">
      <label for="filtro-status" class="font-bold">Filtrar por status</label>
      <select
        id="filtro-status"
        :value="status ?? ''"
        class="min-h-toque w-full rounded-campo border border-borda bg-superficie px-medio py-pequeno"
        @change="mudarFiltro"
      >
        <option value="">Todos</option>
        <option v-for="opcao in STATUS_DOACAO" :key="opcao" :value="opcao">
          {{ ROTULOS_STATUS[opcao] }}
        </option>
      </select>
    </div>

    <IndicadorCarregamento v-if="carregando" texto="Carregando doações…" />

    <ErroCarregamento
      v-else-if="erro"
      :mensagem="erro.mensagem"
      @tentar="carregar"
    />

    <template v-else-if="resultado">
      <div
        v-if="resultado.total === 0"
        data-vazio
        class="flex flex-col items-start gap-medio rounded-cartao border border-borda-suave bg-superficie p-grande"
      >
        <template v-if="status">
          <p class="font-bold">
            Nenhuma doação com o status {{ ROTULOS_STATUS[status] }}.
          </p>
          <RouterLink
            :to="{ name: 'doacoes' }"
            class="rounded-campo font-bold text-primaria underline"
          >
            Limpar filtro
          </RouterLink>
        </template>
        <template v-else>
          <p class="font-bold">Você ainda não fez nenhuma doação.</p>
          <RouterLink
            :to="{ name: 'inicio' }"
            class="rounded-campo font-bold text-primaria underline"
          >
            Ver as campanhas
          </RouterLink>
        </template>
      </div>

      <div
        v-else-if="resultado.itens.length === 0"
        data-fora-do-intervalo
        class="flex flex-col items-start gap-medio rounded-cartao border border-borda-suave bg-superficie p-grande"
      >
        <p class="font-bold">Não há doações nesta página.</p>
        <RouterLink
          :to="criarLink(1)"
          class="rounded-campo font-bold text-primaria underline"
        >
          Voltar para a primeira página
        </RouterLink>
      </div>

      <template v-else>
        <p class="text-texto-suave">
          {{ resultado.total }}
          {{
            resultado.total === 1 ? 'doação encontrada' : 'doações encontradas'
          }}.
        </p>

        <table
          class="hidden w-full border-collapse overflow-hidden rounded-cartao border border-borda-suave bg-superficie md:table"
        >
          <caption class="sr-only">
            Histórico de doações
          </caption>
          <thead class="bg-primaria-suave text-left text-primaria-forte">
            <tr>
              <th scope="col" class="p-medio">Campanha</th>
              <th scope="col" class="p-medio">Valor</th>
              <th scope="col" class="p-medio">Data</th>
              <th scope="col" class="p-medio">Status</th>
              <th scope="col" class="p-medio">Detalhes</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in resultado.itens"
              :key="item.id"
              class="border-t border-borda-suave"
            >
              <td class="p-medio font-bold">{{ item.campanha.titulo }}</td>
              <td class="p-medio">{{ formatarReais(item.valor) }}</td>
              <td class="p-medio">{{ formatarDataHora(item.criadoEm) }}</td>
              <td class="p-medio"><SeloStatus :status="item.status" /></td>
              <td class="p-medio">
                <RouterLink
                  :to="{ name: 'doacao', params: { id: item.id } }"
                  :aria-label="`Ver detalhes da doação para ${item.campanha.titulo}`"
                  class="rounded-campo font-bold text-primaria underline"
                >
                  Ver detalhes
                </RouterLink>
              </td>
            </tr>
          </tbody>
        </table>

        <ul class="flex flex-col gap-medio md:hidden">
          <li
            v-for="item in resultado.itens"
            :key="item.id"
            class="flex flex-col items-start gap-pequeno rounded-cartao border border-borda-suave bg-superficie p-medio"
          >
            <p class="font-bold">{{ item.campanha.titulo }}</p>
            <p>{{ formatarReais(item.valor) }}</p>
            <p class="text-sm text-texto-suave">
              {{ formatarDataHora(item.criadoEm) }}
            </p>
            <SeloStatus :status="item.status" />
            <RouterLink
              :to="{ name: 'doacao', params: { id: item.id } }"
              :aria-label="`Ver detalhes da doação para ${item.campanha.titulo}`"
              class="inline-flex min-h-toque items-center rounded-campo font-bold text-primaria underline"
            >
              Ver detalhes
            </RouterLink>
          </li>
        </ul>

        <PaginacaoLista
          :pagina="resultado.pagina"
          :total-paginas="totalPaginas"
          :criar-link="criarLink"
        />
      </template>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import {
  useRoute,
  useRouter,
  type LocationQueryValue,
  type RouteLocationRaw,
} from 'vue-router';
import ErroCarregamento from '@/componentes/ErroCarregamento.vue';
import IndicadorCarregamento from '@/componentes/IndicadorCarregamento.vue';
import PaginacaoLista from '@/componentes/PaginacaoLista.vue';
import SeloStatus from '@/componentes/SeloStatus.vue';
import { formatarDataHora } from '@/servicos/datas';
import { formatarReais } from '@/servicos/dinheiro';
import { listarDoacoes } from '@/servicos/doacoes';
import { usarRecurso } from '@/servicos/recurso';
import { ROTULOS_STATUS } from '@/servicos/status-doacao';
import { STATUS_DOACAO, type StatusDoacao } from '@/tipos/doacao';

const POR_PAGINA = 10;
const PAGINA_MAXIMA = 1_000_000;
const NUMERO_POSITIVO = /^[1-9][0-9]{0,6}$/;

const rota = useRoute();
const roteador = useRouter();

type ValorQuery = LocationQueryValue | LocationQueryValue[] | undefined;

function lerStatus(valor: ValorQuery): StatusDoacao | undefined {
  return STATUS_DOACAO.find((status) => status === valor);
}

function lerPagina(valor: ValorQuery): number {
  if (typeof valor !== 'string' || !NUMERO_POSITIVO.test(valor)) {
    return 1;
  }

  const numero = Number(valor);
  return numero <= PAGINA_MAXIMA ? numero : 1;
}

const status = computed(() => lerStatus(rota.query.status));
const paginaAtual = computed(() => lerPagina(rota.query.pagina));

const {
  dados: resultado,
  carregando,
  erro,
  carregar,
} = usarRecurso((sinal) =>
  listarDoacoes(
    { status: status.value, pagina: paginaAtual.value, limite: POR_PAGINA },
    sinal,
  ),
);

const totalPaginas = computed(() =>
  resultado.value
    ? Math.max(1, Math.ceil(resultado.value.total / resultado.value.limite))
    : 1,
);

watch(
  [status, paginaAtual],
  () => {
    if (rota.name === 'doacoes') {
      void carregar();
    }
  },
  { immediate: true },
);

function criarLink(numero: number): RouteLocationRaw {
  const query: Record<string, string> = {};

  if (status.value) {
    query.status = status.value;
  }

  if (numero > 1) {
    query.pagina = String(numero);
  }

  return { name: 'doacoes', query };
}

async function mudarFiltro(evento: Event): Promise<void> {
  const escolhido = lerStatus((evento.target as HTMLSelectElement).value);
  await roteador.push({
    name: 'doacoes',
    query: escolhido ? { status: escolhido } : {},
  });
}
</script>
