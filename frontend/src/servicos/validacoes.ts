import isEmail from 'validator/es/lib/isEmail';
import isLength from 'validator/es/lib/isLength';
import type { DadosCadastro, DadosLogin } from '@/tipos/autenticacao';
import type { CamposDoacao } from '@/tipos/doacao';
import type { ErrosCampos } from '@/tipos/formulario';
import { converterValor } from './dinheiro';

const UNICODE_MALFORMADO = /\p{Surrogate}/gu;
const CARACTERE_SUBSTITUTO = '�';
const NOME_VALIDO = /^\P{Control}{2,120}$/u;
const MAXIMO_EMAIL = 254;
const MINIMO_SENHA = 8;
const MAXIMO_BYTES_SENHA = 72;
export const MAXIMO_MENSAGEM = 280;
const MENSAGEM_VALIDA = /^[\P{Control}\n\r\t]*$/u;

export function validarLogin({
  email,
  senha,
}: DadosLogin): ErrosCampos<keyof DadosLogin> {
  return {
    email: validarEmail(email),
    senha: senha === '' ? 'Informe a senha.' : undefined,
  };
}

export function validarCadastro({
  nome,
  email,
  senha,
}: DadosCadastro): ErrosCampos<keyof DadosCadastro> {
  return {
    nome: validarNome(nome),
    email: validarEmail(email),
    senha: validarNovaSenha(senha),
  };
}

export function contarCaracteres(texto: string): number {
  return Array.from(normalizarTexto(texto)).length;
}

export function validarDoacao({
  valor,
  mensagem,
}: CamposDoacao): ErrosCampos<keyof CamposDoacao> {
  const conversao = converterValor(valor);

  return {
    valor: 'erro' in conversao ? conversao.erro : undefined,
    mensagem: validarMensagem(mensagem),
  };
}

function validarMensagem(mensagem: string): string | undefined {
  const texto = normalizarTexto(mensagem);

  if (Array.from(texto).length > MAXIMO_MENSAGEM) {
    return `A mensagem deve ter até ${MAXIMO_MENSAGEM} caracteres.`;
  }

  return MENSAGEM_VALIDA.test(texto)
    ? undefined
    : 'A mensagem tem caracteres que não são aceitos.';
}

function validarNome(nome: string): string | undefined {
  return NOME_VALIDO.test(normalizarTexto(nome))
    ? undefined
    : 'O nome deve ter de 2 a 120 caracteres válidos.';
}

function validarEmail(email: string): string | undefined {
  const emailNormalizado = normalizarTexto(email).toLowerCase();

  if (!isLength(emailNormalizado, { max: MAXIMO_EMAIL })) {
    return 'O e-mail deve ter até 254 caracteres.';
  }

  return isEmail(emailNormalizado) ? undefined : 'Informe um e-mail válido.';
}

function validarNovaSenha(senha: string): string | undefined {
  if (!isLength(senha, { min: MINIMO_SENHA })) {
    return 'A senha deve ter pelo menos 8 caracteres.';
  }

  return new TextEncoder().encode(senha).length > MAXIMO_BYTES_SENHA
    ? 'A senha deve ter no máximo 72 bytes (acentos e emojis ocupam mais de 1 byte).'
    : undefined;
}

function normalizarTexto(texto: string): string {
  return texto.replace(UNICODE_MALFORMADO, CARACTERE_SUBSTITUTO).trim();
}
