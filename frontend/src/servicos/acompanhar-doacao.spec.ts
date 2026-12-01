import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, nextTick, ref } from 'vue';
import {
  SEM_CONEXAO,
  simularApi,
  type RespostaFalsa,
} from '../../test/apoio/api-falsa';
import { chamadas, criarDeferido, criarDoacao } from '../../test/apoio/doacoes';
import {
  FALHAS_PARA_PAUSAR,
  INTERVALO_MS,
  usarAcompanhamentoDoacao,
} from './acompanhar-doacao';
import { cancelarDoacao } from './doacoes';

const PENDENTE = criarDoacao({ status: 'PENDENTE' });
const APROVADA = criarDoacao({ status: 'APROVADO' });
const CANCELADA = criarDoacao({ status: 'CANCELADO' });

function definirVisibilidade(estado: 'visible' | 'hidden'): void {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => estado,
  });
  document.dispatchEvent(new Event('visibilitychange'));
}

async function avancar(ms: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
  await flushPromises();
}

function montar(idInicial = 'a') {
  const id = ref(idInicial);
  let retorno!: ReturnType<typeof usarAcompanhamentoDoacao>;
  const componente = mount(
    defineComponent({
      setup() {
        retorno = usarAcompanhamentoDoacao(() => id.value);
        return () => null;
      },
    }),
  );
  return { id, componente, acompanhamento: retorno };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  definirVisibilidade('visible');
  vi.useRealTimers();
});

