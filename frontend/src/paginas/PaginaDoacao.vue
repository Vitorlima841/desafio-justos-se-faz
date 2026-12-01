<template>
  <IndicadorCarregamento v-if="carregando" texto="Carregando doação…" />

  <section
    v-else-if="erro?.codigo === STATUS_NAO_ENCONTRADA"
    class="flex flex-col items-start gap-medio"
  >
    <h1 class="text-3xl font-extrabold text-primaria-forte">
      Doação não encontrada
    </h1>
    <p class="text-texto-suave">Ela não existe ou não pertence à sua conta.</p>
    <RouterLink
      :to="{ name: 'doacoes' }"
      class="rounded-campo font-bold text-primaria underline"
    >
      Ver minhas doações
    </RouterLink>
  </section>

  <ErroCarregamento
    v-else-if="erro"
    :mensagem="erro.mensagem"
    @tentar="tentarNovamente"
  />

  <div v-else-if="doacao" class="flex flex-col gap-grande">
    <header class="flex flex-col items-start gap-pequeno">
      <RouterLink
        :to="{ name: 'doacoes' }"
        class="rounded-campo font-bold text-primaria underline"
      >
        Minhas doações
      </RouterLink>
      <h1 class="text-3xl font-extrabold text-primaria-forte">
        Doação para {{ doacao.campanha.titulo }}
      </h1>
    </header>

    <p role="status" data-anuncio class="sr-only">{{ anuncio }}</p>

    <p
      data-aviso-testes
      class="rounded-campo border border-borda bg-superficie p-medio font-bold"
    >
      Ambiente de testes: este PIX não pode ser pago.
    </p>

    <section
      aria-labelledby="titulo-status"
      class="flex flex-col items-start gap-pequeno rounded-cartao border border-borda-suave bg-superficie p-grande"
    >
      <h2 id="titulo-status" class="text-xl font-extrabold text-primaria-forte">
        Status
      </h2>
      <div
        ref="regiaoStatus"
        tabindex="-1"
        class="flex flex-col items-start gap-pequeno outline-none"
      >
        <SeloStatus :status="doacao.status" />
        <p>{{ EXPLICACOES_STATUS[doacao.status] }}</p>
        <p
          v-if="doacao.status === 'FALHOU'"
          data-motivo-falha
          class="font-bold text-erro"
        >
          Motivo: {{ doacao.motivoFalha ?? 'o motivo não foi informado.' }}
        </p>
        <p
          v-if="doacao.status === 'PENDENTE' && !pausada"
          class="text-sm text-texto-suave"
        >
          Esta página consulta o status a cada 3 segundos.
        </p>
      </div>

      <div
        v-if="pausada"
        role="alert"
        data-atualizacao-pausada
        class="flex flex-col items-start gap-pequeno rounded-campo border border-erro bg-erro-suave p-medio"
      >
        <p class="font-bold text-erro">
          Não foi possível atualizar o status. As informações abaixo podem estar
          desatualizadas.
          <span v-if="erroAtualizacao">{{ erroAtualizacao.mensagem }}</span>
        </p>
        <BotaoAcao @click="tentarNovamente">Tentar novamente</BotaoAcao>
      </div>
    </section>

    <dl
      class="grid gap-medio rounded-cartao border border-borda-suave bg-superficie p-grande sm:grid-cols-2"
    >
      <div>
        <dt class="text-sm text-texto-suave">Campanha</dt>
        <dd class="font-bold">
          <RouterLink
            :to="{ name: 'campanha', params: { slug: doacao.campanha.slug } }"
            class="rounded-campo text-primaria underline"
          >
            {{ doacao.campanha.titulo }}
          </RouterLink>
        </dd>
      </div>
      <div>
        <dt class="text-sm text-texto-suave">Valor</dt>
        <dd class="font-bold">{{ formatarReais(doacao.valor) }}</dd>
      </div>
      <div>
        <dt class="text-sm text-texto-suave">Data</dt>
        <dd class="font-bold">{{ formatarDataHora(doacao.criadoEm) }}</dd>
      </div>
      <div>
        <dt class="text-sm text-texto-suave">Mensagem</dt>
        <dd class="whitespace-pre-line font-bold">
          {{ doacao.mensagem ?? 'Sem mensagem.' }}
        </dd>
      </div>
    </dl>

    <PainelPix v-if="doacao.status === 'PENDENTE'" :codigo="doacao.codigoPix" />

    <MensagemErro :mensagem="mensagemAcao" />

    <AcoesDoacao
      :status="doacao.status"
      :executando="executando"
      @confirmar="confirmar"
      @simular="simular"
    />

    <HistoricoStatus :eventos="doacao.eventos" />
  </div>
