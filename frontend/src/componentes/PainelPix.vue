<template>
  <section
    aria-labelledby="titulo-pix"
    class="flex flex-col gap-medio rounded-cartao border border-borda-suave bg-superficie p-grande"
  >
    <h2 id="titulo-pix" class="text-xl font-extrabold text-primaria-forte">
      Pagamento por PIX
    </h2>

    <div
      v-if="codigo"
      class="grid gap-grande sm:grid-cols-[auto_1fr] sm:items-start"
    >
      <div class="flex justify-center">
        <img
          v-if="imagem"
          :src="imagem"
          alt="QR Code do PIX desta doação"
          width="240"
          height="240"
          class="size-60 rounded-campo border border-borda-suave"
        />
        <p
          v-else-if="falhaQr"
          data-falha-qr
          class="max-w-60 rounded-campo border border-borda-suave p-medio text-sm text-texto-suave"
        >
          Não foi possível gerar o QR Code. Use o código ao lado.
        </p>
        <p v-else class="text-sm text-texto-suave">Gerando o QR Code…</p>
      </div>

      <div class="flex flex-col gap-pequeno">
        <label :for="idCodigo" class="font-bold">
          Código PIX (copia e cola)
        </label>
        <textarea
          :id="idCodigo"
          ref="campo"
          :value="codigo"
          readonly
          rows="4"
          class="w-full rounded-campo border border-borda bg-fundo p-pequeno font-mono text-sm"
          @focus="selecionar"
        />
        <div class="flex flex-wrap items-center gap-medio">
          <BotaoAcao @click="copiar">Copiar código PIX</BotaoAcao>
          <p
            role="status"
            data-resultado-copia
            :class="falhaCopia ? 'text-erro' : 'text-sucesso'"
            class="text-sm font-bold empty:hidden"
          >
            {{ mensagemCopia }}
          </p>
        </div>
      </div>
    </div>

    <p v-else class="text-texto-suave" data-sem-pix>
      Esta doação ainda não tem um código PIX, então não há QR Code para
      mostrar. Aguarde alguns instantes ou cancele a doação e tente de novo.
    </p>
  </section>
</template>

<script setup lang="ts">
import { ref, useId, useTemplateRef, watch } from 'vue';
import { gerarQrCode } from '@/servicos/qr-code';
import BotaoAcao from './BotaoAcao.vue';

const { codigo } = defineProps<{ codigo: string | null }>();

const idCodigo = useId();
const campo = useTemplateRef('campo');
const imagem = ref<string | null>(null);
const falhaQr = ref(false);
const mensagemCopia = ref('');
const falhaCopia = ref(false);

watch(
  () => codigo,
  async (texto, _anterior, aoLimpar) => {
    let valido = true;
    aoLimpar(() => {
      valido = false;
    });
    imagem.value = null;
    falhaQr.value = false;
    mensagemCopia.value = '';

    if (!texto) {
      return;
    }

    try {
      const url = await gerarQrCode(texto);

      if (valido) {
        imagem.value = url;
      }
    } catch {
      if (valido) {
        falhaQr.value = true;
      }
    }
  },
  { immediate: true },
);

function selecionar(): void {
  campo.value?.select();
}

async function copiar(): Promise<void> {
  try {
    await navigator.clipboard.writeText(codigo ?? '');
    falhaCopia.value = false;
    mensagemCopia.value = 'Código PIX copiado.';
  } catch {
    falhaCopia.value = true;
    mensagemCopia.value =
      'Não foi possível copiar automaticamente. O código foi selecionado: copie com Ctrl+C.';
    campo.value?.focus();
    campo.value?.select();
  }
}
</script>
