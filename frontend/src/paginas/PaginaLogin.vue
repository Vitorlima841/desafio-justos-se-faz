<template>
  <CartaoAcesso titulo="Entrar" subtitulo="Acesse sua conta para continuar.">
    <form
      ref="formulario"
      class="flex flex-col gap-medio"
      novalidate
      @submit.prevent="aoEnviar"
    >
      <MensagemErro :mensagem="erroEnvio?.mensagem" />
      <CampoTexto
        v-model="dados.email"
        rotulo="E-mail"
        type="email"
        name="email"
        autocomplete="email"
        required
        :erro="erros.email"
      />
      <CampoTexto
        v-model="dados.senha"
        rotulo="Senha"
        type="password"
        name="senha"
        autocomplete="current-password"
        required
        :erro="erros.senha"
      />
      <BotaoAcao
        type="submit"
        :carregando="enviando"
        texto-carregando="Entrando…"
      >
        Entrar
      </BotaoAcao>
    </form>
    <p>
      Ainda não tem conta?
      <RouterLink
        :to="{ name: 'cadastro', query: rota.query }"
        class="rounded-campo font-bold text-primaria underline"
      >
        Cadastre-se
      </RouterLink>
    </p>
  </CartaoAcesso>
</template>

<script setup lang="ts">
import { reactive, useTemplateRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BotaoAcao from '@/componentes/BotaoAcao.vue';
import CampoTexto from '@/componentes/CampoTexto.vue';
import CartaoAcesso from '@/componentes/CartaoAcesso.vue';
import MensagemErro from '@/componentes/MensagemErro.vue';
import { usarAvisos } from '@/estados/avisos';
import { usarSessao } from '@/estados/sessao';
import { obterCaminhoInterno } from '@/servicos/caminho-interno';
import { usarFormulario } from '@/servicos/formulario';
import { validarLogin } from '@/servicos/validacoes';
import type { DadosLogin } from '@/tipos/autenticacao';

const sessao = usarSessao();
const avisos = usarAvisos();
const rota = useRoute();
const roteador = useRouter();

const dados = reactive<DadosLogin>({ email: '', senha: '' });

const { erros, erroEnvio, enviando, aoEnviar } = usarFormulario({
  elemento: useTemplateRef<HTMLFormElement>('formulario'),
  validar: () => validarLogin(dados),
  enviar: async () => {
    const { nome } = await sessao.entrar(dados);
    avisos.mostrarSucesso(`Boas-vindas, ${nome}!`);
    await roteador.replace(obterCaminhoInterno(rota.query.voltar));
  },
});
</script>
