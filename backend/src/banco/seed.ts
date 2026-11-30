import { Campanha } from '../campanhas/campanha.entity.js';
import conexao from './conexao.js';

const campanhas = [
  {
    slug: 'biblioteca-comunitaria',
    titulo: 'Biblioteca comunitária do bairro',
    descricao:
      'Compra de livros, estantes e pufes para transformar a sala da associação de moradores em uma biblioteca aberta.',
    valorMeta: '5000.00',
  },
  {
    slug: 'abrigo-de-animais',
    titulo: 'Ração para o abrigo de animais',
    descricao:
      'Três meses de ração e vacinas para os 40 cães e gatos acolhidos pelo abrigo voluntário.',
    valorMeta: '3000.00',
  },
  {
    slug: 'horta-na-escola',
    titulo: 'Horta na escola municipal',
    descricao:
      'Ferramentas, sementes e um sistema de irrigação para a horta pedagógica dos alunos do ensino fundamental.',
    valorMeta: '2500.00',
  },
  {
    slug: 'kits-de-inverno',
    titulo: 'Kits de inverno',
    descricao:
      'Cobertores, meias e agasalhos para distribuir às pessoas em situação de rua durante o inverno.',
    valorMeta: '4000.00',
  },
];

await conexao.initialize();

try {
  await conexao.getRepository(Campanha).upsert(campanhas, ['slug']);
  console.log(`Seed concluído: ${campanhas.length} campanhas.`);
} finally {
  await conexao.destroy();
}
