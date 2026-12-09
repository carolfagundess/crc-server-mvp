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

Esta versão é o **protótipo público** (só leitura): sem login e sem tela de gestão.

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
   │  ├─ controllers/           escala, reforço, status, páginas
   │  ├─ models/reforcoModel.js dados + validação (JSON no volume)
   │  └─ utils/http.js
   ├─ views/                    index.html
   └─ public/css · public/js    estilos e scripts do front
```

## Dados (JSON, volume `cal-data`)
- `escala.json`: agentes, folgas de sábado, férias, feriados e horários predefinidos. Na primeira subida é copiado de `calendario/data-inicial/escala.json`.
- `reforcos.json`: reforços (nesta versão, só leitura).

Para mudar agentes, férias ou feriados, edite o `escala.json` do volume:
```powershell
docker compose cp calendario:/data/escala.json .\escala.json
# edite o arquivo e depois:
docker compose cp .\escala.json calendario:/data/escala.json
```
Basta recarregar a página; não precisa reiniciar.

## Como funciona
Caddy (porta 8080) roteia por caminho: `/app/*` → container painel, `/calendario/*` → container calendário (Node, sem dependências), resto → portal estático.
A API é só leitura (`/calendario/api/escala`, `/calendario/api/reforcos`). Tema claro por padrão; o botão lua/sol salva a escolha no navegador. Na VM é o mesmo compose, só trocando a porta para 80.
