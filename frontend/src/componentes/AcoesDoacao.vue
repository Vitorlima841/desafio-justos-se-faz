<template>
  <section
    v-if="podeCancelar || podeEstornar"
    aria-labelledby="titulo-acoes"
    class="flex flex-col gap-medio"
  >
    <h2 id="titulo-acoes" class="text-xl font-extrabold text-primaria-forte">
      Ações
    </h2>
    <div class="flex flex-wrap gap-pequeno">
      <BotaoAcao
        v-if="podeCancelar"
        variante="secundaria"
        :desabilitado="executando"
        @click="confirmando = 'cancelar'"
      >
        Cancelar doação
      </BotaoAcao>
      <BotaoAcao
        v-if="podeEstornar"
        variante="secundaria"
        :desabilitado="executando"
        @click="confirmando = 'estornar'"
      >
        Estornar doação
      </BotaoAcao>
    </div>
  </section>

  <section
    v-if="podeCancelar"
    aria-labelledby="titulo-simulacao"
    data-simulacao
    class="flex flex-col gap-medio rounded-cartao border-2 border-dashed border-borda bg-superficie p-grande"
  >
    <h2
      id="titulo-simulacao"
      class="text-xl font-extrabold text-primaria-forte"
    >
      Ambiente de testes: simular o pagamento
    </h2>
    <p class="text-texto-suave">
      Como o PIX de teste não pode ser pago, use estes botões para simular o que
      aconteceria depois. Esta área existe só em ambiente de testes.
    </p>
    <div class="flex flex-wrap gap-pequeno">
      <BotaoAcao
        v-for="opcao in OPCOES_SIMULACAO"
        :key="opcao.resultado"
        variante="secundaria"
        :desabilitado="executando"
        @click="$emit('simular', opcao.resultado)"
      >
        {{ opcao.texto }}
      </BotaoAcao>
    </div>
  </section>

  <JanelaConfirmacao
    v-if="confirmando"
    :titulo="TEXTOS[confirmando].titulo"
    :texto="TEXTOS[confirmando].texto"
    :texto-confirmar="TEXTOS[confirmando].confirmar"
    :enviando="executando"
    @cancelar="confirmando = null"
    @confirmar="$emit('confirmar', confirmando)"
  />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type {
  AcaoConfirmada,
  ResultadoSimulacao,
  StatusDoacao,
} from '@/tipos/doacao';
import BotaoAcao from './BotaoAcao.vue';
import JanelaConfirmacao from './JanelaConfirmacao.vue';

const OPCOES_SIMULACAO: { resultado: ResultadoSimulacao; texto: string }[] = [
  { resultado: 'APROVADO', texto: 'Simular aprovação' },
  { resultado: 'RECUSADO', texto: 'Simular recusa' },
  { resultado: 'EXPIRADO', texto: 'Simular expiração' },
];

const TEXTOS: Record<
  AcaoConfirmada,
  { titulo: string; texto: string; confirmar: string }
> = {
  cancelar: {
    titulo: 'Cancelar esta doação?',
    texto: 'O pagamento deixará de aguardar o PIX. Isso não pode ser desfeito.',
    confirmar: 'Sim, cancelar doação',
  },
  estornar: {
    titulo: 'Estornar esta doação?',
    texto:
      'O valor será devolvido e a doação deixará de contar na campanha. Isso não pode ser desfeito.',
    confirmar: 'Sim, estornar doação',
  },
};

const { status, executando } = defineProps<{
  status: StatusDoacao;
  executando: boolean;
}>();
defineEmits<{
  confirmar: [acao: AcaoConfirmada];
  simular: [resultado: ResultadoSimulacao];
}>();

const confirmando = ref<AcaoConfirmada | null>(null);
const podeCancelar = computed(() => status === 'PENDENTE');
const podeEstornar = computed(() => status === 'APROVADO');

watch(
  () => executando,
  (agora, antes) => {
    if (antes && !agora) {
      confirmando.value = null;
    }
  },
);

watch(
  () => status,
  () => {
    confirmando.value = null;
  },
);
</script>
