FROM emscripten/emsdk:3.1.74 AS audio
WORKDIR /engine
COPY sfizz/ ./
RUN emcmake cmake -S . -B build -DCMAKE_BUILD_TYPE=Release \
    && cmake --build build --target sfizz-webaudio --parallel 2

FROM node:22-bookworm-slim AS web
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY index.html styles.css vite.config.js ./
COPY src/ src/
COPY assets/ assets/
COPY sfizz/sfizz-processor.js sfizz/sfizz-node.js sfizz/
COPY sfizz/util/ sfizz/util/
COPY --from=audio /engine/build/sfizz.wasm.js sfizz/build/
RUN npm run build && test -s dist/sfizz/build/sfizz.wasm.js

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=web /app/dist/ /srv/
USER 10002:10002
ENV XDG_CONFIG_HOME=/tmp/config XDG_DATA_HOME=/tmp/data
EXPOSE 8080
HEALTHCHECK --interval=5s --timeout=4s --retries=6 CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
