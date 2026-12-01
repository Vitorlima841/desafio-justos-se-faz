import { flushPromises } from '@vue/test-utils';
import {
  MARIA,
  SEM_CONEXAO,
  simularApi,
  type RespostaFalsa,
} from '../../test/apoio/api-falsa';
import {
  chamadas,
  criarPagina,
  criarResumo,
  ID_DOACAO,
} from '../../test/apoio/doacoes';
import { abrirSite, obterBotao } from '../../test/apoio/site';
import { salvarToken } from '@/servicos/token';
import type { PaginaDoacoes } from '@/tipos/doacao';

const OUTRO_ID = '6e1d2d9f-4b66-4c1f-8b54-7e2a1a5c8b21';

function preparar(
  responder: (params: Record<string, unknown>) => RespostaFalsa,
) {
  salvarToken('token-da-maria');
  return simularApi((requisicao) =>
    requisicao.url === '/autenticacao/perfil'
      ? { codigo: 200, corpo: MARIA }
      : responder((requisicao.params ?? {}) as Record<string, unknown>),
  );
}

function pagina(corpo: PaginaDoacoes): RespostaFalsa {
  return { codigo: 200, corpo };
}

const DUAS_DOACOES = criarPagina(
  [
    criarResumo({ status: 'APROVADO' }),
    criarResumo({ id: OUTRO_ID, status: 'CANCELADO', valor: '1234.50' }),
  ],
  { total: 25 },
);

afterEach(() => {
  sessionStorage.clear();
});

