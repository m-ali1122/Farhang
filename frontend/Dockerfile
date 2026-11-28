# Static Astro site for Railway (ADR-0022 alternative host). PUBLIC_FARHANG_API is baked in at build time.
FROM node:22.14.0-slim AS build
WORKDIR /site
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY . .
ARG PUBLIC_FARHANG_API
ENV PUBLIC_FARHANG_API=${PUBLIC_FARHANG_API}
RUN npm run build

FROM nginx:1.27-alpine
ENV PORT=8080
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /site/dist /usr/share/nginx/html
