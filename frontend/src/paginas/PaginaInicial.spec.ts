import { flushPromises } from '@vue/test-utils';
import {
  criarCorpoErro,
  type RespostaFalsa,
  SEM_CONEXAO,
  simularApi,
} from '../../test/apoio/api-falsa';
import { ABRIGO, HORTA } from '../../test/apoio/campanhas';
import { abrirSite, obterBotao } from '../../test/apoio/site';

const LISTA = { codigo: 200, corpo: [ABRIGO, HORTA] };

afterEach(() => {
  sessionStorage.clear();
});

describe('PaginaInicial', () => {
  it('mostra o carregamento até a lista chegar', async () => {
    const resposta = Promise.withResolvers<RespostaFalsa>();
    simularApi(() => resposta.promise);
    const { site } = await abrirSite('/');

    expect(site.get('main [role="status"]').text()).toBe(
      'Carregando campanhas…',
    );

    resposta.resolve(LISTA);
    await flushPromises();

    expect(site.find('main [role="status"]').exists()).toBe(false);
    expect(site.findAll('article')).toHaveLength(2);
  });

  it('mostra os dados de cada campanha em um card', async () => {
    simularApi(() => LISTA);
    const { site } = await abrirSite('/');

    const [abrigo, horta] = site.findAll('article');
    expect(horta?.get('h3').text()).toBe(HORTA.titulo);
    expect(horta?.get('[data-resumo]').text()).toBe(HORTA.descricao);
    expect(horta?.text()).toContain('R$ 639,90');
    expect(horta?.text()).toContain('arrecadados de R$ 2.500,00');
    expect(horta?.get('[data-percentual]').text()).toBe('25% da meta');
    expect(horta?.get('[data-total-doacoes]').text()).toBe('12 doações');
    expect(horta?.get('[role="progressbar"]').attributes('aria-valuenow')).toBe(
      '25',
    );
    expect(abrigo?.get('[data-total-doacoes]').text()).toBe('1 doação');
    expect(horta?.get('a').attributes('href')).toBe(
      '/campanhas/horta-na-escola',
    );
  });

  it('limita a barra a 100% e mostra o percentual real', async () => {
    simularApi(() => LISTA);
    const { site } = await abrirSite('/');

    const abrigo = site.get('article');
    expect(abrigo.get('[data-percentual]').text()).toBe('130% da meta');
    expect(abrigo.get('[data-preenchimento]').attributes('style')).toContain(
      'width: 100%',
    );
    expect(abrigo.get('[role="progressbar"]').attributes()).toMatchObject({
      'aria-valuenow': '100',
      'aria-valuetext': '130% da meta',
    });
  });

  it('usa a alternativa visual quando a campanha não tem imagem', async () => {
    simularApi(() => ({ codigo: 200, corpo: [HORTA] }));
    const { site } = await abrirSite('/');

    expect(site.find('article img').exists()).toBe(false);
    expect(site.find('article [data-alternativa]').exists()).toBe(true);
  });

  it('mostra a imagem e volta para a alternativa se ela não carregar', async () => {
    const comImagem = { ...HORTA, urlImagem: 'https://exemplo.com/horta.jpg' };
    simularApi(() => ({ codigo: 200, corpo: [comImagem] }));
    const { site } = await abrirSite('/');

    const imagem = site.get('article img');
    expect(imagem.attributes('src')).toBe('https://exemplo.com/horta.jpg');
    expect(site.find('[data-alternativa]').exists()).toBe(false);

    await imagem.trigger('error');

    expect(site.find('article img').exists()).toBe(false);
    expect(site.find('[data-alternativa]').exists()).toBe(true);
  });

  it('não usa endereços de imagem que não sejam http ou https', async () => {
    const perigosa = { ...HORTA, urlImagem: 'javascript:alert(1)' };
    simularApi(() => ({ codigo: 200, corpo: [perigosa] }));
    const { site } = await abrirSite('/');

    expect(site.find('article img').exists()).toBe(false);
    expect(site.find('[data-alternativa]').exists()).toBe(true);
  });

  it('avisa quando não há campanhas', async () => {
    simularApi(() => ({ codigo: 200, corpo: [] }));
    const { site } = await abrirSite('/');

    expect(site.text()).toContain('Ainda não há campanhas disponíveis.');
    expect(site.find('article').exists()).toBe(false);
  });

  it.each<[string, RespostaFalsa, string]>([
    ['sem conexão', SEM_CONEXAO, 'Não foi possível conectar ao servidor.'],
    [
      'com 500',
      { codigo: 500, corpo: criarCorpoErro(500, 'Erro interno.') },
      'Erro interno.',
    ],
  ])('mostra o erro %s e tenta de novo', async (_caso, falha, mensagem) => {
    const respostas: RespostaFalsa[] = [falha, LISTA];
    const adaptador = simularApi(() => respostas.shift() ?? LISTA);
    const { site } = await abrirSite('/');

    expect(site.get('[role="alert"]').text()).toContain(mensagem);
    expect(site.find('article').exists()).toBe(false);

    await obterBotao(site, 'Tentar novamente').trigger('click');
    await flushPromises();

    expect(adaptador).toHaveBeenCalledTimes(2);
    expect(site.findAll('article')).toHaveLength(2);
    expect(site.text()).not.toContain('Tentar novamente');
  });
});
