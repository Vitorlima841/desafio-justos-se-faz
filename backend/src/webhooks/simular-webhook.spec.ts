import { createHmac } from 'node:crypto';

vi.mock('dotenv', () => ({ config: vi.fn() }));

const SEGREDO = 'segredo-ficticio-do-webhook-que-nao-pode-vazar';
const URL_WEBHOOK = 'http://127.0.0.1:3456/api/webhooks/juntos-se-faz';
const ARGUMENTOS = ['--pagamento', 'payments_1', '--status', 'approved'];
const MENSAGEM_USO =
  'Use: npm run webhook:simular -- --pagamento ID_NO_GATEWAY --status approved [--evento ID]';

describe('webhook:simular', () => {
  const argumentosOriginais = process.argv;
  const fetchSimulado = vi.fn<typeof fetch>();
  const mostrar = vi.fn();
  const mostrarErro = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.resetModules();
    vi.stubGlobal('fetch', fetchSimulado);
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('PORT', '3456');
    vi.stubEnv('DATABASE_URL', 'postgresql://teste:teste@localhost/teste');
    vi.stubEnv('JWT_SECRET', 'segredo-ficticio-com-mais-de-32-caracteres');
    vi.stubEnv('JUNTOSEFAZ_TOKEN', 'token-ficticio');
    vi.stubEnv('WEBHOOK_SECRET', SEGREDO);
    vi.spyOn(console, 'log').mockImplementation(mostrar);
    vi.spyOn(console, 'error').mockImplementation(mostrarErro);
    vi.useFakeTimers({ now: 1_700_000_000_999, toFake: ['Date'] });
  });

  afterEach(() => {
    process.argv = argumentosOriginais;
    process.exitCode = undefined;
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  async function executar(...argumentos: string[]): Promise<void> {
    process.argv = ['node', 'simular-webhook.ts', ...argumentos];
    await import('./simular-webhook.js');
  }

  it('assina e envia o evento para a API local, sem mostrar o segredo', async () => {
    fetchSimulado.mockResolvedValueOnce(
      Response.json({ recebido: true, processado: true }),
    );

    await executar(...ARGUMENTOS, '--evento', 'evt_1');

    expect(fetchSimulado).toHaveBeenCalledOnce();
    const [url, opcoes] = fetchSimulado.mock.calls[0];
    const corpo =
      '{"idEvento":"evt_1","idPagamento":"payments_1","status":"approved"}';
    expect(url).toBe(URL_WEBHOOK);
    expect(opcoes).toMatchObject({
      method: 'POST',
      body: corpo,
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-timestamp': '1700000000',
        'x-webhook-assinatura': createHmac('sha256', SEGREDO)
          .update(`1700000000.${corpo}`)
          .digest('hex'),
      },
    });
    expect(mostrar.mock.calls).toEqual([
      ['Evento: evt_1'],
      ['HTTP: 200'],
      ['Resposta: {"recebido":true,"processado":true}'],
    ]);
    expect(mostrarErro).not.toHaveBeenCalled();
    expect(process.exitCode).toBeUndefined();
  });

  it('gera e mostra um ID de evento quando ele não é informado', async () => {
    fetchSimulado.mockResolvedValueOnce(Response.json({}));

    await executar(...ARGUMENTOS);

    const [, opcoes] = fetchSimulado.mock.calls[0];
    const { idEvento } = JSON.parse(opcoes?.body as string) as {
      idEvento: string;
    };
    expect(idEvento).toMatch(/^evt_[0-9a-f-]{36}$/);
    expect(mostrar).toHaveBeenCalledWith(`Evento: ${idEvento}`);
  });

  it('mostra a resposta e termina com erro quando a API recusa o evento', async () => {
    fetchSimulado.mockResolvedValueOnce(
      Response.json({ mensagem: 'Pagamento não encontrado.' }, { status: 404 }),
    );

    await executar(...ARGUMENTOS);

    expect(mostrar).toHaveBeenCalledWith('HTTP: 404');
    expect(mostrar).toHaveBeenCalledWith(
      'Resposta: {"mensagem":"Pagamento não encontrado."}',
    );
    expect(process.exitCode).toBe(1);
  });

  it('mostra uma mensagem clara quando a API não responde', async () => {
    fetchSimulado.mockRejectedValueOnce(new TypeError('fetch failed'));

    await executar(...ARGUMENTOS);

    expect(mostrarErro.mock.calls).toEqual([
      [
        `A API não respondeu em ${URL_WEBHOOK}. Confira se ela está rodando nessa porta.`,
      ],
    ]);
    expect(process.exitCode).toBe(1);
  });

  it.each([
    ['sem argumentos', []],
    ['sem o pagamento', ['--status', 'approved']],
    ['sem o status', ['--pagamento', 'payments_1']],
    ['com o pagamento vazio', ['--pagamento=', '--status', 'approved']],
    ['com o evento vazio', [...ARGUMENTOS, '--evento=']],
    ['com uma opção sem valor', [...ARGUMENTOS, '--evento']],
    ['com uma opção desconhecida', [...ARGUMENTOS, '--evnto', 'evt_1']],
  ])('mostra como usar o comando %s', async (_caso, argumentos) => {
    await executar(...argumentos);

    expect(fetchSimulado).not.toHaveBeenCalled();
    expect(mostrarErro.mock.calls).toEqual([[MENSAGEM_USO]]);
    expect(process.exitCode).toBe(1);
  });

  it('não envia nada e não mostra o segredo quando ele é inválido', async () => {
    vi.stubEnv('WEBHOOK_SECRET', 'segredo-curto');

    await executar(...ARGUMENTOS);

    expect(fetchSimulado).not.toHaveBeenCalled();
    expect(mostrarErro).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('WEBHOOK_SECRET deve ter pelo menos 32'),
    );
    expect(mostrarErro).not.toHaveBeenCalledWith(
      expect.stringContaining('segredo-curto'),
    );
    expect(process.exitCode).toBe(1);
  });
});
