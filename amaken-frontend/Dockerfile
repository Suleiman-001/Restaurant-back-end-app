# syntax=docker/dockerfile:1

# ---------- Stage 1: build ----------
FROM node:24-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Build-time inputs, baked into the bundle (public, not secrets)
ARG VITE_API_URL=""
ARG VITE_RESTAURANT_TIMEZONE="Europe/Rome"
ENV VITE_API_URL=$VITE_API_URL \
    VITE_RESTAURANT_TIMEZONE=$VITE_RESTAURANT_TIMEZONE

RUN npm run build

# ---------- Stage 2: serve ----------
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
