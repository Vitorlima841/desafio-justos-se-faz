import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { config as carregarEnv } from 'dotenv';
import { validarVariaveisAmbiente } from '../config/variaveis-ambiente.js';
import {
  CABECALHO_ASSINATURA,
  CABECALHO_TIMESTAMP,
  calcularAssinatura,
  obterTimestampAtual,
} from './assinatura-webhook.js';

const TEMPO_LIMITE_MS = 10_000;
const MENSAGEM_USO =
  'Use: npm run webhook:simular -- --pagamento ID_NO_GATEWAY --status approved [--evento ID]';

carregarEnv({ path: ['.env', '../.env'], quiet: true });

try {
  const argumentos = lerArgumentos();
  const { PORT, WEBHOOK_SECRET } = validarVariaveisAmbiente(process.env);
  const { evento: idEvento, pagamento: idPagamento, status } = argumentos;

  if (!idEvento || !idPagamento || !status) {
    throw new Error(MENSAGEM_USO);
  }

  console.log(`Evento: ${idEvento}`);
  const resposta = await enviar(
    `http://127.0.0.1:${PORT}/api/webhooks/juntos-se-faz`,
    JSON.stringify({ idEvento, idPagamento, status }),
    WEBHOOK_SECRET,
  );

  console.log(`HTTP: ${resposta.codigoHttp}`);
  console.log(`Resposta: ${resposta.texto}`);

  if (!resposta.aceita) {
    process.exitCode = 1;
  }
} catch (erro) {
  console.error(erro instanceof Error ? erro.message : 'Falha desconhecida.');
  process.exitCode = 1;
}

function lerArgumentos() {
  try {
    return parseArgs({
      options: {
        pagamento: { type: 'string' },
        status: { type: 'string' },
        evento: { type: 'string', default: `evt_${randomUUID()}` },
      },
    }).values;
  } catch {
    throw new Error(MENSAGEM_USO);
  }
}

async function enviar(url: string, corpo: string, segredo: string) {
  const timestamp = String(obterTimestampAtual());

  try {
    const resposta = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [CABECALHO_TIMESTAMP]: timestamp,
        [CABECALHO_ASSINATURA]: calcularAssinatura(segredo, timestamp, corpo),
      },
      body: corpo,
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    });

    return {
      codigoHttp: resposta.status,
      aceita: resposta.ok,
      texto: await resposta.text(),
    };
  } catch {
    throw new Error(
      `A API não respondeu em ${url}. Confira se ela está rodando nessa porta.`,
    );
  }
}
