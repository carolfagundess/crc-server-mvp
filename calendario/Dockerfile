FROM node:22-alpine
WORKDIR /app
COPY src ./src
COPY views ./views
COPY public ./public
COPY data-inicial ./data-inicial
ENV DATA_DIR=/data
# o volume de dados precisa pertencer ao usuário sem privilégios
RUN mkdir -p /data && chown node:node /data
EXPOSE 3000
USER node
CMD ["node", "src/server.js"]
