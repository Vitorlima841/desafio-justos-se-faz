import {
  createRouter,
  type RouteLocationNormalized,
  type RouteLocationRaw,
  type Router,
  type RouterHistory,
} from 'vue-router';
import { usarAvisos } from '@/estados/avisos';
import { usarSessao } from '@/estados/sessao';
import { aoRecusarSessao } from '@/servicos/api';
import { obterCaminhoInterno } from '@/servicos/caminho-interno';
import { paginas } from './paginas';

const NOME_SITE = 'Elo Solidário';

export function criarRoteador(historico: RouterHistory): Router {
  const roteador = createRouter({
    history: historico,
    routes: paginas,
    scrollBehavior: (_destino, _origem, posicaoSalva) =>
      posicaoSalva ?? { top: 0 },
  });
  let ultimoDestino: RouteLocationNormalized = roteador.currentRoute.value;

  roteador.beforeEach((destino) => {
    ultimoDestino = destino;
    return protegerPagina(destino);
  });

  roteador.afterEach(({ meta }, _origem, falha) => {
    if (!falha) {
      document.title = meta.titulo
        ? `${meta.titulo} | ${NOME_SITE}`
        : NOME_SITE;
    }
  });

  aoRecusarSessao(() => {
    usarSessao().encerrar();
    usarAvisos().mostrarErro('Sua sessão expirou. Entre novamente.');

    if (!ultimoDestino.meta.somenteVisitante) {
      void roteador.replace(criarRotaLogin(ultimoDestino.fullPath));
    }
  });

  return roteador;
}

async function protegerPagina({
  meta,
  query,
  fullPath,
}: RouteLocationNormalized): Promise<RouteLocationRaw | true> {
  if (!meta.exigeLogin && !meta.somenteVisitante) {
    return true;
  }

  const sessao = usarSessao();
  await sessao.verificar();

  if (meta.exigeLogin && !sessao.usuario && !sessao.erroVerificacao) {
    return criarRotaLogin(fullPath);
  }

  if (meta.somenteVisitante && sessao.usuario) {
    return obterCaminhoInterno(query.voltar);
  }

  return true;
}

function criarRotaLogin(voltar: string): RouteLocationRaw {
  return { name: 'login', query: { voltar } };
}
