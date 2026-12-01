import { flushPromises, type VueWrapper } from '@vue/test-utils';
import {
  criarCorpoErro,
  MARIA,
  type RespostaFalsa,
  SEM_CONEXAO,
  simularApi,
} from '../../test/apoio/api-falsa';
import { ABRIGO, DOACAO_CRIADA, HORTA } from '../../test/apoio/campanhas';
import { criarDoacao } from '../../test/apoio/doacoes';
import {
  abrirSite,
  obterBotao,
  obterCampo,
  obterDescricao,
} from '../../test/apoio/site';
import { salvarToken } from '@/servicos/token';

const CAMINHO = '/campanhas/horta-na-escola';
const CRIADA: RespostaFalsa = { codigo: 201, corpo: DOACAO_CRIADA };
const VALOR = 'Valor da doação';
const MENSAGEM = 'Mensagem (opcional)';

afterEach(() => {
  sessionStorage.clear();
});

function responderApi(
  pagamento: RespostaFalsa | Promise<RespostaFalsa> = CRIADA,
) {
  return simularApi((requisicao) => {
    if (requisicao.url === '/autenticacao/perfil') {
      return { codigo: 200, corpo: MARIA };
    }

    if (requisicao.url === '/pagamentos') {
      return pagamento;
    }

    if (requisicao.url === `/pagamentos/${DOACAO_CRIADA.id}`) {
      return { codigo: 200, corpo: criarDoacao({ id: DOACAO_CRIADA.id }) };
    }

    return requisicao.url === `/campanhas/${ABRIGO.slug}`
      ? { codigo: 200, corpo: ABRIGO }
      : { codigo: 200, corpo: HORTA };
  });
}

function pedidosDeDoacao(adaptador: ReturnType<typeof simularApi>) {
  return adaptador.mock.calls
    .map(([requisicao]) => requisicao)
    .filter((requisicao) => requisicao.url === '/pagamentos');
}

function corpoEnviado(adaptador: ReturnType<typeof simularApi>): unknown {
  return JSON.parse(String(pedidosDeDoacao(adaptador)[0]?.data));
}

async function enviar(site: VueWrapper) {
  await site.get('form').trigger('submit');
  await flushPromises();
}

