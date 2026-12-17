# CRC: portal + painel + escalas (com admin)

O mesmo `compose.yml` roda em dois lugares, sempre com os três serviços juntos (portal/proxy, Painel CRC e Escalas com a área de gestão):

| Onde | Pasta | Endereço |
|---|---|---|
| Local (teste) | `srv-local/` | http://localhost:8080/ |
| VM `crc-teste` (no ar) | `~/crc` (clone do repositório, branch `homolog`) | porta 80 |

Fluxo: altere e teste no local, faça o commit e envie ao repositório; depois atualize a VM (veja **VM** abaixo).

## Páginas
- `/` portal com os cards
- `/app/` Painel CRC (código em `painel/app`), com as ferramentas do setor, inclusive **Relatórios de Entrega** (antes era a página `/relatorios/`, que foi removida)
- `/calendario/` Escalas da equipe (público, só leitura): calendário mensal
- `/calendario/horarios` Horários da equipe (aba ao lado de "Calendário")
- `/calendario/login` login da equipe (JWT, 1h)
- `/calendario/admin` gestão: resumo do mês, horas extras, adicionar/editar/remover reforços (salvos no servidor)

## Local
Requisito: Docker Desktop no Windows (ou Docker no Linux).
```powershell
cd srv-local
docker compose up -d --build
```
O login do admin precisa de um `.env` ao lado do `compose.yml` (sem ele, ninguém entra):
```
ADMIN_USER=seu-usuario
ADMIN_PASS_HASH=<hash gerado, veja "Login do admin">
JWT_SECRET=um-texto-aleatorio-longo
```
Depois de criar ou mudar o `.env`, rode `docker compose up -d` de novo.

## VM
- Os containers `crc-caddy-1`, `crc-painel-1` e `crc-calendario-1` rodam a partir de `~/crc` (projeto compose `crc`).
- `~/crc/compose.override.yml` e `~/crc/.env` ficam só na VM (fora do git): o override publica a porta 80; o `.env` tem o login e o `JWT_SECRET` de lá.
- Os dados (reforços, escala) ficam no volume `crc_cal-data` e não são apagados ao atualizar.
- `~/srv`, `~/crc-old` e os `.tar.gz` da pasta home são versões antigas: não estão em uso.

Atualizar a VM com o que está no repositório:
```bash
cd ~/crc
git pull
docker compose up -d --build
git log --oneline -1   # confere o commit no ar
```

## Comandos úteis
- Ver logs: `docker compose logs -f`
- Parar: `docker compose down` (os reforços ficam no volume `cal-data`)
- Reconstruir só o painel depois de mudar o código: `docker compose up -d --build painel`

## Estrutura (MVC)
```
srv-local/
├─ compose.yml · Caddyfile      infraestrutura (proxy + containers)
├─ portal/index.html            página inicial (/)
├─ painel/                      Painel CRC (HTML + JS puro, sem build)
│  ├─ Dockerfile                serve o painel com Caddy (+ favicon.svg e tema-crc.css)
│  └─ app/                      código do painel (src/features/relatorios/ = Relatórios de Entrega)
└─ calendario/                  app Escalas (Node, sem dependências)
   ├─ src/
   │  ├─ server.js              ponto de entrada
   │  ├─ config/env.js          variáveis de ambiente
   │  ├─ routes/index.js        rotas → controllers
   │  ├─ controllers/           auth, escala, reforço, status, páginas
   │  ├─ models/                escala e reforço: dados + validação (JSON no volume)
   │  ├─ services/              JWT e login (local ou Microsoft Entra, com limite de tentativas)
   │  ├─ middlewares/           requireAuth (exige JWT)
   │  └─ utils/http.js
   ├─ views/                    index.html (público e /admin), horarios.html, login.html
   └─ public/css · public/js    estilos e scripts do front (escalas.js, horarios.js, login.js)
```

## Dados (JSON, volume `cal-data`)
- `escala.json`: agentes, folgas de sábado, férias, feriados e horários predefinidos. Na primeira subida é copiado de `calendario/data-inicial/escala.json` (depois disso, mudanças no `data-inicial` não chegam ao volume sozinhas).
- `reforcos.json`: reforços adicionados na /admin.

Para mudar agentes, férias ou feriados, edite o `escala.json` do volume:
```powershell
docker compose cp calendario:/data/escala.json .\escala.json
# edite o arquivo e depois:
docker compose cp .\escala.json calendario:/data/escala.json
```
Basta recarregar a página; não precisa reiniciar.

## Como funciona
Caddy (porta 8080 no local, 80 na VM) roteia por caminho: `/app/*` → container painel, `/calendario/*` → container calendário (Node, sem dependências), resto → portal estático.
A API `/calendario/api/reforcos` exige JWT (HS256, 1h) para POST/PUT/DELETE; GET é público. Tema claro por padrão; o botão lua/sol salva a escolha no navegador.

## Login do admin
- Hoje: `AUTH_PROVIDER=local`, usuário `ADMIN_USER` e senha em hash `ADMIN_PASS_HASH` no `.env`.
  Gerar hash: `node calendario/scripts/hash-senha.js "<senha>"` (no `.env`, troque cada `$` por `$$`).
  (`ADMIN_PASS` em texto puro ainda funciona, mas é legado; prefira o hash.)
- Futuro (Microsoft Entra ID): preencher `ENTRA_*` no `.env` e mudar `AUTH_PROVIDER=entra`.
  Módulo em `calendario/src/services/auth/entraProvider.js`; rotas `/calendario/auth/microsoft` e `/callback` já reservadas.
