import {
  contarCaracteres,
  validarCadastro,
  validarDoacao,
  validarLogin,
} from './validacoes';

const DADOS = {
  nome: 'Maria Silva',
  email: 'maria@exemplo.com',
  senha: 'senha-segura-123',
};
const ERRO_NOME = 'O nome deve ter de 2 a 120 caracteres válidos.';
const ERRO_EMAIL = 'Informe um e-mail válido.';
const ERRO_EMAIL_LONGO = 'O e-mail deve ter até 254 caracteres.';
const ERRO_SENHA_CURTA = 'A senha deve ter pelo menos 8 caracteres.';
const ERRO_SENHA_LONGA =
  'A senha deve ter no máximo 72 bytes (acentos e emojis ocupam mais de 1 byte).';

describe('validarCadastro', () => {
  it.each([
    ['comuns', {}],
    ['com espaços nas pontas', { nome: '  Al ', email: ' MARIA@Exemplo.COM ' }],
    ['nos limites mínimos', { nome: 'Al', senha: '12345678' }],
    ['nos limites máximos', { nome: '😀'.repeat(120), senha: 'á'.repeat(36) }],
    ['com senha de 72 bytes', { senha: 'a'.repeat(72) }],
    ['com senha de 8 emojis', { senha: '😀'.repeat(8) }],
    ['com senha só de espaços', { senha: ' '.repeat(8) }],
    ['com acento no e-mail', { email: 'joão@exemplo.com' }],
  ])('aceita dados %s', (_caso, alteracao) => {
    expect(validarCadastro({ ...DADOS, ...alteracao })).toEqual({});
  });

  it.each([
    ['nome vazio', { nome: '' }, { nome: ERRO_NOME }],
    ['nome curto', { nome: 'M' }, { nome: ERRO_NOME }],
    ['nome só com espaços', { nome: '     ' }, { nome: ERRO_NOME }],
    ['nome longo', { nome: 'a'.repeat(121) }, { nome: ERRO_NOME }],
    ['nome com caractere nulo', { nome: 'Ana\u0000' }, { nome: ERRO_NOME }],
    ['e-mail vazio', { email: '' }, { email: ERRO_EMAIL }],
    ['e-mail sem domínio', { email: 'maria' }, { email: ERRO_EMAIL }],
    ['e-mail sem TLD', { email: 'maria@exemplo' }, { email: ERRO_EMAIL }],
    [
      'e-mail com espaço no meio',
      { email: 'maria silva@exemplo.com' },
      { email: ERRO_EMAIL },
    ],
    [
      'e-mail com Unicode malformado',
      { email: '\ud800@exemplo.com' },
      { email: ERRO_EMAIL },
    ],
    [
      'e-mail longo',
      { email: `${'a'.repeat(243)}@exemplo.com` },
      { email: ERRO_EMAIL_LONGO },
    ],
    ['senha vazia', { senha: '' }, { senha: ERRO_SENHA_CURTA }],
    ['senha curta', { senha: '1234567' }, { senha: ERRO_SENHA_CURTA }],
    [
      'senha com 7 emojis',
      { senha: '😀'.repeat(7) },
      { senha: ERRO_SENHA_CURTA },
    ],
    [
      'senha com 73 bytes',
      { senha: 'a'.repeat(73) },
      { senha: ERRO_SENHA_LONGA },
    ],
    [
      'senha com 37 "á"',
      { senha: 'á'.repeat(37) },
      { senha: ERRO_SENHA_LONGA },
    ],
  ])('recusa %s', (_caso, alteracao, erros) => {
    expect(validarCadastro({ ...DADOS, ...alteracao })).toEqual(erros);
  });

  it('aponta todos os campos inválidos de uma vez', () => {
    expect(validarCadastro({ nome: '', email: '', senha: '' })).toEqual({
      nome: ERRO_NOME,
      email: ERRO_EMAIL,
      senha: ERRO_SENHA_CURTA,
    });
  });
});

describe('validarLogin', () => {
  it.each(['1', ' ', 'a'.repeat(100)])(
    'aceita a senha "%s", sem as regras do cadastro',
    (senha) => {
      expect(validarLogin({ email: DADOS.email, senha })).toEqual({});
    },
  );

  it('exige e-mail válido e senha preenchida', () => {
    expect(validarLogin({ email: 'maria', senha: '' })).toEqual({
      email: ERRO_EMAIL,
      senha: 'Informe a senha.',
    });
  });
});

describe('validarDoacao', () => {
  it('aceita valor e mensagem válidos', () => {
    expect(validarDoacao({ valor: '39,90', mensagem: 'Parabéns!' })).toEqual({
      valor: undefined,
      mensagem: undefined,
    });
  });

  it('aceita mensagem vazia, com 280 caracteres e com quebras de linha', () => {
    expect(
      validarDoacao({ valor: '10', mensagem: '' }).mensagem,
    ).toBeUndefined();
    expect(
      validarDoacao({ valor: '10', mensagem: '😀'.repeat(280) }).mensagem,
    ).toBeUndefined();
    expect(
      validarDoacao({ valor: '10', mensagem: 'a\r\nb\tc' }).mensagem,
    ).toBeUndefined();
  });

  it('recusa mensagem com 281 caracteres e com caracteres de controle', () => {
    expect(
      validarDoacao({ valor: '10', mensagem: '😀'.repeat(281) }).mensagem,
    ).toBe('A mensagem deve ter até 280 caracteres.');
    expect(validarDoacao({ valor: '10', mensagem: 'a\u0000b' }).mensagem).toBe(
      'A mensagem tem caracteres que não são aceitos.',
    );
  });

  it('não conta os espaços das pontas', () => {
    expect(contarCaracteres('  ola  ')).toBe(3);
  });

  it('mostra o erro do valor', () => {
    expect(validarDoacao({ valor: '39.90', mensagem: '' }).valor).toContain(
      'Use o formato',
    );
  });
});
