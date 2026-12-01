import { mount } from '@vue/test-utils';
import BarraProgresso from './BarraProgresso.vue';

function montar(percentual: number) {
  const barra = mount(BarraProgresso, {
    props: { percentual, rotulo: 'Progresso da campanha' },
  });
  return {
    barra: barra.get('[role="progressbar"]'),
    preenchimento: barra.get('[data-preenchimento]'),
  };
}

describe('BarraProgresso', () => {
  it.each([
    [0, 0],
    [25, 25],
    [100, 100],
    [130, 100],
    [100000, 100],
    [-5, 0],
  ])('com %s%% preenche %s%%', (percentual, preenchido) => {
    const { barra, preenchimento } = montar(percentual);

    expect(preenchimento.attributes('style')).toContain(
      `width: ${preenchido}%`,
    );
    expect(barra.attributes('aria-valuenow')).toBe(String(preenchido));
  });

  it('informa o percentual real aos leitores de tela', () => {
    const { barra } = montar(130);

    expect(barra.attributes()).toMatchObject({
      'aria-label': 'Progresso da campanha',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-valuetext': '130% da meta',
    });
  });
});
