FROM node:24-alpine AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci
COPY src/ src/
COPY dist/ dist/
COPY community/ community/
RUN cd community && npm ci
RUN npm run build && npm run test:release
FROM caddy:2.11.9-alpine
COPY --from=build /build/dist/ /srv/starbit/dist/
COPY ops/Caddyfile /etc/caddy/Caddyfile
RUN caddy validate --config /etc/caddy/Caddyfile