describe('PaginaDoacoes', () => {
  it('leva quem não entrou para o login e volta depois', async () => {
    simularApi(() => ({ codigo: 200, corpo: MARIA }));
    const { roteador } = await abrirSite('/doacoes?status=APROVADO');

    expect(roteador.currentRoute.value.fullPath).toBe(
      '/login?voltar=/doacoes?status=APROVADO',
    );
  });

  it('mostra campanha, valor, data, status e o link dos detalhes em tabela e em cards', async () => {
    preparar(() => pagina(DUAS_DOACOES));
    const { site } = await abrirSite('/doacoes');
    const linhas = site.findAll('tbody tr');

    expect(linhas).toHaveLength(2);
    expect(linhas[0]?.text()).toContain('Horta na escola municipal');
    expect(linhas[0]?.text()).toContain('R$ 39,90');
    expect(linhas[0]?.text()).toContain('30/11/2026');
    expect(linhas[0]?.text()).toContain('Aprovado');
    expect(linhas[1]?.text()).toContain('R$ 1.234,50');
    expect(linhas[1]?.text()).toContain('Cancelado');
    expect(site.get(`tbody a[href="/doacoes/${ID_DOACAO}"]`).text()).toBe(
      'Ver detalhes',
    );

    const cards = site.findAll('main ul > li');
    expect(cards).toHaveLength(2);
    expect(cards[1]?.find(`a[href="/doacoes/${OUTRO_ID}"]`).exists()).toBe(
      true,
    );
    expect(site.get('table').classes()).toContain('hidden');
    expect(site.get('main ul').classes()).toContain('md:hidden');
  });

  it('pede à API a página e o filtro que estão na URL', async () => {
    const adaptador = preparar(() =>
      pagina(criarPagina([criarResumo()], { total: 25, pagina: 2 })),
    );
    await abrirSite('/doacoes?status=APROVADO&pagina=2');

    const [consulta] = chamadas(adaptador, 'get', '/pagamentos');
    expect(consulta?.params).toEqual({
      status: 'APROVADO',
      pagina: 2,
      limite: 10,
    });
  });

  it.each([
    ['status inválido', '?status=XPTO', { pagina: 1, limite: 10 }],
    ['status em minúsculas', '?status=aprovado', { pagina: 1, limite: 10 }],
    [
      'status repetido',
      '?status=APROVADO&status=FALHOU',
      { pagina: 1, limite: 10 },
    ],
    ['página zero', '?pagina=0', { pagina: 1, limite: 10 }],
    ['página negativa', '?pagina=-3', { pagina: 1, limite: 10 }],
    ['página decimal', '?pagina=2.5', { pagina: 1, limite: 10 }],
    ['página em notação científica', '?pagina=1e3', { pagina: 1, limite: 10 }],
    ['página com texto', '?pagina=abc', { pagina: 1, limite: 10 }],
    ['página repetida', '?pagina=2&pagina=3', { pagina: 1, limite: 10 }],
    ['página acima do máximo', '?pagina=1000001', { pagina: 1, limite: 10 }],
  ])('trata %s como valor padrão', async (_nome, consultaUrl, esperado) => {
    const adaptador = preparar(() => pagina(DUAS_DOACOES));
    await abrirSite(`/doacoes${consultaUrl}`);

    const [consulta] = chamadas(adaptador, 'get', '/pagamentos');
    expect(consulta?.params).toEqual(esperado);
  });

  it('muda o filtro na URL e volta para a página 1', async () => {
    const adaptador = preparar(() => pagina(DUAS_DOACOES));
    const { site, roteador } = await abrirSite('/doacoes?pagina=3');

    const filtro = site.get<HTMLSelectElement>('#filtro-status');
    await filtro.setValue('FALHOU');
    await flushPromises();

    expect(roteador.currentRoute.value.fullPath).toBe('/doacoes?status=FALHOU');
    const consultas = chamadas(adaptador, 'get', '/pagamentos');
    expect(consultas.at(-1)?.params).toEqual({
      status: 'FALHOU',
      pagina: 1,
      limite: 10,
    });
    expect(filtro.element.value).toBe('FALHOU');

    await filtro.setValue('');
    await flushPromises();
    expect(roteador.currentRoute.value.fullPath).toBe('/doacoes');
  });

  it('mostra o filtro escolhido ao recarregar e ao voltar', async () => {
    preparar(() => pagina(DUAS_DOACOES));
    const { site, roteador } = await abrirSite('/doacoes?status=APROVADO');
    expect(site.get<HTMLSelectElement>('#filtro-status').element.value).toBe(
      'APROVADO',
    );

    await site.get('#filtro-status').setValue('FALHOU');
    await flushPromises();
    roteador.back();
    await flushPromises();

    expect(roteador.currentRoute.value.fullPath).toBe(
      '/doacoes?status=APROVADO',
    );
    expect(site.get<HTMLSelectElement>('#filtro-status').element.value).toBe(
      'APROVADO',
    );
  });

  it('pagina pela URL e mantém o filtro nos links', async () => {
    const adaptador = preparar((params) =>
      pagina({ ...DUAS_DOACOES, pagina: Number(params.pagina) }),
    );
    const { site, roteador } = await abrirSite('/doacoes?status=APROVADO');

    expect(site.get('nav[aria-label="Paginação"]').text()).toContain(
      'Página 1 de 3',
    );
    expect(
      site
        .find('nav[aria-label="Paginação"] a[href^="/doacoes?status=APROVADO"]')
        .text(),
    ).toBe('Próxima');
    expect(
      site.findAll('nav[aria-label="Paginação"] a').map((link) => link.text()),
    ).toEqual(['Próxima']);

    await site.get('nav[aria-label="Paginação"] a').trigger('click');
    await flushPromises();

    expect(roteador.currentRoute.value.fullPath).toBe(
      '/doacoes?status=APROVADO&pagina=2',
    );
    expect(chamadas(adaptador, 'get', '/pagamentos').at(-1)?.params).toEqual({
      status: 'APROVADO',
      pagina: 2,
      limite: 10,
    });
    expect(site.get('nav[aria-label="Paginação"]').text()).toContain(
      'Página 2 de 3',
    );
    expect(
      site.findAll('nav[aria-label="Paginação"] a').map((link) => link.text()),
    ).toEqual(['Anterior', 'Próxima']);

    await site.findAll('nav[aria-label="Paginação"] a')[0]?.trigger('click');
    await flushPromises();
    expect(roteador.currentRoute.value.fullPath).toBe(
      '/doacoes?status=APROVADO',
    );
  });

  it('na última página não oferece "Próxima"', async () => {
    preparar(() => pagina({ ...DUAS_DOACOES, pagina: 3 }));
    const { site } = await abrirSite('/doacoes?pagina=3');

    expect(
      site.findAll('nav[aria-label="Paginação"] a').map((link) => link.text()),
    ).toEqual(['Anterior']);
    expect(
      site.get('nav[aria-label="Paginação"] [aria-disabled="true"]').text(),
    ).toBe('Próxima');
  });

  it('mostra o carregamento enquanto espera a API', async () => {
    let liberar: (resposta: RespostaFalsa) => void = () => {};
    salvarToken('token-da-maria');
    simularApi((requisicao) =>
      requisicao.url === '/autenticacao/perfil'
        ? { codigo: 200, corpo: MARIA }
        : new Promise<RespostaFalsa>((resolver) => {
            liberar = resolver;
          }),
    );
    const { site } = await abrirSite('/doacoes');

    expect(site.get('main [role="status"]').text()).toContain(
      'Carregando doações',
    );
    liberar(pagina(DUAS_DOACOES));
    await flushPromises();
    expect(site.findAll('tbody tr')).toHaveLength(2);
  });

  it('mostra o erro e tenta de novo', async () => {
    let falhar = true;
    salvarToken('token-da-maria');
    simularApi((requisicao) => {
      if (requisicao.url === '/autenticacao/perfil') {
        return { codigo: 200, corpo: MARIA };
      }

      return falhar ? SEM_CONEXAO : pagina(DUAS_DOACOES);
    });
    const { site } = await abrirSite('/doacoes');

    expect(site.get('main [role="alert"]').text()).toContain('conectar');
    falhar = false;
    await obterBotao(site, 'Tentar novamente').trigger('click');
    await flushPromises();

    expect(site.findAll('tbody tr')).toHaveLength(2);
  });

  it('explica o histórico vazio', async () => {
    preparar(() => pagina(criarPagina([])));
    const { site } = await abrirSite('/doacoes');

    expect(site.get('[data-vazio]').text()).toContain(
      'Você ainda não fez nenhuma doação.',
    );
    expect(site.get('[data-vazio] a').attributes('href')).toBe('/');
    expect(site.find('table').exists()).toBe(false);
  });

  it('explica o filtro sem resultados e permite limpá-lo', async () => {
    preparar((params) =>
      params.status ? pagina(criarPagina([])) : pagina(DUAS_DOACOES),
    );
    const { site, roteador } = await abrirSite('/doacoes?status=ESTORNADO');

    expect(site.get('[data-vazio]').text()).toContain(
      'Nenhuma doação com o status Estornado.',
    );

    await site.get('[data-vazio] a').trigger('click');
    await flushPromises();

    expect(roteador.currentRoute.value.fullPath).toBe('/doacoes');
    expect(site.findAll('tbody tr')).toHaveLength(2);
  });

  it('avisa quando a página pedida não existe mais', async () => {
    preparar(() => pagina({ itens: [], total: 5, pagina: 9, limite: 10 }));
    const { site } = await abrirSite('/doacoes?pagina=9');

    expect(site.get('[data-fora-do-intervalo]').text()).toContain(
      'Não há doações nesta página.',
    );
    expect(site.get('[data-fora-do-intervalo] a').attributes('href')).toBe(
      '/doacoes',
    );
  });
});
