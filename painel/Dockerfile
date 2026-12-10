# Baixa o painel do GitHub (branch homolog) e serve com Caddy
FROM alpine/git AS src
RUN git clone --depth 1 -b homolog https://github.com/carolfagundess/mvp-painel-CRC.git /src
FROM caddy:2-alpine
COPY --from=src /src /usr/share/caddy
RUN rm -rf /usr/share/caddy/.git
# Aplica a paleta CRC por cima do CSS original (o repositório do painel não é alterado)
COPY tema-crc.css /tmp/tema-crc.css
RUN cat /tmp/tema-crc.css >> /usr/share/caddy/src/shared/styles/style.css && rm /tmp/tema-crc.css
# Botões de navegação entre as páginas (inseridos no topo do painel)
RUN sed -i 's#<div class="topbar-sep"></div>#<nav class="crc-nav" aria-label="Páginas"><a href="/">\&\#8962; Início</a><a href="/app/" aria-current="page">Painel CRC</a><a href="/calendario/">Escalas</a></nav><div class="topbar-sep"></div>#' /usr/share/caddy/index.html && grep -q crc-nav /usr/share/caddy/index.html
# Força o navegador a baixar o CSS novo
RUN sed -i 's#src/shared/styles/style.css"#src/shared/styles/style.css?v=crc4"#' /usr/share/caddy/index.html
