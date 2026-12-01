import type { Campanha } from '@/tipos/campanha';

export const HORTA: Campanha = {
  id: '0b0f2f0e-6f0c-4a52-9d3e-0a4c0a8f7c11',
  slug: 'horta-na-escola',
  titulo: 'Horta na escola municipal',
  descricao: 'Ferramentas e sementes para a horta dos alunos.',
  urlImagem: null,
  valorMeta: '2500.00',
  valorArrecadado: '639.90',
  percentual: 25,
  totalDoacoes: 12,
};

export const ABRIGO: Campanha = {
  id: '1c1f2f0e-6f0c-4a52-9d3e-0a4c0a8f7c22',
  slug: 'abrigo-de-animais',
  titulo: 'Ração para o abrigo de animais',
  descricao: 'Três meses de ração e vacinas para os animais acolhidos.',
  urlImagem: null,
  valorMeta: '3000.00',
  valorArrecadado: '3900.00',
  percentual: 130,
  totalDoacoes: 1,
};

export const DOACAO_CRIADA = {
  id: '5d0c1c8e-3a55-4b0e-9a43-6d1f0f4b7a10',
  valor: '39.90',
  status: 'PENDENTE',
};
