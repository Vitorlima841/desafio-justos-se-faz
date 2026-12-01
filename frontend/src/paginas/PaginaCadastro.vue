<template>
  <CartaoAcesso
    titulo="Criar conta"
    subtitulo="Cadastre-se para doar e acompanhar suas doações."
  >
    <form
      ref="formulario"
      class="flex flex-col gap-medio"
      novalidate
      @submit.prevent="aoEnviar"
    >
      <MensagemErro :mensagem="erroGeral" />
      <CampoTexto
        v-model="dados.nome"
        rotulo="Nome"
        type="text"
        name="nome"
        autocomplete="name"
        required
        :erro="erros.nome"
      />
      <CampoTexto
        v-model="dados.email"
        rotulo="E-mail"
        type="email"
        name="email"
        autocomplete="email"
        required
        :erro="erroEmail"
      />
      <CampoTexto
        v-model="dados.senha"
        rotulo="Senha"
        type="password"
        name="senha"
        autocomplete="new-password"
        required
        dica="Use pelo menos 8 caracteres."
        :erro="erros.senha"
      />
      <BotaoAcao
        type="submit"
        :carregando="enviando"
        texto-carregando="Criando conta…"
      >
        Criar conta
      </BotaoAcao>
    </form>
    <p>
      Já tem conta?
      <RouterLink
        :to="{ name: 'login', query: rota.query }"
        class="rounded-campo font-bold text-primaria underline"
      >
        Entre
      </RouterLink>
    </p>
  </CartaoAcesso>
</template>

<script setup lang="ts">
import { computed, reactive, useTemplateRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BotaoAcao from '@/componentes/BotaoAcao.vue';
import CampoTexto from '@/componentes/CampoTexto.vue';
import CartaoAcesso from '@/componentes/CartaoAcesso.vue';
import MensagemErro from '@/componentes/MensagemErro.vue';
import { usarAvisos } from '@/estados/avisos';
import { usarSessao } from '@/estados/sessao';
import { obterCaminhoInterno } from '@/servicos/caminho-interno';
import { usarFormulario } from '@/servicos/formulario';
import { validarCadastro } from '@/servicos/validacoes';
import type { DadosCadastro } from '@/tipos/autenticacao';

const CODIGO_EMAIL_REPETIDO = 409;

const sessao = usarSessao();
const avisos = usarAvisos();
const rota = useRoute();
const roteador = useRouter();

const dados = reactive<DadosCadastro>({ nome: '', email: '', senha: '' });

const { erros, erroEnvio, enviando, aoEnviar } = usarFormulario({
  elemento: useTemplateRef<HTMLFormElement>('formulario'),
  validar: () => validarCadastro(dados),
  enviar: async () => {
    const { nome } = await sessao.cadastrar(dados);
    avisos.mostrarSucesso(`Conta criada. Boas-vindas, ${nome}!`);
    await roteador.replace(obterCaminhoInterno(rota.query.voltar));
  },
});

const emailRepetido = computed(
  () => erroEnvio.value?.codigo === CODIGO_EMAIL_REPETIDO,
);
const erroEmail = computed(
  () =>
    erros.value.email ??
    (emailRepetido.value ? erroEnvio.value?.mensagem : undefined),
);
const erroGeral = computed(() =>
  emailRepetido.value ? undefined : erroEnvio.value?.mensagem,
);
</script>
