import type { RouteRecordRaw } from 'vue-router';
import PaginaCadastro from '@/paginas/PaginaCadastro.vue';
import PaginaDoacoes from '@/paginas/PaginaDoacoes.vue';
import PaginaInicial from '@/paginas/PaginaInicial.vue';
import PaginaLogin from '@/paginas/PaginaLogin.vue';
import PaginaNaoEncontrada from '@/paginas/PaginaNaoEncontrada.vue';

export const paginas: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'inicio',
    component: PaginaInicial,
  },
  {
    path: '/login',
    name: 'login',
    component: PaginaLogin,
    meta: { titulo: 'Entrar', somenteVisitante: true },
  },
  {
    path: '/cadastro',
    name: 'cadastro',
    component: PaginaCadastro,
    meta: { titulo: 'Cadastrar', somenteVisitante: true },
  },
  {
    path: '/doacoes',
    name: 'doacoes',
    component: PaginaDoacoes,
    meta: { titulo: 'Minhas doações', exigeLogin: true },
  },
  {
    path: '/:caminho(.*)*',
    name: 'nao-encontrada',
    component: PaginaNaoEncontrada,
    meta: { titulo: 'Página não encontrada' },
  },
];
