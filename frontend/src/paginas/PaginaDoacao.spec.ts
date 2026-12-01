import { flushPromises } from '@vue/test-utils';
import {
  MARIA,
  SEM_CONEXAO,
  simularApi,
  type RespostaFalsa,
} from '../../test/apoio/api-falsa';
import {
  CODIGO_PIX,
  chamadas,
  criarDeferido,
  criarDoacao,
  ID_DOACAO,
} from '../../test/apoio/doacoes';
import { abrirSite, obterBotao } from '../../test/apoio/site';
import { salvarToken } from '@/servicos/token';
import type { DoacaoDetalhada } from '@/tipos/doacao';

vi.mock('@/servicos/qr-code', () => ({
  gerarQrCode: vi.fn(async () => 'data:image/png;base64,AAAA'),
}));

const CAMINHO = `/doacoes/${ID_DOACAO}`;

type ResponderPagamento = (requisicao: {
  method?: string;
  url?: string;
  data?: unknown;
}) => RespostaFalsa | Promise<RespostaFalsa>;

function preparar(responder: ResponderPagamento) {
  salvarToken('token-da-maria');
  return simularApi((requisicao) =>
    requisicao.url === '/autenticacao/perfil'
      ? { codigo: 200, corpo: MARIA }
      : responder(requisicao),
  );
}

function responderCom(doacao: DoacaoDetalhada) {
  return preparar(() => ({ codigo: 200, corpo: doacao }));
}

function textos(site: {
  findAll: (seletor: string) => { text: () => string }[];
}) {
  return site.findAll('button').map((botao) => botao.text());
}

function pressionar(tecla: string, shift = false): void {
  document.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: tecla,
      shiftKey: shift,
      bubbles: true,
    }),
  );
}

function focado(): string {
  return document.activeElement?.textContent?.trim() ?? '';
}

afterEach(() => {
  sessionStorage.clear();
  vi.useRealTimers();
});

