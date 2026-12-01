import { Logger } from '@nestjs/common';

vi.mock('dotenv', () => ({ config: vi.fn() }));

const TOKEN = 'token-ficticio-que-nao-pode-vazar';

describe('gateway:testar', () => {
  const fetchSimulado = vi.fn<typeof fetch>();
  const mostrar = vi.fn();
  const mostrarErro = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.resetModules();
    vi.stubGlobal('fetch', fetchSimulado);
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('DATABASE_URL', 'postgresql://teste:teste@localhost/teste');
    vi.stubEnv('JWT_SECRET', 'segredo-ficticio-com-mais-de-32-caracteres');
    vi.stubEnv('JUNTOSEFAZ_BASE_URL', 'https://gateway.exemplo/api/v1');
    vi.stubEnv('JUNTOSEFAZ_TOKEN', TOKEN);
    vi.stubEnv(
      'WEBHOOK_SECRET',
      'segredo-ficticio-do-webhook-com-mais-de-32-caracteres',
    );
    vi.spyOn(console, 'log').mockImplementation(mostrar);
    vi.spyOn(console, 'error').mockImplementation(mostrarErro);
    Logger.overrideLogger(false);
  });

  afterEach(() => {
    process.exitCode = undefined;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('cria um pagamento de R$ 1,00 e mostra só o ID, o status e se veio o PIX', async () => {
    fetchSimulado.mockResolvedValueOnce(
      Response.json(
        { id: 'payments_1', status: 'pending', pix_code: 'codigo-pix' },
        { status: 201 },
      ),
    );

    await import('./testar-gateway.js');

    expect(fetchSimulado).toHaveBeenCalledOnce();
    const [url, opcoes] = fetchSimulado.mock.calls[0];
    expect(url).toBe('https://gateway.exemplo/api/v1/payments');
    expect(JSON.parse(opcoes?.body as string)).toEqual({
      amount: 1,
      currency: 'BRL',
      reference: expect.stringMatching(/^teste-[0-9a-f-]{36}$/) as string,
      method: 'pix',
    });
    expect(mostrar.mock.calls).toEqual([
      ['ID: payments_1'],
      ['Status: PENDENTE'],
      ['Código PIX recebido: sim'],
    ]);
    expect(mostrarErro).not.toHaveBeenCalled();
    expect(process.exitCode).toBeUndefined();
  });

  it('mostra só a mensagem segura e termina com erro quando a criação falha', async () => {
    fetchSimulado.mockResolvedValueOnce(
      Response.json({ error: 'invalid_token' }, { status: 401 }),
    );

    await import('./testar-gateway.js');

    expect(mostrar).not.toHaveBeenCalled();
    expect(mostrarErro.mock.calls).toEqual([
      ['A plataforma não conseguiu se autenticar no gateway de pagamento.'],
    ]);
    expect(process.exitCode).toBe(1);
  });

  it('não chama o gateway quando o token está vazio', async () => {
    vi.stubEnv('JUNTOSEFAZ_TOKEN', '');

    await import('./testar-gateway.js');

    expect(fetchSimulado).not.toHaveBeenCalled();
    expect(mostrarErro).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('JUNTOSEFAZ_TOKEN é obrigatório'),
    );
    expect(process.exitCode).toBe(1);
  });
});
