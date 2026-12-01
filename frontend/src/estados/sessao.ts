import { defineStore } from 'pinia';
import { ref } from 'vue';
import {
  buscarPerfil,
  enviarCadastro,
  enviarLogin,
} from '@/servicos/autenticacao';
import { converterErro } from '@/servicos/erros';
import { apagarToken, lerToken, salvarToken } from '@/servicos/token';
import type {
  DadosCadastro,
  DadosLogin,
  RespostaAutenticacao,
  Usuario,
} from '@/tipos/autenticacao';

export const usarSessao = defineStore('sessao', () => {
  const usuario = ref<Usuario | null>(null);
  const verificando = ref(false);
  const erroVerificacao = ref('');
  let verificacaoAtual: Promise<void> | null = null;

  async function cadastrar(dados: DadosCadastro): Promise<Usuario> {
    return iniciar(await enviarCadastro(dados));
  }

  async function entrar(dados: DadosLogin): Promise<Usuario> {
    return iniciar(await enviarLogin(dados));
  }

  function encerrar(): void {
    apagarToken();
    usuario.value = null;
    erroVerificacao.value = '';
  }

  function verificar(): Promise<void> {
    verificacaoAtual ??= confirmarToken().finally(() => {
      verificacaoAtual = null;
    });
    return verificacaoAtual;
  }

  function iniciar(resposta: RespostaAutenticacao): Usuario {
    salvarToken(resposta.tokenAcesso);
    usuario.value = resposta.usuario;
    erroVerificacao.value = '';
    return resposta.usuario;
  }

  async function confirmarToken(): Promise<void> {
    const token = lerToken();

    if (!token || usuario.value) {
      return;
    }

    verificando.value = true;

    try {
      const perfil = await buscarPerfil();

      if (lerToken() === token) {
        usuario.value = perfil;
        erroVerificacao.value = '';
      }
    } catch (erro) {
      if (lerToken() === token) {
        erroVerificacao.value = converterErro(erro).mensagem;
      }
    } finally {
      verificando.value = false;
    }
  }

  return {
    usuario,
    verificando,
    erroVerificacao,
    cadastrar,
    entrar,
    encerrar,
    verificar,
  };
});
