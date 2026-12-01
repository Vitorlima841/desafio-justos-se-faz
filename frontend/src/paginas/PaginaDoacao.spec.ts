import { MARIA, simularApi } from '../../test/apoio/api-falsa';
import { abrirSite } from '../../test/apoio/site';
import { salvarToken } from '@/servicos/token';

afterEach(() => {
  sessionStorage.clear();
});

describe('PaginaDoacao', () => {
  it('leva quem não entrou para o login e volta depois', async () => {
    simularApi(() => ({ codigo: 200, corpo: MARIA }));
    const { roteador } = await abrirSite('/doacoes/abc');

    expect(roteador.currentRoute.value.fullPath).toBe(
      '/login?voltar=/doacoes/abc',
    );
  });

  it('mostra a página para quem entrou', async () => {
    salvarToken('token-da-maria');
    simularApi(() => ({ codigo: 200, corpo: MARIA }));
    const { site, roteador } = await abrirSite('/doacoes/abc');

    expect(roteador.currentRoute.value.fullPath).toBe('/doacoes/abc');
    expect(site.get('h1').text()).toBe('Doação registrada');
  });
});