</template>

<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue';
import { useRoute } from 'vue-router';
import AcoesDoacao from '@/componentes/AcoesDoacao.vue';
import BotaoAcao from '@/componentes/BotaoAcao.vue';
import ErroCarregamento from '@/componentes/ErroCarregamento.vue';
import HistoricoStatus from '@/componentes/HistoricoStatus.vue';
import IndicadorCarregamento from '@/componentes/IndicadorCarregamento.vue';
import MensagemErro from '@/componentes/MensagemErro.vue';
import PainelPix from '@/componentes/PainelPix.vue';
import SeloStatus from '@/componentes/SeloStatus.vue';
import { usarAvisos } from '@/estados/avisos';
import { usarAcompanhamentoDoacao } from '@/servicos/acompanhar-doacao';
import { formatarDataHora } from '@/servicos/datas';
import { formatarReais } from '@/servicos/dinheiro';
import {
  cancelarDoacao,
  estornarDoacao,
  simularDoacao,
} from '@/servicos/doacoes';
import { EXPLICACOES_STATUS } from '@/servicos/status-doacao';
import type {
  AcaoConfirmada,
  DoacaoDetalhada,
  ResultadoSimulacao,
} from '@/tipos/doacao';

const STATUS_NAO_ENCONTRADA = 404;
const STATUS_SIMULACAO_DESLIGADA = 403;
const MENSAGEM_CONFLITO =
  'O status da doação mudou enquanto você agia. Atualizamos a página com a situação atual.';
const MENSAGEM_SIMULACAO_DESLIGADA =
  'A simulação de pagamentos está desligada nesta API, então não é possível usar esta área.';

const rota = useRoute();
const avisos = usarAvisos();
const regiaoStatus = useTemplateRef('regiaoStatus');
const mensagemAcao = ref('');

const {
  doacao,
  carregando,
  erro,
  erroAtualizacao,
  pausada,
  executando,
  anuncio,
  tentarNovamente,
  executar,
  atualizarAgora,
} = usarAcompanhamentoDoacao(() => String(rota.params.id));

const TEXTOS_SUCESSO: Record<AcaoConfirmada, string> = {
  cancelar: 'Doação cancelada.',
  estornar: 'Doação estornada.',
};

async function executarAcao(
  acao: (id: string) => Promise<DoacaoDetalhada>,
  textoSucesso: string,
): Promise<void> {
  mensagemAcao.value = '';
  const resultado = await executar(acao);

  if (resultado.ok) {
    avisos.mostrarSucesso(textoSucesso);
  } else if (resultado.conflito) {
    mensagemAcao.value = MENSAGEM_CONFLITO;
    await atualizarAgora();
  } else if (resultado.erro.codigo === STATUS_SIMULACAO_DESLIGADA) {
    mensagemAcao.value = MENSAGEM_SIMULACAO_DESLIGADA;
  } else {
    mensagemAcao.value = resultado.erro.mensagem;
  }

  await nextTick();

  if (!document.activeElement || document.activeElement === document.body) {
    regiaoStatus.value?.focus();
  }
}

function confirmar(acao: AcaoConfirmada): Promise<void> {
  return executarAcao(
    acao === 'cancelar' ? cancelarDoacao : estornarDoacao,
    TEXTOS_SUCESSO[acao],
  );
}

function simular(resultado: ResultadoSimulacao): Promise<void> {
  return executarAcao(
    (id) => simularDoacao(id, resultado),
    'Resultado simulado.',
  );
}
</script>
