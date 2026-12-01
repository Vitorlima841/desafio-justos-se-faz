# Juntos Se Faz - campanhas solidárias com pagamento via PIX

## Objetivo

Plataforma de "vaquinhas" solidárias: a pessoa escolhe uma campanha, faz uma doação via PIX pelo gateway
**Juntos Se Faz** (ambiente de testes, sem dinheiro real) e acompanha o status do pagamento. O projeto foi feito como
desafio técnico para a vaga de Desenvolvedor Full Stack Júnior.

- **Gateway escolhido:** Juntos Se Faz (staging). O Pagsmile não foi integrado.
- **Link da aplicação publicada:** não há. A aplicação roda localmente (veja "Como rodar").

## Funcionalidades

- Cadastro, login e sessão com JWT.
- Lista pública de campanhas, com meta, valor arrecadado e percentual.
- Doação por PIX: valor e mensagem opcional, código PIX copiável e QR Code gerado no navegador.
- Status da doação com atualização automática enquanto está pendente.
- Cancelamento de doação pendente e estorno de doação aprovada, com janela de confirmação.
- Simulação do resultado de um pagamento (aprovado, recusado ou expirado), só quando liberada por variável de ambiente.
- Histórico de doações com filtro por status e paginação.
- Webhook assinado, com eventos simulados (veja a seção "Webhook").

O site se chama **Elo Solidário** e tem nome, logotipo, cores e fonte próprios. Ele não é um site da empresa
Juntos Se Faz, que aparece no projeto só como o gateway de pagamento.

## Tecnologias

| Camada         | Escolha                                                          |
| -------------- | ---------------------------------------------------------------- |
| API            | NestJS 12 (TypeScript, ESM)                                      |
| Banco de dados | PostgreSQL 17 + TypeORM 1                                        |
| Validação      | class-validator / class-transformer (DTOs e variáveis de ambiente) |
| Autenticação   | JWT (`@nestjs/jwt`) e senhas com bcrypt (`bcryptjs`)             |
| Segurança      | helmet, rate limit (`@nestjs/throttler`), CORS restrito          |
| Gateway        | `fetch` do Node.js, sem biblioteca HTTP                          |
| Documentação   | Swagger (OpenAPI) em `/api/docs`                                 |
| Front-end      | Vue 3 (TypeScript), Vite 8, Vue Router 5, Pinia 4, Axios e Tailwind CSS 4 |
| Testes         | Vitest + Supertest (API) e Vitest + Vue Test Utils (site)        |
| Infra          | Docker e Docker Compose                                          |

**Por que essas escolhas?**

- **NestJS:** organiza o código em módulos, injeção de dependência, guards e pipes, o que deixa autenticação, validação e
  erros em um lugar só. O gateway fica atrás de uma classe abstrata e pode ser trocado nos testes.
- **PostgreSQL e TypeORM:** o dinheiro precisa de `numeric` exato e de transações. Migrations versionam o banco,
  e `synchronize` fica desligado.
- **`fetch` do Node.js:** as chamadas ao gateway são poucas e simples, então não foi preciso uma biblioteca HTTP.
- **Vue 3 com Pinia e Vue Router:** estado da sessão e rotas protegidas com pouco código.
- **Vitest:** funciona com ESM, que é o formato do NestJS 12.
- **Docker Compose:** sobe banco, API e site com um comando.

## Fluxo do pagamento

```mermaid
sequenceDiagram
    actor U as Doador
    participant S as Site (Vue)
    participant A as API (NestJS)
    participant B as PostgreSQL
    participant G as Gateway Juntos Se Faz

    U->>S: escolhe campanha, valor e mensagem
    S->>A: POST /api/pagamentos (Bearer)
    A->>A: valida os dados
    A->>B: salva pagamento PENDENTE e o primeiro evento
    A->>G: POST /payments
    alt gateway respondeu
        G-->>A: id, pix_code e status
        A->>B: salva idPagamentoProvedor e codigoPix
        A-->>S: 201 com o pagamento
        S-->>U: mostra o código PIX e o QR Code
    else falha do gateway
        A->>B: muda o pagamento para FALHOU e guarda o motivo
        A-->>S: erro 502, 503 ou 504 em português
    end
    loop enquanto estiver PENDENTE
        S->>A: GET /api/pagamentos/:id
        A->>B: lê o status (o gateway não é consultado)
        A-->>S: pagamento atual
    end
    U->>S: simula, cancela ou estorna
    S->>A: POST /api/pagamentos/:id/(simular, cancelar ou estornar)
    A->>A: confere as regras de status
    A->>G: ação correspondente
    G-->>A: confirmação
    A->>B: muda o status e registra o evento (uma transação)
    A-->>S: pagamento atualizado
```

## Mudanças de status

```mermaid
stateDiagram-v2
    [*] --> PENDENTE
    PENDENTE --> APROVADO
    PENDENTE --> RECUSADO
    PENDENTE --> EXPIRADO
    PENDENTE --> CANCELADO
    PENDENTE --> FALHOU
    APROVADO --> ESTORNADO
    RECUSADO --> [*]
    EXPIRADO --> [*]
    CANCELADO --> [*]
    FALHOU --> [*]
    ESTORNADO --> [*]
```

As regras estão em `backend/src/pagamentos/regras-status.ts`. Qualquer outra mudança responde 409.

## Limitações do simulador do gateway

O Juntos Se Faz é um simulador, e isso define o desenho do projeto:

- ele **não guarda os pagamentos**;
- a consulta (`GET /payments/:id`) **só repete o ID enviado**;
- as ações (aprovar, recusar, expirar, cancelar e estornar) **não verificam o status anterior**.

Por isso, **o nosso banco é a fonte oficial dos dados e das regras de status**. A API confere a regra antes de chamar o
gateway, só muda o banco depois que ele confirma, e nunca altera um status com base na consulta. Sem isso, um pagamento
poderia ser estornado sem nunca ter sido aprovado, e o gateway aceitaria.

## Estrutura

```
.
├── backend/            # API NestJS
│   ├── src/
│   │   ├── autenticacao/ # cadastro, login, perfil, guard e decorators
│   │   ├── banco/      # conexão, migrations e seed (campanhas iniciais)
│   │   ├── campanhas/  # entidade e rotas públicas das campanhas
│   │   ├── comum/      # filtro global de exceções, erros e validação
│   │   ├── config/     # validação das variáveis de ambiente
│   │   ├── gateway/    # integração com o gateway Juntos Se Faz
│   │   ├── pagamentos/ # rotas, regras de status, entidades e enums
│   │   ├── saude/      # /api/saude e /api/saude/banco
│   │   ├── usuarios/   # entidade e serviço de usuários
│   │   └── webhooks/   # rota que recebe os avisos de status, assinatura e simulador
│   └── test/           # testes e2e (em apoio/, o banco de testes e o gateway falso)
├── frontend/           # site em Vue
│   ├── public/         # ícone da aba
│   ├── src/
│   │   ├── componentes/ # cabeçalho, campos, botões, avisos, campanhas, doação, status, PIX e confirmação
│   │   ├── estados/    # estados do Pinia: sessão e avisos
│   │   ├── paginas/    # uma página para cada rota
│   │   ├── rotas/      # lista de páginas e proteção de acesso
│   │   ├── servicos/   # API, doações, atualização automática, QR Code, token, erros, validações, valores em reais, formulário e caminho interno
│   │   ├── tipos/      # tipos do TypeScript
│   │   └── estilos.css # cores, fonte e espaçamentos do site
│   └── test/apoio/     # API falsa e funções usadas nos testes
├── docs/               # registro do uso de IA
├── docker-compose.yml
└── .env.example
```

