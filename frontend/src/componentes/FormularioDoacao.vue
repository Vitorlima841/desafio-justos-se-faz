<template>
  <section
    class="flex flex-col gap-medio rounded-cartao border border-borda-suave bg-superficie p-grande"
    aria-labelledby="titulo-doacao"
  >
    <h2 id="titulo-doacao" class="text-2xl font-extrabold">Fazer uma doação</h2>

    <IndicadorCarregamento
      v-if="sessao.verificando"
      texto="Confirmando sua sessão…"
    />

    <div v-else-if="ehVisitante" class="flex flex-col items-start gap-medio">
      <p>Para doar, você precisa entrar na sua conta.</p>
      <RouterLink
        :to="{ name: 'login', query: consultaAcesso }"
        class="inline-flex min-h-toque items-center justify-center rounded-campo bg-primaria px-grande py-pequeno font-bold text-superficie hover:bg-primaria-forte"
      >
        Entrar para doar
      </RouterLink>
      <p>
        Ainda não tem conta?
        <RouterLink
          :to="{ name: 'cadastro', query: consultaAcesso }"
          class="rounded-campo font-bold text-primaria underline"
        >
          Cadastre-se
        </RouterLink>
      </p>
    </div>

    <form
      v-else-if="podeDoar"
      ref="formulario"
      class="flex flex-col gap-medio"
      novalidate
      @submit.prevent="aoEnviar"
    >
      <fieldset :disabled="enviando" class="flex flex-col gap-medio">
        <MensagemErro :mensagem="mensagemErro" />

        <div class="flex flex-col gap-pequeno">
          <CampoTexto
            v-model="campos.valor"
            rotulo="Valor da doação"
            name="valor"
            inputmode="decimal"
            autocomplete="off"
            placeholder="Ex.: 39,90"
            required
            dica="Entre R$ 1,00 e R$ 10.000,00."
            :erro="erros.valor"
          />
          <div
            role="group"
            aria-label="Valores sugeridos"
            class="flex flex-wrap gap-pequeno"
          >
            <button
              v-for="valor in VALORES_SUGERIDOS"
              :key="valor"
              type="button"
              :aria-pressed="estaEscolhido(valor)"
              class="min-h-toque rounded-campo border border-borda px-medio font-bold text-primaria-forte hover:bg-primaria-suave aria-pressed:border-primaria aria-pressed:bg-primaria-suave disabled:text-texto-suave"
              @click="escolherValor(valor)"
            >
              R$&nbsp;{{ valor }}
            </button>
          </div>
        </div>

        <AreaTexto
          v-model="campos.mensagem"
          rotulo="Mensagem (opcional)"
          name="mensagem"
          rows="3"
          :contador="contador"
          :erro="erros.mensagem"
        />

        <fieldset class="flex flex-col gap-minimo">
          <legend class="font-bold">Forma de pagamento</legend>
          <label
            class="flex min-h-toque items-center gap-pequeno rounded-campo border border-borda px-medio"
          >
            <input
              type="radio"
              name="forma-pagamento"
              value="pix"
              checked
              aria-describedby="dica-pix"
            />
            PIX
          </label>
          <p id="dica-pix" class="text-sm text-texto-suave">
            Pagamento de teste, sem dinheiro real.
          </p>
        </fieldset>

        <BotaoAcao
          type="submit"
          :carregando="enviando"
          texto-carregando="Enviando…"
        >
          Doar via PIX
        </BotaoAcao>
      </fieldset>
    </form>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, useTemplateRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usarSessao } from '@/estados/sessao';
import { converterValor } from '@/servicos/dinheiro';
import { criarDoacao } from '@/servicos/doacoes';
import { usarFormulario } from '@/servicos/formulario';
import {
  contarCaracteres,
  MAXIMO_MENSAGEM,
  validarDoacao,
} from '@/servicos/validacoes';
import type { Campanha } from '@/tipos/campanha';
import type { CamposDoacao, DadosDoacao } from '@/tipos/doacao';
import AreaTexto from './AreaTexto.vue';
import BotaoAcao from './BotaoAcao.vue';
import CampoTexto from './CampoTexto.vue';
import IndicadorCarregamento from './IndicadorCarregamento.vue';
import MensagemErro from './MensagemErro.vue';

const { campanha } = defineProps<{ campanha: Campanha }>();

const VALORES_SUGERIDOS = ['10', '25', '50', '100'];
const STATUS_RESULTADO_INCERTO = [502, 503, 504];
const MENSAGEM_RESULTADO_INCERTO =
  'Não foi possível confirmar sua doação agora. A tentativa pode aparecer em Minhas doações. Confira lá antes de tentar de novo.';

const sessao = usarSessao();
const rota = useRoute();
const roteador = useRouter();

const campos = reactive<CamposDoacao>({ valor: '', mensagem: '' });

const podeDoar = computed(() => sessao.usuario !== null);
const ehVisitante = computed(
  () => !sessao.usuario && !sessao.verificando && !sessao.erroVerificacao,
);
const consultaAcesso = computed(() => ({ voltar: rota.fullPath }));
const contador = computed(
  () => `${contarCaracteres(campos.mensagem)}/${MAXIMO_MENSAGEM} caracteres`,
);

const { erros, erroEnvio, enviando, aoEnviar } = usarFormulario({
  elemento: useTemplateRef<HTMLFormElement>('formulario'),
  validar: () => validarDoacao(campos),
  enviar: async () => {
    const doacao = await criarDoacao(montarDados());
    await roteador.push({ name: 'doacao', params: { id: doacao.id } });
  },
});

const mensagemErro = computed(() => {
  if (!erroEnvio.value) {
    return undefined;
  }

  return erroEnvio.value.codigo !== null &&
    STATUS_RESULTADO_INCERTO.includes(erroEnvio.value.codigo)
    ? MENSAGEM_RESULTADO_INCERTO
    : erroEnvio.value.mensagem;
});

function montarDados(): DadosDoacao {
  const conversao = converterValor(campos.valor);

  if ('erro' in conversao) {
    throw new Error(conversao.erro);
  }

  const dados: DadosDoacao = {
    campanhaId: campanha.id,
    valor: conversao.valor,
  };
  const mensagem = campos.mensagem.trim();

  if (mensagem !== '') {
    dados.mensagem = mensagem;
  }

  return dados;
}

function escolherValor(valor: string): void {
  campos.valor = `${valor},00`;
}

function estaEscolhido(valor: string): boolean {
  const conversao = converterValor(campos.valor);
  return 'valor' in conversao && conversao.valor === `${valor}.00`;
}
</script>
