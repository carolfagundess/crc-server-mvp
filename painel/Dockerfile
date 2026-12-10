# Baixa o painel do GitHub (branch homolog) e serve com Caddy
FROM alpine/git AS src
RUN git clone --depth 1 -b homolog https://github.com/carolfagundess/mvp-painel-CRC.git /src
FROM caddy:2-alpine
COPY --from=src /src /usr/share/caddy
RUN rm -rf /usr/share/caddy/.git
# Aplica a paleta CRC por cima do CSS original (o repositório do painel não é alterado)
COPY tema-crc.css /tmp/tema-crc.css
RUN cat /tmp/tema-crc.css >> /usr/share/caddy/src/shared/styles/style.css && rm /tmp/tema-crc.css
