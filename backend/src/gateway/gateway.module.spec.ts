import { Injectable } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { StatusPagamento } from '../pagamentos/pagamento.enums.js';
import { GatewayPagamento } from './gateway-pagamento.js';
import { GatewayModule } from './gateway.module.js';
import { JuntosSeFazGateway } from './juntos-se-faz-gateway.js';

@Injectable()
class ServicoQueUsaGateway {
  constructor(readonly gateway: GatewayPagamento) {}
}

describe('GatewayModule', () => {
  function criarConstrutor() {
    return Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              JUNTOSEFAZ_BASE_URL: 'https://gateway.exemplo/api/v1',
              JUNTOSEFAZ_TOKEN: 'token-ficticio',
              JUNTOSEFAZ_TIMEOUT_MS: 2500,
            }),
          ],
        }),
        GatewayModule,
      ],
      providers: [ServicoQueUsaGateway],
    });
  }

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('entrega o JuntosSeFazGateway com a configuração do ambiente', async () => {
    const fetchSimulado = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        Response.json({ id: 'payments_1', status: 'pending' }),
      );
    const criarSinal = vi.spyOn(AbortSignal, 'timeout');
    vi.stubGlobal('fetch', fetchSimulado);

    const modulo = await criarConstrutor().compile();
    const { gateway } = modulo.get(ServicoQueUsaGateway);
    await gateway.consultarPagamento('payments_1');

    const [url, opcoes] = fetchSimulado.mock.calls[0];
    expect(gateway).toBeInstanceOf(JuntosSeFazGateway);
    expect(url).toBe('https://gateway.exemplo/api/v1/payments/payments_1');
    expect(new Headers(opcoes?.headers).get('authorization')).toBe(
      'Bearer token-ficticio',
    );
    expect(criarSinal).toHaveBeenCalledExactlyOnceWith(2500);
  });

  it('permite trocar o gateway real por um falso', async () => {
    const gatewayFalso = {
      consultarPagamento: vi.fn().mockResolvedValue({
        idPagamentoProvedor: 'falso_1',
        status: StatusPagamento.PENDENTE,
      }),
    };

    const modulo = await criarConstrutor()
      .overrideProvider(GatewayPagamento)
      .useValue(gatewayFalso)
      .compile();

    expect(modulo.get(ServicoQueUsaGateway).gateway).toBe(gatewayFalso);
  });
});