O código usa nomes em português. Ficam em inglês apenas os termos dos frameworks
(`module`, `controller`, `entity`, `migration`, `props`...) e os nomes das variáveis de ambiente.

## Como rodar

Pré-requisitos: Docker. Para rodar a API fora do Docker: Node.js 22.12+ (recomendado 24).
Para o site, use o Node.js 24.15+ (ou 22.22.2+ na versão 22), exigido pela biblioteca `jsdom`, usada nos testes.

### 1. Variáveis de ambiente

```bash
cp .env.example .env
```

Preencha `JUNTOSEFAZ_TOKEN` com o token do ambiente de testes
(gerado em https://www.juntosefaz.com.br/gateway/conta). O `.env` não é versionado.

**Sem esse token, a API não inicia.** Ela mostra uma mensagem de erro e encerra. No Docker, o container `api`
fica reiniciando até o token ser preenchido. Depois de preencher, rode `docker compose up -d` de novo.

Preencha também `JWT_SECRET`, o segredo que assina os tokens de login. Gere um valor aleatório
com o Node.js e cole o resultado no `.env`:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Se não tiver o Node.js instalado, use o Docker:

```bash
docker run --rm node:24-alpine node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Use um segredo diferente em cada ambiente. Se ele for trocado, os tokens já emitidos deixam de valer
e as pessoas precisam fazer login de novo.

Rode o comando outra vez para gerar o `WEBHOOK_SECRET`, que assina os avisos do webhook.
Os dois segredos são obrigatórios e devem ser diferentes: a API não inicia se `JWT_SECRET` e `WEBHOOK_SECRET` tiverem o mesmo valor.

| Variável                | Descrição                                               | Padrão                                           |
| ----------------------- | ------------------------------------------------------- | ------------------------------------------------ |
| `POSTGRES_USER/PASSWORD/DB` | Credenciais do PostgreSQL do Docker                 | `postgres` / `postgres` / `juntos`               |
| `POSTGRES_PORT`         | Porta do banco exposta na máquina                       | `5433`                                           |
| `DATABASE_URL`          | Conexão usada pela API e pelas migrations fora do Docker | `postgresql://postgres:postgres@localhost:5433/juntos` |
| `PORT` / `API_PORT`     | Porta da API (dentro / fora do container)               | `3000`                                           |
| `WEB_PORT`              | Porta do site no Docker (Nginx)                         | `8080`                                           |
| `TRUST_PROXY_HOPS`      | Quantos proxies ficam na frente da API (de 0 a 10). Define de onde a API tira o IP para o limite de requisições. O Compose usa `1` | `0` |
| `CORS_ORIGIN`           | Origens liberadas no CORS, separadas por vírgula        | `http://localhost:5173`                          |
| `JWT_SECRET`            | Segredo que assina os tokens, com pelo menos 32 caracteres (**segredo**, obrigatório) | - |
| `JWT_EXPIRES_IN_SECONDS` | Validade do token de acesso, em segundos               | `3600`                                           |
| `JUNTOSEFAZ_BASE_URL`   | URL base da API do gateway                              | `https://www.juntosefaz.com.br/gateway/api/v1`   |
| `JUNTOSEFAZ_TOKEN`      | Token Bearer do gateway, sem espaços (**segredo**, obrigatório) | -                                        |
| `JUNTOSEFAZ_TIMEOUT_MS` | Tempo máximo de espera por resposta do gateway, em milissegundos (de 1000 a 60000) | `10000`               |
| `WEBHOOK_SECRET`        | Segredo que assina os avisos do webhook, com pelo menos 32 caracteres (**segredo**, obrigatório) | - |
| `PAYMENT_SIMULATION_ENABLED` | Libera a rota que simula o resultado de um pagamento. Aceita só `true` ou `false` e deve ser `true` só em ambiente de testes | `false` (`true` no `.env.example`) |

A API valida essas variáveis ao iniciar e não sobe se alguma estiver inválida.

- **Obrigatórias, sem valor padrão no código:** `DATABASE_URL`, `JWT_SECRET`, `JUNTOSEFAZ_TOKEN` e `WEBHOOK_SECRET`.
  Todas as outras têm padrão.
- **Secretas:** `JWT_SECRET`, `JUNTOSEFAZ_TOKEN`, `WEBHOOK_SECRET` e a senha do banco (`POSTGRES_PASSWORD` e dentro da
  `DATABASE_URL`). Nunca vão para o git, para o site nem para os logs.
- **Token do gateway:** crie uma conta no ambiente de testes do Juntos Se Faz e gere o token em
  https://www.juntosefaz.com.br/gateway/conta. Ele é só do ambiente de testes, sem dinheiro real.

O site tem uma única variável, que é opcional:

| Variável       | Descrição                                                           | Padrão |
| -------------- | ------------------------------------------------------------------- | ------ |
| `VITE_API_URL` | URL base da API usada pelo site. **Fica pública no navegador**      | `/api` |

Para mudar esse valor, crie o arquivo `frontend/.env`, que não é versionado. O Vite não lê o `.env` da raiz, por dois motivos:

- **Segredos:** o `.env` da raiz tem os segredos da API, e o site não precisa deles. O Vite só publica o que começa com
  `VITE_`, mas é mais seguro deixar os arquivos separados. **Nunca coloque segredos em variáveis `VITE_*`.**
- **Build:** o `.env` da raiz tem `NODE_ENV=development`. Se o Vite lesse esse arquivo, `npm run build` criaria uma
  versão de desenvolvimento sem mostrar nenhum aviso.

O valor é gravado nos arquivos durante o build. Depois de mudar a variável, reinicie o `npm run dev` ou refaça o build.
Se a URL for de outro endereço, inclua a origem do site em `CORS_ORIGIN`.

### 2a. Tudo no Docker

```bash
docker compose up -d --build
```

O container da API aplica as migrations e o seed automaticamente. O serviço `web` (Nginx) só inicia quando a API
está saudável (`/api/saude/banco`).

- Site: http://localhost:8080 (porta em `WEB_PORT`)
- API pelo site: http://localhost:8080/api
- Swagger: http://localhost:8080/api/docs
- API direta, só nesta máquina: http://127.0.0.1:3000/api. O banco também é publicado só em `127.0.0.1`.

Os três containers rodam sem root (`postgres`, `node` e `nginx`). O Nginx serve o site, devolve `index.html` nas rotas do
Vue (recarregar `/doacoes/ID` funciona), encaminha `/api/` para a API e troca o `X-Forwarded-For` pelo IP de quem se
conectou a ele. Por isso o Compose define `TRUST_PROXY_HOPS=1`: a API confia em um proxy e usa esse IP no limite de
requisições. Um `X-Forwarded-For` falso enviado ao site não escapa do limite. Arquivos com hash em `/assets/` ficam em
cache por um ano; o `index.html` nunca. As páginas do site enviam Content-Security-Policy e outros cabeçalhos de
segurança; o Swagger usa os cabeçalhos do helmet da própria API. Como o site e a API ficam no mesmo endereço, o CORS não
é usado; ajuste `CORS_ORIGIN` só se acessar a API de outra origem.

### 2b. API na máquina (modo desenvolvimento)

```bash
docker compose up -d db          # só o banco
cd backend
npm install
npm run db:setup                 # aplica as migrations e roda o seed
npm run start:dev
```

### 3. Site

Com a API rodando na porta 3000:

```bash
cd frontend
npm install
npm run dev                      # http://localhost:5173
```

| Comando           | O que faz                                                    |
| ----------------- | ------------------------------------------------------------ |
| `npm run dev`     | Inicia o site em modo de desenvolvimento                     |
| `npm run build`   | Gera a versão final em `frontend/dist`                       |
| `npm run preview` | Abre a versão final em http://localhost:4173, para conferir  |
| `npm run lint`    | Verifica o código com o ESLint                               |
| `npm run tipos`   | Verifica os tipos, inclusive nos arquivos `.vue` e nos testes |
| `npm test`        | Roda os testes                                               |
| `npm run format`  | Formata o código com o Prettier, com as mesmas regras da API |

No desenvolvimento, o Vite encaminha `/api` para `http://localhost:3000`. Para o navegador, o site e a API ficam no
mesmo endereço, sem depender do CORS. O `npm run preview` usa a mesma regra. Se a porta 5173 estiver ocupada, o
`npm run dev` mostra um erro em vez de escolher outra porta.

**O login falha de vez em quando com um erro 502, mesmo com a API ligada?** Outro programa pode estar usando a porta 3000
em IPv6. A API escuta só em IPv4, mas o Node.js tenta primeiro o IPv6 ao abrir `localhost`. Isso aconteceu nos testes: um
container Docker de outro projeto, que reiniciava sem parar, ocupava `[::]:3000` por cerca de meio segundo a cada minuto.
Para descobrir qual é o programa no Windows, rode `netstat -ano -p TCPv6` algumas vezes e procure a porta 3000.
Depois, pare esse programa ou mude a porta dele.

### Migrations

```bash
cd backend
npm run migration:generate -- src/banco/migrations/NomeDaMudanca
npm run migration:run
npm run migration:revert         # desfaz a última
```

A migration é gerada comparando as entidades com o banco. Depois de gerar, inclua a classe
na lista `migrations` de `src/banco/opcoes-conexao.ts`.

### Teste do gateway

```bash
cd backend
npm run gateway:testar
```

O comando cria um pagamento fictício de R$ 1,00 no ambiente de testes do gateway e mostra só o ID, o status e
se veio um código PIX. Ele não inicia a API nem acessa o banco, mas valida as mesmas variáveis de ambiente
que ela. Por isso, `DATABASE_URL`, `JWT_SECRET`, `JUNTOSEFAZ_TOKEN` e `WEBHOOK_SECRET` precisam estar preenchidas.
Se algo falhar, ele mostra uma mensagem sem dados sensíveis e termina com código de saída 1.

### Simulação do webhook

Com a API rodando e usando o mesmo `WEBHOOK_SECRET` do `.env`:

```bash
cd backend
npm run webhook:simular -- --pagamento ID_NO_GATEWAY --status approved
npm run webhook:simular -- --pagamento ID_NO_GATEWAY --status approved --evento evt_123
```

`ID_NO_GATEWAY` é o campo `idPagamentoProvedor` do pagamento. Sem `--evento`, o comando cria um ID novo a cada
envio. Para testar a repetição, rode duas vezes com o mesmo `--evento`: a segunda resposta vem com
`"processado": false`.

O comando assina o evento e o envia para `http://127.0.0.1:PORT`. Ele não inicia o NestJS nem acessa o banco,
mas valida as mesmas variáveis de ambiente que a API. Por isso, `JUNTOSEFAZ_TOKEN` também precisa estar preenchido.
Ele mostra o ID do evento, o código HTTP e a resposta, nunca o segredo nem a assinatura. Se os argumentos ou as
variáveis forem inválidos, se a API não responder ou se a resposta for um erro (como 401 ou 404), ele termina com
código de saída 1. Se a API estiver no Docker com um `API_PORT` diferente de `PORT`, defina `PORT` com o valor de
`API_PORT` no terminal antes de rodar o comando.

### Testes

```bash
docker compose up -d db   # na raiz; os testes e2e precisam do PostgreSQL
cd backend
npm test                  # unitários
npm run test:e2e          # e2e
npm run lint
```

Os testes e2e usam somente o banco `juntos_teste`, no mesmo servidor da `DATABASE_URL`
(sem ela, usam o endereço do `.env.example`). Antes dos testes, `test/apoio/preparar-banco.ts`
cria o banco, se ele não existir, aplica as migrations e limpa as tabelas. O usuário do PostgreSQL
precisa de permissão para criar bancos.

Antes de cada limpeza, o código pergunta ao PostgreSQL em qual banco está conectado e interrompe os testes
se o nome não terminar em `_teste`. Os arquivos e2e rodam um por vez, e os testes usam segredos e um
token do gateway fictícios. Nenhum teste automatizado chama o gateway real: os unitários simulam o `fetch`,
e os e2e usam o gateway falso de `test/apoio/gateway-falso.ts`. Como proteção extra, o endereço do gateway
nos e2e é `http://gateway.invalid`, que nunca existe. O limite de requisições só é desligado dentro
dos testes e continua ativo em `limite-requisicoes.e2e-spec.ts`, que testa esse limite.

Para testar o site:

```bash
cd frontend
npm test
npm run lint
npm run tipos
```

Os testes do site não usam rede, banco nem API. `test/apoio/api-falsa.ts` troca só o adaptador do Axios, a parte que faria
a requisição. O resto do código, como o envio do token e o tratamento do 401, é o mesmo do site. `test/apoio/site.ts`
monta o site completo, com as rotas e os estados reais.

## Autenticação

| Rota                              | Acesso  | O que faz                                                        |
| --------------------------------- | ------- | ---------------------------------------------------------------- |
| `POST /api/autenticacao/cadastro` | Pública | Recebe `nome`, `email` e `senha` e responde 201 com `tokenAcesso` e `usuario` |
| `POST /api/autenticacao/login`    | Pública | Recebe `email` e `senha` e responde 200 com `tokenAcesso` e `usuario` |
| `GET /api/autenticacao/perfil`    | Token   | Devolve `id`, `nome` e `email` do usuário logado                 |

Nas rotas protegidas, envie o cabeçalho `Authorization: Bearer <tokenAcesso>`.

- **Rotas protegidas por padrão:** o `AutenticacaoGuard` é global, e só as rotas com `@Publica()` dispensam o token.
  Assim, se alguém esquecer o decorator, a rota fica fechada, e não exposta.
- **Token:** assinado e verificado somente com HS256. Guarda só o ID do usuário (`sub`), além das datas de
  emissão e validade. A cada requisição protegida, a API busca o usuário no banco. Se ele tiver sido removido,
  responde 401. Isso custa uma consulta pela chave primária. Não há logout no servidor: um token emitido
  vale até expirar, a menos que o usuário seja removido ou o segredo seja trocado.
- **Senha:** salva com bcrypt de custo 12. O bcrypt ignora o que passa de 72 bytes, por isso o cadastro recusa
  senhas maiores com 400. O login responde 401 nesse caso. Sem essa checagem, a senha certa de 72 bytes
  seguida de qualquer texto seria aceita.
- **Login inválido:** senha errada e e-mail inexistente recebem a mesma resposta 401. Se o e-mail não existe,
  a senha é comparada com um hash fixo de mesmo custo, para que os tempos de resposta sejam parecidos.
  O cadastro ainda informa quando um e-mail já existe (409), e o limite de tentativas dificulta
  testar muitos e-mails.
- **E-mail repetido:** quem garante que o e-mail é único é o PostgreSQL. A API transforma o erro `23505` em 409,
  o que também cobre cadastros simultâneos.
- **Limite de tentativas:** o cadastro e o login aceitam 5 requisições por minuto, por IP, em cada rota.
  O limite roda antes da autenticação. Os contadores ficam na memória da API: eles zeram quando ela
  reinicia e não são compartilhados entre várias cópias da API.

**Por que `@nestjs/jwt` e `bcryptjs`?** A documentação do NestJS recomenda o pacote `@nestjs/authentication`,
que ainda está na versão 0.x. O projeto usa o `@nestjs/jwt`, que é mantido, compatível com o NestJS 12 e mais
maduro. Com ele, as regras de login ficam curtas e visíveis no código. O `bcryptjs` é feito em JavaScript
e não precisa compilar módulos nativos, o que simplifica a instalação no Windows e na imagem Alpine do Docker.

## Campanhas

| Rota                       | Acesso  | O que faz                                                         |
| -------------------------- | ------- | ----------------------------------------------------------------- |
| `GET /api/campanhas`       | Pública | Lista as campanhas ativas em ordem alfabética, pelo título        |
| `GET /api/campanhas/:slug` | Pública | Mostra uma campanha ativa ou responde 404 se não existir ou estiver inativa |

Exemplo de campanha na resposta:

```json
{
  "id": "0b0f2f0e-6f0c-4a52-9d3e-0a4c0a8f7c11",
  "slug": "horta-na-escola",
  "titulo": "Horta na escola municipal",
  "descricao": "Ferramentas e sementes para a horta dos alunos.",
  "urlImagem": null,
  "valorMeta": "2500.00",
  "valorArrecadado": "639.90",
  "percentual": 25,
  "totalDoacoes": 12
}
```

As campanhas vêm do seed. Não há rotas para cadastrar ou editar.

- **Uma consulta só:** a lista inteira sai de uma consulta com `LEFT JOIN` e `GROUP BY`, sem uma consulta
  por campanha. O filtro `status = APROVADO` fica na condição do `JOIN`. No `WHERE`, ele esconderia
  as campanhas sem doações aprovadas.
- **Valores exatos:** a soma usa o tipo `numeric` do PostgreSQL e chega à API como texto, sem passar por `float`.
- **Percentual:** `DIV` devolve só a parte inteira da divisão. Com `FLOOR(a / b)`, o PostgreSQL arredonda
  o resultado da divisão antes de aplicar o `FLOOR`, o que pode dar erro com valores muito altos.
  `NULLIF` evita a divisão por zero: se a meta for zero, o percentual é `0`.
- **Números:** o driver devolve `COUNT` e `DIV` como texto, e a API converte os dois com `Number()`.
  O percentual não usa `::int` no SQL, porque uma meta muito baixa pode ultrapassar o limite do tipo `integer`.
- **Ordem alfabética:** na imagem Alpine, o PostgreSQL ordena por bytes, e "Água" ficaria depois de "Zebra".
  Por isso, a consulta usa a collation `pt-BR-x-icu`. O PostgreSQL precisa ter suporte a ICU,
  como a imagem `postgres:17-alpine` usada no projeto.
- **Slug com caractere nulo (`%00`):** o PostgreSQL não aceita esse caractere em textos. A API responde 404
  sem consultar o banco. Sem essa checagem, a resposta seria 500.

## Pagamentos

Todas as rotas exigem login, e cada pessoa só acessa os próprios pagamentos.

| Rota                                | O que faz                                                                    |
| ----------------------------------- | ---------------------------------------------------------------------------- |
| `POST /api/pagamentos`              | Recebe `campanhaId`, `valor` e, opcionalmente, `mensagem`. Cria a doação e responde 201 |
| `GET /api/pagamentos`               | Histórico, do mais recente para o mais antigo. Aceita `status`, `pagina` (padrão 1, máximo 1000000) e `limite` (padrão 10, máximo 50) |
| `GET /api/pagamentos/:id`           | Mostra o pagamento, a campanha e os eventos em ordem cronológica             |
| `POST /api/pagamentos/:id/cancelar` | Cancela um pagamento `PENDENTE`                                              |
| `POST /api/pagamentos/:id/estornar` | Estorna um pagamento `APROVADO`                                              |
| `POST /api/pagamentos/:id/simular`  | Recebe `resultado` (`APROVADO`, `RECUSADO` ou `EXPIRADO`) e simula esse resultado em um pagamento `PENDENTE` |

O histórico responde com `itens`, `total`, `pagina` e `limite`. As outras rotas respondem com o pagamento completo:

```json
{
  "id": "5d0c1c8e-3a55-4b0e-9a43-6d1f0f4b7a10",
  "campanha": {
    "id": "0b0f2f0e-6f0c-4a52-9d3e-0a4c0a8f7c11",
    "slug": "horta-na-escola",
    "titulo": "Horta na escola municipal"
  },
  "valor": "39.90",
  "status": "PENDENTE",
  "mensagem": "Parabéns pelo projeto!",
  "motivoFalha": null,
  "criadoEm": "2026-11-30T21:00:00.000Z",
  "atualizadoEm": "2026-11-30T21:00:01.000Z",
  "idPagamentoProvedor": "payments_0123456789abcdef",
  "codigoPix": "codigo-pix-de-teste",
  "eventos": [
    {
      "statusAnterior": null,
      "statusNovo": "PENDENTE",
      "origem": "API",
      "criadoEm": "2026-11-30T21:00:00.000Z"
    }
  ]
}
```

### Regras de status

| Status atual | Pode mudar para                                              |
| ------------ | ------------------------------------------------------------ |
| `PENDENTE`   | `APROVADO`, `RECUSADO`, `FALHOU`, `EXPIRADO` ou `CANCELADO`  |
| `APROVADO`   | `ESTORNADO`                                                  |
| Os demais    | Nenhum                                                       |

Qualquer outra mudança recebe 409. As regras ficam em `pagamentos/regras-status.ts`, porque o gateway executa
as ações sem verificar o status anterior.

- **O nosso banco é a fonte da verdade:** as consultas de pagamentos nunca chamam o gateway. Ele é um simulador
  que não guarda dados, e o `GET /payments/:id` dele só repete o ID enviado. Se essa resposta mudasse o status,
  um pagamento poderia ser aprovado ou voltar a ficar pendente sem que nada tivesse acontecido.
- **Dono do pagamento:** o ID do usuário faz parte da consulta ao banco. O pagamento de outra pessoa recebe
  o mesmo 404 de um que não existe, para não revelar quais IDs existem.
- **Um único método muda o status:** `mudarStatus()`, em `pagamentos.service.ts`, confere as regras e, em uma
  transação, atualiza o pagamento e registra o evento. Se uma das duas gravações falhar, as duas são desfeitas.
- **Ações simultâneas:** o `UPDATE` só altera o pagamento se o status ainda for o esperado
  (`WHERE id = ... AND status = ...`). Se duas ações chegarem juntas, a segunda não altera nenhuma linha e recebe 409.
  O gateway pode receber as duas chamadas, mas só uma muda o nosso banco e gera um evento.
- **Gateway fora da transação:** uma chamada lenta dentro da transação seguraria uma conexão com o banco durante
  toda a espera. Por isso, o pagamento e o primeiro evento são salvos antes, em uma transação curta.
- **Falha na criação:** se a chamada ao gateway falhar, o pagamento muda para `FALHOU`, e o texto salvo em
  `motivoFalha` pode ser mostrado ao usuário. A API devolve o erro do gateway, e a tentativa aparece no histórico.
  Depois de um tempo esgotado, o gateway ainda pode ter criado o pagamento, mas aqui ele fica como `FALHOU`.
- **ID repetido:** a parte consultada da documentação do gateway não garante IDs únicos, mas o nosso banco exige.
  Se o ID já estiver em uso, o pagamento muda para `FALHOU`, e a API responde 502. Qualquer outro erro ao salvar
  os dados devolvidos pelo gateway também muda o status para `FALHOU`.
- **Status inicial diferente:** se o gateway criar o pagamento com outro status, as mesmas regras são aplicadas.
  Se a mudança for proibida, como de `PENDENTE` para `ESTORNADO`, a API responde 409. O pagamento continua
  `PENDENTE`, com o ID e o código PIX salvos.
- **Cancelamento, estorno e simulação:** as regras são conferidas antes da chamada ao gateway, e o banco só muda
  depois que ele confirma. Se a chamada falhar, o status continua o mesmo. Um pagamento sem ID do gateway recebe 409.
- **Simulação:** com `PAYMENT_SIMULATION_ENABLED=false`, um guard responde 403 antes de validar os dados enviados.
  A variável só aceita os textos `true` e `false`. `@Type(() => Boolean)` não serve, porque transformaria
  `"false"` em `true`.
- **Valor:** é um texto com ponto e até 2 casas decimais, entre `"1.00"` e `"10000.00"`. Para comparar sem `float`,
  a API converte o texto em centavos com `BigInt`.
- **Mensagem:** pode ser omitida, mas não pode ser `null`. Como `@IsOptional()` aceitaria `null`, o DTO usa
  `@ValidateIf`. Os espaços das pontas são removidos, e uma mensagem vazia é salva como `null`. O limite de
  280 caracteres é contado como no PostgreSQL, em que um emoji simples vale 1. Só são aceitos três caracteres
  de controle: as quebras de linha (`\n` e `\r`) e a tabulação.
- **Paginação:** pagamentos criados no mesmo instante são ordenados pelo ID, para não se repetirem nem sumirem
  entre as páginas. A página tem um máximo porque um número grande demais causaria erro no banco.
- **Limitação conhecida:** se a API parar depois de salvar o pagamento e antes de salvar a resposta do gateway,
  ele fica `PENDENTE`, sem ID nem código PIX, e as ações respondem 409. Em produção, seria preciso uma tarefa
  para encontrar e tratar esses pagamentos.

## Webhook

> **O formato é deste projeto, e os eventos são simulados.** A documentação do gateway cita um recurso `webhooks`,
> mas ele tem as mesmas rotas genéricas dos outros recursos. Ela não descreve o envio de avisos, o formato nem
> a assinatura (conferido em 30/11/2026). O gateway não envia nada para esta rota: os eventos vêm do comando
> `npm run webhook:simular`.

`POST /api/webhooks/juntos-se-faz` é pública, mas só aceita avisos assinados:

```http
POST /api/webhooks/juntos-se-faz
Content-Type: application/json
x-webhook-timestamp: 1796086800
x-webhook-assinatura: <HMAC-SHA256 em hexadecimal, com letras minúsculas>

{"idEvento": "evt_123", "idPagamento": "ID do pagamento no gateway", "status": "approved"}
```

- **`x-webhook-timestamp`:** data e hora do envio, em segundos (Unix).
- **`x-webhook-assinatura`:** HMAC-SHA256 do texto `timestamp.corpoBruto`, calculado com `WEBHOOK_SECRET`.
- **`status`:** `pending`, `approved`, `declined`, `failed`, `expired`, `cancelled` ou `refunded`. A tradução é a mesma
  da integração com o gateway (`gateway/status-juntos-se-faz.ts`).

| Situação                                                              | Resposta                                      |
| --------------------------------------------------------------------- | --------------------------------------------- |
| Evento processado                                                     | 200 `{"recebido": true, "processado": true}`  |
| Evento repetido ou mudança de status não permitida                    | 200 `{"recebido": true, "processado": false}` |
| JSON malformado ou dados inválidos                                    | 400                                           |
| Assinatura ou horário ausente ou inválido, ou requisição sem corpo    | 401                                           |
| Pagamento inexistente                                                 | 404                                           |

- **Corpo original:** a assinatura usa os bytes recebidos (`rawBody`), porque remontar o JSON pode mudar espaços,
  acentos ou a ordem dos campos. `OPCOES_APLICACAO`, em `app.configuracao.ts`, ativa o `rawBody` na API e nos
  testes e2e.
- **Assinatura antes da validação:** o `AssinaturaWebhookGuard` roda antes da validação dos campos. Quem não tem o
  segredo recebe sempre a mesma resposta 401 e não descobre quais campos são aceitos. Só a leitura do JSON acontece
  antes, e por isso um JSON malformado recebe 400.
- **Comparação segura:** `timingSafeEqual` leva o mesmo tempo seja qual for a diferença entre as assinaturas. Com
  `===`, o tempo poderia dar pistas sobre a assinatura certa. Ele lança um erro se os tamanhos forem diferentes,
  então o formato e o tamanho são conferidos antes.
- **Horário:** a diferença pode ser de até 5 minutos, no passado ou no futuro. O horário faz parte da assinatura, e
  quem copiar um aviso não consegue trocá-lo. Dentro dos 5 minutos, quem impede a repetição é o `idEvento`.
- **Evento repetido:** `idEvento` é salvo em `eventos_pagamento.id_evento_externo`, que é único no banco, na mesma
  transação que muda o status. Se uma gravação falhar, as duas são desfeitas, e o aviso pode ser enviado de novo.
  O mesmo `idEvento` também não vale para outro pagamento.
- **Envios simultâneos:** a API procura o evento antes de mudar o status, mas dois envios podem passar juntos por
  essa consulta. Se forem para o mesmo pagamento, só um `UPDATE` encontra o status esperado. Se forem para pagamentos
  diferentes, a restrição de unicidade recusa o segundo (`23505`) e a mudança dele é desfeita. O erro é tratado
  fora da transação, porque o PostgreSQL não aceita outros comandos nela depois de um erro.
- **Mudança não permitida:** responde 200, para quem enviou não repetir um aviso que nunca será aceito. O log
  registra só o ID interno do pagamento e o motivo. O evento não é salvo. Se outra operação mudar o status no meio
  do processamento, a resposta é a mesma: pelas regras atuais, a mudança pedida deixa de ser permitida.
- **Avisos fora de ordem:** se `refunded` chegar antes de `approved`, ele é recusado com 200 e, portanto, perdido.
  Em produção, seria preciso guardar esses avisos para processar depois ou consultar o gateway, o que não é possível
  aqui, porque ele não guarda dados.
- **Pagamento inexistente:** responde 404, então quem enviou pode tentar de novo. Isso ajuda se o aviso chegar
  antes de a API salvar o ID do gateway.
- **IDs:** são textos preenchidos, com até 120 caracteres, contados como no PostgreSQL. Caracteres de controle e
  Unicode malformado são recusados, porque o banco não aceita o caractere nulo, e o Unicode malformado poderia fazer
  dois IDs diferentes virarem o mesmo texto.
- **Limite de requisições:** vale o limite geral de 100 por minuto, por IP.

**Por que não usar `@nestjs/webhooks`?** O pacote oficial está na versão 0.0.4 e também exige o `@nestjs/outbox`.
Segundo a documentação, ele responde eventos repetidos com um 200 vazio, e aqui a resposta precisa ter um corpo.
O projeto já tem uma coluna única para os eventos. O guard usa só o `node:crypto` e é curto.

## Gateway de pagamento

A integração com o Juntos Se Faz fica em `backend/src/gateway` e é usada pelas rotas de pagamento.

| Método               | Requisição ao gateway         | Status aceito na resposta |
| -------------------- | ----------------------------- | ------------------------- |
| `criarPagamento`     | `POST /payments`              | Qualquer um da lista abaixo |
| `consultarPagamento` | `GET /payments/:id`           | Qualquer um da lista abaixo |
| `aprovar`            | `POST /payments/:id/approve`  | `approved`                |
| `recusar`            | `POST /payments/:id/decline`  | `declined`                |
| `expirar`            | `POST /payments/:id/expire`   | `expired`                 |
| `cancelar`           | `POST /payments/:id/cancel`   | `cancelled`               |
| `estornar`           | `POST /payments/:id/refund`   | `refunded`                |

- **Contrato separado da implementação:** o restante do sistema depende só da classe abstrata `GatewayPagamento`.
  Interfaces do TypeScript somem na compilação, mas classes abstratas continuam existindo. Por isso, o NestJS
  consegue usá-la para injetar a dependência. O `GatewayModule` entrega o `JuntosSeFazGateway`, que pode ser trocado
  por outro gateway ou por um falso nos testes.
- **Consulta:** o gateway é um simulador e não guarda dados. O `GET /payments/:id` só repete o ID enviado,
  então essa resposta nunca deve mudar o status no nosso banco.
- **Status:** `pending`, `approved`, `declined`, `failed`, `expired`, `cancelled` e `refunded` viram `PENDENTE`,
  `APROVADO`, `RECUSADO`, `FALHOU`, `EXPIRADO`, `CANCELADO` e `ESTORNADO`. Qualquer outro é tratado como erro,
  inclusive `captured` e `confirmed`, que aparecem na documentação do gateway.
- **Validação das respostas:** a criação exige `id`, `pix_code` e um status conhecido. A consulta e as ações exigem
  um status conhecido e o mesmo `id` enviado. As ações também exigem o status da tabela.
- **Valor:** continua como texto no sistema e só vira número ao montar o JSON enviado, em reais.
  O campo `status` não é enviado, para o pagamento começar como `pending`.
- **Sem repetição automática:** repetir um `POST` poderia duplicar a operação, e a documentação do gateway
  não prevê chave de idempotência. Por padrão, o `fetch` também repete o `POST` quando recebe um
  redirecionamento 307. Por isso, a integração usa `redirect: 'manual'` e trata redirecionamentos como erro.
- **Tempo limite:** `JUNTOSEFAZ_TIMEOUT_MS` vale para a requisição inteira, inclusive a leitura da resposta.
  Depois de um tempo esgotado ou de uma falha de rede, não dá para saber se o gateway concluiu a operação.
  A mensagem de erro deixa isso claro.
- **Dados sensíveis:** o log registra só a operação, o código HTTP e o tipo da falha, por exemplo:
  `Operação: aprovar | HTTP: 503 | Falha: GATEWAY_INDISPONIVEL`. O erro original não é registrado nem repassado,
  porque a mensagem do `fetch` pode conter o token, e a de JSON inválido pode conter parte da resposta.

As falhas seguem o formato padrão de erro da API, com uma mensagem em português:

| Falha                                                                  | Resposta da API |
| ---------------------------------------------------------------------- | --------------- |
| Tempo esgotado                                                         | 504             |
| Falha de rede ou resposta inválida                                     | 502             |
| Erro 401 do gateway                                                    | 502             |
| Erro 5xx diferente de 503 e qualquer outro não previsto (ex.: 400, 404, 413 e redirecionamentos) | 502 |
| Erro 422 do gateway                                                    | 422             |
| Erros 429 e 503 do gateway                                             | 503             |

O erro 401 do gateway vira 502 porque, na nossa API, 401 significa que a pessoa precisa fazer login.
Nesse caso, o problema está no token da plataforma.

## Front-end

| Página      | Acesso                 | O que mostra                                                     |
| ----------- | ---------------------- | ---------------------------------------------------------------- |
| `/`         | Pública                | Página inicial com os cards das campanhas                        |
| `/campanhas/:slug` | Pública         | Descrição completa e formulário de doação                        |
| `/login`    | Só para quem não entrou | Login                                                           |
| `/cadastro` | Só para quem não entrou | Cadastro, que já deixa a pessoa conectada                       |
| `/doacoes`  | Exige login            | Histórico com filtro por status e paginação, os dois na URL (`?status=APROVADO&pagina=2`) |
| `/doacoes/:id` | Exige login         | Status da doação, PIX com QR Code, ações e mudanças de status, com atualização automática |
| Outras      | Pública                | Página não encontrada                                            |

Com a sessão aberta, `/login` e `/cadastro` levam para o caminho em `voltar` ou, se ele não for válido, para a página inicial.

### Campanhas e doação

- **Cards:** a API não tem um campo de resumo. O card mostra a `descricao` cortada em 3 linhas (`line-clamp-3`), e a
  página da campanha mostra o texto inteiro. Cada card é um só link, para `/campanhas/:slug`.
- **Barra de progresso:** `BarraProgresso.vue` usa `role="progressbar"`, com `aria-valuenow` limitado a 100 e
  `aria-valuetext` com o percentual real (por exemplo, "130% da meta"). O texto ao lado também mostra o percentual real.
- **Imagem:** as campanhas do seed não têm `urlImagem`. `ImagemCampanha.vue` mostra o logotipo sobre um fundo claro quando
  não há imagem, quando a imagem falha (`@error`) ou quando o endereço não começa com `http://` ou `https://`.
- **Carregamento e corrida de respostas:** `usarRecurso()` (`servicos/recurso.ts`) guarda o número da última busca e cancela
  a anterior com `AbortController`. Se a pessoa trocar de campanha, uma resposta antiga é ignorada. Tem estados de
  carregamento, lista vazia, erro com "Tentar novamente" e, para o 404, a página "Campanha não encontrada".
  `servicos/campanhas.ts` confere se a resposta tem o formato esperado, para uma resposta 200 de outro servidor
  não quebrar a tela.
- **Valor da doação:** `converterValor()` (`servicos/dinheiro.ts`) aceita `39,90`, `1.234,56`, `10` e o prefixo `R$`, e
  devolve o texto da API (`"39.90"`, `"1234.56"`, `"10.00"`). Não usa `float`: separa reais e centavos pelo texto e compara
  os limites em centavos com `BigInt`. Recusa formatos ambíguos, como `39.90` e `1.234` (o ponto poderia ser decimal ou de
  milhar), e valores fora de R$ 1,00 a R$ 10.000,00. `formatarReais()` faz o caminho inverso, também só com texto.
- **Mensagem:** até 280 caracteres, contados como na API (um emoji vale 1), sem caracteres de controle. O contador aparece
  abaixo do campo, e não há `maxlength`, para não cortar texto colado sem avisar.
- **Envio:** o formulário usa `usarFormulario()`. Durante o envio, o `fieldset` fica desabilitado e novos envios são
  ignorados, e a doação só é enviada uma vez. Em caso de sucesso, abre `/doacoes/:id`. Em caso de erro, o formulário
  continua preenchido. Nos erros 502, 503 e 504, a mensagem explica que a tentativa pode aparecer em Minhas doações,
  porque a API pode ter criado o pagamento mesmo sem conseguir confirmar. O site nunca reenvia sozinho.
- **Sem login:** a página mostra "Entrar para doar", que leva ao login com `voltar` apontando para a campanha.

### Status da doação e histórico

- **Status com texto, ícone e cor:** `SeloStatus.vue` mostra o nome do status e um ícone (`aria-hidden`), então a cor não é
  a única pista. Os pares de cores usados passam no nível AA (texto a partir de 4,8:1). Se o pagamento falhar, a página
  mostra o `motivoFalha`.
- **PIX:** com o status `PENDENTE`, `PainelPix.vue` mostra o código, o botão "Copiar código PIX" e o QR Code. O QR é gerado
  no navegador pela biblioteca `qrcode` (`servicos/qr-code.ts`, carregada só quando necessária) e vira uma imagem
  `data:`; nada é enviado a serviços externos. Se `navigator.clipboard` falhar, o código fica selecionado no campo e a
  mensagem pede Ctrl+C. Sem código PIX, a página explica e não mostra o QR Code. O aviso "Ambiente de testes: este PIX
  não pode ser pago." aparece sempre.
- **Atualização automática:** `usarAcompanhamentoDoacao()` (`servicos/acompanhar-doacao.ts`) concentra a regra.
  - Usa `setTimeout` encadeado, não `setInterval`: a próxima consulta é agendada só quando a anterior termina,
    3 segundos depois. Assim nunca há duas consultas ao mesmo tempo.
  - Só agenda enquanto o status é `PENDENTE`. Ao desmontar a página, cancela o temporizador e a requisição.
  - Com a aba oculta (`visibilitychange`), não agenda; ao voltar, consulta na hora.
  - Um contador de versão descarta respostas antigas: ele muda ao abrir outra doação e ao começar uma ação, então uma
    consulta iniciada antes não traz de volta o status antigo.
  - Depois de 3 falhas seguidas, pausa e mostra "Tentar novamente"; os dados já carregados continuam na tela.
    Qualquer sucesso zera a contagem.
  - A mudança de status é anunciada em uma região `role="status"` (`data-anuncio`) só quando o status muda, não a cada consulta.
- **Ações:** em `PENDENTE`, "Cancelar doação" e a área "Ambiente de testes: simular o pagamento" (aprovação, recusa e
  expiração); em `APROVADO`, "Estornar doação". Cancelar e estornar pedem confirmação em `JanelaConfirmacao.vue`,
  uma janela na própria página (`role="dialog"`, `aria-modal`): o foco vai para "Voltar" (a opção segura), Tab e
  Shift+Tab ficam dentro da janela, Esc fecha, e o foco volta ao botão que a abriu (ou ao status, se o botão sumiu).
  Durante o envio, os botões ficam desabilitados e Esc é ignorado. Resposta 403 na simulação explica que ela está
  desligada na API; 409 atualiza a doação e explica que o status mudou.
- **Histórico:** `PaginaDoacoes.vue` lê `status` e `pagina` de `route.query`. Valores inválidos (status desconhecido ou
  repetido, página 0, negativa, decimal, com texto ou acima de 1.000.000) viram "todos" e página 1, sem erro. Mudar o filtro
  usa `router.push` sem `pagina`, então volta à página 1 e o botão Voltar do navegador funciona. A tabela aparece a partir
  de 768 px e os cards abaixo disso. Há estados de carregamento, erro, histórico vazio, filtro sem resultados e página fora
  do intervalo.
- **Respostas conferidas:** `servicos/doacoes.ts` confere o formato das respostas antes de usá-las.

### Identidade visual e acessibilidade

- **Um só lugar:** as cores, a fonte, os espaçamentos e as larguras ficam em `src/estilos.css`, no `@theme` do Tailwind.
  `--color-*: initial` remove a paleta padrão, então as telas só usam as cores do projeto. A única cópia das cores está
  em `public/favicon.svg`, porque o ícone da aba é um arquivo separado.
- **Contraste:** os 24 pares de cores usados ou previstos foram calculados e atendem ao nível AA da WCAG: pelo menos 4,5:1
  nos textos e 3:1 nas bordas dos campos e no contorno do foco.
- **Fonte:** a Nunito fica nos arquivos do site, sem depender de um serviço externo.
- **Formulários:** cada campo tem um `label`, e o erro aparece ao lado dele, ligado por `aria-describedby`. Se o envio
  falhar, o foco vai para o primeiro campo com erro ou para a mensagem geral.
- **Leitores de tela:** as áreas dos avisos (`role="status"` para sucesso e `role="alert"` para erro) já existem na página
  antes das mensagens, para que o anúncio funcione. O sucesso some depois de 8 segundos, e o erro fica até ser fechado
  ou até aparecer outro aviso. O aviso tem texto, sem depender só da cor.
- **Teclado:** o contorno do foco é visível, e o link "Pular para o conteúdo" aparece ao usar Tab. Ao abrir outra página,
  o foco vai para o conteúdo, e o título da aba muda.

### Sessão

- **Início:** ao abrir o site, se houver um token salvo, ele é enviado para `/autenticacao/perfil`. As páginas públicas
  aparecem sem esperar a resposta. As protegidas só aparecem depois que a API confirma a sessão. Essa proteção do site
  só melhora a navegação: quem protege os dados é a API, que confere o token em cada pedido.
- **Falha na verificação:** só uma resposta 401 apaga o token. Em caso de falta de conexão, erro 429 ou 5xx, o token
  continua salvo, o endereço não muda, e a pessoa pode tentar de novo ou sair. As páginas protegidas continuam escondidas.
- **Envio do token:** antes de cada pedido, o código monta a URL final e só envia o token se ela começar com a URL da nossa
  API. Isso impede o envio para outros sites, mesmo com um endereço completo, `//site.com` ou outra `baseURL`.
  A documentação do Axios avisa que a `baseURL` não é uma proteção. O login e o cadastro não recebem o token.
- **Resposta 401:** em uma rota protegida da API, ela encerra a sessão, mostra um aviso e abre o login, inclusive em páginas
  públicas. Depois do login, a pessoa volta para onde estava. Se ela já estiver no login ou no cadastro, continua ali.
  No login, o 401 mostra a mensagem de dados inválidos. Uma resposta antiga, de outro token, não encerra a sessão nova.
- **Saída:** apaga o token da aba. Não há logout na API, então uma cópia do token ainda valeria até expirar.

**Por que `sessionStorage`?** O token continua salvo ao recarregar a página e some quando a aba é fechada.
Cada aba tem a sua sessão, e o site não usa cookies. Como o navegador não envia o token sozinho, o risco de um ataque
CSRF usando a sessão é baixo.

**Qual é o risco?** Qualquer JavaScript que rodar na página consegue ler o `sessionStorage`. Se houver uma falha de XSS,
um invasor pode copiar o token e usá-lo fora do navegador até ele expirar (1 hora, por padrão) ou usar a sessão na própria
aba. O `sessionStorage` reduz o tempo em que o token fica salvo, mas **não protege contra XSS**. Um cookie
`HttpOnly` impediria a leitura do token, mas não impediria ações feitas pela própria página. Ele também exigiria mudanças
na API e proteção contra CSRF. Para reduzir o risco de XSS, o site usa a interpolação do Vue, que mostra os dados como texto.
O ESLint proíbe o `v-html`. A política de segurança de conteúdo (CSP) será incluída com o Nginx.

### Parâmetro `voltar`

`servicos/caminho-interno.ts` só aceita caminhos do próprio site. Sem isso, um link para o login poderia levar a pessoa para
um site falso depois que ela entrasse (*open redirect*). A verificação tem três partes:

1. O caminho deve começar com uma única `/`, sem outra barra nem barra invertida depois dela. Isso recusa `https://site.com`,
   `//site.com` e `/\site.com`.
2. O `URL` do navegador interpreta o caminho com uma origem fictícia, e a origem não pode mudar. Isso recusa variações
   como uma tabulação entre as barras, porque o navegador remove esse caractere e o caminho vira `//site.com`.
3. O resultado passa de novo pela primeira regra. Isso recusa `/.//site.com`, que o navegador transforma em `//site.com`.

Se o valor não for aceito, a pessoa vai para a página inicial. O mesmo vale se o parâmetro vier repetido.

### Validação e erros

- **Mesmas regras da API:** o class-validator usa as funções `isEmail` e `isLength` da biblioteca `validator`. O site usa
  as mesmas, na mesma versão, porque uma expressão regular própria poderia ter resultados diferentes. O limite de 72 bytes
  da senha usa `TextEncoder`. Os campos não usam `maxlength`, porque ele cortaria uma senha colada sem avisar.
- **A API é quem decide:** a validação do site evita envios desnecessários, mas não substitui a da API.
- **Conversão dos erros:** `converterErro()`, em `servicos/erros.ts`, devolve o código e a mensagem. Ela usa a mensagem da API
  (um texto ou uma lista), que já vem em português. Se a resposta não tiver o formato esperado, usa uma mensagem própria
  para 429, 5xx ou outros erros. Sem resposta, explica que não foi possível conectar. Detalhes técnicos nunca aparecem.
- **E-mail repetido:** o erro 409 do cadastro aparece ao lado do campo de e-mail.
- **Tempo limite:** cada pedido espera até 15 segundos. Depois disso, aparece a mensagem de falta de conexão.
- **API desligada no desenvolvimento:** o Vite responde 502, então aparece a mensagem de problema no servidor, e não
  a de falta de conexão.

### Bibliotecas

| Biblioteca                | Motivo                                                                   |
| ------------------------- | ------------------------------------------------------------------------ |
| Vue, Vue Router e Pinia   | Interface, rotas e estados compartilhados. São os pacotes oficiais do Vue |
| Axios                     | Os interceptadores enviam o token e tratam o 401 em um só lugar          |
| Tailwind CSS              | O tema fica em um só arquivo, e o build inclui só as classes usadas      |
| validator                 | Mesmas regras de e-mail e tamanho da API                                 |
| qrcode                    | Gera o QR Code do PIX no navegador, sem enviar o código a nenhum serviço  |
| Nunito (`@fontsource-variable`) | Fonte arredondada, com licença aberta (OFL-1.1) e sem serviço externo |
| ESLint e `eslint-plugin-vue` | Analisam também o HTML dos arquivos `.vue` e proíbem o `v-html`       |
| `vue-tsc`                 | Verifica os tipos nos arquivos `.vue`, o que o `tsc` não faz             |
| jsdom e Vue Test Utils    | Montam as telas nos testes, sem abrir um navegador                       |

O TypeScript 6 e o Vitest 4 são as mesmas versões principais usadas na API e no gerador oficial do Vue (`create-vue` 3.24.0).
O projeto não usa o TypeScript 7, a versão mais recente, porque o gerador oficial ainda não o adota por padrão.

Em 01/12/2026, o `npm audit` mostrava 5 alertas moderados, todos ligados ao Vue Test Utils, que só é usado nos testes
(`js-beautify`, `glob`, `minimatch` e `editorconfig`). Com `npm audit --omit=dev`, que analisa só o que vai para o site,
não havia alertas. A correção sugerida instalaria uma versão incompatível do Vue Test Utils, por isso não foi aplicada.

## Principais rotas

Todas ficam sob `/api`. O Swagger, com todas as rotas e os formatos, fica em `/api/docs`
(http://localhost:8080/api/docs no Docker e http://localhost:3000/api/docs com a API na máquina).

| Rota | Acesso |
| ---- | ------ |
| `POST /api/autenticacao/cadastro`, `POST /api/autenticacao/login` | Pública |
| `GET /api/autenticacao/perfil` | Token |
| `GET /api/campanhas`, `GET /api/campanhas/:slug` | Pública |
| `POST /api/pagamentos`, `GET /api/pagamentos`, `GET /api/pagamentos/:id` | Token |
| `POST /api/pagamentos/:id/cancelar`, `/estornar`, `/simular` | Token (`/simular` só com `PAYMENT_SIMULATION_ENABLED=true`) |
| `POST /api/webhooks/juntos-se-faz` | Pública, só com assinatura válida |
| `GET /api/saude`, `GET /api/saude/banco` | Pública |

## Segurança

- Credenciais só em variáveis de ambiente. O `.env` está no `.gitignore`, e o repositório tem apenas o `.env.example`.
- API e webhook recusam iniciar com segredos curtos ou com `JWT_SECRET` igual a `WEBHOOK_SECRET`.
- Todas as rotas exigem login, exceto as marcadas como públicas. Cada pessoa só acessa os próprios pagamentos.
- Senhas com bcrypt, JWT só com HS256, resposta igual para e-mail inexistente e senha errada.
- Validação global com lista de campos permitidos, dinheiro tratado como texto e `numeric(12,2)`.
- helmet, CORS restrito, limite de 100 requisições por minuto por IP (5 por minuto no login e no cadastro).
- Webhook com HMAC-SHA256 sobre o corpo original, comparação em tempo constante e janela de 5 minutos.
- Erros do gateway são traduzidos, sem token nem detalhes técnicos nos logs ou nas respostas.
- Containers sem root e Nginx com Content-Security-Policy no site.

## Limitações conhecidas

- O gateway é um simulador e não envia webhooks. Os eventos são simulados por `npm run webhook:simular`.
- O token de acesso fica em `sessionStorage` e não há logout no servidor: o token vale até expirar.
- Os contadores do limite de requisições ficam na memória da API e não são compartilhados entre cópias.
- Se a API parar entre salvar o pagamento e salvar a resposta do gateway, o pagamento fica `PENDENTE` sem PIX.
- Um pagamento com tempo esgotado no gateway fica `FALHOU`, mesmo que o gateway o tenha criado.
- Avisos de webhook fora de ordem são perdidos.
- Não há aplicação publicada, integração com o Pagsmile nem recuperação de senha.
- Em 360 px, leitor de tela e teclado, o site foi revisado apenas pelo código.

## Possíveis melhorias

- Tarefa agendada para tratar pagamentos presos em `PENDENTE` sem ID do gateway.
- Guardar os avisos de webhook fora de ordem para processar depois.
- Limite de requisições compartilhado (por exemplo, em Redis) e renovação de token.
- Integração com o Pagsmile, publicação da aplicação e testes de ponta a ponta no navegador.

## Utilização de inteligência artificial

**Ferramenta usada:** Claude Code.

**Finalidade e trechos feitos com ajuda da IA:**

- conferência da arquitetura que eu criei, para encontrar pontos fracos e falhas;
- auxilio naa implementação das funcionalidades do back-end e do front-end;
- criação dos testes de integração (e2e) e dos testes unitários;
- apoio na revisão de código (code review) e da segurança;
- criação do README.md;

**Como o código foi revisado, validado e testado:**

- **Por mim:** criei a arquitetura do projeto manualmente, analisei manualmente todo o código feito por IA e rodei
  `npm run gateway:testar` com o token verdadeiro do ambiente de testes do gateway, que funcionou.
- **Pela IA:** execução de `build`, `lint`, `tsc --noEmit` e dos testes unitários e e2e (back-end e front-end), além de
  verificações em uma cópia do projeto no Docker com valores fictícios, registradas no `docs/ai-log.md`.
  Nenhum teste automatizado chama o gateway real.