describe('usarAcompanhamentoDoacao', () => {
  it('consulta ao abrir e repete a cada 3 segundos enquanto está pendente', async () => {
    const adaptador = simularApi(() => ({ codigo: 200, corpo: PENDENTE }));
    const { acompanhamento } = montar();
    await avancar(0);

    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(1);
    expect(acompanhamento.doacao.value?.status).toBe('PENDENTE');

    await avancar(INTERVALO_MS - 1);
    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(1);

    await avancar(1);
    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(2);

    await avancar(INTERVALO_MS);
    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(3);
  });

  it('para quando o status deixa de ser pendente e anuncia a mudança uma vez', async () => {
    const respostas = [PENDENTE, PENDENTE, APROVADA];
    const adaptador = simularApi(() => ({
      codigo: 200,
      corpo: respostas.shift() ?? APROVADA,
    }));
    const { acompanhamento } = montar();
    await avancar(0);

    expect(acompanhamento.anuncio.value).toBe('');
    await avancar(INTERVALO_MS);
    expect(acompanhamento.anuncio.value).toBe('');
    await avancar(INTERVALO_MS);

    expect(acompanhamento.doacao.value?.status).toBe('APROVADO');
    expect(acompanhamento.anuncio.value).toBe(
      'Status da doação atualizado: Aprovado.',
    );

    await avancar(INTERVALO_MS * 5);
    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(3);
  });

  it('não consulta de novo se o status já abre diferente de pendente', async () => {
    const adaptador = simularApi(() => ({ codigo: 200, corpo: APROVADA }));
    montar();
    await avancar(INTERVALO_MS * 3);

    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(1);
  });

  it('para ao sair da página', async () => {
    const adaptador = simularApi(() => ({ codigo: 200, corpo: PENDENTE }));
    const { componente } = montar();
    await avancar(0);

    componente.unmount();
    await avancar(INTERVALO_MS * 5);

    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(1);
  });

  it('pausa com a aba oculta e atualiza assim que ela volta', async () => {
    const adaptador = simularApi(() => ({ codigo: 200, corpo: PENDENTE }));
    montar();
    await avancar(0);

    definirVisibilidade('hidden');
    await avancar(INTERVALO_MS * 4);
    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(1);

    definirVisibilidade('visible');
    await avancar(0);
    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(2);

    await avancar(INTERVALO_MS);
    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(3);
  });

  it('não agenda outra consulta se a aba ficou oculta durante uma consulta', async () => {
    const espera = criarDeferido<RespostaFalsa>();
    const adaptador = simularApi(() => espera.promessa);
    montar();
    await avancar(0);

    definirVisibilidade('hidden');
    espera.resolver({ codigo: 200, corpo: PENDENTE });
    await avancar(INTERVALO_MS * 3);

    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(1);
  });

  it('só faz uma consulta por vez', async () => {
    const esperas = [
      criarDeferido<RespostaFalsa>(),
      criarDeferido<RespostaFalsa>(),
    ];
    const adaptador = simularApi(() => {
      const espera = esperas.shift();
      return espera ? espera.promessa : { codigo: 200, corpo: PENDENTE };
    });
    const primeira = esperas[0];
    montar();
    await avancar(INTERVALO_MS * 3);

    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(1);

    primeira?.resolver({ codigo: 200, corpo: PENDENTE });
    await avancar(0);
    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(1);

    await avancar(INTERVALO_MS);
    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(2);
  });

  it('pausa depois de 3 falhas seguidas, mantém os dados e retoma ao tentar de novo', async () => {
    let falhar = false;
    const adaptador = simularApi(() =>
      falhar ? SEM_CONEXAO : { codigo: 200, corpo: PENDENTE },
    );
    const { acompanhamento } = montar();
    await avancar(0);
    falhar = true;

    for (let tentativa = 1; tentativa < FALHAS_PARA_PAUSAR; tentativa += 1) {
      await avancar(INTERVALO_MS);
      expect(acompanhamento.pausada.value).toBe(false);
    }

    await avancar(INTERVALO_MS);
    expect(acompanhamento.pausada.value).toBe(true);
    expect(acompanhamento.doacao.value?.status).toBe('PENDENTE');
    expect(acompanhamento.erro.value).toBeNull();
    expect(acompanhamento.erroAtualizacao.value?.mensagem).toMatch(/conectar/);

    const antes = chamadas(adaptador, 'get', '/pagamentos/a').length;
    await avancar(INTERVALO_MS * 5);
    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(antes);

    falhar = false;
    acompanhamento.tentarNovamente();
    await avancar(0);
    expect(acompanhamento.pausada.value).toBe(false);
    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(antes + 1);

    await avancar(INTERVALO_MS);
    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(antes + 2);
  });

  it('zera a contagem quando uma consulta dá certo no meio das falhas', async () => {
    const respostas: RespostaFalsa[] = [
      { codigo: 200, corpo: PENDENTE },
      SEM_CONEXAO,
      SEM_CONEXAO,
      { codigo: 200, corpo: PENDENTE },
      SEM_CONEXAO,
      SEM_CONEXAO,
    ];
    simularApi(() => respostas.shift() ?? { codigo: 200, corpo: PENDENTE });
    const { acompanhamento } = montar();
    await avancar(0);

    for (let tentativa = 0; tentativa < 5; tentativa += 1) {
      await avancar(INTERVALO_MS);
    }

    expect(acompanhamento.pausada.value).toBe(false);
  });

  it('mostra o erro, sem pausar, quando a primeira consulta falha', async () => {
    const adaptador = simularApi(() => SEM_CONEXAO);
    const { acompanhamento } = montar();
    await avancar(INTERVALO_MS * 3);

    expect(acompanhamento.erro.value?.mensagem).toMatch(/conectar/);
    expect(acompanhamento.carregando.value).toBe(false);
    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(1);
  });

  it('ignora a resposta antiga quando a pessoa abre outra doação', async () => {
    const antiga = criarDeferido<RespostaFalsa>();
    const doacaoB = criarDoacao({ id: 'b', status: 'APROVADO' });
    simularApi((requisicao) =>
      requisicao.url?.endsWith('/a')
        ? antiga.promessa
        : { codigo: 200, corpo: doacaoB },
    );
    const { id, acompanhamento } = montar('a');
    await avancar(0);

    id.value = 'b';
    await nextTick();
    await avancar(0);
    expect(acompanhamento.doacao.value?.id).toBe('b');

    antiga.resolver({ codigo: 200, corpo: criarDoacao({ id: 'a' }) });
    await avancar(0);

    expect(acompanhamento.doacao.value?.id).toBe('b');
    expect(acompanhamento.doacao.value?.status).toBe('APROVADO');
  });

  it('uma consulta iniciada antes da ação não traz de volta o status antigo', async () => {
    const consultaAntiga = criarDeferido<RespostaFalsa>();
    let consultas = 0;
    const adaptador = simularApi((requisicao) => {
      if (requisicao.method === 'post') {
        return { codigo: 200, corpo: CANCELADA };
      }

      consultas += 1;
      return consultas === 2
        ? consultaAntiga.promessa
        : { codigo: 200, corpo: PENDENTE };
    });
    const { acompanhamento } = montar();
    await avancar(0);
    await avancar(INTERVALO_MS);
    expect(consultas).toBe(2);

    const resultado = await acompanhamento.executar(cancelarDoacao);
    await avancar(0);
    expect(resultado).toEqual({ ok: true });
    expect(acompanhamento.doacao.value?.status).toBe('CANCELADO');

    consultaAntiga.resolver({ codigo: 200, corpo: PENDENTE });
    await avancar(0);

    expect(acompanhamento.doacao.value?.status).toBe('CANCELADO');
    expect(acompanhamento.executando.value).toBe(false);

    await avancar(INTERVALO_MS * 3);
    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(2);
  });

  it('não consulta enquanto uma ação está em andamento', async () => {
    const acao = criarDeferido<RespostaFalsa>();
    const adaptador = simularApi((requisicao) =>
      requisicao.method === 'post'
        ? acao.promessa
        : { codigo: 200, corpo: PENDENTE },
    );
    const { acompanhamento } = montar();
    await avancar(0);

    const execucao = acompanhamento.executar(cancelarDoacao);
    await avancar(INTERVALO_MS * 3);
    expect(acompanhamento.executando.value).toBe(true);
    expect(chamadas(adaptador, 'get', '/pagamentos/a')).toHaveLength(1);

    acao.resolver({ codigo: 200, corpo: CANCELADA });
    await execucao;
    expect(acompanhamento.executando.value).toBe(false);
  });

  it('avisa que houve conflito quando a API responde 409', async () => {
    simularApi((requisicao) =>
      requisicao.method === 'post'
        ? { codigo: 409, corpo: { mensagem: 'Conflito.' } }
        : { codigo: 200, corpo: PENDENTE },
    );
    const { acompanhamento } = montar();
    await avancar(0);

    const resultado = await acompanhamento.executar(cancelarDoacao);

    expect(resultado).toMatchObject({ ok: false, conflito: true });
  });
});