describe('PaginaCampanha: a campanha', () => {
  it('mostra o carregamento e depois a campanha completa', async () => {
    const resposta = Promise.withResolvers<RespostaFalsa>();
    simularApi(() => resposta.promise);
    const { site } = await abrirSite(CAMINHO);

    expect(site.get('main [role="status"]').text()).toBe(
      'Carregando campanha…',
    );

    resposta.resolve({ codigo: 200, corpo: HORTA });
    await flushPromises();

    expect(site.get('h1').text()).toBe(HORTA.titulo);
    expect(site.text()).toContain(HORTA.descricao);
    expect(site.text()).toContain('R$ 639,90');
    expect(site.get('[data-percentual]').text()).toBe('25% da meta');
    expect(site.get('[role="progressbar"]').attributes('aria-valuenow')).toBe(
      '25',
    );
  });

  it('limita a barra a 100% e mostra o percentual real', async () => {
    simularApi(() => ({ codigo: 200, corpo: ABRIGO }));
    const { site } = await abrirSite('/campanhas/abrigo-de-animais');

    expect(site.get('[data-percentual]').text()).toBe('130% da meta');
    expect(site.get('[data-preenchimento]').attributes('style')).toContain(
      'width: 100%',
    );
  });

  it('mostra que a campanha não foi encontrada, sem tentar de novo', async () => {
    simularApi(() => ({
      codigo: 404,
      corpo: criarCorpoErro(404, 'Campanha não encontrada.'),
    }));
    const { site } = await abrirSite('/campanhas/nao-existe');

    expect(site.get('h1').text()).toBe('Campanha não encontrada');
    expect(site.text()).not.toContain('Tentar novamente');
    expect(site.find('form').exists()).toBe(false);
    expect(
      site.findAll('main a').some((link) => link.text() === 'Ver as campanhas'),
    ).toBe(true);
  });

  it('mostra o erro e tenta de novo', async () => {
    const respostas: RespostaFalsa[] = [
      { codigo: 500 },
      { codigo: 200, corpo: HORTA },
    ];
    const adaptador = simularApi(() => respostas.shift() ?? SEM_CONEXAO);
    const { site } = await abrirSite(CAMINHO);

    expect(site.get('[role="alert"]').text()).toContain(
      'O servidor está com problemas',
    );

    await obterBotao(site, 'Tentar novamente').trigger('click');
    await flushPromises();

    expect(adaptador).toHaveBeenCalledTimes(2);
    expect(site.get('h1').text()).toBe(HORTA.titulo);
  });

  it('ignora a resposta antiga quando a pessoa troca de campanha', async () => {
    const primeira = Promise.withResolvers<RespostaFalsa>();
    const segunda = Promise.withResolvers<RespostaFalsa>();
    const respostas = [primeira, segunda];
    simularApi(() => respostas.shift()?.promise ?? SEM_CONEXAO);
    const { site, roteador } = await abrirSite(CAMINHO);

    await roteador.push('/campanhas/abrigo-de-animais');
    segunda.resolve({ codigo: 200, corpo: ABRIGO });
    await flushPromises();
    primeira.resolve({ codigo: 200, corpo: HORTA });
    await flushPromises();

    expect(site.get('h1').text()).toBe(ABRIGO.titulo);
    expect(site.text()).not.toContain(HORTA.titulo);
  });

  it('pede a campanha certa, com o slug codificado', async () => {
    const adaptador = simularApi(() => ({ codigo: 404 }));
    await abrirSite('/campanhas/a%20b');

    expect(adaptador.mock.calls[0]?.[0].url).toBe('/campanhas/a%20b');
  });
});

describe('PaginaCampanha: sem login', () => {
  it('mostra Entrar para doar, sem o formulário', async () => {
    responderApi();
    const { site } = await abrirSite(CAMINHO);

    const link = site
      .findAll('a')
      .find((item) => item.text() === 'Entrar para doar');
    expect(link?.attributes('href')).toBe(`/login?voltar=${CAMINHO}`);
    expect(site.find('form').exists()).toBe(false);
  });

  it('volta para a campanha depois do login', async () => {
    simularApi((requisicao) =>
      requisicao.url === '/autenticacao/login'
        ? {
            codigo: 200,
            corpo: { tokenAcesso: 'token-da-maria', usuario: MARIA },
          }
        : { codigo: 200, corpo: HORTA },
    );
    const { site, roteador } = await abrirSite(CAMINHO);

    await site
      .findAll('a')
      .find((item) => item.text() === 'Entrar para doar')
      ?.trigger('click');
    await flushPromises();
    await obterCampo(site, 'E-mail').setValue(MARIA.email);
    await obterCampo(site, 'Senha').setValue('senha-segura-123');
    await site.get('form').trigger('submit');
    await flushPromises();

    expect(roteador.currentRoute.value.fullPath).toBe(CAMINHO);
    expect(obterCampo(site, VALOR).element).toBeTruthy();
  });
});