describe('PaginaDoacao', () => {
  it('leva quem não entrou para o login e volta depois', async () => {
    simularApi(() => ({ codigo: 200, corpo: MARIA }));
    const { roteador } = await abrirSite('/doacoes/abc');

    expect(roteador.currentRoute.value.fullPath).toBe(
      '/login?voltar=/doacoes/abc',
    );
  });

  describe('detalhes', () => {
    it('mostra campanha, valor, mensagem, data, status e o aviso de testes', async () => {
      responderCom(criarDoacao());
      const { site } = await abrirSite(CAMINHO);
      const texto = site.get('main').text();

      expect(site.get('h1').text()).toBe(
        'Doação para Horta na escola municipal',
      );
      expect(
        site.find('main a[href="/campanhas/horta-na-escola"]').exists(),
      ).toBe(true);
      expect(texto).toContain('R$ 39,90');
      expect(texto).toContain('Parabéns pelo projeto!');
      expect(texto).toContain('30/11/2026');
      expect(site.get('[data-aviso-testes]').text()).toBe(
        'Ambiente de testes: este PIX não pode ser pago.',
      );
    });

    it('identifica cada status com texto e ícone, e mostra o motivo da falha', async () => {
      responderCom(
        criarDoacao({
          status: 'FALHOU',
          motivoFalha: 'O gateway recusou.',
          codigoPix: null,
        }),
      );
      const { site } = await abrirSite(CAMINHO);
      const selo = site.get('#titulo-status').element.parentElement;

      expect(selo?.textContent).toContain('Falhou');
      expect(selo?.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
      expect(site.get('[data-motivo-falha]').text()).toBe(
        'Motivo: O gateway recusou.',
      );
      expect(site.find('img').exists()).toBe(false);
    });

    it('mostra "Sem mensagem" quando não há mensagem', async () => {
      responderCom(criarDoacao({ mensagem: null, status: 'APROVADO' }));
      const { site } = await abrirSite(CAMINHO);

      expect(site.get('dl').text()).toContain('Sem mensagem.');
    });

    it('mostra as mudanças de status em ordem cronológica', async () => {
      responderCom(
        criarDoacao({
          status: 'APROVADO',
          eventos: [
            {
              statusAnterior: 'PENDENTE',
              statusNovo: 'APROVADO',
              origem: 'SIMULACAO',
              criadoEm: '2026-11-30T15:05:00.000Z',
            },
            {
              statusAnterior: null,
              statusNovo: 'PENDENTE',
              origem: 'API',
              criadoEm: '2026-11-30T15:00:00.000Z',
            },
          ],
        }),
      );
      const { site } = await abrirSite(CAMINHO);
      const eventos = site.findAll('[data-evento]');

      expect(eventos).toHaveLength(2);
      expect(eventos[0]?.text()).toContain('Doação criada');
      expect(eventos[1]?.text()).toContain('Aprovado');
      expect(eventos[1]?.text()).toContain('Simulação de testes');
    });

    it('mostra a página de não encontrada no 404', async () => {
      preparar(() => ({
        codigo: 404,
        corpo: { mensagem: 'Pagamento não encontrado.' },
      }));
      const { site } = await abrirSite(CAMINHO);

      expect(site.get('h1').text()).toBe('Doação não encontrada');
    });

    it('mostra o erro e tenta de novo', async () => {
      let falhar = true;
      preparar(() =>
        falhar
          ? { codigo: 500 }
          : { codigo: 200, corpo: criarDoacao({ status: 'APROVADO' }) },
      );
      const { site } = await abrirSite(CAMINHO);

      expect(site.get('main [role="alert"]').text()).toContain('problemas');
      falhar = false;
      await obterBotao(site, 'Tentar novamente').trigger('click');
      await flushPromises();

      expect(site.get('h1').text()).toContain('Horta');
    });
  });

  describe('código PIX', () => {
    it('mostra o código, o QR Code e o botão de copiar enquanto está pendente', async () => {
      responderCom(criarDoacao());
      const { site } = await abrirSite(CAMINHO);

      expect(site.get<HTMLTextAreaElement>('textarea').element.value).toBe(
        CODIGO_PIX,
      );
      expect(site.get('img').attributes('src')).toBe(
        'data:image/png;base64,AAAA',
      );
      expect(textos(site)).toContain('Copiar código PIX');
    });

    it.each([
      'APROVADO',
      'RECUSADO',
      'EXPIRADO',
      'CANCELADO',
      'ESTORNADO',
    ] as const)('não mostra o PIX quando o status é %s', async (status) => {
      responderCom(criarDoacao({ status }));
      const { site } = await abrirSite(CAMINHO);

      expect(site.find('textarea').exists()).toBe(false);
      expect(site.find('img').exists()).toBe(false);
    });

    it('explica e não mostra o QR Code quando não há código', async () => {
      responderCom(criarDoacao({ codigoPix: null }));
      const { site } = await abrirSite(CAMINHO);

      expect(site.get('[data-sem-pix]').text()).toContain(
        'ainda não tem um código PIX',
      );
      expect(site.find('img').exists()).toBe(false);
      expect(textos(site)).not.toContain('Copiar código PIX');
    });

    it('copia o código e avisa', async () => {
      const escrever = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: escrever },
      });
      responderCom(criarDoacao());
      const { site } = await abrirSite(CAMINHO);

      await obterBotao(site, 'Copiar código PIX').trigger('click');
      await flushPromises();

      expect(escrever).toHaveBeenCalledWith(CODIGO_PIX);
      expect(site.get('[data-resultado-copia]').text()).toBe(
        'Código PIX copiado.',
      );
    });

    it('permite copiar manualmente quando a cópia automática falha', async () => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: vi.fn().mockRejectedValue(new Error('negado')) },
      });
      responderCom(criarDoacao());
      const { site } = await abrirSite(CAMINHO);

      await obterBotao(site, 'Copiar código PIX').trigger('click');
      await flushPromises();

      const campo = site.get<HTMLTextAreaElement>('textarea').element;
      expect(site.get('[data-resultado-copia]').text()).toContain(
        'copie com Ctrl+C',
      );
      expect(document.activeElement).toBe(campo);
      expect(campo.selectionStart).toBe(0);
      expect(campo.selectionEnd).toBe(CODIGO_PIX.length);
    });

    it('mostra o código mesmo quando o QR Code não pode ser gerado', async () => {
      const { gerarQrCode } = await import('@/servicos/qr-code');
      vi.mocked(gerarQrCode).mockRejectedValueOnce(new Error('longo demais'));
      responderCom(criarDoacao());
      const { site } = await abrirSite(CAMINHO);

      expect(site.find('[data-falha-qr]').exists()).toBe(true);
      expect(site.find('img').exists()).toBe(false);
      expect(site.find('textarea').exists()).toBe(true);
    });
  });

  describe('ações disponíveis por status', () => {
    it('em PENDENTE oferece cancelar e a área de simulação', async () => {
      responderCom(criarDoacao());
      const { site } = await abrirSite(CAMINHO);

      expect(textos(site)).toEqual(
        expect.arrayContaining([
          'Cancelar doação',
          'Simular aprovação',
          'Simular recusa',
          'Simular expiração',
        ]),
      );
      expect(textos(site)).not.toContain('Estornar doação');
      expect(site.get('[data-simulacao] h2').text()).toContain(
        'Ambiente de testes',
      );
    });

    it('em APROVADO oferece só estornar', async () => {
      responderCom(criarDoacao({ status: 'APROVADO' }));
      const { site } = await abrirSite(CAMINHO);

      expect(textos(site)).toContain('Estornar doação');
      expect(textos(site)).not.toContain('Cancelar doação');
      expect(site.find('[data-simulacao]').exists()).toBe(false);
    });

    it.each([
      'RECUSADO',
      'FALHOU',
      'EXPIRADO',
      'CANCELADO',
      'ESTORNADO',
    ] as const)('em %s não oferece nenhuma ação', async (status) => {
      responderCom(criarDoacao({ status }));
      const { site } = await abrirSite(CAMINHO);
      const botoes = textos(site);

      expect(botoes).not.toContain('Cancelar doação');
      expect(botoes).not.toContain('Estornar doação');
      expect(site.find('[data-simulacao]').exists()).toBe(false);
    });
  });

  describe('confirmação', () => {
    it('abre a janela com o foco em "Voltar" e devolve o foco com Esc', async () => {
      const adaptador = responderCom(criarDoacao());
      const { site } = await abrirSite(CAMINHO);
      const abrir = obterBotao(site, 'Cancelar doação');
      (abrir.element as HTMLElement).focus();

      await abrir.trigger('click');
      const janela = site.get('[role="dialog"]');

      expect(janela.attributes('aria-modal')).toBe('true');
      expect(janela.attributes('aria-labelledby')).toBeTruthy();
      expect(focado()).toBe('Voltar');

      pressionar('Escape');
      await flushPromises();

      expect(site.find('[role="dialog"]').exists()).toBe(false);
      expect(document.activeElement).toBe(abrir.element);
      expect(chamadas(adaptador, 'post', '/cancelar')).toHaveLength(0);
    });

    it('mantém o foco dentro da janela com Tab e Shift+Tab', async () => {
      responderCom(criarDoacao());
      const { site } = await abrirSite(CAMINHO);
      await obterBotao(site, 'Cancelar doação').trigger('click');

      expect(focado()).toBe('Voltar');
      pressionar('Tab', true);
      expect(focado()).toBe('Sim, cancelar doação');
      pressionar('Tab');
      expect(focado()).toBe('Voltar');
    });

    it('"Voltar" fecha a janela sem chamar a API', async () => {
      const adaptador = responderCom(criarDoacao());
      const { site } = await abrirSite(CAMINHO);
      await obterBotao(site, 'Cancelar doação').trigger('click');

      await obterBotao(site, 'Voltar').trigger('click');

      expect(site.find('[role="dialog"]').exists()).toBe(false);
      expect(chamadas(adaptador, 'post', '/cancelar')).toHaveLength(0);
    });

    it('cancela depois de confirmar e mostra o novo status', async () => {
      const adaptador = preparar((requisicao) =>
        requisicao.method === 'post'
          ? { codigo: 200, corpo: criarDoacao({ status: 'CANCELADO' }) }
          : { codigo: 200, corpo: criarDoacao() },
      );
      const { site } = await abrirSite(CAMINHO);
      await obterBotao(site, 'Cancelar doação').trigger('click');

      await obterBotao(site, 'Sim, cancelar doação').trigger('click');
      await flushPromises();

      expect(
        chamadas(adaptador, 'post', `/pagamentos/${ID_DOACAO}/cancelar`),
      ).toHaveLength(1);
      expect(site.find('[role="dialog"]').exists()).toBe(false);
      expect(
        site.get('#titulo-status').element.parentElement?.textContent,
      ).toContain('Cancelado');
      expect(textos(site)).not.toContain('Cancelar doação');
      expect(site.get('[data-anuncio]').text()).toBe(
        'Status da doação atualizado: Cancelado.',
      );
      expect(focado()).not.toBe('');
      expect(document.activeElement).not.toBe(document.body);
    });

    it('estorna depois de confirmar', async () => {
      const adaptador = preparar((requisicao) =>
        requisicao.method === 'post'
          ? { codigo: 200, corpo: criarDoacao({ status: 'ESTORNADO' }) }
          : { codigo: 200, corpo: criarDoacao({ status: 'APROVADO' }) },
      );
      const { site } = await abrirSite(CAMINHO);
      await obterBotao(site, 'Estornar doação').trigger('click');
      expect(site.get('[role="dialog"]').text()).toContain(
        'Estornar esta doação?',
      );

      await obterBotao(site, 'Sim, estornar doação').trigger('click');
      await flushPromises();

      expect(chamadas(adaptador, 'post', '/estornar')).toHaveLength(1);
      expect(
        site.get('#titulo-status').element.parentElement?.textContent,
      ).toContain('Estornado');
    });

    it('desabilita as ações durante o envio', async () => {
      const envio = criarDeferido<RespostaFalsa>();
      preparar((requisicao) =>
        requisicao.method === 'post'
          ? envio.promessa
          : { codigo: 200, corpo: criarDoacao() },
      );
      const { site } = await abrirSite(CAMINHO);
      await obterBotao(site, 'Cancelar doação').trigger('click');
      await obterBotao(site, 'Sim, cancelar doação').trigger('click');
      await flushPromises();

      const desabilitados = site
        .findAll('button')
        .filter((botao) => botao.attributes('disabled') !== undefined)
        .map((botao) => botao.text());
      expect(desabilitados).toEqual(
        expect.arrayContaining([
          'Voltar',
          'Cancelar doação',
          'Simular aprovação',
          'Simular recusa',
          'Simular expiração',
        ]),
      );
      expect(site.get('[role="dialog"]').text()).toContain('Enviando…');
      pressionar('Escape');
      await flushPromises();
      expect(site.find('[role="dialog"]').exists()).toBe(true);

      envio.resolver({
        codigo: 200,
        corpo: criarDoacao({ status: 'CANCELADO' }),
      });
      await flushPromises();
      expect(site.find('[role="dialog"]').exists()).toBe(false);
    });

    it('explica o 409 e atualiza a doação', async () => {
      let consultas = 0;
      preparar((requisicao) => {
        if (requisicao.method === 'post') {
          return { codigo: 409, corpo: { mensagem: 'Conflito.' } };
        }

        consultas += 1;
        return {
          codigo: 200,
          corpo: criarDoacao({
            status: consultas === 1 ? 'PENDENTE' : 'APROVADO',
          }),
        };
      });
      const { site } = await abrirSite(CAMINHO);
      await obterBotao(site, 'Cancelar doação').trigger('click');
      await obterBotao(site, 'Sim, cancelar doação').trigger('click');
      await flushPromises();

      expect(site.get('main [role="alert"]').text()).toContain(
        'O status da doação mudou',
      );
      expect(
        site.get('#titulo-status').element.parentElement?.textContent,
      ).toContain('Aprovado');
      expect(textos(site)).toContain('Estornar doação');
    });
  });

  describe('simulação', () => {
    it('envia o resultado escolhido', async () => {
      const adaptador = preparar((requisicao) =>
        requisicao.method === 'post'
          ? { codigo: 200, corpo: criarDoacao({ status: 'RECUSADO' }) }
          : { codigo: 200, corpo: criarDoacao() },
      );
      const { site } = await abrirSite(CAMINHO);

      await obterBotao(site, 'Simular recusa').trigger('click');
      await flushPromises();

      const [envio] = chamadas(adaptador, 'post', '/simular');
      expect(JSON.parse(String(envio?.data))).toEqual({
        resultado: 'RECUSADO',
      });
      expect(
        site.get('#titulo-status').element.parentElement?.textContent,
      ).toContain('Recusado');
    });

    it('explica quando a simulação está desligada na API (403)', async () => {
      preparar((requisicao) =>
        requisicao.method === 'post'
          ? { codigo: 403, corpo: { mensagem: 'Proibido.' } }
          : { codigo: 200, corpo: criarDoacao() },
      );
      const { site } = await abrirSite(CAMINHO);

      await obterBotao(site, 'Simular aprovação').trigger('click');
      await flushPromises();

      expect(site.get('main [role="alert"]').text()).toContain(
        'simulação de pagamentos está desligada',
      );
      expect(
        site.get('#titulo-status').element.parentElement?.textContent,
      ).toContain('Pendente');
    });
  });

  describe('atualização automática', () => {
    it('mostra o novo status, anuncia a mudança e remove o PIX', async () => {
      vi.useFakeTimers();
      let consultas = 0;
      preparar(() => {
        consultas += 1;
        return {
          codigo: 200,
          corpo: criarDoacao({
            status: consultas === 1 ? 'PENDENTE' : 'APROVADO',
          }),
        };
      });
      const { site } = await abrirSite(CAMINHO);
      expect(site.get('[data-anuncio]').text()).toBe('');

      await vi.advanceTimersByTimeAsync(3000);
      await flushPromises();

      expect(site.get('[data-anuncio]').text()).toBe(
        'Status da doação atualizado: Aprovado.',
      );
      expect(site.find('textarea').exists()).toBe(false);
      expect(textos(site)).toContain('Estornar doação');
    });

    it('mostra "Tentar novamente" depois de 3 falhas e mantém os dados na tela', async () => {
      vi.useFakeTimers();
      let consultas = 0;
      preparar(() => {
        consultas += 1;
        return consultas === 1
          ? { codigo: 200, corpo: criarDoacao() }
          : SEM_CONEXAO;
      });
      const { site } = await abrirSite(CAMINHO);

      for (let vez = 0; vez < 3; vez += 1) {
        await vi.advanceTimersByTimeAsync(3000);
        await flushPromises();
      }

      expect(site.get('[data-atualizacao-pausada]').text()).toContain(
        'Tentar novamente',
      );
      expect(site.get('[data-atualizacao-pausada]').text()).toContain(
        'desatualizadas',
      );
      expect(site.get('h1').text()).toContain('Horta');
      expect(site.find('textarea').exists()).toBe(true);
    });
  });
});
