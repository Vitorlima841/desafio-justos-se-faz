import type { ValidationError } from '@nestjs/common';
import { criarErroValidacao } from './erro-validacao.js';

describe('criarErroValidacao', () => {
  function obterMensagens(erros: ValidationError[]): unknown {
    const resposta = criarErroValidacao(erros).getResponse();
    return (resposta as { message: unknown }).message;
  }

  it('mantém as mensagens definidas nos campos', () => {
    const erro = {
      property: 'email',
      constraints: { isEmail: 'Informe um e-mail válido.' },
    };

    expect(obterMensagens([erro])).toEqual(['Informe um e-mail válido.']);
  });

  it('traduz a mensagem de campo não permitido', () => {
    const erro = {
      property: 'admin',
      constraints: { whitelistValidation: 'property admin should not exist' },
    };

    expect(obterMensagens([erro])).toEqual([
      'O campo "admin" não é permitido.',
    ]);
  });

  it('inclui as mensagens de objetos aninhados', () => {
    const erro = {
      property: 'endereco',
      children: [
        { property: 'cidade', constraints: { minLength: 'Informe a cidade.' } },
      ],
    };

    expect(obterMensagens([erro])).toEqual(['Informe a cidade.']);
  });
});
