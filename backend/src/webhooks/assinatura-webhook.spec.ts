import {
  assinaturasSaoIguais,
  calcularAssinatura,
  obterTimestampAtual,
  timestampEstaNoPrazo,
} from './assinatura-webhook.js';

const SEGREDO = 'segredo-ficticio-com-mais-de-32-caracteres';
const TIMESTAMP = '1700000000';
const CORPO = '{"idEvento":"evt_123"}';
const ASSINATURA_DO_OPENSSL =
  '4166f2e37e43742cca0e9e7fc6e76bcbecb0a88f945044cdeaf2e05a2f0f9aaf';

describe('calcularAssinatura', () => {
  it('gera a mesma assinatura que o OpenSSL para "timestamp.corpo"', () => {
    expect(calcularAssinatura(SEGREDO, TIMESTAMP, CORPO)).toBe(
      ASSINATURA_DO_OPENSSL,
    );
    expect(calcularAssinatura(SEGREDO, TIMESTAMP, Buffer.from(CORPO))).toBe(
      ASSINATURA_DO_OPENSSL,
    );
  });

  it.each([
    ['o segredo', 'outro-segredo', TIMESTAMP, CORPO],
    ['o timestamp', SEGREDO, '1700000001', CORPO],
    ['um espaço do corpo', SEGREDO, TIMESTAMP, '{"idEvento": "evt_123"}'],
  ])('muda quando %s muda', (_caso, segredo, timestamp, corpo) => {
    expect(calcularAssinatura(segredo, timestamp, corpo)).not.toBe(
      ASSINATURA_DO_OPENSSL,
    );
  });
});

describe('assinaturasSaoIguais', () => {
  it('aceita a assinatura esperada', () => {
    expect(
      assinaturasSaoIguais(ASSINATURA_DO_OPENSSL, ASSINATURA_DO_OPENSSL),
    ).toBe(true);
  });

  it.each([
    ['vazia', ''],
    ['com outro valor', 'a'.repeat(64)],
    ['com um caractere a menos', ASSINATURA_DO_OPENSSL.slice(1)],
    ['com um caractere a mais', `${ASSINATURA_DO_OPENSSL}0`],
    ['com um byte a mais', `${ASSINATURA_DO_OPENSSL}00`],
    ['com letra fora do hexadecimal', `${ASSINATURA_DO_OPENSSL.slice(1)}g`],
    ['com letras maiúsculas', ASSINATURA_DO_OPENSSL.toUpperCase()],
    ['com quebra de linha no final', `${ASSINATURA_DO_OPENSSL}\n`],
    ['com 64 caracteres de mais de 1 byte', 'é'.repeat(64)],
  ])('recusa uma assinatura %s, sem lançar erro', (_caso, recebida) => {
    expect(assinaturasSaoIguais(recebida, ASSINATURA_DO_OPENSSL)).toBe(false);
  });
});

describe('timestampEstaNoPrazo', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: Number(TIMESTAMP) * 1000 + 999 });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('usa a data e a hora atuais em segundos', () => {
    expect(obterTimestampAtual()).toBe(Number(TIMESTAMP));
  });

  it.each([-300, -1, 0, 1, 300])(
    'aceita %i segundos de diferença',
    (diferenca) => {
      expect(timestampEstaNoPrazo(String(Number(TIMESTAMP) + diferenca))).toBe(
        true,
      );
    },
  );

  it.each([-301, 301])('recusa %i segundos de diferença', (diferenca) => {
    expect(timestampEstaNoPrazo(String(Number(TIMESTAMP) + diferenca))).toBe(
      false,
    );
  });

  it.each([
    ['vazio', ''],
    ['em milissegundos', `${TIMESTAMP}000`],
    ['decimal', `${TIMESTAMP}.5`],
    ['negativo', `-${TIMESTAMP}`],
    ['com espaço', ` ${TIMESTAMP}`],
    ['em notação científica', '1.7e9'],
    ['em texto', 'agora'],
    ['com mais dígitos do que um número comporta', '9'.repeat(400)],
  ])('recusa um timestamp %s', (_caso, timestamp) => {
    expect(timestampEstaNoPrazo(timestamp)).toBe(false);
  });
});
