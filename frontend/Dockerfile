# syntax=docker/dockerfile:1.7
# Webb-image: bygger appen och serverar den med nginx som icke-root.
# Byggs från repots rot: docker build -f frontend/Dockerfile .

FROM node:24-alpine AS build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --ignore-scripts
COPY content /app/content
COPY frontend ./
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.31-alpine AS runtime
COPY frontend/deploy/default.conf.template /etc/nginx/templates/default.conf.template
COPY frontend/deploy/headers-local.conf frontend/deploy/headers-https.conf /etc/nginx/lugnare/
COPY --from=build /app/frontend/dist /usr/share/nginx/html
ENV API_UPSTREAM=http://api:8010 \
    EXTRA_SECURITY_HEADERS_FILE=/etc/nginx/lugnare/headers-local.conf
EXPOSE 8080
