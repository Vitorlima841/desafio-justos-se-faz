import { Ambiente, validarVariaveisAmbiente } from './variaveis-ambiente.js';

const DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/juntos';
const JWT_SECRET = 'segredo-ficticio-com-mais-de-32-caracteres';
const JUNTOSEFAZ_TOKEN = 'token-ficticio';
const WEBHOOK_SECRET = 'segredo-ficticio-usado-para-assinar-webhooks';
const OBRIGATORIAS = {
  DATABASE_URL,
  JWT_SECRET,
  JUNTOSEFAZ_TOKEN,
  WEBHOOK_SECRET,
};

describe('validarVariaveisAmbiente', () => {
  it('aplica os valores padrão quando só as obrigatórias são informadas', () => {
    const variaveis = validarVariaveisAmbiente(OBRIGATORIAS);

    expect(variaveis.NODE_ENV).toBe(Ambiente.Desenvolvimento);
    expect(variaveis.PORT).toBe(3000);
    expect(variaveis.JWT_EXPIRES_IN_SECONDS).toBe(3600);
    expect(variaveis.CORS_ORIGIN).toBe('http://localhost:5173');
    expect(variaveis.JUNTOSEFAZ_TIMEOUT_MS).toBe(10000);
    expect(variaveis.PAYMENT_SIMULATION_ENABLED).toBe(false);
  });

  it('converte números que chegam como texto do process.env', () => {
    const variaveis = validarVariaveisAmbiente({
      ...OBRIGATORIAS,
      PORT: '8080',
      JWT_EXPIRES_IN_SECONDS: '900',
      JUNTOSEFAZ_TIMEOUT_MS: '5000',
    });

    expect(variaveis.PORT).toBe(8080);
    expect(variaveis.JWT_EXPIRES_IN_SECONDS).toBe(900);
    expect(variaveis.JUNTOSEFAZ_TIMEOUT_MS).toBe(5000);
  });

  it.each([
    ['true', true],
    ['false', false],
  ])(
    'converte PAYMENT_SIMULATION_ENABLED="%s" em booleano',
    (texto, esperado) => {
      const variaveis = validarVariaveisAmbiente({
        ...OBRIGATORIAS,
        PAYMENT_SIMULATION_ENABLED: texto,
      });

      expect(variaveis.PAYMENT_SIMULATION_ENABLED).toBe(esperado);
    },
  );

  it.each(['', '0', '1', 'TRUE', 'sim', ' true'])(
    'recusa PAYMENT_SIMULATION_ENABLED igual a "%s"',
    (texto) => {
      expect(() =>
        validarVariaveisAmbiente({
          ...OBRIGATORIAS,
          PAYMENT_SIMULATION_ENABLED: texto,
        }),
      ).toThrow(/PAYMENT_SIMULATION_ENABLED deve ser true ou false/);
    },
  );

  it('recusa a inicialização sem DATABASE_URL', () => {
    expect(() =>
      validarVariaveisAmbiente({ ...OBRIGATORIAS, DATABASE_URL: undefined }),
    ).toThrow(/DATABASE_URL/);
  });

  it('recusa DATABASE_URL que não é do PostgreSQL', () => {
    expect(() =>
      validarVariaveisAmbiente({
        ...OBRIGATORIAS,
        DATABASE_URL: 'mysql://localhost/db',
      }),
    ).toThrow(/DATABASE_URL/);
  });

  describe('JWT_SECRET e WEBHOOK_SECRET', () => {
    it('são recusados quando têm o mesmo valor', () => {
      const segredo = 'segredo-ficticio-repetido-nos-dois-campos';

      expect(() =>
        validarVariaveisAmbiente({
          ...OBRIGATORIAS,
          JWT_SECRET: segredo,
          WEBHOOK_SECRET: segredo,
        }),
      ).toThrow('WEBHOOK_SECRET deve ser diferente de JWT_SECRET');
    });

    it('não repetem o valor na mensagem de erro', () => {
      const segredo = 'segredo-ficticio-repetido-nos-dois-campos';
      let mensagem = '';

      try {
        validarVariaveisAmbiente({
          ...OBRIGATORIAS,
          JWT_SECRET: segredo,
          WEBHOOK_SECRET: segredo,
        });
      } catch (erro) {
        mensagem = String(erro);
      }

      expect(mensagem).not.toContain(segredo);
    });

    it('são aceitos quando são diferentes', () => {
      expect(() => validarVariaveisAmbiente(OBRIGATORIAS)).not.toThrow();
    });
  });

  describe.each(['JWT_SECRET', 'WEBHOOK_SECRET'])('%s', (variavel) => {
    it.each([
      ['ausente', undefined],
      ['vazio', ''],
      ['com 31 caracteres', 'a'.repeat(31)],
    ])('é recusado quando está %s', (_caso, segredo) => {
      expect(() =>
        validarVariaveisAmbiente({ ...OBRIGATORIAS, [variavel]: segredo }),
      ).toThrow(`${variavel} deve ter pelo menos 32 caracteres`);
    });

    it('é aceito com 32 caracteres', () => {
      expect(() =>
        validarVariaveisAmbiente({
          ...OBRIGATORIAS,
          [variavel]: 'a'.repeat(32),
        }),
      ).not.toThrow();
    });

    it('não aparece na mensagem de erro quando é recusado', () => {
      const segredo = 'segredo-curto';
      let mensagem = '';

      try {
        validarVariaveisAmbiente({ ...OBRIGATORIAS, [variavel]: segredo });
      } catch (erro) {
        mensagem = String(erro);
      }

      expect(mensagem).toContain(variavel);
      expect(mensagem).not.toContain(segredo);
    });
  });

  it.each([
    ['ausente', undefined],
    ['vazio', ''],
    ['só com espaços', '   '],
    ['com espaço no meio', 'token ficticio'],
    ['com quebra de linha', 'token-ficticio\n'],
  ])('recusa JUNTOSEFAZ_TOKEN %s', (_caso, token) => {
    expect(() =>
      validarVariaveisAmbiente({ ...OBRIGATORIAS, JUNTOSEFAZ_TOKEN: token }),
    ).toThrow(/JUNTOSEFAZ_TOKEN é obrigatório .* preencha o \.env/);
  });

  it('não mostra o JUNTOSEFAZ_TOKEN recusado na mensagem de erro', () => {
    const token = 'token-secreto\ncom-quebra';
    let mensagem = '';

    try {
      validarVariaveisAmbiente({ ...OBRIGATORIAS, JUNTOSEFAZ_TOKEN: token });
    } catch (erro) {
      mensagem = String(erro);
    }

    expect(mensagem).toContain('JUNTOSEFAZ_TOKEN');
    expect(mensagem).not.toContain('token-secreto');
  });

  it.each(['0', '-1', '1.5', '1h'])(
    'recusa JWT_EXPIRES_IN_SECONDS igual a "%s"',
    (validade) => {
      expect(() =>
        validarVariaveisAmbiente({
          ...OBRIGATORIAS,
          JWT_EXPIRES_IN_SECONDS: validade,
        }),
      ).toThrow(/JWT_EXPIRES_IN_SECONDS/);
    },
  );

  it('recusa porta fora do intervalo válido', () => {
    expect(() =>
      validarVariaveisAmbiente({ ...OBRIGATORIAS, PORT: '70000' }),
    ).toThrow(/PORT/);
  });

  it('usa 0 como padrão de TRUST_PROXY_HOPS e converte o valor informado', () => {
    expect(validarVariaveisAmbiente(OBRIGATORIAS).TRUST_PROXY_HOPS).toBe(0);
    expect(
      validarVariaveisAmbiente({ ...OBRIGATORIAS, TRUST_PROXY_HOPS: '1' })
        .TRUST_PROXY_HOPS,
    ).toBe(1);
  });

  it.each(['-1', '11', 'abc', '1.5'])(
    'recusa TRUST_PROXY_HOPS inválido (%s)',
    (valor) => {
      expect(() =>
        validarVariaveisAmbiente({ ...OBRIGATORIAS, TRUST_PROXY_HOPS: valor }),
      ).toThrow(/TRUST_PROXY_HOPS/);
    },
  );

  it('recusa NODE_ENV desconhecido', () => {
    expect(() =>
      validarVariaveisAmbiente({ ...OBRIGATORIAS, NODE_ENV: 'staging' }),
    ).toThrow(/NODE_ENV/);
  });
});
