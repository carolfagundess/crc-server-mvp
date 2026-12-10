# MVP local: portal + painel + calendário

Requisito: Docker Desktop no Windows (ou Docker no Linux).

## Subir
```powershell
cd srv-local
docker compose up -d --build
```
Abra http://localhost:8080/

- `/` portal com os cards
- `/app/` painel CRC (baixado do GitHub, branch homolog, na hora do build)
- `/calendario/` Escalas da equipe (público, só leitura: Visão mensal + Horários da equipe)
- `/calendario/login` login da equipe (JWT, 1h)
- `/calendario/admin` gestão: adicionar/editar/remover reforços (salvos no servidor)

Login local padrão: usuário `carol`, senha `senha-local-123`.
Para trocar, crie um arquivo `.env` ao lado do compose.yml:
```
ADMIN_USER=carol
ADMIN_PASS=uma-senha-forte
JWT_SECRET=um-texto-aleatorio-longo
```
e rode `docker compose up -d` de novo.

## Comandos úteis
- Ver logs: `docker compose logs -f`
- Parar: `docker compose down` (os reforços ficam no volume `cal-data`)
- Atualizar painel do GitHub: `docker compose build --no-cache painel; docker compose up -d`

## Estrutura (MVC)
```
srv-local/
├─ compose.yml · Caddyfile      infraestrutura (proxy + containers)
├─ portal/index.html            página inicial (/)
├─ painel/Dockerfile            painel CRC, baixado do GitHub no build
└─ calendario/                  app Escalas (Node, sem dependências)
   ├─ src/
   │  ├─ server.js              ponto de entrada
   │  ├─ config/env.js          variáveis de ambiente
   │  ├─ routes/index.js        rotas → controllers
   │  ├─ controllers/           auth, reforço, status, páginas
   │  ├─ models/reforcoModel.js dados + validação (JSON no volume)
   │  ├─ services/              JWT e login (com limite de tentativas)
   │  ├─ middlewares/           requireAuth (exige JWT)
   │  └─ utils/http.js
   ├─ views/                    index.html (público e /admin), login.html
   └─ public/css · public/js    estilos e scripts do front
```

## Dados (JSON, volume `cal-data`)
- `escala.json`: agentes, folgas de sábado, férias, feriados e horários predefinidos. Na primeira subida é copiado de `calendario/data-inicial/escala.json`.
- `reforcos.json`: reforços adicionados na /admin.

Para mudar agentes, férias ou feriados, edite o `escala.json` do volume:
```powershell
docker compose cp calendario:/data/escala.json .\escala.json
# edite o arquivo e depois:
docker compose cp .\escala.json calendario:/data/escala.json
```
Basta recarregar a página; não precisa reiniciar.

## Como funciona
Caddy (porta 8080) roteia por caminho: `/app/*` → container painel, `/calendario/*` → container calendário (Node, sem dependências), resto → portal estático.
A API `/calendario/api/reforcos` exige JWT (HS256, 1h) para POST/PUT/DELETE; GET é público. Tema claro por padrão; o botão lua/sol salva a escolha no navegador. Na VM é o mesmo compose, só trocando a porta para 80.

## Login do admin
- Hoje: `AUTH_PROVIDER=local`, usuário `ADMIN_USER` e senha em hash `ADMIN_PASS_HASH` no `.env`.
  Gerar hash: `node calendario/scripts/hash-senha.js "<senha>"` (no `.env`, troque cada `$` por `$$`).
- Futuro (Microsoft Entra ID): preencher `ENTRA_*` no `.env` e mudar `AUTH_PROVIDER=entra`.
  Módulo em `calendario/src/services/auth/entraProvider.js`; rotas `/calendario/auth/microsoft` e `/callback` já reservadas.
