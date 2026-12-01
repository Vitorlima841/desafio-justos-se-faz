import { randomUUID } from 'node:crypto';
import { config as carregarEnv } from 'dotenv';
import { validarVariaveisAmbiente } from '../config/variaveis-ambiente.js';
import { JuntosSeFazGateway } from './juntos-se-faz-gateway.js';

carregarEnv({ path: ['.env', '../.env'], quiet: true });

try {
  const variaveis = validarVariaveisAmbiente(process.env);
  const gateway = new JuntosSeFazGateway({
    urlBase: variaveis.JUNTOSEFAZ_BASE_URL,
    token: variaveis.JUNTOSEFAZ_TOKEN,
    tempoLimiteMs: variaveis.JUNTOSEFAZ_TIMEOUT_MS,
  });
  const pagamento = await gateway.criarPagamento({
    referencia: `teste-${randomUUID()}`,
    valor: '1.00',
  });

  console.log(`ID: ${pagamento.idPagamentoProvedor}`);
  console.log(`Status: ${pagamento.status}`);
  console.log(`Código PIX recebido: ${pagamento.codigoPix ? 'sim' : 'não'}`);
} catch (erro) {
  console.error(erro instanceof Error ? erro.message : 'Falha desconhecida.');
  process.exitCode = 1;
}
