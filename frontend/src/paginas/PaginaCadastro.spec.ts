import { flushPromises, type VueWrapper } from '@vue/test-utils';
import {
  criarCorpoErro,
  MARIA,
  type RespostaFalsa,
  simularApi,
} from '../../test/apoio/api-falsa';
import { abrirSite, obterCampo, obterDescricao } from '../../test/apoio/site';
import { lerToken } from '@/servicos/token';

const DICA_SENHA = 'Use pelo menos 8 caracteres.';

afterEach(() => {
  sessionStorage.clear();
});

async function preencherEEnviar(site: VueWrapper) {
  await obterCampo(site, 'Nome').setValue(MARIA.nome);
  await obterCampo(site, 'E-mail').setValue(MARIA.email);
  await obterCampo(site, 'Senha').setValue('senha-segura-123');
  await site.get('form').trigger('submit');
}

describe('PaginaCadastro', () => {
  it('mostra os erros ao lado dos campos e não chama a API', async () => {
    const adaptador = simularApi(() => ({ codigo: 201 }));
    const { site } = await abrirSite('/cadastro');
    expect(obterDescricao(site, 'Senha')).toBe(DICA_SENHA);

    await obterCampo(site, 'Senha').setValue('á'.repeat(37));
    await site.get('form').trigger('submit');
    await flushPromises();

    expect(obterDescricao(site, 'Nome')).toBe(
      'O nome deve ter de 2 a 120 caracteres válidos.',
    );
    expect(obterDescricao(site, 'E-mail')).toBe('Informe um e-mail válido.');
    expect(obterDescricao(site, 'Senha')).toBe(
      `${DICA_SENHA} A senha deve ter no máximo 72 bytes (acentos e emojis ocupam mais de 1 byte).`,
    );
    expect(document.activeElement).toBe(obterCampo(site, 'Nome').element);
    expect(adaptador).not.toHaveBeenCalled();
  });

  it('cria a conta, entra e volta para a página pedida', async () => {
    const resposta = Promise.withResolvers<RespostaFalsa>();
    const adaptador = simularApi(() => resposta.promise);
    const { site, roteador, sessao } = await abrirSite(
      '/cadastro?voltar=/doacoes',
    );

    await preencherEEnviar(site);
    const botao = site.get<HTMLButtonElement>('form button');
    expect(botao.element.disabled).toBe(true);
    expect(botao.text()).toBe('Criando conta…');

    resposta.resolve({
      codigo: 201,
      corpo: { tokenAcesso: 'token-da-maria', usuario: MARIA },
    });
    await flushPromises();

    expect(JSON.parse(adaptador.mock.calls[0]?.[0].data)).toEqual({
      nome: MARIA.nome,
      email: MARIA.email,
      senha: 'senha-segura-123',
    });
    expect(sessao.usuario).toEqual(MARIA);
    expect(lerToken()).toBe('token-da-maria');
    expect(roteador.currentRoute.value.fullPath).toBe('/doacoes');
  });

  it('mostra o erro de e-mail repetido ao lado do campo', async () => {
    simularApi(() => ({
      codigo: 409,
      corpo: criarCorpoErro(409, 'E-mail já cadastrado.'),
    }));
    const { site } = await abrirSite('/cadastro');

    await preencherEEnviar(site);
    await flushPromises();

    expect(obterDescricao(site, 'E-mail')).toBe('E-mail já cadastrado.');
    expect(document.activeElement).toBe(obterCampo(site, 'E-mail').element);
    expect(site.get('form [role="alert"]').text()).toBe('');
  });

  it('junta as mensagens de validação enviadas pela API', async () => {
    simularApi(() => ({
      codigo: 400,
      corpo: criarCorpoErro(400, ['Primeira mensagem.', 'Segunda mensagem.']),
    }));
    const { site } = await abrirSite('/cadastro');

    await preencherEEnviar(site);
    await flushPromises();

    expect(site.get('form [role="alert"]').text()).toBe(
      'Primeira mensagem. Segunda mensagem.',
    );
  });
});
