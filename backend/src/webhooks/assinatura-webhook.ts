import { createHmac, timingSafeEqual } from 'node:crypto';

export const CABECALHO_TIMESTAMP = 'x-webhook-timestamp';
export const CABECALHO_ASSINATURA = 'x-webhook-assinatura';

const DIFERENCA_MAXIMA_SEGUNDOS = 5 * 60;
const FORMATO_TIMESTAMP = /^\d+$/;
const FORMATO_ASSINATURA = /^[0-9a-f]{64}$/;

export function obterTimestampAtual(): number {
  return Math.floor(Date.now() / 1000);
}

export function calcularAssinatura(
  segredo: string,
  timestamp: string,
  corpoBruto: Buffer | string,
): string {
  return createHmac('sha256', segredo)
    .update(`${timestamp}.`)
    .update(corpoBruto)
    .digest('hex');
}

export function assinaturasSaoIguais(
  recebida: string,
  esperada: string,
): boolean {
  return (
    FORMATO_ASSINATURA.test(recebida) &&
    timingSafeEqual(Buffer.from(recebida, 'hex'), Buffer.from(esperada, 'hex'))
  );
}

export function timestampEstaNoPrazo(timestamp: string): boolean {
  return (
    FORMATO_TIMESTAMP.test(timestamp) &&
    Math.abs(obterTimestampAtual() - Number(timestamp)) <=
      DIFERENCA_MAXIMA_SEGUNDOS
  );
}