describe('PaginaCampanha: formulário de doação', () => {
  beforeEach(() => {
    salvarToken('token-da-maria');
  });

  it('mostra valor, atalhos, mensagem e PIX', async () => {
    responderApi();
    const { site } = await abrirSite(CAMINHO);

    expect(obterCampo(site, VALOR).element).toBeTruthy();
    expect(
      site
        .findAll('[aria-label="Valores sugeridos"] button')
        .map((botao) => botao.text()),
    ).toEqual(['R$ 10', 'R$ 25', 'R$ 50', 'R$ 100']);
    expect(obterCampo(site, MENSAGEM).element).toBeTruthy();
    expect(site.get('legend').text()).toBe('Forma de pagamento');
    const pix = site.get<HTMLInputElement>('input[type="radio"]');
    expect(pix.element.checked).toBe(true);
    expect(pix.element.closest('label')?.textContent?.trim()).toBe('PIX');
  });

  it('preenche o valor com os atalhos e marca o escolhido', async () => {
    responderApi();
    const { site } = await abrirSite(CAMINHO);

    await obterBotao(site, 'R$ 25').trigger('click');

    expect(obterCampo(site, VALOR).element.value).toBe('25,00');
    expect(obterBotao(site, 'R$ 25').attributes('aria-pressed')).toBe('true');
    expect(obterBotao(site, 'R$ 10').attributes('aria-pressed')).toBe('false');

    await obterCampo(site, VALOR).setValue('26');
    expect(obterBotao(site, 'R$ 25').attributes('aria-pressed')).toBe('false');
  });

  it('conta os caracteres da mensagem e recusa mais de 280', async () => {
    const adaptador = responderApi();
    const { site } = await abrirSite(CAMINHO);
    await obterCampo(site, VALOR).setValue('10');

    expect(obterDescricao(site, MENSAGEM)).toBe('0/280 caracteres');

    await obterCampo(site, MENSAGEM).setValue('😀'.repeat(280));
    expect(obterDescricao(site, MENSAGEM)).toBe('280/280 caracteres');

    await obterCampo(site, MENSAGEM).setValue('😀'.repeat(281));
    await enviar(site);

    expect(obterDescricao(site, MENSAGEM)).toContain(
      'A mensagem deve ter até 280 caracteres.',
    );
    expect(pedidosDeDoacao(adaptador)).toHaveLength(0);
  });

  it.each([
    ['', 'Informe o valor da doação.'],
    ['39.90', 'Use o formato 39,90 ou 1.234,56, com vírgula nos centavos.'],
    ['0,50', 'O valor deve ficar entre R$ 1,00 e R$ 10.000,00.'],
  ])('com o valor "%s", mostra o erro e não envia', async (valor, erro) => {
    const adaptador = responderApi();
    const { site } = await abrirSite(CAMINHO);
    await obterCampo(site, VALOR).setValue(valor);

    await enviar(site);

    expect(obterDescricao(site, VALOR)).toContain(erro);
    expect(obterCampo(site, VALOR).attributes('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(obterCampo(site, VALOR).element);
    expect(pedidosDeDoacao(adaptador)).toHaveLength(0);
  });

  it.each([
    ['39,90', '39.90'],
    ['1.234,56', '1234.56'],
  ])('envia "%s" como o texto "%s"', async (digitado, enviado) => {
    const adaptador = responderApi();
    const { site } = await abrirSite(CAMINHO);
    await obterCampo(site, VALOR).setValue(digitado);
    await obterCampo(site, MENSAGEM).setValue('  Parabéns!  ');

    await enviar(site);

    const [pedido] = pedidosDeDoacao(adaptador);
    expect(pedido?.method).toBe('post');
    expect(pedido?.headers.get('Authorization')).toBe('Bearer token-da-maria');
    expect(corpoEnviado(adaptador)).toEqual({
      campanhaId: HORTA.id,
      valor: enviado,
      mensagem: 'Parabéns!',
    });
  });

  it('não envia a mensagem quando ela está vazia', async () => {
    const adaptador = responderApi();
    const { site } = await abrirSite(CAMINHO);
    await obterCampo(site, VALOR).setValue('10');
    await obterCampo(site, MENSAGEM).setValue('   ');

    await enviar(site);

    expect(corpoEnviado(adaptador)).toEqual({
      campanhaId: HORTA.id,
      valor: '10.00',
    });
  });

  it('abre a página da doação depois de criar', async () => {
    responderApi();
    const { site, roteador } = await abrirSite(CAMINHO);
    await obterCampo(site, VALOR).setValue('39,90');

    await enviar(site);

    expect(roteador.currentRoute.value.fullPath).toBe(
      `/doacoes/${DOACAO_CRIADA.id}`,
    );
    expect(site.get('h1').text()).toBe('Doação para Horta na escola municipal');
  });

  it('desabilita o formulário e envia uma só vez com cliques repetidos', async () => {
    const resposta = Promise.withResolvers<RespostaFalsa>();
    const adaptador = responderApi(resposta.promise);
    const { site } = await abrirSite(CAMINHO);
    await obterCampo(site, VALOR).setValue('39,90');

    const botao = site.get<HTMLButtonElement>('form button[type="submit"]');
    await botao.trigger('click');
    await site.get('form').trigger('submit');
    await botao.trigger('click');
    await flushPromises();

    expect(
      site.get<HTMLFieldSetElement>('form fieldset').element.disabled,
    ).toBe(true);
    expect(botao.text()).toBe('Enviando…');
    expect(botao.element.disabled).toBe(true);
    expect(pedidosDeDoacao(adaptador)).toHaveLength(1);

    resposta.resolve(CRIADA);
    await flushPromises();
    expect(pedidosDeDoacao(adaptador)).toHaveLength(1);
  });

  it.each([
    [400, 'O valor deve ser um texto entre "1.00" e "10000.00".'],
    [409, 'Esta campanha não aceita doações.'],
    [500, 'Erro interno.'],
  ])(
    'com erro %s, mostra a mensagem e mantém o formulário preenchido',
    async (codigo, mensagem) => {
      const adaptador = responderApi({
        codigo,
        corpo: criarCorpoErro(codigo, mensagem),
      });
      const { site } = await abrirSite(CAMINHO);
      await obterCampo(site, VALOR).setValue('39,90');
      await obterCampo(site, MENSAGEM).setValue('Boa sorte');

      await enviar(site);

      const alerta = site.get('form [role="alert"]');
      expect(alerta.text()).toBe(mensagem);
      expect(document.activeElement).toBe(alerta.get('p').element);
      expect(obterCampo(site, VALOR).element.value).toBe('39,90');
      expect(obterCampo(site, MENSAGEM).element.value).toBe('Boa sorte');
      expect(
        site.get<HTMLButtonElement>('form button[type="submit"]').element
          .disabled,
      ).toBe(false);
      expect(pedidosDeDoacao(adaptador)).toHaveLength(1);
    },
  );

  it.each([502, 503, 504])(
    'com erro %s, explica que a tentativa pode aparecer em Minhas doações',
    async (codigo) => {
      const adaptador = responderApi({
        codigo,
        corpo: criarCorpoErro(codigo, 'Falha no gateway.'),
      });
      const { site, roteador } = await abrirSite(CAMINHO);
      await obterCampo(site, VALOR).setValue('39,90');

      await enviar(site);

      const alerta = site.get('form [role="alert"]').text();
      expect(alerta).toContain('A tentativa pode aparecer em Minhas doações');
      expect(alerta).not.toContain('Falha no gateway.');
      expect(obterCampo(site, VALOR).element.value).toBe('39,90');
      expect(roteador.currentRoute.value.fullPath).toBe(CAMINHO);
      expect(pedidosDeDoacao(adaptador)).toHaveLength(1);
    },
  );

  it('sem conexão, mostra a mensagem e não reenvia sozinho', async () => {
    const adaptador = responderApi(SEM_CONEXAO);
    const { site } = await abrirSite(CAMINHO);
    await obterCampo(site, VALOR).setValue('39,90');

    await enviar(site);

    expect(site.get('form [role="alert"]').text()).toContain(
      'Não foi possível conectar ao servidor.',
    );
    expect(pedidosDeDoacao(adaptador)).toHaveLength(1);
  });
});
